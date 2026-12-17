# LLM Tally — Multi-Tenant LLM Usage Metering & Billing Engine

A full-stack, multi-tenant **LLM Usage Metering & Billing Engine** built with **Node.js, Express 5, PostgreSQL, Razorpay Test Mode, React 19, Vite, and Tailwind CSS**.

Designed with ledger-grade financial precision, row-locked quota enforcement, SHA-256 idempotency protection, and a unified **Warm Paper / Deep Black + Warm Red** SaaS interface.

---

## Architecture Overview

```text
  React + Vite SaaS Frontend (frontend/)
        │  HttpOnly JWT Cookie (withCredentials)
        ▼
  Express 5 API (src/app.js)
   ├── Security: Helmet (CSP), Restricted CORS, Rate Limiting, Cookie Auth
   ├── Metering: Idempotency (SHA-256) + Row-Locked Quota Enforcement
   ├── Costing:  BigInt Micro-Paise Arithmetic (INR)
   ├── Billing:  Razorpay Orders + HMAC Signature & Fetch Verification
   ├── Webhooks: 5-Minute Processing Lease & Replay Protection
   └── Jobs:     Hourly Advisory-Locked Billing Maintenance
        │
        ▼
  PostgreSQL (12 Versioned Migrations + Seeded Plans)
```

---

## Key Features

### Usage Metering & Costing
- **API Call & AI Token Metering:** Tracks API calls (with optional `modelName` tagging) and AI token breakdowns (`inputTokens`, `cachedInputTokens`, `outputTokens`, `reasoningTokens`).
- **Multi-Provider Support:** Built-in model presets for OpenAI, Anthropic, Google Gemini, DeepSeek, Meta Llama, Mistral, xAI Grok, and custom model identifiers.
- **Integer Monetary Arithmetic:** Computes AI token costs in micro-paise using `BigInt` (`src/services/ai-cost.service.js`) and rounds up to integer INR paise—eliminating floating-point drift.
- **Idempotency & Concurrency:** `Idempotency-Key` headers are persisted with SHA-256 `request_hash` conflict detection (`409 Conflict`) and PostgreSQL `FOR UPDATE` row locks.

### Authentication & Multi-Tenant Isolation
- **Cookie-Based JWT Auth:** Passwords hashed with `bcryptjs` (12 salt rounds); JWTs issued in `HttpOnly`, `SameSite=Lax` cookies (`access_token`).
- **Strict Tenant Isolation:** `resolveAuthorizedTenantId` enforces `req.user.tenantId` across all metering, reporting, and payment endpoints, returning `403 Forbidden` on cross-tenant access attempts.
- **Session & Route Guards:** `ProtectedRoute`, `PublicOnlyRoute`, `StrictMode`-safe `AuthContext`, and automatic `401` session-expiry synchronization.

### Subscriptions, Razorpay Billing & Background Jobs
- **Plans (`src/database/seeds/plans.sql`):**
  - **Free (`FREE`):** `1,000` API calls/month, `100,000` AI tokens/month (`₹0.00`)
  - **Pro (`PRO`):** `50,000` API calls/month, `5,000,000` AI tokens/month (`₹499.00/month`)
- **Razorpay Test Mode Integration:** Server-side order creation (`POST /api/v1/payments/orders`), Razorpay Checkout modal, HMAC signature + `razorpay.payments.fetch` verification, and lease-based webhook processing (`POST /api/v1/webhooks/razorpay`).
- **Advisory-Locked Maintenance Job:** Hourly scheduler (`src/jobs/billing-period.job.js`) uses `pg_try_advisory_xact_lock` to renew expired Free plans, expire unpaid Pro plans, and log executions to `job_executions`.

### SaaS Frontend (`frontend/`)
- **Landing Page (`/`):** 2-column hero with custom 3D artwork, workflow overview, live `GET /plans` comparison, and technical highlights.
- **Split-Screen Auth (`/login`, `/register`):** Form validation via React Hook Form paired with custom architectural artwork.
- **Usage Overview (`/dashboard`):** Live quota progress bars, INR period cost, 4 Recharts visualizations (Daily API Usage, Daily AI Tokens, Cost Trend, Model-wise Cost Breakdown), recent activity feed, and interactive `+1 API Call` / `+ Meter AI` modals.
- **Usage Analytics (`/analytics`):** UTC date-range filters (`toIsExclusive`), token breakdown cards, model consumption table, paginated event history, and CSV export.
- **Subscription & Billing (`/billing`):** Current plan overview, Free vs. Pro comparison, and Razorpay Checkout flow.
- **Payment History (`/payments`):** Paginated, tenant-scoped Razorpay transaction log.
- **Settings (`/settings`):** Workspace/account/subscription details and persistent Light/Dark theme toggle.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Backend** | Node.js, Express 5 (CommonJS), `pg`, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `express-rate-limit`, `helmet`, `cors`, `razorpay` |
| **Database** | PostgreSQL (Docker Compose), 12 sequential SQL migrations |
| **Frontend** | React 19, Vite 7, Tailwind CSS v4, React Router v7, Axios, Recharts, Lucide React, React Hook Form |
| **Testing** | Jest + Supertest (Backend), Vitest + React Testing Library + jsdom (Frontend) |

