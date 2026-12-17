
const pool = require("../config/database");
const razorpay = require("../config/razorpay");
const { verifyPaymentSignature } = require("../utils/payment.validation");

const verifyAndActivatePayment = async (
  orderId,
  paymentId,
  signature,
  authorizedTenantId = null
) => {
  if (
    typeof orderId !== "string" ||
    typeof paymentId !== "string" ||
    typeof signature !== "string" ||
    !orderId.trim() ||
    !paymentId.trim() ||
    !signature.trim()
  ) {
    const error = new Error("Invalid payment verification details.");
    error.code = "INVALID_PAYMENT_DETAILS";
    throw error;
  }

  // Find the locally created payment order.
  const localPaymentResult = await pool.query(
    `SELECT id, tenant_id, subscription_id, amount_paise, currency, status
     FROM payments
     WHERE razorpay_order_id = $1`,
    [orderId]
  );

  if (localPaymentResult.rows.length === 0) {
    const error = new Error("Payment order not found.");
    error.code = "PAYMENT_NOT_FOUND";
    throw error;
  }

  const localPayment = localPaymentResult.rows[0];

  if (authorizedTenantId && localPayment.tenant_id !== authorizedTenantId) {
    const error = new Error("Access denied: payment does not belong to this tenant.");
    error.code = "TENANT_FORBIDDEN";
    throw error;
  }

  // Verify the checkout signature.
  const validSignature = verifyPaymentSignature(
    orderId,
    paymentId,
    signature
  );

  if (!validSignature) {
    const error = new Error("Invalid Razorpay payment signature.");
    error.code = "INVALID_PAYMENT_SIGNATURE";
    throw error;
  }

  // Independently verify payment details with Razorpay.
  const razorpayPayment = await razorpay.payments.fetch(paymentId);

  if (
    razorpayPayment.order_id !== orderId ||
    Number(razorpayPayment.amount) !== Number(localPayment.amount_paise) ||
    razorpayPayment.currency !== localPayment.currency
  ) {
    const error = new Error("Razorpay payment details do not match the order.");
    error.code = "PAYMENT_DETAILS_MISMATCH";
    throw error;
  }

  if (razorpayPayment.status !== "captured") {
    const error = new Error("Payment has not been captured yet.");
    error.code = "PAYMENT_NOT_CAPTURED";
    throw error;
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock the tenant to serialize subscription changes.
    await client.query(
      `SELECT id
       FROM tenants
       WHERE id = $1
       FOR UPDATE`,
      [localPayment.tenant_id]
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
      [orderId]
    );

    if (paymentResult.rows.length === 0) {
      const error = new Error("Payment record not found.");
      error.code = "PAYMENT_NOT_FOUND";
      throw error;
    }

    const payment = paymentResult.rows[0];

    // Support safe retries of an already completed verification.
    if (payment.payment_status === "CAPTURED") {
      if (
        payment.razorpay_payment_id === paymentId &&
        payment.subscription_status === "ACTIVE"
      ) {
        await client.query("COMMIT");

        return {
          paymentId: payment.id,
          orderId,
          razorpayPaymentId: paymentId,
          subscriptionId: payment.subscription_id,
          status: "CAPTURED",
          subscriptionStatus: "ACTIVE",
          message: "Payment was already verified successfully.",
        };
      }

      const error = new Error("Payment has already been processed.");
      error.code = "PAYMENT_ALREADY_PROCESSED";
      throw error;
    }

        const isNewPayment =
      payment.payment_status === "CREATED" &&
      payment.subscription_status === "PENDING";

    const isLateCapture =
      payment.payment_status === "FAILED" &&
      payment.subscription_status === "CANCELLED" &&
      payment.razorpay_payment_id === paymentId;

    if (!isNewPayment && !isLateCapture) {
      const error = new Error("Payment is not in a verifiable state.");
      error.code = "INVALID_PAYMENT_STATE";
      throw error;
    }

    // Retire the tenant's current active subscription.
    await client.query(
      `UPDATE subscriptions
       SET status = 'CANCELLED',
           updated_at = NOW()
       WHERE tenant_id = $1
         AND status = 'ACTIVE'`,
      [payment.tenant_id]
    );

    // Activate the paid subscription.
    await client.query(
      `UPDATE subscriptions
       SET status = 'ACTIVE',
           updated_at = NOW()
       WHERE id = $1`,
      [payment.subscription_id]
    );

    // Record the captured Razorpay payment.
    await client.query(
      `UPDATE payments
       SET razorpay_payment_id = $1,
           status = 'CAPTURED'
       WHERE id = $2`,
      [paymentId, payment.id]
    );

    await client.query("COMMIT");

    return {
      paymentId: payment.id,
      orderId,
      razorpayPaymentId: paymentId,
      subscriptionId: payment.subscription_id,
      status: "CAPTURED",
      subscriptionStatus: "ACTIVE",
      message: "Payment verified and subscription activated successfully.",
    };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error(
        "Payment verification rollback failed:",
        rollbackError.message
      );
    }

    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  verifyAndActivatePayment,
};
