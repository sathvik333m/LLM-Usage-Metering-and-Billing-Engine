
const crypto = require("crypto");

const pool = require("../config/database");
const razorpay = require("../config/razorpay");

const createPaymentOrder = async (tenantId, planCode) => {
  if (typeof tenantId !== "string" || !tenantId.trim()) {
    const error = new Error("Tenant ID is required.");
    error.code = "INVALID_TENANT_ID";
    throw error;
  }

  if (typeof planCode !== "string" || !planCode.trim()) {
    const error = new Error("Plan code is required.");
    error.code = "INVALID_PLAN_CODE";
    throw error;
  }

  const normalizedPlanCode = planCode.trim().toUpperCase();

  if (normalizedPlanCode !== "PRO") {
    const error = new Error("Only the Pro plan supports online payments.");
    error.code = "INVALID_PLAN";
    throw error;
  }

  const client = await pool.connect();

  let subscription;
  let payment;
  let externalOrderCreationStarted = false;

  try {
    // Phase 1: Create subscription and local payment record.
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
      const error = new Error(
        "Tenant already has an active Pro subscription."
      );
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

    const receipt = `pay-${crypto.randomUUID()}`;

    const paymentResult = await client.query(
      `INSERT INTO payments (
         tenant_id,
         subscription_id,
         receipt,
         amount_paise,
         currency,
         status
       )
       VALUES ($1, $2, $3, $4, 'INR', 'CREATED')
       RETURNING
         id,
         tenant_id,
         subscription_id,
         receipt,
         amount_paise,
         currency,
         status,
         created_at`,
      [tenantId, subscription.id, receipt, amountPaise]
    );

    payment = paymentResult.rows[0];

    await client.query("COMMIT");

    // Phase 2: Create the external Razorpay order.
    externalOrderCreationStarted = true;

    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt,
      notes: {
        tenantId,
        subscriptionId: subscription.id,
        paymentId: payment.id,
        planCode: plan.code,
      },
    });

    // Validate the response before persisting it.
    if (
      !order ||
      typeof order.id !== "string" ||
      !order.id.trim() ||
      Number(order.amount) !== amountPaise ||
      order.currency !== "INR"
    ) {
      throw new Error("Razorpay returned an invalid order response.");
    }

    // Phase 3: Save the external order ID.
    await client.query("BEGIN");

    const updateResult = await client.query(
      `UPDATE payments
       SET razorpay_order_id = $1
       WHERE id = $2
         AND receipt = $3
         AND razorpay_order_id IS NULL
       RETURNING
         id,
         tenant_id,
         subscription_id,
         receipt,
         razorpay_order_id,
         amount_paise,
         currency,
         status,
         created_at`,
      [order.id, payment.id, payment.receipt]
    );

    if (updateResult.rows.length === 0) {
      throw new Error("Failed to save the Razorpay order ID.");
    }

    await client.query("COMMIT");

    return {
      payment: updateResult.rows[0],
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
      console.error(
        "Payment transaction rollback failed:",
        rollbackError.message
      );
    }

    // Only clean up when external order creation has not started.
    // Once the Razorpay request starts, its outcome may be uncertain.
    if (subscription && !externalOrderCreationStarted) {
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

const listTenantPayments = async (tenantId, { page = 1, limit = 20 } = {}) => {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  const offset = (safePage - 1) * safeLimit;

  const [countResult, rowsResult] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS total
       FROM payments
       WHERE tenant_id = $1`,
      [tenantId]
    ),
    pool.query(
      `SELECT
         p.id,
         p.tenant_id,
         p.subscription_id,
         p.razorpay_order_id,
         p.razorpay_payment_id,
         p.receipt,
         p.amount_paise,
         p.currency,
         p.status,
         p.created_at,
         pl.code AS plan_code,
         pl.name AS plan_name
       FROM payments p
       JOIN subscriptions s ON s.id = p.subscription_id
       JOIN plans pl ON pl.id = s.plan_id
       WHERE p.tenant_id = $1
       ORDER BY p.created_at DESC
       LIMIT $2 OFFSET $3`,
      [tenantId, safeLimit, offset]
    ),
  ]);

  const total = countResult.rows[0].total;

  return {
    items: rowsResult.rows.map((row) => ({
      id: row.id,
      subscriptionId: row.subscription_id,
      razorpayOrderId: row.razorpay_order_id,
      razorpayPaymentId: row.razorpay_payment_id,
      receipt: row.receipt,
      amountPaise: Number(row.amount_paise),
      currency: row.currency,
      status: row.status,
      planCode: row.plan_code,
      planName: row.plan_name,
      createdAt: row.created_at,
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
};

module.exports = {
  createPaymentOrder,
  listTenantPayments,
};
