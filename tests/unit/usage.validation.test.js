
const { validateAiUsage } = require("../../src/utils/usage.validation");

describe("AI Usage Validation", () => {
  const validUsage = {
    modelName: "gpt-4o",
    inputTokens: 1000,
    cachedInputTokens: 200,
    outputTokens: 300,
    reasoningTokens: 100,
  };

  test("accepts valid AI usage data", () => {
    expect(() => validateAiUsage(validUsage)).not.toThrow();
  });

  test("rejects an invalid model name", () => {
    expect(() =>
      validateAiUsage({
        ...validUsage,
        modelName: "",
      })
    ).toThrow("Invalid model name.");
  });

  test("rejects negative token counts", () => {
    expect(() =>
      validateAiUsage({
        ...validUsage,
        inputTokens: -1,
      })
    ).toThrow("inputTokens must be a non-negative safe integer.");
  });

  test("rejects fractional token counts", () => {
    expect(() =>
      validateAiUsage({
        ...validUsage,
        outputTokens: 10.5,
      })
    ).toThrow("outputTokens must be a non-negative safe integer.");
  });

  test("rejects cached tokens greater than input tokens", () => {
    expect(() =>
      validateAiUsage({
        ...validUsage,
        cachedInputTokens: 1200,
      })
    ).toThrow("Cached input tokens cannot exceed input tokens.");
  });

  test("rejects missing usage data", () => {
    expect(() => validateAiUsage()).toThrow();
  });

  test("rejects total token quantity exceeding safe integer limit", () => {
    expect(() =>
      validateAiUsage({
        modelName: "gpt-4o",
        inputTokens: Number.MAX_SAFE_INTEGER,
        cachedInputTokens: 0,
        outputTokens: 1,
        reasoningTokens: 0,
      })
    ).toThrow("Total token quantity exceeds the safe integer limit.");
  });

  test("accepts zero token counts", () => {
    expect(() =>
      validateAiUsage({
        modelName: "gpt-4o",
        inputTokens: 0,
        cachedInputTokens: 0,
        outputTokens: 0,
        reasoningTokens: 0,
      })
    ).not.toThrow();
  });
});
