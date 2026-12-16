
const { createPaymentOrder } = require("../services/payment.service");
const {
  verifyAndActivatePayment,
} = require("../services/payment-verification.service");

const createOrder = async (req, res) => {
  try {
    const { tenantId, planCode } = req.body || {};

    if (typeof tenantId !== "string" || !tenantId.trim()) {
      return res.status(400).json({
        success: false,
        message: "Tenant ID is required.",
      });
    }

    if (typeof planCode !== "string" || !planCode.trim()) {
      return res.status(400).json({
        success: false,
        message: "Plan code is required.",
      });
    }

    const result = await createPaymentOrder(tenantId, planCode);

    return res.status(201).json({
      success: true,
      message: "Razorpay payment order created successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Create payment order error:", error.message);

    const errorResponses = {
      TENANT_NOT_FOUND: 404,
      PLAN_NOT_FOUND: 404,
      PLAN_ALREADY_ACTIVE: 409,
      PAYMENT_ALREADY_PENDING: 409,
    };

    const statusCode = errorResponses[error.code] || 500;

    return res.status(statusCode).json({
      success: false,
      message:
        statusCode === 500
          ? "Failed to create payment order."
          : error.message,
    });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    } = req.body || {};

    if (
      typeof orderId !== "string" ||
      typeof paymentId !== "string" ||
      typeof signature !== "string" ||
      !orderId.trim() ||
      !paymentId.trim() ||
      !signature.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Order ID, payment ID and signature are required.",
      });
    }

    const result = await verifyAndActivatePayment(
      orderId,
      paymentId,
      signature
    );

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    console.error("Payment verification error:", error.message);

    const errorResponses = {
      INVALID_PAYMENT_DETAILS: 400,
      INVALID_PAYMENT_SIGNATURE: 400,
      PAYMENT_NOT_FOUND: 404,
      PAYMENT_DETAILS_MISMATCH: 400,
      PAYMENT_NOT_CAPTURED: 409,
      PAYMENT_ALREADY_PROCESSED: 409,
      INVALID_PAYMENT_STATE: 409,
      INVALID_SUBSCRIPTION_STATE: 409,
    };

    const statusCode = errorResponses[error.code] || 500;

    return res.status(statusCode).json({
      success: false,
      message:
        statusCode === 500
          ? "Payment verification failed."
          : error.message,
    });
  }
};

module.exports = {
  createOrder,
  verifyPayment,
};
