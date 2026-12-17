import apiClient from "./client";

export const authApi = {
  register: (payload) => apiClient.post("/auth/register", payload).then((r) => r.data.data),
  login: (payload) => apiClient.post("/auth/login", payload).then((r) => r.data.data),
  logout: () => apiClient.post("/auth/logout").then((r) => r.data),
  me: (signal) => apiClient.get("/auth/me", { signal }).then((r) => r.data.data),
};

export const plansApi = {
  list: (signal) => apiClient.get("/plans", { signal }).then((r) => r.data.data),
};

export const subscriptionsApi = {
  getCurrent: (signal) =>
    apiClient.get("/subscriptions/current", { signal }).then((r) => r.data.data),
};

export const usageApi = {
  recordApiCall: ({ subscriptionId, idempotencyKey, modelName }) =>
    apiClient
      .post(
        "/usage/api-calls",
        modelName ? { subscriptionId, modelName } : { subscriptionId },
        { headers: { "Idempotency-Key": idempotencyKey } }
      )
      .then((r) => r.data.data),
  recordAiUsage: ({ subscriptionId, usage, idempotencyKey }) =>
    apiClient
      .post(
        "/ai-usage",
        { subscriptionId, usage },
        { headers: { "Idempotency-Key": idempotencyKey } }
      )
      .then((r) => r.data.data),
  getHistory: (params, signal) =>
    apiClient.get("/usage/history", { params, signal }).then((r) => r.data.data),
};

export const reportsApi = {
  getUsageReport: (params, signal) =>
    apiClient.get("/reports/usage", { params, signal }).then((r) => r.data.data),
};

export const paymentsApi = {
  list: (params, signal) =>
    apiClient.get("/payments", { params, signal }).then((r) => r.data.data),
  createOrder: (planCode) =>
    apiClient.post("/payments/orders", { planCode }).then((r) => r.data.data),
  verifyPayment: (payload) =>
    apiClient.post("/payments/verify", payload).then((r) => r.data.data),
};
