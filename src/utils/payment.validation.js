
const crypto = require("crypto");

const verifyPaymentSignature = (
  orderId,
  paymentId,
  signature
) => {
  if (
    typeof orderId !== "string" ||
    typeof paymentId !== "string" ||
    typeof signature !== "string" ||
    !orderId.trim() ||
    !paymentId.trim() ||
    !signature.trim()
  ) {
    return false;
  }

  const secret = process.env.RAZORPAY_KEY_SECRET;

  if (typeof secret !== "string" || !secret) {
    throw new Error("Razorpay API secret is not configured.");
  }

  const payload = `${orderId}|${paymentId}`;

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedSignature, "hex");
  const receivedBuffer = Buffer.from(signature, "hex");

  if (
    expectedBuffer.length !== receivedBuffer.length ||
    receivedBuffer.length === 0
  ) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
};

module.exports = {
  verifyPaymentSignature,
};
