
const { calculateAiCost } = require("../../src/services/ai-cost.service");

describe("AI Cost Calculation", () => {
  test("calculates cost using regular input, cached input, and output rates", () => {
    const result = calculateAiCost({
      modelName: "gpt-4o",
      inputTokens: 10000,
      cachedInputTokens: 2000,
      outputTokens: 3000,
      reasoningTokens: 1000,
    });

    expect(result).toEqual({
      currency: "INR",
      regularInputTokens: 8000,
      cachedInputTokens: 2000,
      outputTokens: 3000,
      reasoningTokens: 1000,
      quantity: 14000,
      costMicroPaise: "245000000",
      costInPaise: 245,
    });
  });

  test("preserves fractional paise precision", () => {
  const result = calculateAiCost({
    modelName: "gpt-4o",
    inputTokens: 1,
    cachedInputTokens: 0,
    outputTokens: 0,
    reasoningTokens: 0,
  });

  expect(result.costMicroPaise).toBe("10000");
  expect(result.costInPaise).toBe(1);
});

  test("does not count cached input tokens twice", () => {
    const result = calculateAiCost({
      modelName: "gpt-4o",
      inputTokens: 1000,
      cachedInputTokens: 400,
      outputTokens: 0,
      reasoningTokens: 0,
    });

    expect(result.quantity).toBe(1000);
    expect(result.regularInputTokens).toBe(600);
  });

  test("prices reasoning tokens at the output rate", () => {
    const result = calculateAiCost({
      modelName: "gpt-4o",
      inputTokens: 0,
      cachedInputTokens: 0,
      outputTokens: 1000,
      reasoningTokens: 1000,
    });

    expect(result.costInPaise).toBe(80);
    expect(result.quantity).toBe(2000);
  });

  test("rounds fractional paise upward", () => {
    const result = calculateAiCost({
      modelName: "gpt-4o",
      inputTokens: 1,
      cachedInputTokens: 0,
      outputTokens: 0,
      reasoningTokens: 0,
    });

    expect(result.costInPaise).toBe(1);
  });

  test("returns zero cost for zero token usage", () => {
    const result = calculateAiCost({
      modelName: "gpt-4o",
      inputTokens: 0,
      cachedInputTokens: 0,
      outputTokens: 0,
      reasoningTokens: 0,
    });

    expect(result.costInPaise).toBe(0);
    expect(result.quantity).toBe(0);
  });

  test("rejects negative token counts", () => {
    expect(() =>
      calculateAiCost({
        modelName: "gpt-4o",
        inputTokens: -100,
        cachedInputTokens: 0,
        outputTokens: 50,
        reasoningTokens: 0,
      })
    ).toThrow("inputTokens must be a non-negative safe integer.");
  });

  test("rejects cached input greater than total input", () => {
    expect(() =>
      calculateAiCost({
        modelName: "gpt-4o",
        inputTokens: 100,
        cachedInputTokens: 200,
        outputTokens: 50,
        reasoningTokens: 0,
      })
    ).toThrow("Cached input tokens cannot exceed input tokens.");
  });

  test("rejects missing usage data", () => {
    expect(() => calculateAiCost()).toThrow();
  });
});
