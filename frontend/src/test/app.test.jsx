import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import * as services from "../api/services";

vi.mock("../api/services", () => ({
  authApi: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  },
  plansApi: {
    list: vi.fn(),
  },
  subscriptionsApi: {
    getCurrent: vi.fn(),
  },
  usageApi: {
    recordApiCall: vi.fn(),
    recordAiUsage: vi.fn(),
    getHistory: vi.fn(),
  },
  reportsApi: {
    getUsageReport: vi.fn(),
  },
  paymentsApi: {
    list: vi.fn(),
    createOrder: vi.fn(),
    verifyPayment: vi.fn(),
  },
}));

describe("LLM Tally Frontend", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.pushState({}, "", "/");
    services.authApi.me.mockRejectedValue(new Error("Unauthorized"));
    services.plansApi.list.mockResolvedValue([
      {
        id: "plan-free",
        code: "FREE",
        name: "Free",
        apiCallLimit: 1000,
        aiTokenLimit: 100000,
        pricePaise: 0,
        billingInterval: "MONTHLY",
      },
      {
        id: "plan-pro",
        code: "PRO",
        name: "Pro",
        apiCallLimit: 50000,
        aiTokenLimit: 5000000,
        pricePaise: 49900,
        billingInterval: "MONTHLY",
      },
    ]);
  });

  it("renders landing page with real plan comparison", async () => {
    render(<App />);
    expect(
      screen.getByText(/Meter every API call and AI token/i)
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("₹499.00")).toBeInTheDocument();
      expect(screen.getByText("50,000")).toBeInTheDocument();
    });
  });

  it("validates registration form inputs before submission", async () => {
    window.history.pushState({}, "", "/register");
    const user = userEvent.setup();
    render(<App />);

    const submitBtn = await screen.findByRole("button", { name: /Create Workspace/i });
    await user.click(submitBtn);

    expect(
      await screen.findByText(/Company or tenant name is required/i)
    ).toBeInTheDocument();
    expect(services.authApi.register).not.toHaveBeenCalled();
  });

  it("redirects unauthenticated user from /dashboard to /login", async () => {
    window.history.pushState({}, "", "/dashboard");
    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByText(/Sign in to your workspace/i)
      ).toBeInTheDocument();
    });
  });

  it("renders authenticated dashboard with real subscription & usage data", async () => {
    services.authApi.me.mockResolvedValue({
      user: {
        id: "u1",
        tenantId: "t1",
        email: "ada@acme.ai",
        fullName: "Ada Lovelace",
        role: "OWNER",
      },
      tenant: { id: "t1", name: "Acme AI" },
      subscription: { id: "s1", status: "ACTIVE" },
      plan: { code: "FREE", name: "Free" },
    });

    services.subscriptionsApi.getCurrent.mockResolvedValue({
      subscription: {
        id: "s1",
        status: "ACTIVE",
        currentPeriodStart: "2026-12-01T00:00:00.000Z",
        currentPeriodEnd: "2027-01-01T00:00:00.000Z",
      },
      plan: {
        code: "FREE",
        name: "Free",
        pricePaise: 0,
        apiCallLimit: 1000,
        aiTokenLimit: 100000,
      },
      usage: {
        apiCallsUsed: 120,
        apiCallsRemaining: 880,
        apiUsagePercent: 12,
        aiTokensUsed: 5000,
        aiTokensRemaining: 95000,
        aiTokenUsagePercent: 5,
        costInPaise: 250,
      },
    });

    services.reportsApi.getUsageReport.mockResolvedValue({
      summary: {},
      modelBreakdown: [],
      dailyUsage: [],
    });

    services.usageApi.getHistory.mockResolvedValue({
      items: [],
      pagination: { page: 1, totalPages: 1, total: 0 },
    });

    window.history.pushState({}, "", "/dashboard");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("120")).toBeInTheDocument();
      expect(screen.getByText("₹2.50")).toBeInTheDocument();
      expect(screen.getByText("880 remaining")).toBeInTheDocument();
    });
  });

  it("redirects authenticated user away from /login to /dashboard", async () => {
    services.authApi.me.mockResolvedValue({
      user: {
        id: "u1",
        tenantId: "t1",
        email: "ada@acme.ai",
        fullName: "Ada Lovelace",
        role: "OWNER",
      },
      tenant: { id: "t1", name: "Acme AI" },
      subscription: { id: "s1", status: "ACTIVE" },
      plan: { code: "FREE", name: "Free" },
    });

    services.subscriptionsApi.getCurrent.mockResolvedValue({
      subscription: {
        id: "s1",
        status: "ACTIVE",
        currentPeriodStart: "2026-12-01T00:00:00.000Z",
        currentPeriodEnd: "2027-01-01T00:00:00.000Z",
      },
      plan: {
        code: "FREE",
        name: "Free",
        pricePaise: 0,
        apiCallLimit: 1000,
        aiTokenLimit: 100000,
      },
      usage: {
        apiCallsUsed: 0,
        apiCallsRemaining: 1000,
        apiUsagePercent: 0,
        aiTokensUsed: 0,
        aiTokensRemaining: 100000,
        aiTokenUsagePercent: 0,
        costInPaise: 0,
      },
    });
    services.reportsApi.getUsageReport.mockResolvedValue({
      summary: {},
      modelBreakdown: [],
      dailyUsage: [],
    });
    services.usageApi.getHistory.mockResolvedValue({
      items: [],
      pagination: { page: 1, totalPages: 1, total: 0 },
    });

    window.history.pushState({}, "", "/login");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("Usage Overview")).toBeInTheDocument();
    });
  });
});
