
const crypto = require("crypto");

const verifyWebhookSignature = (rawBody, signature) => {
  if (
    !Buffer.isBuffer(rawBody) ||
    typeof signature !== "string" ||
    !signature.trim()
  ) {
    return false;
  }

  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (typeof secret !== "string" || !secret) {
    throw new Error("Razorpay webhook secret is not configured.");
  }

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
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
  verifyWebhookSignature,
};
