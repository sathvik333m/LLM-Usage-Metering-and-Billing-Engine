# Build Log

## Phase 1 — Repository Audit
- Inspected all routes, controllers, services, 10 SQL migrations, `plans.sql`, `checkout.html`, and 5 existing Jest unit test suites.
- Identified missing authentication/tenant isolation, missing read endpoints (`/plans`, `/subscriptions/current`, `/usage/history`, `/payments`), open CORS, and missing SaaS frontend.

## Phase 2 — Database & Backend Enhancements
- Added migrations `011_users_and_auth.sql` and `012_usage_and_payment_query_indexes.sql`.
- Added `auth.middleware.js` (`HttpOnly` JWT cookie + `resolveAuthorizedTenantId`), `rate-limit.middleware.js`, and `error.middleware.js`.
- Added `/api/v1/auth/*`, `/api/v1/plans`, `/api/v1/subscriptions/current`, `/api/v1/usage/history`, and `GET /api/v1/payments`.
- Enforced tenant isolation on all existing metering, reporting, and payment endpoints.
- Added `tests/unit/auth.and.isolation.test.js` (6 tests).

## Phases 3–8 — Frontend SaaS Application (`frontend/`)
- Scaffolded React + Vite + Tailwind CSS v4 + React Router + Axios + Recharts + Lucide React + React Hook Form.
- Built Light/Dark `ThemeContext`, `AuthContext`, `ToastContext`, reusable UI primitives, and responsive `AppLayout`.
- Implemented Landing, Register, Login, Dashboard, Usage Analytics (with CSV export), Subscription & Billing (Razorpay Checkout), Payment History, and Settings pages.

## Phases 9–10 — Verification & Documentation
- Added Vitest + React Testing Library tests (`frontend/src/test/app.test.jsx`).
- Verified backend `npm test` (6 suites, 43 tests), frontend `npm test` (4 tests), and `npm run build`.
- Created `README.md`, `EVIDENCE.md`, and `BUILDLOG.md`.