---

## Local Setup

### 1. Start PostgreSQL
```bash
docker compose up -d
```

### 2. Configure & Start Backend
```bash
cp .env.example .env
# Update DB_PASSWORD, JWT_SECRET, FRONTEND_URL, and Razorpay Test Mode keys in .env
npm install
npm run migrate
npm run seed
npm run dev
```
Backend runs at `http://localhost:5000`.

### 3. Configure & Start Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Frontend runs at `http://localhost:5173` (with `/api` proxied to `http://localhost:5000`).

---

## Environment Variables

### Backend (`.env`)
| Variable | Description | Example |
|---|---|---|
| `PORT` | Express server port | `5000` |
| `NODE_ENV` | Runtime environment | `development` |
| `FRONTEND_URL` | Allowed CORS origin(s) | `http://localhost:5173` |
| `JWT_SECRET` | Secret for signing auth JWTs | `long_random_secret` |
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_PORT` | PostgreSQL port | `5432` |
| `DB_NAME` | Database name | `usage_billing` |
| `DB_USER` | Database user | `postgres` |
| `DB_PASSWORD` | Database password | `postgres_dev_password` |
| `RAZORPAY_KEY_ID` | Razorpay Test Key ID | `rzp_test_...` |
| `RAZORPAY_KEY_SECRET` | Razorpay Test Key Secret | `...` |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay Webhook Secret | `...` |

### Frontend (`frontend/.env`)
| Variable | Description | Example |
|---|---|---|
| `VITE_API_BASE_URL` | Backend API base URL | `http://localhost:5000/api/v1` |

---

## API Reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | Register tenant, Free subscription, and owner user |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user and set `HttpOnly` cookie |
| `POST` | `/api/v1/auth/logout` | Public | Clear auth cookie |
| `GET` | `/api/v1/auth/me` | Required | Fetch current user, tenant, subscription, and plan |
| `GET` | `/api/v1/plans` | Public | List available subscription plans |
| `GET` | `/api/v1/subscriptions/current` | Required | Current subscription, limits, and period usage |
| `POST` | `/api/v1/usage/api-calls` | Required | Record metered API call (`Idempotency-Key`, optional `modelName`) |
| `POST` | `/api/v1/ai-usage` | Required | Record AI token usage & INR cost (`Idempotency-Key`) |
| `GET` | `/api/v1/usage/history` | Required | Paginated usage event history |
| `GET` | `/api/v1/reports/usage` | Required | Aggregated usage summary, daily & model breakdown |
| `GET` | `/api/v1/payments` | Required | Paginated tenant-scoped payment history |
| `POST` | `/api/v1/payments/orders` | Required | Create Razorpay order for Pro upgrade |
| `POST` | `/api/v1/payments/verify` | Required | Verify Razorpay signature & activate Pro |
| `POST` | `/api/v1/webhooks/razorpay` | Signature | Process Razorpay webhooks with 5-min lease |
| `GET` | `/health` | Public | API health check |

---

## Running Tests & Production Build

```bash
# Backend unit & integration tests (Jest + Supertest)
npm test

# Frontend tests (Vitest + React Testing Library)
cd frontend
npm test

# Frontend production build
npm run build
```

---

## Additional Documentation

- [ARCHITECTURE.md](file:///a:/Backend_practice/LLM-Usage-Metering-and-Billing-Engine/docs/ARCHITECTURE.md)
- [API_SPECIFICATION.md](file:///a:/Backend_practice/LLM-Usage-Metering-and-Billing-Engine/docs/API_SPECIFICATION.md)
- [DATABASE_DESIGN.md](file:///a:/Backend_practice/LLM-Usage-Metering-and-Billing-Engine/docs/DATABASE_DESIGN.md)
- [EVIDENCE.md](file:///a:/Backend_practice/LLM-Usage-Metering-and-Billing-Engine/EVIDENCE.md)
- [BUILDLOG.md](file:///a:/Backend_practice/LLM-Usage-Metering-and-Billing-Engine/BUILDLOG.md)
