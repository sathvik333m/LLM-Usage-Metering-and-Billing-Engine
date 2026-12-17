
const { recordApiUsage } = require("../services/usage.service");
const { resolveAuthorizedTenantId } = require("../middleware/auth.middleware");

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const recordApiCall = async (req, res) => {
  const { tenantId: bodyTenantId, subscriptionId, modelName } = req.body || {};
  const idempotencyKey = req.headers["idempotency-key"];

  let tenantId;
  try {
    tenantId = resolveAuthorizedTenantId(req, bodyTenantId);
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: error.message,
    });
  }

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
      idempotencyKey,
      modelName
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
      INVALID_MODEL_NAME: {
        status: 400,
        message: "Model name must be a string of at most 100 characters.",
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
