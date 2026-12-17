# Build Log

Chronological engineering log of enhancements, fixes, and verification steps for **LLM Tally (LLM Usage Metering & Billing Engine)**.

---

## Phase 1 — Repository Audit & Architecture Assessment
- Audited `package.json`, `src/app.js`, `src/server.js`, all routes, controllers, services, 10 SQL migrations (`001`–`010`), `plans.sql`, `public/checkout.html`, `docs/ARCHITECTURE.md`, and 5 Jest unit test suites (`37/37` passing).
- Identified key gaps:
  - Lack of user authentication and tenant-scoped authorization (IDOR risk on `tenantId` query/body params).
  - Open CORS (`cors()`) and missing rate limiting / centralized error handling.
  - Missing read endpoints (`/plans`, `/subscriptions/current`, `/usage/history`, `GET /payments`).
  - Missing full-stack SaaS frontend.

## Phase 2 — Database & Backend Security Enhancements
- Added **Migration 011** (`011_users_and_auth.sql`) for `users` with UUIDs, `tenant_id` FK, role constraints, and case-insensitive unique email index.
- Added **Migration 012** (`012_usage_and_payment_query_indexes.sql`) for paginated usage and payment history queries.
- Created `src/middleware/auth.middleware.js` (`requireAuth`, `resolveAuthorizedTenantId`), `src/middleware/rate-limit.middleware.js`, and `src/middleware/error.middleware.js`.
- Added `src/routes/auth.routes.js`, `src/routes/plan.routes.js`, `src/routes/subscription.routes.js`, `GET /api/v1/usage/history`, and `GET /api/v1/payments`.
- Hardened existing metering, reporting, and payment verification controllers/services to enforce `req.user.tenantId`.
- Added `tests/unit/auth.and.isolation.test.js` (6 Supertest + Jest tests).

## Phases 3–6 — React + Vite + Tailwind SaaS Frontend
- Scaffolded `frontend/` with React 19, Vite 7, Tailwind CSS v4, React Router v7, Axios, Recharts, Lucide React, and React Hook Form.
- Built centralized Axios client (`frontend/src/api/client.js`) with `withCredentials: true` and normalized HTTP error handling.
- Implemented `ThemeContext`, `AuthContext`, `ToastContext`, reusable UI primitives (`Primitives.jsx`), and responsive `AppLayout`.
- Built all pages: `LandingPage`, `RegisterPage`, `LoginPage`, `DashboardPage` (4 Recharts visualizations + recent activity), `AnalyticsPage` (UTC filters + CSV export), `BillingPage` (Razorpay Checkout + server verification), `PaymentsPage`, and `SettingsPage`.

## Visual Polish, Theme Unification & Custom Artwork
- Applied **Deep Black + Warm Red** (`#090909` / `#171414` / `#C87575` / `#F5F0F0`) in dark mode and harmonized light mode to **Warm Paper + Terracotta Red** (`#FAF7F6` / `#FFFFFF` / `#A84B4B` / `#181313`).
- Unified brand mark across all pages using `frontend/public/favicon.svg`.
- Generated bespoke 3D editorial artwork (`frontend/public/images/auth-visual.jpg` and `hero-visual.jpg`) and redesigned `LoginPage` and `RegisterPage` into split-screen layouts and `LandingPage` into a 2-column hero.

## Feature Enhancements & Bug Fixes
- **Multi-Provider Metering Modal (`RecordAiUsageModal.jsx`):** Added provider/model selection (OpenAI, Anthropic, Google, DeepSeek, Meta, Mistral, xAI, and custom) with customizable token counts.
- **Optional `modelName` on API Calls:** Updated `POST /api/v1/usage/api-calls` (`usage.controller.js`, `usage.service.js`) and frontend modal so API calls can optionally tag a provider model while preserving backward-compatible `request_hash` behavior.
- **Session & Auth Routing Fixes:**
  - Created `PublicOnlyRoute.jsx` so authenticated users visiting `/login` or `/register` redirect to `/dashboard`.
  - Fixed React `StrictMode` `AbortError` race in `AuthContext.jsx` so cancelled `/auth/me` calls do not prematurely clear loading/session state.
  - Added a `401` `auth:unauthorized` interceptor in `client.js` to clear expired sessions immediately.

## Final Verification
- Ran `npm run migrate` (applied `011` and `012` cleanly).
- Ran `npm test` (6/6 suites, 43/43 tests passed).
- Ran `cd frontend; npm test; npm run build` (5/5 tests passed, Vite production build succeeded).
