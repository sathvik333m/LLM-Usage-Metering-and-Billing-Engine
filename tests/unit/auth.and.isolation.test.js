const request = require("supertest");
const jwt = require("jsonwebtoken");

process.env.RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || "rzp_test_dummy";
process.env.RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "dummy_secret";
process.env.NODE_ENV = "test";

jest.mock("../../src/config/database", () => {
  const mockPool = {
    query: jest.fn(),
    connect: jest.fn(),
    on: jest.fn(),
  };
  return mockPool;
});

const pool = require("../../src/config/database");
const app = require("../../src/app");
const { getJwtSecret } = require("../../src/middleware/auth.middleware");

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const USER_A = "33333333-3333-4333-8333-333333333333";
const SUB_A = "44444444-4444-4444-8444-444444444444";

const signToken = (overrides = {}) =>
  jwt.sign(
    {
      userId: USER_A,
      tenantId: TENANT_A,
      email: "owner@acme.test",
      role: "OWNER",
      ...overrides,
    },
    getJwtSecret(),
    { expiresIn: "1h" }
  );

describe("Authentication, Tenant Isolation & New Read Endpoints", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("rejects unauthenticated access to protected endpoints with 401", async () => {
    const endpoints = [
      { method: "get", path: "/api/v1/auth/me" },
      { method: "get", path: "/api/v1/subscriptions/current" },
      { method: "get", path: "/api/v1/usage/history" },
      { method: "get", path: "/api/v1/payments" },
      { method: "get", path: `/api/v1/reports/usage?tenantId=${TENANT_A}` },
    ];

    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.path);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    }
  });

  test("enforces tenant isolation (returns 403 when querying another tenant)", async () => {
    const token = signToken({ tenantId: TENANT_A });

    const reportRes = await request(app)
      .get(`/api/v1/reports/usage?tenantId=${TENANT_B}`)
      .set("Cookie", [`access_token=${token}`]);

    expect(reportRes.status).toBe(403);
    expect(reportRes.body.success).toBe(false);

    const usageRes = await request(app)
      .post("/api/v1/usage/api-calls")
      .set("Cookie", [`access_token=${token}`])
      .set("Idempotency-Key", "idem-cross-tenant-1")
      .send({ tenantId: TENANT_B, subscriptionId: SUB_A });

    expect(usageRes.status).toBe(403);
    expect(usageRes.body.success).toBe(false);

    const orderRes = await request(app)
      .post("/api/v1/payments/orders")
      .set("Cookie", [`access_token=${token}`])
      .send({ tenantId: TENANT_B, planCode: "PRO" });

    expect(orderRes.status).toBe(403);
    expect(orderRes.body.success).toBe(false);
  });

  test("GET /api/v1/plans returns public plan catalog", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        {
          id: "plan-free",
          code: "FREE",
          name: "Free",
          api_call_limit: "1000",
          ai_token_limit: "100000",
          price_paise: "0",
          billing_interval: "MONTHLY",
          created_at: "2026-01-01T00:00:00.000Z",
        },
        {
          id: "plan-pro",
          code: "PRO",
          name: "Pro",
          api_call_limit: "50000",
          ai_token_limit: "5000000",
          price_paise: "49900",
          billing_interval: "MONTHLY",
          created_at: "2026-01-01T00:00:00.000Z",
        },
      ],
    });

    const res = await request(app).get("/api/v1/plans");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[1].pricePaise).toBe(49900);
  });

  test("GET /api/v1/subscriptions/current returns tenant-scoped usage & limits", async () => {
    const token = signToken({ tenantId: TENANT_A });

    pool.query
      .mockResolvedValueOnce({
        rows: [
          {
            id: SUB_A,
            tenant_id: TENANT_A,
            plan_id: "plan-free",
            provider: "INTERNAL",
            status: "ACTIVE",
            current_period_start: "2026-12-01T00:00:00.000Z",
            current_period_end: "2027-01-01T00:00:00.000Z",
            created_at: "2026-12-01T00:00:00.000Z",
            plan_code: "FREE",
            plan_name: "Free",
            api_call_limit: "1000",
            ai_token_limit: "100000",
            price_paise: "0",
            billing_interval: "MONTHLY",
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            api_calls_used: "250",
            ai_tokens_used: "40000",
            cost_micro_paise: "15000000",
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .get("/api/v1/subscriptions/current")
      .set("Cookie", [`access_token=${token}`]);

    expect(res.status).toBe(200);
    expect(res.body.data.plan.code).toBe("FREE");
    expect(res.body.data.usage.apiCallsUsed).toBe(250);
    expect(res.body.data.usage.apiCallsRemaining).toBe(750);
    expect(res.body.data.usage.costInPaise).toBe(15);
    expect(res.body.data.hasPendingUpgrade).toBe(false);
  });

  test("GET /api/v1/payments returns paginated tenant-scoped payment history", async () => {
    const token = signToken({ tenantId: TENANT_A });

    pool.query
      .mockResolvedValueOnce({ rows: [{ total: 1 }] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: "pay-1",
            subscription_id: SUB_A,
            razorpay_order_id: "order_123",
            razorpay_payment_id: "pay_123",
            receipt: "pay-rec-1",
            amount_paise: "49900",
            currency: "INR",
            status: "CAPTURED",
            plan_code: "PRO",
            plan_name: "Pro",
            created_at: "2026-12-10T10:00:00.000Z",
          },
        ],
      });

    const res = await request(app)
      .get("/api/v1/payments?page=1&limit=10")
      .set("Cookie", [`access_token=${token}`]);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].amountPaise).toBe(49900);
    expect(res.body.data.pagination.total).toBe(1);
  });

  test("POST /api/v1/auth/register validates input and sets HttpOnly cookie on success", async () => {
    const badRes = await request(app).post("/api/v1/auth/register").send({
      tenantName: "Acme AI",
      fullName: "Ada Lovelace",
      email: "not-an-email",
      password: "short",
    });
    expect(badRes.status).toBe(400);

    const mockClient = {
      query: jest.fn(),
      release: jest.fn(),
    };
    pool.connect.mockResolvedValueOnce(mockClient);

    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // check existing email
      .mockResolvedValueOnce({
        rows: [
          {
            id: "plan-free",
            code: "FREE",
            name: "Free",
            api_call_limit: "1000",
            ai_token_limit: "100000",
            price_paise: "0",
            billing_interval: "MONTHLY",
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ id: TENANT_A, name: "Acme AI", created_at: "2026-12-17T00:00:00Z" }],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: SUB_A,
            tenant_id: TENANT_A,
            plan_id: "plan-free",
            provider: "INTERNAL",
            status: "ACTIVE",
            current_period_start: "2026-12-17T00:00:00Z",
            current_period_end: "2027-01-17T00:00:00Z",
            created_at: "2026-12-17T00:00:00Z",
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: USER_A,
            tenant_id: TENANT_A,
            email: "ada@acme.ai",
            full_name: "Ada Lovelace",
            role: "OWNER",
            created_at: "2026-12-17T00:00:00Z",
          },
        ],
      })
      .mockResolvedValueOnce({}); // COMMIT

    const okRes = await request(app).post("/api/v1/auth/register").send({
      tenantName: "Acme AI",
      fullName: "Ada Lovelace",
      email: "ada@acme.ai",
      password: "Password123!",
    });

    expect(okRes.status).toBe(201);
    expect(okRes.body.data.user.email).toBe("ada@acme.ai");
    expect(okRes.body.data.user.passwordHash).toBeUndefined();
    expect(okRes.headers["set-cookie"]).toBeDefined();
    expect(okRes.headers["set-cookie"][0]).toContain("HttpOnly");
  });
});
