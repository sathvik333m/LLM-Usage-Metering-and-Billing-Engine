
const pool = require("../config/database");

const recordApiUsage = async (tenantId, subscriptionId) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock the subscription row to serialize quota checks
    // for concurrent requests using this subscription.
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

    // Ensure the subscription is within its billing period.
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

    // Calculate API usage within the current billing period.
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

    const currentUsage = BigInt(usageResult.rows[0].total_usage);
    const usageLimit = BigInt(subscription.api_call_limit);

    // Reject requests when the quota has already been reached.
    if (currentUsage >= usageLimit) {
      const error = new Error("API usage quota exceeded.");
      error.code = "API_QUOTA_EXCEEDED";
      throw error;
    }

    // Record the API call.
    const insertResult = await client.query(
      `INSERT INTO usage_events (
         tenant_id,
         subscription_id,
         usage_type,
         quantity
       )
       VALUES ($1, $2, 'API_CALL', 1)
       RETURNING *`,
      [tenantId, subscriptionId]
    );

    await client.query("COMMIT");

    return insertResult.rows[0];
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
