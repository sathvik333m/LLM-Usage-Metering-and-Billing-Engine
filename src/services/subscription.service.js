const pool = require("../config/database");

const listPlans = async () => {
  const result = await pool.query(
    `SELECT
       id,
       code,
       name,
       api_call_limit,
       ai_token_limit,
       price_paise,
       billing_interval,
       created_at
     FROM plans
     ORDER BY price_paise ASC`
  );

  return result.rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    apiCallLimit: Number(row.api_call_limit),
    aiTokenLimit: Number(row.ai_token_limit),
    pricePaise: Number(row.price_paise),
    billingInterval: row.billing_interval,
    createdAt: row.created_at,
  }));
};

const getCurrentSubscriptionOverview = async (tenantId) => {
  const subResult = await pool.query(
    `SELECT
       s.id,
       s.tenant_id,
       s.plan_id,
       s.provider,
       s.status,
       s.current_period_start,
       s.current_period_end,
       s.created_at,
       p.code AS plan_code,
       p.name AS plan_name,
       p.api_call_limit,
       p.ai_token_limit,
       p.price_paise,
       p.billing_interval
     FROM subscriptions s
     JOIN plans p ON p.id = s.plan_id
     WHERE s.tenant_id = $1
     ORDER BY
       CASE s.status WHEN 'ACTIVE' THEN 0 WHEN 'PENDING' THEN 1 ELSE 2 END,
       s.created_at DESC
     LIMIT 1`,
    [tenantId]
  );

  if (subResult.rows.length === 0) {
    return null;
  }

  const row = subResult.rows[0];
  const apiCallLimit = Number(row.api_call_limit);
  const aiTokenLimit = Number(row.ai_token_limit);

  const usageResult = await pool.query(
    `SELECT
       COALESCE(SUM(quantity) FILTER (WHERE usage_type = 'API_CALL'), 0)::bigint AS api_calls_used,
       COALESCE(SUM(quantity) FILTER (WHERE usage_type = 'AI_TOKEN'), 0)::bigint AS ai_tokens_used,
       COALESCE(SUM(cost_micro_paise), 0)::bigint AS cost_micro_paise
     FROM usage_events
     WHERE tenant_id = $1
       AND subscription_id = $2
       AND created_at >= $3
       AND created_at < $4`,
    [tenantId, row.id, row.current_period_start, row.current_period_end]
  );

  const usageRow = usageResult.rows[0];
  const apiCallsUsed = Number(usageRow.api_calls_used);
  const aiTokensUsed = Number(usageRow.ai_tokens_used);
  const costMicroPaise = BigInt(usageRow.cost_micro_paise);
  const costInPaise = Number((costMicroPaise + 999999n) / 1000000n);

  const pendingResult = await pool.query(
    `SELECT id
     FROM subscriptions
     WHERE tenant_id = $1
       AND provider = 'RAZORPAY'
       AND status = 'PENDING'
     LIMIT 1`,
    [tenantId]
  );

  return {
    subscription: {
      id: row.id,
      tenantId: row.tenant_id,
      planId: row.plan_id,
      provider: row.provider,
      status: row.status,
      currentPeriodStart: row.current_period_start,
      currentPeriodEnd: row.current_period_end,
      createdAt: row.created_at,
    },
    plan: {
      id: row.plan_id,
      code: row.plan_code,
      name: row.plan_name,
      apiCallLimit,
      aiTokenLimit,
      pricePaise: Number(row.price_paise),
      billingInterval: row.billing_interval,
    },
    usage: {
      apiCallsUsed,
      apiCallsRemaining: Math.max(0, apiCallLimit - apiCallsUsed),
      apiUsagePercent: apiCallLimit > 0 ? Math.min(100, Math.round((apiCallsUsed / apiCallLimit) * 1000) / 10) : 0,
      aiTokensUsed,
      aiTokensRemaining: Math.max(0, aiTokenLimit - aiTokensUsed),
      aiTokenUsagePercent: aiTokenLimit > 0 ? Math.min(100, Math.round((aiTokensUsed / aiTokenLimit) * 1000) / 10) : 0,
      costMicroPaise: costMicroPaise.toString(),
      costInPaise,
      currency: "INR",
    },
    hasPendingUpgrade: pendingResult.rows.length > 0,
  };
};

module.exports = {
  listPlans,
  getCurrentSubscriptionOverview,
};
