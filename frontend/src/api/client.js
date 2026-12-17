import axios from "axios";

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  withCredentials: true,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

const AUTH_EXEMPT_PATHS = ["/auth/login", "/auth/register", "/auth/me", "/auth/logout"];

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const requestUrl = error.config?.url || "";
      const isExempt = AUTH_EXEMPT_PATHS.some((p) => requestUrl.includes(p));
      if (!isExempt && typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("auth:unauthorized"));
      }
    }
    return Promise.reject(error);
  }
);

export const normalizeApiError = (error) => {
  if (axios.isCancel(error)) {
    return { status: 0, message: "Request cancelled.", cancelled: true };
  }

  if (!error.response) {
    return {
      status: 0,
      message: "Unable to reach the server. Please check your connection.",
      cancelled: false,
    };
  }

  const { status, data } = error.response;
  const fallbackMessages = {
    401: "Your session has expired. Please sign in again.",
    402: "Subscription inactive or payment required.",
    403: "You do not have permission to access this resource.",
    404: "Requested resource was not found.",
    409: "Conflict detected with an existing record or idempotency key.",
    429: "Rate limit or usage quota exceeded.",
    500: "An unexpected server error occurred. Please try again.",
  };

  return {
    status,
    message: data?.message || fallbackMessages[status] || "Request failed.",
    cancelled: false,
  };
};

export default apiClient;
