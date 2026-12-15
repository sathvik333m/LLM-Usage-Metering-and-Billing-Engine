
const { recordApiUsage } = require("../services/usage.service");

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const recordApiCall = async (req, res) => {
  const { tenantId, subscriptionId } = req.body || {};
  const idempotencyKey = req.headers["idempotency-key"];

  if (
    typeof tenantId !== "string" ||
    !UUID_REGEX.test(tenantId) ||
    typeof subscriptionId !== "string" ||
    !UUID_REGEX.test(subscriptionId)
  ) {
    return res.status(400).json({
      success: false,
      message: "Valid tenantId and subscriptionId are required.",
    });
  }

  try {
    const result = await recordApiUsage(
      tenantId,
      subscriptionId,
      idempotencyKey
    );

    return res.status(201).json({
      success: true,
      message: "API usage recorded successfully.",
      data: result,
    });
  } catch (error) {
    console.error("API usage recording failed:", error);

    const errorResponses = {
      INVALID_IDEMPOTENCY_KEY: {
        status: 400,
        message: "A valid Idempotency-Key header is required.",
      },
      IDEMPOTENCY_KEY_CONFLICT: {
        status: 409,
        message: "This idempotency key was already used for a different request.",
      },
      SUBSCRIPTION_NOT_FOUND: {
        status: 404,
        message: "Subscription not found.",
      },
      SUBSCRIPTION_INACTIVE: {
        status: 402,
        message: "Subscription is not active.",
      },
      BILLING_PERIOD_INACTIVE: {
        status: 402,
        message: "Subscription billing period is inactive.",
      },
      API_QUOTA_EXCEEDED: {
        status: 429,
        message: "API usage quota exceeded.",
      },
    };

    const response = errorResponses[error.code];

    if (response) {
      return res.status(response.status).json({
        success: false,
        message: response.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to record API usage.",
    });
  }
};

module.exports = {
  recordApiCall,
};
