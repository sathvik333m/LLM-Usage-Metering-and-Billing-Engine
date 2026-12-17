# LLM Tally — Usage Metering & Billing Engine

A full-stack, multi-tenant **LLM Usage Metering & Billing Engine** built with **Node.js, Express 5, PostgreSQL, Razorpay Test Mode, React, Vite, and Tailwind CSS**.

---

## Key Features

- **Multi-Tenant Authentication & Isolation:** `HttpOnly` cookie-based JWT authentication (`bcryptjs` password hashing), rate-limited auth endpoints, and strict tenant-scoped authorization (`req.user.tenantId`) across all metering, reporting, and payment APIs.
- **Idempotent Usage Metering:** Records API calls and simulated AI token usage (`input`, `cachedInput`, `output`, `reasoning`) with SHA-256 `Idempotency-Key` deduplication and PostgreSQL row-level locking (`FOR UPDATE`).
- **Integer Monetary Arithmetic:** AI token costs are computed in micro-paise using `BigInt` and rounded up to integer INR paise—eliminating floating-point drift.
- **Subscription & Razorpay Billing:** Free (`1,000` API calls, `100,000` AI tokens/mo) and Pro (`50,000` API calls, `5,000,000` AI tokens/mo, `₹499/mo`) plans with Razorpay order creation, server-side signature + Payment Fetch verification, and lease-based webhook processing.
- **Background Billing Maintenance:** Hourly advisory-locked job (`pg_try_advisory_xact_lock`) for Free plan renewals, unpaid Pro expirations, and execution logging.
- **SaaS Frontend (`frontend/`):** Landing page, workspace registration/login, real-time Usage Overview dashboard with 4 Recharts visualizations, UTC-filtered Usage Analytics with CSV export, Razorpay Checkout integration, Payment History, and Settings with Light/Dark themes.

---

## Setup & Running Locally

### 1. Database (PostgreSQL via Docker)

```bash
docker compose up -d
```

### 2. Backend Setup

```bash
cp .env.example .env
# Fill in DB_PASSWORD, JWT_SECRET, FRONTEND_URL, and Razorpay Test Mode keys
npm install
npm run migrate
npm run seed
npm run dev
```

Backend runs on `http://localhost:5000`.

### 3. Frontend Setup

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Frontend runs on `http://localhost:5173` (proxying `/api` to `http://localhost:5000`).

---

## Running Tests & Production Build

### Backend (Jest + Supertest)

```bash
npm test
```

### Frontend (Vitest + React Testing Library + Vite Build)

```bash
cd frontend
npm test
npm run build
```

---

## API Overview

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | Register tenant, Free subscription, and owner user |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user and set `HttpOnly` cookie |
| `POST` | `/api/v1/auth/logout` | Public | Clear auth cookie |
| `GET` | `/api/v1/auth/me` | Required | Current user, tenant, subscription, and plan |
| `GET` | `/api/v1/plans` | Public | List available subscription plans |
| `GET` | `/api/v1/subscriptions/current` | Required | Current subscription, limits, and period usage |
| `POST` | `/api/v1/usage/api-calls` | Required | Record metered API call (`Idempotency-Key` header) |
| `POST` | `/api/v1/ai-usage` | Required | Record AI token usage & cost (`Idempotency-Key` header) |
| `GET` | `/api/v1/usage/history` | Required | Paginated usage event history |
| `GET` | `/api/v1/reports/usage` | Required | Aggregated usage summary, daily & model breakdown |
| `GET` | `/api/v1/payments` | Required | Paginated tenant-scoped payment history |
| `POST` | `/api/v1/payments/orders` | Required | Create Razorpay order for Pro upgrade |
| `POST` | `/api/v1/payments/verify` | Required | Verify Razorpay signature & activate Pro |
| `POST` | `/api/v1/webhooks/razorpay` | Signature | Process Razorpay webhooks with 5-min lease |
| `GET` | `/health` | Public | API health check |
