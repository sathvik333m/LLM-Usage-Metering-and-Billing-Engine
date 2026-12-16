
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

  try {
    await client.query("BEGIN");

    // Save the event. The unique constraint prevents duplicate processing.
    const eventResult = await client.query(
      `INSERT INTO webhook_events (
         provider,
         provider_event_id,
         event_type,
         status,
         payload
       )
       VALUES ('RAZORPAY', $1, $2, 'RECEIVED', $3::jsonb)
       ON CONFLICT (provider, provider_event_id)
       DO NOTHING
       RETURNING id`,
      [eventId, eventType, JSON.stringify(eventPayload)]
    );

    if (eventResult.rows.length === 0) {
      await client.query("COMMIT");

      return {
        duplicate: true,
        eventId,
        message: "Webhook event was already processed or received.",
      };
    }

    // Ignore unsupported events while recording them as processed.
    if (
      eventType !== "payment.captured" &&
      eventType !== "payment.failed"
    ) {
      await client.query(
        `UPDATE webhook_events
         SET status = 'PROCESSED',
             processed_at = NOW()
         WHERE id = $1`,
        [eventResult.rows[0].id]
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
      typeof paymentEntity.order_id !== "string"
    ) {
      const error = new Error("Webhook payment details are missing.");
      error.code = "INVALID_WEBHOOK_PAYMENT";
      throw error;
    }

    // Find the tenant associated with this order.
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

    // Lock the payment and its subscription.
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

    const payment = paymentResult.rows[0];

    if (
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
          const error = new Error("Payment ID does not match captured payment.");
          error.code = "PAYMENT_ID_MISMATCH";
          throw error;
        }
      } else {
        if (
          payment.payment_status !== "CREATED" ||
          payment.subscription_status !== "PENDING"
        ) {
          const error = new Error("Payment is not in a capturable state.");
          error.code = "INVALID_PAYMENT_STATE";
          throw error;
        }

        // Retire the previous active subscription.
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
           WHERE id = $1`,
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
      // Never downgrade a payment that has already been captured.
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

    // Mark the event as successfully processed.
    await client.query(
      `UPDATE webhook_events
       SET status = 'PROCESSED',
           processed_at = NOW()
       WHERE id = $1`,
      [eventResult.rows[0].id]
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

    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  processRazorpayWebhook,
};
