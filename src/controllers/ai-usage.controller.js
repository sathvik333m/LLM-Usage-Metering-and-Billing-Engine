
const { recordAiUsage } = require("../services/ai-usage.service");
const { resolveAuthorizedTenantId } = require("../middleware/auth.middleware");

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const recordAiUsageController = async (req, res) => {
  const { tenantId: bodyTenantId, subscriptionId, usage } = req.body || {};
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

  if (!usage || typeof usage !== "object" || Array.isArray(usage)) {
    return res.status(400).json({
      success: false,
      message: "Valid AI usage details are required.",
    });
  }

  try {
    const result = await recordAiUsage(
      tenantId,
      subscriptionId,
      usage,
      idempotencyKey
    );

    return res.status(201).json({
      success: true,
      message: "AI usage recorded successfully.",
      data: result,
    });
  } catch (error) {
    console.error("AI usage recording failed:", error);

    const errorResponses = {
      INVALID_IDEMPOTENCY_KEY: {
        status: 400,
        message: "A valid Idempotency-Key header is required.",
      },
      IDEMPOTENCY_KEY_CONFLICT: {
        status: 409,
        message: "This idempotency key was already used for a different request.",
      },
      IDEMPOTENCY_RECORD_NOT_FOUND: {
        status: 500,
        message: "Unable to process the idempotency record.",
      },
      INVALID_IDEMPOTENCY_STATE: {
        status: 409,
        message: "The idempotency request is in an invalid state.",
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
      AI_TOKEN_QUOTA_EXCEEDED: {
        status: 429,
        message: "AI token usage quota exceeded.",
      },
    };

    const response = errorResponses[error.code];

    if (response) {
      return res.status(response.status).json({
        success: false,
        message: response.message,
      });
    }

    // Validation errors from validateAiUsage().
    if (
        typeof error.message === "string" &&
        (
        error.message.startsWith("Invalid") ||
        error.message.includes("tokens") ||
        error.message.includes("safe integer")
    )
    ) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to record AI usage.",
    });
  }
};

module.exports = {
  recordAiUsageController,
};
