
const {
  verifyWebhookSignature,
} = require("../utils/webhook.validation");

const {
  processRazorpayWebhook,
} = require("../services/webhook.service");

const handleRazorpayWebhook = async (req, res) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    const eventId = req.headers["x-razorpay-event-id"];

    // The original raw request body is required for verification.
    if (!Buffer.isBuffer(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Raw webhook request body is required.",
      });
    }

    if (typeof eventId !== "string" || !eventId.trim()) {
      return res.status(400).json({
        success: false,
        message: "Razorpay event ID is required.",
      });
    }

    if (!verifyWebhookSignature(req.body, signature)) {
      return res.status(401).json({
        success: false,
        message: "Invalid Razorpay webhook signature.",
      });
    }

    let eventPayload;

    try {
      eventPayload = JSON.parse(req.body.toString("utf8"));
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook JSON payload.",
      });
    }

    const result = await processRazorpayWebhook(
      eventId,
      eventPayload
    );

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    console.error("Razorpay webhook error:", error.message);

    // Return a non-2xx response for processing failures so Razorpay
    // can retry delivery.
    return res.status(500).json({
      success: false,
      message: "Webhook processing failed.",
    });
  }
};

module.exports = {
  handleRazorpayWebhook,
};
