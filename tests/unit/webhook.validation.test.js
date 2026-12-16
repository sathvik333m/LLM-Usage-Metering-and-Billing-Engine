
const crypto = require("crypto");

const {
  verifyWebhookSignature,
} = require("../../src/utils/webhook.validation");

describe("Razorpay webhook signature validation", () => {
  const originalSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  const secret = "test_webhook_secret_123";
  const rawBody = Buffer.from(
    JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_test123",
          },
        },
      },
    })
  );

  const generateSignature = (body, webhookSecret) => {
    return crypto
      .createHmac("sha256", webhookSecret)
      .update(body)
      .digest("hex");
  };

  beforeEach(() => {
    process.env.RAZORPAY_WEBHOOK_SECRET = secret;
  });

  afterAll(() => {
    if (originalSecret === undefined) {
      delete process.env.RAZORPAY_WEBHOOK_SECRET;
    } else {
      process.env.RAZORPAY_WEBHOOK_SECRET = originalSecret;
    }
  });

  test("should accept a valid webhook signature", () => {
    const signature = generateSignature(rawBody, secret);

    expect(
      verifyWebhookSignature(rawBody, signature)
    ).toBe(true);
  });

  test("should reject an invalid webhook signature", () => {
    expect(
      verifyWebhookSignature(rawBody, "invalidsignature")
    ).toBe(false);
  });

  test("should reject a modified request body", () => {
    const signature = generateSignature(rawBody, secret);

    const modifiedBody = Buffer.from(
      JSON.stringify({ event: "payment.failed" })
    );

    expect(
      verifyWebhookSignature(modifiedBody, signature)
    ).toBe(false);
  });

  test("should reject a non-Buffer request body", () => {
    expect(
      verifyWebhookSignature("invalid body", "signature")
    ).toBe(false);
  });

  test("should reject a missing signature", () => {
    expect(
      verifyWebhookSignature(rawBody, "")
    ).toBe(false);
  });

  test("should throw when webhook secret is missing", () => {
    delete process.env.RAZORPAY_WEBHOOK_SECRET;

    expect(() =>
      verifyWebhookSignature(rawBody, generateSignature(rawBody, secret))
    ).toThrow("Razorpay webhook secret is not configured.");
  });
});
