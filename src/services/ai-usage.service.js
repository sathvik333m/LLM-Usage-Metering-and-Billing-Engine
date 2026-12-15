
const crypto = require("crypto");
const pool = require("../config/database");
const { validateAiUsage } = require("../utils/usage.validation");
const { calculateAiCost } = require("./ai-cost.service");

const recordAiUsage = async (
  tenantId,
  subscriptionId,
  usage,
  idempotencyKey
) => {
  validateAiUsage(usage);

  if (
    typeof idempotencyKey !== "string" ||
    !idempotencyKey.trim() ||
    idempotencyKey.length > 255
  ) {
    const error = new Error("A valid idempotency key is required.");
    error.code = "INVALID_IDEMPOTENCY_KEY";
    throw error;
  }

  const normalizedKey = idempotencyKey.trim();

  const {
    modelName,
    inputTokens,
    cachedInputTokens,
    outputTokens,
    reasoningTokens,
  } = usage;

  // Cached input tokens are already included in inputTokens.
  const quantity = inputTokens + outputTokens + reasoningTokens;

  const normalizedUsage = {
    modelName: modelName.trim(),
    inputTokens,
    cachedInputTokens,
    outputTokens,
    reasoningTokens,
  };

  const requestHash = crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        tenantId,
        subscriptionId,
        usageType: "AI_TOKEN",
        ...normalizedUsage,
      })
    )
    .digest("hex");

  const cost = calculateAiCost(usage);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Reserve the idempotency key.
    await client.query(
      `INSERT INTO idempotency_records (
         tenant_id,
         idempotency_key,
         request_hash,
         status
       )
       VALUES ($1, $2, $3, 'PROCESSING')
       ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
      [tenantId, normalizedKey, requestHash]
    );

    // Lock the existing or newly created record.
    const idempotencyResult = await client.query(
      `SELECT *
       FROM idempotency_records
       WHERE tenant_id = $1
         AND idempotency_key = $2
       FOR UPDATE`,
      [tenantId, normalizedKey]
    );

    const idempotencyRecord = idempotencyResult.rows[0];

    if (!idempotencyRecord) {
      const error = new Error("Unable to retrieve idempotency record.");
      error.code = "IDEMPOTENCY_RECORD_NOT_FOUND";
      throw error;
    }

    if (idempotencyRecord.request_hash !== requestHash) {
      const error = new Error(
        "Idempotency key was already used with a different request."
      );
      error.code = "IDEMPOTENCY_KEY_CONFLICT";
      throw error;
    }

    // Return the previously saved response.
    if (idempotencyRecord.status === "COMPLETED") {
      await client.query("COMMIT");
      return idempotencyRecord.response_body;
    }

    if (idempotencyRecord.status !== "PROCESSING") {
      const error = new Error("Invalid idempotency record state.");
      error.code = "INVALID_IDEMPOTENCY_STATE";
      throw error;
    }

    // Lock subscription before checking quota.
    const subscriptionResult = await client.query(
      `SELECT
         s.id,
         s.tenant_id,
         s.status,
         s.current_period_start,
         s.current_period_end,
         p.ai_token_limit
       FROM subscriptions s
       JOIN plans p ON p.id = s.plan_id
       WHERE s.id = $1
         AND s.tenant_id = $2
       FOR UPDATE OF s`,
      [subscriptionId, tenantId]
    );

    if (subscriptionResult.rows.length === 0) {
      const error = new Error("Subscription not found.");
      error.code = "SUBSCRIPTION_NOT_FOUND";
      throw error;
    }

    const subscription = subscriptionResult.rows[0];

    if (subscription.status !== "ACTIVE") {
      const error = new Error("Subscription is not active.");
      error.code = "SUBSCRIPTION_INACTIVE";
      throw error;
    }

    const periodResult = await client.query(
      `SELECT
         NOW() >= $1::timestamptz
         AND NOW() < $2::timestamptz AS period_active`,
      [
        subscription.current_period_start,
        subscription.current_period_end,
      ]
    );

    if (!periodResult.rows[0].period_active) {
      const error = new Error("Subscription billing period is inactive.");
      error.code = "BILLING_PERIOD_INACTIVE";
      throw error;
    }

    // Check current billing-period AI usage.
    const usageResult = await client.query(
      `SELECT COALESCE(SUM(quantity), 0) AS total_usage
       FROM usage_events
       WHERE tenant_id = $1
         AND subscription_id = $2
         AND usage_type = 'AI_TOKEN'
         AND created_at >= $3
         AND created_at < $4`,
      [
        tenantId,
        subscriptionId,
        subscription.current_period_start,
        subscription.current_period_end,
      ]
    );

    const currentUsage = BigInt(usageResult.rows[0].total_usage);
    const usageLimit = BigInt(subscription.ai_token_limit);
    const requestedQuantity = BigInt(quantity);

    if (currentUsage + requestedQuantity > usageLimit) {
      const error = new Error("AI token usage quota exceeded.");
      error.code = "AI_TOKEN_QUOTA_EXCEEDED";
      throw error;
    }

    // Insert the usage event.
    const insertResult = await client.query(
      `INSERT INTO usage_events (
         tenant_id,
         subscription_id,
         usage_type,
         quantity,
         model_name,
         input_tokens,
         cached_input_tokens,
         output_tokens,
         reasoning_tokens,
         cost_micro_paise,
         currency
       )
       VALUES (
         $1, $2, 'AI_TOKEN', $3, $4, $5, $6, $7, $8, $9, $10
       )
       RETURNING *`,
      [
        tenantId,
        subscriptionId,
        quantity,
        normalizedUsage.modelName,
        inputTokens,
        cachedInputTokens,
        outputTokens,
        reasoningTokens,
        cost.costMicroPaise,
        cost.currency,
      ]
    );

    const response = {
      usage: insertResult.rows[0],
      cost,
    };

    // Save the original response for retries.
    await client.query(
      `UPDATE idempotency_records
       SET status = 'COMPLETED',
           response_status = 201,
           response_body = $1::jsonb,
           updated_at = NOW()
       WHERE id = $2`,
      [JSON.stringify(response), idempotencyRecord.id]
    );

    await client.query("COMMIT");

    return response;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

module.exports = { recordAiUsage };
