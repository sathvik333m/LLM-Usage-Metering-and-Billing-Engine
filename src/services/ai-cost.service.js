
const pricing = require("../config/ai-pricing");
const { validateAiUsage } = require("../utils/usage.validation");

const calculateAiCost = (usage) => {
  validateAiUsage(usage);

  const {
    inputTokens,
    cachedInputTokens,
    outputTokens,
    reasoningTokens,
  } = usage;

  const regularInputTokens = inputTokens - cachedInputTokens;
  const billableOutputTokens = outputTokens + reasoningTokens;
  const rates = pricing.rates;

  const costMicroPaise =
    BigInt(regularInputTokens) * BigInt(rates.input) +
    BigInt(cachedInputTokens) * BigInt(rates.cachedInput) +
    BigInt(billableOutputTokens) * BigInt(rates.output);

  const costInPaise = (costMicroPaise + 999999n) / 1000000n;

  return {
    currency: pricing.currency,
    regularInputTokens,
    cachedInputTokens,
    outputTokens,
    reasoningTokens,
    quantity: inputTokens + outputTokens + reasoningTokens,
    costMicroPaise: costMicroPaise.toString(),
    costInPaise: Number(costInPaise),
  };
};

module.exports = { calculateAiCost };
