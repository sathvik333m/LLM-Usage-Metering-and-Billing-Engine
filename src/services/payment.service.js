
const pool = require("../config/database");
const razorpay = require("../config/razorpay");

const createPaymentOrder = async (tenantId, planCode) => {
  if (typeof tenantId !== "string" || !tenantId.trim()) {
    throw new Error("Tenant ID is required.");
  }

  if (typeof planCode !== "string" || !planCode.trim()) {
    throw new Error("Plan code is required.");
  }

  const normalizedPlanCode = planCode.trim().toUpperCase();

  if (normalizedPlanCode !== "PRO") {
    throw new Error("Only the Pro plan supports online payments.");
  }

  const client = await pool.connect();
  let subscription;

  try {
    // Lock the tenant while checking and creating a pending subscription.
    await client.query("BEGIN");

    const tenantResult = await client.query(
      `SELECT id
       FROM tenants
       WHERE id = $1
       FOR UPDATE`,
      [tenantId]
    );

    if (tenantResult.rows.length === 0) {
      const error = new Error("Tenant not found.");
      error.code = "TENANT_NOT_FOUND";
      throw error;
    }

    const planResult = await client.query(
      `SELECT id, code, name, price_paise, billing_interval
       FROM plans
       WHERE code = $1`,
      [normalizedPlanCode]
    );

    if (planResult.rows.length === 0) {
      const error = new Error("Subscription plan not found.");
      error.code = "PLAN_NOT_FOUND";
      throw error;
    }

    const plan = planResult.rows[0];
    const amountPaise = Number(plan.price_paise);

    if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      throw new Error("Invalid payment amount configured for this plan.");
    }

    const activeResult = await client.query(
      `SELECT s.id, p.code
       FROM subscriptions s
       JOIN plans p ON p.id = s.plan_id
       WHERE s.tenant_id = $1
         AND s.status = 'ACTIVE'`,
      [tenantId]
    );

    if (
      activeResult.rows.length > 0 &&
      activeResult.rows[0].code === normalizedPlanCode
    ) {
      const error = new Error("Tenant already has an active Pro subscription.");
      error.code = "PLAN_ALREADY_ACTIVE";
      throw error;
    }

    const pendingResult = await client.query(
      `SELECT id
       FROM subscriptions
       WHERE tenant_id = $1
         AND plan_id = $2
         AND provider = 'RAZORPAY'
         AND status = 'PENDING'`,
      [tenantId, plan.id]
    );

    if (pendingResult.rows.length > 0) {
      const error = new Error(
        "A Pro payment order is already pending for this tenant."
      );
      error.code = "PAYMENT_ALREADY_PENDING";
      throw error;
    }

    const subscriptionResult = await client.query(
      `INSERT INTO subscriptions (
         tenant_id,
         plan_id,
         provider,
         status,
         current_period_start,
         current_period_end
       )
       VALUES (
         $1,
         $2,
         'RAZORPAY',
         'PENDING',
         NOW(),
         NOW() + INTERVAL '1 month'
       )
       RETURNING id, tenant_id, plan_id, provider, status`,
      [tenantId, plan.id]
    );

    subscription = subscriptionResult.rows[0];

    await client.query("COMMIT");

    // Create the Razorpay order outside the database transaction.
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: `pay-${subscription.id.replace(/-/g, "").slice(0, 32)}`,
      notes: {
        tenantId,
        subscriptionId: subscription.id,
        planCode: plan.code,
      },
    });

    // Save the Razorpay order in our database.
    await client.query("BEGIN");

    const paymentResult = await client.query(
      `INSERT INTO payments (
         tenant_id,
         subscription_id,
         razorpay_order_id,
         amount_paise,
         currency,
         status
       )
       VALUES ($1, $2, $3, $4, 'INR', 'CREATED')
       RETURNING
         id,
         tenant_id,
         subscription_id,
         razorpay_order_id,
         amount_paise,
         currency,
         status,
         created_at`,
      [
        tenantId,
        subscription.id,
        order.id,
        amountPaise,
      ]
    );

    await client.query("COMMIT");

    return {
      payment: paymentResult.rows[0],
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
      },
      keyId: process.env.RAZORPAY_KEY_ID,
    };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Payment transaction rollback failed:", rollbackError.message);
    }

    // Do not leave an orphaned pending subscription if order creation fails.
    if (subscription) {
      try {
        await pool.query(
          `UPDATE subscriptions
           SET status = 'CANCELLED',
               updated_at = NOW()
           WHERE id = $1
             AND status = 'PENDING'
             AND NOT EXISTS (
               SELECT 1
               FROM payments
               WHERE subscription_id = $1
             )`,
          [subscription.id]
        );
      } catch (cleanupError) {
        console.error(
          "Pending subscription cleanup failed:",
          cleanupError.message
        );
      }
    }

    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  createPaymentOrder,
};
