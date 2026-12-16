
jest.mock("../../src/config/database", () => ({
  connect: jest.fn(),
}));

const pool = require("../../src/config/database");

const {
  processRazorpayWebhook,
} = require("../../src/services/webhook.service");

describe("Razorpay webhook service", () => {
  let client;

  beforeEach(() => {
    jest.clearAllMocks();

    client = {
      query: jest.fn(),
      release: jest.fn(),
    };

    pool.connect.mockResolvedValue(client);
  });

  test("should detect duplicate webhook events", async () => {
    client.query
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // INSERT conflict
      .mockResolvedValueOnce({ rows: [] }); // COMMIT

    const result = await processRazorpayWebhook(
      "event_duplicate_001",
      {
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_test123",
              order_id: "order_test123",
              amount: 49900,
              currency: "INR",
            },
          },
        },
      }
    );

    expect(result.duplicate).toBe(true);
    expect(result.eventId).toBe("event_duplicate_001");

    expect(client.query).toHaveBeenCalledTimes(3);
    expect(client.query).toHaveBeenNthCalledWith(
      3,
      "COMMIT"
    );

    expect(client.release).toHaveBeenCalledTimes(1);
  });

  test("should reject an invalid event ID", async () => {
    await expect(
      processRazorpayWebhook("", {
        event: "payment.captured",
      })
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
      processRazorpayWebhook("event_002", {
        event: "payment.captured",
      })
    ).rejects.toThrow("Database unavailable");

    expect(client.release).toHaveBeenCalledTimes(1);
  });
});
