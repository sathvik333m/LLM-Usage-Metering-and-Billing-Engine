
const pool = require("../config/database");

const getUsageReport = async (tenantId, from, to) => {
  const params = [tenantId, from, to];

  const dateFilter = `
    tenant_id = $1
    AND ($2::timestamptz IS NULL OR created_at >= $2)
    AND ($3::timestamptz IS NULL OR created_at < $3)
  `;

  // Overall usage and cost summary.
  const summaryQuery = `
    SELECT
      COUNT(*)::text AS total_records,

      COALESCE(
        SUM(quantity) FILTER (WHERE usage_type = 'API_CALL'),
        0
      )::text AS total_api_calls,

      COALESCE(
        SUM(quantity) FILTER (WHERE usage_type = 'AI_TOKEN'),
        0
      )::text AS total_ai_tokens,

      COALESCE(SUM(input_tokens), 0)::text AS input_tokens,
      COALESCE(SUM(cached_input_tokens), 0)::text AS cached_input_tokens,
      COALESCE(SUM(output_tokens), 0)::text AS output_tokens,
      COALESCE(SUM(reasoning_tokens), 0)::text AS reasoning_tokens,

      COALESCE(SUM(cost_micro_paise), 0)::text AS total_cost_micro_paise,

      COALESCE(
        ARRAY_AGG(DISTINCT currency),
        ARRAY[]::varchar[]
      ) AS currencies

    FROM usage_events
    WHERE ${dateFilter}
  `;

  // AI usage grouped by model.
  const modelQuery = `
    SELECT
      COALESCE(model_name, 'UNKNOWN') AS model_name,
      currency,

      COUNT(*)::text AS total_requests,
      COALESCE(SUM(quantity), 0)::text AS total_tokens,
      COALESCE(SUM(input_tokens), 0)::text AS input_tokens,
      COALESCE(SUM(cached_input_tokens), 0)::text AS cached_input_tokens,
      COALESCE(SUM(output_tokens), 0)::text AS output_tokens,
      COALESCE(SUM(reasoning_tokens), 0)::text AS reasoning_tokens,
      COALESCE(SUM(cost_micro_paise), 0)::text AS cost_micro_paise

    FROM usage_events
    WHERE ${dateFilter}
      AND usage_type = 'AI_TOKEN'

    GROUP BY model_name, currency
    ORDER BY SUM(quantity) DESC
  `;

  // Usage grouped by UTC calendar day.
  const dailyQuery = `
    SELECT
      TO_CHAR(
        DATE_TRUNC('day', created_at AT TIME ZONE 'UTC'),
        'YYYY-MM-DD'
      ) AS usage_date,

      usage_type,
      currency,

      COUNT(*)::text AS total_records,
      COALESCE(SUM(quantity), 0)::text AS total_quantity,
      COALESCE(SUM(cost_micro_paise), 0)::text AS cost_micro_paise

    FROM usage_events
    WHERE ${dateFilter}

    GROUP BY usage_date, usage_type, currency
    ORDER BY usage_date ASC, usage_type ASC
  `;

  const [summaryResult, modelResult, dailyResult] =
    await Promise.all([
      pool.query(summaryQuery, params),
      pool.query(modelQuery, params),
      pool.query(dailyQuery, params),
    ]);

  return {
    filters: {
      tenantId,
      from,
      to,
      timezone: "UTC",
      toIsExclusive: true,
    },

    summary: summaryResult.rows[0],

    modelBreakdown: modelResult.rows,

    dailyUsage: dailyResult.rows,
  };
};

const getUsageHistory = async (
  tenantId,
  { from = null, to = null, usageType = null, page = 1, limit = 20 } = {}
) => {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  const offset = (safePage - 1) * safeLimit;
  const normalizedType =
    usageType === "API_CALL" || usageType === "AI_TOKEN" ? usageType : null;

  const filterParams = [tenantId, from, to, normalizedType];
  const whereClause = `
    tenant_id = $1
    AND ($2::timestamptz IS NULL OR created_at >= $2)
    AND ($3::timestamptz IS NULL OR created_at < $3)
    AND ($4::varchar IS NULL OR usage_type = $4)
  `;

  const [countResult, rowsResult] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS total
       FROM usage_events
       WHERE ${whereClause}`,
      filterParams
    ),
    pool.query(
      `SELECT
         id,
         subscription_id,
         usage_type,
         quantity,
         model_name,
         input_tokens,
         cached_input_tokens,
         output_tokens,
         reasoning_tokens,
         cost_micro_paise::text AS cost_micro_paise,
         currency,
         created_at
       FROM usage_events
       WHERE ${whereClause}
       ORDER BY created_at DESC
       LIMIT $5 OFFSET $6`,
      [...filterParams, safeLimit, offset]
    ),
  ]);

  const total = countResult.rows[0].total;

  return {
    items: rowsResult.rows.map((row) => ({
      id: row.id,
      subscriptionId: row.subscription_id,
      usageType: row.usage_type,
      quantity: Number(row.quantity),
      modelName: row.model_name,
      inputTokens: Number(row.input_tokens),
      cachedInputTokens: Number(row.cached_input_tokens),
      outputTokens: Number(row.output_tokens),
      reasoningTokens: Number(row.reasoning_tokens),
      costMicroPaise: row.cost_micro_paise,
      currency: row.currency,
      createdAt: row.created_at,
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
};

module.exports = {
  getUsageReport,
  getUsageHistory,
};
