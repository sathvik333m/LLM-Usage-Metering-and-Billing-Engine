
jest.mock("../../src/config/database", () => ({
  connect: jest.fn(),
  query: jest.fn(),
}));

const pool = require("../../src/config/database");

const {
  processRazorpayWebhook,
} = require("../../src/services/webhook.service");

describe("Razorpay webhook service", () => {
  let client;

  const createPaymentEvent = (
    event = "payment.captured",
    amount = 49900,
    currency = "INR"
  ) => ({
    event,
    payload: {
      payment: {
        entity: {
          id: "pay_test123",
          order_id: "order_test123",
          amount,
          currency,
        },
      },
    },
  });

  const mockNewEvent = (webhookId = "webhook-001") => {
    client.query
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: webhookId }] }) // INSERT
      .mockResolvedValueOnce({ rows: [] }) // COMMIT
      .mockResolvedValueOnce({ rows: [] }); // BEGIN processing
  };

  const mockPaymentLookup = ({
    paymentId = "payment-001",
    paymentStatus = "CREATED",
    subscriptionStatus = "PENDING",
  } = {}) => {
    client.query
      .mockResolvedValueOnce({
        rows: [{ tenant_id: "tenant-001" }],
      }) // Tenant lookup
      .mockResolvedValueOnce({ rows: [] }) // Lock tenant
      .mockResolvedValueOnce({
        rows: [
          {
            id: paymentId,
            tenant_id: "tenant-001",
            subscription_id: "subscription-pro-001",
            razorpay_payment_id:
              paymentStatus === "CAPTURED" ? "pay_test123" : null,
            amount_paise: "49900",
            currency: "INR",
            payment_status: paymentStatus,
            subscription_status: subscriptionStatus,
          },
        ],
      }); // Lock payment and subscription
  };

  beforeEach(() => {
    jest.clearAllMocks();

    client = {
      query: jest.fn(),
      release: jest.fn(),
    };

    pool.connect.mockResolvedValue(client);
    pool.query.mockResolvedValue({ rows: [] });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("should detect duplicate webhook events", async () => {
    client.query
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // INSERT conflict
      .mockResolvedValueOnce({
        rows: [{ id: "webhook-existing", status: "PROCESSED" }],
      }) // Find existing event
      .mockResolvedValueOnce({ rows: [] }); // COMMIT

    const result = await processRazorpayWebhook(
      "event_duplicate_001",
      createPaymentEvent()
    );

    expect(result.duplicate).toBe(true);
    expect(result.eventId).toBe("event_duplicate_001");

    expect(client.query).toHaveBeenCalledTimes(4);
    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  test("should reject an invalid event ID", async () => {
    await expect(
      processRazorpayWebhook("", createPaymentEvent())
    ).rejects.toMatchObject({
      code: "INVALID_WEBHOOK_EVENT",
    });

    expect(pool.connect).not.toHaveBeenCalled();
  });

  test("should reject an invalid event payload", async () => {
    await expect(
      processRazorpayWebhook("event_001", null)
    ).rejects.toMatchObject({
      code: "INVALID_WEBHOOK_EVENT",
    });

    expect(pool.connect).not.toHaveBeenCalled();
  });

  test("should release database client when processing fails", async () => {
    client.query.mockRejectedValueOnce(
      new Error("Database unavailable")
    );

    await expect(
      processRazorpayWebhook(
        "event_002",
        createPaymentEvent()
      )
    ).rejects.toThrow("Database unavailable");

    expect(client.release).toHaveBeenCalledTimes(1);
  });

  test("should activate Pro subscription after successful payment capture", async () => {
    mockNewEvent();
    mockPaymentLookup();

    client.query
      .mockResolvedValueOnce({ rows: [] }) // Cancel Free subscription
      .mockResolvedValueOnce({ rows: [] }) // Activate Pro subscription
      .mockResolvedValueOnce({ rows: [] }) // Capture payment
      .mockResolvedValueOnce({ rows: [] }) // Mark event processed
      .mockResolvedValueOnce({ rows: [] }); // COMMIT

    const result = await processRazorpayWebhook(
      "event_capture_001",
      createPaymentEvent()
    );

    expect(result.duplicate).toBe(false);
    expect(result.eventType).toBe("payment.captured");

    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE payments"),
      ["pay_test123", "payment-001"]
    );

    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  test("should mark payment failed and cancel pending Pro subscription", async () => {
    mockNewEvent();
    mockPaymentLookup();

    client.query
      .mockResolvedValueOnce({ rows: [] }) // Mark payment FAILED
      .mockResolvedValueOnce({ rows: [] }) // Cancel Pro subscription
      .mockResolvedValueOnce({ rows: [] }) // Mark event processed
      .mockResolvedValueOnce({ rows: [] }); // COMMIT

    const result = await processRazorpayWebhook(
      "event_failed_001",
      createPaymentEvent("payment.failed")
    );

    expect(result.eventType).toBe("payment.failed");

    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE payments"),
      ["pay_test123", "payment-001"]
    );

    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  test("should never downgrade an already captured payment", async () => {
    mockNewEvent();

    mockPaymentLookup({
      paymentStatus: "CAPTURED",
      subscriptionStatus: "ACTIVE",
    });

    client.query
      .mockResolvedValueOnce({ rows: [] }) // Mark event processed
      .mockResolvedValueOnce({ rows: [] }); // COMMIT

    const result = await processRazorpayWebhook(
      "event_failed_after_capture",
      createPaymentEvent("payment.failed")
    );

    expect(result.duplicate).toBe(false);

    const actualPaymentUpdates = client.query.mock.calls.filter(
      ([query]) =>
        typeof query === "string" &&
        /^\s*UPDATE\s+payments/i.test(query)
    );

    const actualSubscriptionUpdates = client.query.mock.calls.filter(
      ([query]) =>
        typeof query === "string" &&
        /^\s*UPDATE\s+subscriptions/i.test(query)
    );

    expect(actualPaymentUpdates).toHaveLength(0);
    expect(actualSubscriptionUpdates).toHaveLength(0);

    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
  });

  test("should reject payment amount mismatch and preserve failed event", async () => {
    mockNewEvent();
    mockPaymentLookup();

    client.query.mockResolvedValueOnce({ rows: [] }); // ROLLBACK

    await expect(
      processRazorpayWebhook(
        "event_amount_mismatch",
        createPaymentEvent("payment.captured", 10000, "INR")
      )
    ).rejects.toMatchObject({
      code: "PAYMENT_DETAILS_MISMATCH",
    });

    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE webhook_events"),
      [
        "Webhook payment amount or currency mismatch.",
        "webhook-001",
      ]
    );

    expect(client.release).toHaveBeenCalledTimes(1);
  });

  test("should reject payment currency mismatch and preserve failed event", async () => {
    mockNewEvent();
    mockPaymentLookup();

    client.query.mockResolvedValueOnce({ rows: [] }); // ROLLBACK

    await expect(
      processRazorpayWebhook(
        "event_currency_mismatch",
        createPaymentEvent("payment.captured", 49900, "USD")
      )
    ).rejects.toMatchObject({
      code: "PAYMENT_DETAILS_MISMATCH",
    });

    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE webhook_events"),
      [
        "Webhook payment amount or currency mismatch.",
        "webhook-001",
      ]
    );

    expect(client.release).toHaveBeenCalledTimes(1);
  });

  test("retries a previously failed webhook event", async () => {
  client.query
    // Phase 1: claim the existing failed event.
    .mockResolvedValueOnce({ rows: [] }) // BEGIN
    .mockResolvedValueOnce({ rows: [] }) // INSERT conflict
    .mockResolvedValueOnce({
      rows: [{ id: 10, status: "FAILED" }],
    }) // SELECT existing event
    .mockResolvedValueOnce({ rows: [] }) // UPDATE to PROCESSING
    .mockResolvedValueOnce({ rows: [] }) // COMMIT

    // Phase 2: process the retried event.
    .mockResolvedValueOnce({ rows: [] }) // BEGIN
    .mockResolvedValueOnce({ rows: [] }) // Mark PROCESSED
    .mockResolvedValueOnce({ rows: [] }); // COMMIT

  const result = await processRazorpayWebhook(
    "retry-event-001",
    { event: "payment.authorized" }
  );

  expect(result).toEqual(
    expect.objectContaining({
      duplicate: false,
    })
  );

  expect(client.query).toHaveBeenCalledWith(
    expect.stringMatching(/UPDATE\s+webhook_events/i),
    expect.any(Array)
  );

  expect(client.query).toHaveBeenCalledWith(
    expect.stringMatching(/UPDATE\s+webhook_events/i),
    expect.any(Array)
  );

  expect(client.release).toHaveBeenCalled();
});
});
