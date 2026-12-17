# Verification Evidence

This document records the observed test, build, and database migration results for **LLM Tally (LLM Usage Metering & Billing Engine)**.

---

## 1. Database Migrations (`npm run migrate`)

Executed against local PostgreSQL (`usage_billing`):
- **Skipped (already applied):** `001_initial_schema.sql` through `010_job_execution_logs.sql`
- **Applied:**
  - `011_users_and_auth.sql` (`users` table, `idx_users_email_unique`, `idx_users_tenant`)
  - `012_usage_and_payment_query_indexes.sql` (`idx_usage_events_tenant_type_created`, `idx_payments_tenant_created_desc`)
- **Result:** `All migrations completed successfully.`

---

## 2. Backend Automated Tests (`npm test`)

- **Runner:** Jest + Supertest
- **Command:** `npm test`
- **Result:** **6 passed, 6 total suites | 43 passed, 43 total tests** (`2.909 s`)

| Test Suite | Scope | Status |
|---|---|---|
| `tests/unit/billing-period.job.test.js` | Advisory locks, Free renewals, Pro expirations, failure logging | PASS |
| `tests/unit/ai-cost.test.js` | BigInt micro-paise arithmetic, ceiling rounding, reasoning tokens | PASS |
| `tests/unit/webhook.service.test.js` | Lease acquisition, duplicate protection, stale lease recovery | PASS |
| `tests/unit/webhook.validation.test.js` | HMAC-SHA256 webhook signature verification | PASS |
| `tests/unit/usage.validation.test.js` | AI token payload validation & boundary checks | PASS |
| `tests/unit/auth.and.isolation.test.js` | `401` unauthenticated blocks, `403` cross-tenant isolation, `/plans`, `/subscriptions/current`, `/payments`, `/auth/register` `HttpOnly` cookie | PASS |

---

## 3. Frontend Automated Tests (`cd frontend; npm test`)

- **Runner:** Vitest + React Testing Library (`jsdom`)
- **Command:** `Set-Location frontend; npm test`
- **Result:** **1 passed, 1 total file | 5 passed, 5 total tests** (`4.85 s`)

| Test Case (`frontend/src/test/app.test.jsx`) | Status |
|---|---|
| Renders landing page with live plan comparison (`₹499.00`, `50,000`) | PASS |
| Validates registration form inputs before submission | PASS |
| Redirects unauthenticated user from `/dashboard` to `/login` | PASS |
| Renders authenticated dashboard with real subscription & usage data | PASS |
| Redirects authenticated user away from `/login` to `/dashboard` | PASS |

---

## 4. Frontend Production Build (`cd frontend; npm run build`)

- **Bundler:** Vite 7.3.8
- **Command:** `Set-Location frontend; npm run build`
- **Result:** Built cleanly in `5.73 s` (`2106 modules transformed`)
- **Output Artifacts (`frontend/dist/`):**
  - `dist/index.html` (`0.90 kB`)
  - `dist/assets/index-ZxUf6yxJ.css` (`46.08 kB`)
  - `dist/assets/index-zZSCf_61.js` (`879.04 kB`)

---

## 5. Security & Integrity Checklist

- [x] Existing migrations `001`–`010` preserved untouched; new schema changes added via `011` and `012`.
- [x] Existing 37 backend unit tests preserved and passing alongside 6 new auth/isolation tests.
- [x] Passwords hashed with `bcryptjs`; JWTs stored in `HttpOnly`, `SameSite=Lax` cookies.
- [x] Tenant-scoped endpoints enforce `req.user.tenantId` ownership (`403` on mismatch).
- [x] CORS restricted to `FRONTEND_URL` with `credentials: true`; rate limiting active on auth, payment, and API routes.
- [x] No Razorpay secrets exposed in `frontend/`; Pro activation requires server-side signature & Payment Fetch verification.
