
const pool = require("../config/database");
const { validateAiUsage } = require("../utils/usage.validation");
const { calculateAiCost } = require("./ai-cost.service");

const recordAiUsage = async (tenantId, subscriptionId, usage) => {
  validateAiUsage(usage);

  const cost = calculateAiCost(usage);

  const {
    modelName,
    inputTokens,
    cachedInputTokens,
    outputTokens,
    reasoningTokens,
  } = usage;

  const quantity = inputTokens + outputTokens + reasoningTokens;

  const result = await pool.query(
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
    VALUES ($1, $2, 'AI_TOKEN', $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING *`,
    [
      tenantId,
      subscriptionId,
      quantity,
      modelName.trim(),
      inputTokens,
      cachedInputTokens,
      outputTokens,
      reasoningTokens,
      cost.costMicroPaise,
      cost.currency,
    ]
  );

  return {
    usage: result.rows[0],
    cost,
  };
};

module.exports = {
  recordAiUsage,
};
