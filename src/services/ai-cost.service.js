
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

  // Reasoning tokens use the output-token rate.
  const billableOutputTokens = outputTokens + reasoningTokens;

  const rates = pricing.rates;

  // Calculate in micro-paise using BigInt to avoid floating-point errors.
  const costMicroPaise =
    BigInt(regularInputTokens) * BigInt(rates.input) +
    BigInt(cachedInputTokens) * BigInt(rates.cachedInput) +
    BigInt(billableOutputTokens) * BigInt(rates.output);

  // Round upward only when converting to whole paise.
  const costInPaise =
    (costMicroPaise + 999999n) / 1000000n;

  return {
    currency: pricing.currency,
    regularInputTokens,
    cachedInputTokens,
    outputTokens,
    reasoningTokens,
    quantity: inputTokens + outputTokens + reasoningTokens,

    // String representation preserves the exact integer.
    costMicroPaise: costMicroPaise.toString(),

    // Whole-paise amount for display or charging.
    costInPaise: Number(costInPaise),
  };
};

module.exports = { calculateAiCost };
