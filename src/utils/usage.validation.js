const validateAiUsage = ({
  modelName,
  inputTokens,
  cachedInputTokens,
  outputTokens,
  reasoningTokens,
} = {}) => {
  if (
    typeof modelName !== "string" ||
    !modelName.trim() ||
    modelName.length > 100
  ) {
    throw new Error("Invalid model name.");
  }

  const tokenValues = {
    inputTokens,
    cachedInputTokens,
    outputTokens,
    reasoningTokens,
  };

  for (const [key, value] of Object.entries(tokenValues)) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error(`${key} must be a non-negative safe integer.`);
    }
  }

  if (cachedInputTokens > inputTokens) {
    throw new Error("Cached input tokens cannot exceed input tokens.");
  }

  const totalTokens = inputTokens + outputTokens + reasoningTokens;

  if (!Number.isSafeInteger(totalTokens)) {
    throw new Error("Total token quantity exceeds the safe integer limit.");
  }
};

module.exports = { validateAiUsage };