
const pool = require("../config/database");

const processRazorpayWebhook = async (eventId, eventPayload) => {
  if (
    typeof eventId !== "string" ||
    !eventId.trim() ||
    !eventPayload ||
    typeof eventPayload !== "object" ||
    Array.isArray(eventPayload) ||
    typeof eventPayload.event !== "string"
  ) {
    const error = new Error("Invalid Razorpay webhook event.");
    error.code = "INVALID_WEBHOOK_EVENT";
    throw error;
  }

  const eventType = eventPayload.event;
  const paymentEntity = eventPayload.payload?.payment?.entity;

  const client = await pool.connect();
  let webhookDatabaseId;

  try {
    // Phase 1: Claim the event and establish its processing lease.
    await client.query("BEGIN");

    const eventResult = await client.query(
      `INSERT INTO webhook_events (
         provider,
         provider_event_id,
         event_type,
         status,
         payload,
         processing_started_at
       )
       VALUES ('RAZORPAY', $1, $2, 'PROCESSING', $3::jsonb, NOW())
       ON CONFLICT (provider, provider_event_id)
       DO NOTHING
       RETURNING id`,
      [eventId, eventType, JSON.stringify(eventPayload)]
    );

    if (eventResult.rows.length > 0) {
      webhookDatabaseId = eventResult.rows[0].id;
    } else {
      const existingResult = await client.query(
        `SELECT
           id,
           status,
           (
             processing_started_at IS NOT NULL
             AND processing_started_at > NOW() - INTERVAL '5 minutes'
           ) AS lease_active
         FROM webhook_events
         WHERE provider = 'RAZORPAY'
           AND provider_event_id = $1
         FOR UPDATE`,
        [eventId]
      );

      if (existingResult.rows.length === 0) {
        throw new Error("Webhook event could not be retrieved.");
      }

      const existingEvent = existingResult.rows[0];
      webhookDatabaseId = existingEvent.id;

      if (existingEvent.status === "PROCESSED") {
        await client.query("COMMIT");

        return {
          duplicate: true,
          eventId,
          message: "Webhook event was already processed.",
        };
      }

      if (
        existingEvent.status === "PROCESSING" &&
        existingEvent.lease_active
      ) {
        await client.query("COMMIT");

        return {
          duplicate: true,
          eventId,
          message: "Webhook event is already being processed.",
        };
      }

      if (
        existingEvent.status !== "FAILED" &&
        existingEvent.status !== "RECEIVED" &&
        existingEvent.status !== "PROCESSING"
      ) {
        const error = new Error("Invalid webhook event state.");
        error.code = "INVALID_WEBHOOK_STATE";
        throw error;
      }

      // Retry failed events or reclaim expired processing leases.
      await client.query(
        `UPDATE webhook_events
         SET status = 'PROCESSING',
             failure_reason = NULL,
             processed_at = NULL,
             processing_started_at = NOW()
         WHERE id = $1`,
        [webhookDatabaseId]
      );
    }

    await client.query("COMMIT");

    // Phase 2: Process the event in its own transaction.
    await client.query("BEGIN");

    // Record unsupported events without attempting payment processing.
    if (
      eventType !== "payment.captured" &&
      eventType !== "payment.failed"
    ) {
      await client.query(
        `UPDATE webhook_events
         SET status = 'PROCESSED',
             processed_at = NOW(),
             failure_reason = NULL,
             processing_started_at = NULL
         WHERE id = $1`,
        [webhookDatabaseId]
      );

      await client.query("COMMIT");

      return {
        duplicate: false,
        eventId,
        eventType,
        message: "Unsupported event recorded successfully.",
      };
    }

    if (
      !paymentEntity ||
      typeof paymentEntity.id !== "string" ||
      !paymentEntity.id.trim() ||
      typeof paymentEntity.order_id !== "string" ||
      !paymentEntity.order_id.trim()
    ) {
      const error = new Error("Webhook payment details are missing.");
      error.code = "INVALID_WEBHOOK_PAYMENT";
      throw error;
    }

    const tenantLookup = await client.query(
      `SELECT tenant_id
       FROM payments
       WHERE razorpay_order_id = $1`,
      [paymentEntity.order_id]
    );

    if (tenantLookup.rows.length === 0) {
      const error = new Error("Webhook payment order was not found.");
      error.code = "PAYMENT_NOT_FOUND";
      throw error;
    }

    const tenantId = tenantLookup.rows[0].tenant_id;

    // Serialize subscription changes for this tenant.
    await client.query(
      `SELECT id
       FROM tenants
       WHERE id = $1
       FOR UPDATE`,
      [tenantId]
    );

    const paymentResult = await client.query(
      `SELECT
         p.id,
         p.tenant_id,
         p.subscription_id,
         p.razorpay_payment_id,
         p.amount_paise,
         p.currency,
         p.status AS payment_status,
         s.status AS subscription_status
       FROM payments p
       JOIN subscriptions s ON s.id = p.subscription_id
       WHERE p.razorpay_order_id = $1
       FOR UPDATE OF p, s`,
      [paymentEntity.order_id]
    );

    if (paymentResult.rows.length === 0) {
      const error = new Error("Payment record was not found.");
      error.code = "PAYMENT_NOT_FOUND";
      throw error;
    }

    const payment = paymentResult.rows[0];

    if (
      !Number.isSafeInteger(Number(payment.amount_paise)) ||
      !Number.isSafeInteger(Number(paymentEntity.amount)) ||
      Number(paymentEntity.amount) !== Number(payment.amount_paise) ||
      paymentEntity.currency !== payment.currency
    ) {
      const error = new Error("Webhook payment amount or currency mismatch.");
      error.code = "PAYMENT_DETAILS_MISMATCH";
      throw error;
    }

    if (eventType === "payment.captured") {
      if (payment.payment_status === "CAPTURED") {
        if (payment.razorpay_payment_id !== paymentEntity.id) {
          const error = new Error(
            "Payment ID does not match captured payment."
          );
          error.code = "PAYMENT_ID_MISMATCH";
          throw error;
        }
      } else {
        const isNewPayment =
          payment.payment_status === "CREATED" &&
          payment.subscription_status === "PENDING";

        const isLateCapture =
          payment.payment_status === "FAILED" &&
          payment.subscription_status === "CANCELLED" &&
          payment.razorpay_payment_id === paymentEntity.id;

        if (!isNewPayment && !isLateCapture) {
          const error = new Error("Payment is not in a capturable state.");
          error.code = "INVALID_PAYMENT_STATE";
          throw error;
        }

        // Cancel the tenant's current active subscription.
        await client.query(
          `UPDATE subscriptions
           SET status = 'CANCELLED',
               updated_at = NOW()
           WHERE tenant_id = $1
             AND status = 'ACTIVE'`,
          [tenantId]
        );

        // Activate the paid subscription.
        await client.query(
          `UPDATE subscriptions
           SET status = 'ACTIVE',
               updated_at = NOW()
           WHERE id = $1
             AND status IN ('PENDING', 'CANCELLED')`,
          [payment.subscription_id]
        );

        await client.query(
          `UPDATE payments
           SET razorpay_payment_id = $1,
               status = 'CAPTURED'
           WHERE id = $2`,
          [paymentEntity.id, payment.id]
        );
      }
    }

    if (eventType === "payment.failed") {
      // Never downgrade an already captured payment.
      if (payment.payment_status === "CREATED") {
        if (payment.subscription_status !== "PENDING") {
          const error = new Error("Subscription is not pending.");
          error.code = "INVALID_SUBSCRIPTION_STATE";
          throw error;
        }

        await client.query(
          `UPDATE payments
           SET razorpay_payment_id = $1,
               status = 'FAILED'
           WHERE id = $2`,
          [paymentEntity.id, payment.id]
        );

        await client.query(
          `UPDATE subscriptions
           SET status = 'CANCELLED',
               updated_at = NOW()
           WHERE id = $1
             AND status = 'PENDING'`,
          [payment.subscription_id]
        );
      }
    }

    await client.query(
      `UPDATE webhook_events
       SET status = 'PROCESSED',
           processed_at = NOW(),
           failure_reason = NULL,
           processing_started_at = NULL
       WHERE id = $1`,
      [webhookDatabaseId]
    );

    await client.query("COMMIT");

    return {
      duplicate: false,
      eventId,
      eventType,
      message: "Webhook event processed successfully.",
    };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error(
        "Webhook transaction rollback failed:",
        rollbackError.message
      );
    }

    // Preserve the failure outside the rolled-back transaction.
    if (webhookDatabaseId) {
      try {
        await pool.query(
          `UPDATE webhook_events
           SET status = 'FAILED',
               failure_reason = $1,
               processed_at = NULL,
               processing_started_at = NULL
           WHERE id = $2`,
          [
            typeof error.message === "string"
              ? error.message.slice(0, 5000)
              : "Unknown webhook processing error.",
            webhookDatabaseId,
          ]
        );
      } catch (trackingError) {
        console.error(
          "Failed to record webhook failure:",
          trackingError.message
        );
      }
    }

    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  processRazorpayWebhook,
};
