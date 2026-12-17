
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

module.exports = {
  getUsageReport,
};
