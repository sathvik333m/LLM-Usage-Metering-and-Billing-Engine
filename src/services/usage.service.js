
const pool = require("../config/database");
const crypto = require("crypto");

const recordApiUsage = async (
  tenantId,
  subscriptionId,
  idempotencyKey,
  modelName = null
) => {
  if (
    typeof idempotencyKey !== "string" ||
    idempotencyKey.trim().length === 0 ||
    idempotencyKey.length > 255
  ) {
    const error = new Error("A valid idempotency key is required.");
    error.code = "INVALID_IDEMPOTENCY_KEY";
    throw error;
  }

  let normalizedModelName = null;
  if (modelName !== undefined && modelName !== null && String(modelName).trim() !== "") {
    if (typeof modelName !== "string" || modelName.trim().length > 100) {
      const error = new Error("Model name must be a string of at most 100 characters.");
      error.code = "INVALID_MODEL_NAME";
      throw error;
    }
    normalizedModelName = modelName.trim();
  }

  const normalizedKey = idempotencyKey.trim();

  const hashPayload = {
    tenantId,
    subscriptionId,
    usageType: "API_CALL",
    quantity: 1,
  };
  if (normalizedModelName !== null) {
    hashPayload.modelName = normalizedModelName;
  }

  // Generate a deterministic hash for this API usage request.
  const requestHash = crypto
    .createHash("sha256")
    .update(JSON.stringify(hashPayload))
    .digest("hex");

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 1. Register the idempotency key.
    // Concurrent requests with the same key are serialized
    // by the unique constraint.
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

    // 2. Lock and retrieve the idempotency record.
    const idempotencyResult = await client.query(
      `SELECT *
       FROM idempotency_records
       WHERE tenant_id = $1
         AND idempotency_key = $2
       FOR UPDATE`,
      [tenantId, normalizedKey]
    );

    const idempotencyRecord = idempotencyResult.rows[0];

    // 3. Reject reuse of the same key with different request data.
    if (idempotencyRecord.request_hash !== requestHash) {
      const error = new Error(
        "Idempotency key was already used with a different request."
      );
      error.code = "IDEMPOTENCY_KEY_CONFLICT";
      throw error;
    }

    // 4. Return the original response for completed requests.
    if (idempotencyRecord.status === "COMPLETED") {
      await client.query("COMMIT");
      return idempotencyRecord.response_body;
    }

    // 5. Lock the subscription to serialize quota checks.
    const subscriptionResult = await client.query(
      `SELECT
         s.id,
         s.tenant_id,
         s.status,
         s.current_period_start,
         s.current_period_end,
         p.api_call_limit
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

    // 6. Validate the billing period.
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
      const error = new Error(
        "Subscription billing period is inactive."
      );
      error.code = "BILLING_PERIOD_INACTIVE";
      throw error;
    }

    // 7. Calculate current API usage.
    const usageResult = await client.query(
      `SELECT COALESCE(SUM(quantity), 0) AS total_usage
       FROM usage_events
       WHERE tenant_id = $1
         AND subscription_id = $2
         AND usage_type = 'API_CALL'
         AND created_at >= $3
         AND created_at < $4`,
      [
        tenantId,
        subscriptionId,
        subscription.current_period_start,
        subscription.current_period_end,
      ]
    );

    const currentUsage = BigInt(
      usageResult.rows[0].total_usage
    );

    const usageLimit = BigInt(subscription.api_call_limit);

    // 8. Enforce the API usage quota.
    if (currentUsage >= usageLimit) {
      const error = new Error("API usage quota exceeded.");
      error.code = "API_QUOTA_EXCEEDED";
      throw error;
    }

    // 9. Record the API usage event.
    const insertResult = await client.query(
      `INSERT INTO usage_events (
         tenant_id,
         subscription_id,
         usage_type,
         quantity,
         model_name
       )
       VALUES ($1, $2, 'API_CALL', 1, $3)
       RETURNING *`,
      [tenantId, subscriptionId, normalizedModelName]
    );

    const usageEvent = insertResult.rows[0];

    // 10. Store the original response.
    await client.query(
      `UPDATE idempotency_records
       SET status = 'COMPLETED',
           response_status = 201,
           response_body = $1::jsonb,
           updated_at = NOW()
       WHERE id = $2`,
      [
        JSON.stringify(usageEvent),
        idempotencyRecord.id,
      ]
    );

    // 11. Commit usage event and idempotency response together.
    await client.query("COMMIT");

    return usageEvent;

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;

  } finally {
    client.release();
  }
};

module.exports = {
  recordApiUsage,
};
