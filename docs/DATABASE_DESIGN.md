# Database Design – Usage Metering and Billing Engine

## 1. Overview

This document describes the PostgreSQL database architecture for the Usage Metering and Billing Engine.

The database supports multi-tenant SaaS applications with subscription management, API usage tracking, LLM token metering, quota enforcement, payment processing, and webhook event handling.

### Database Technology
- PostgreSQL
- UUID primary keys
- TIMESTAMPTZ for timestamps
- BIGINT for usage quantities and monetary values

## 2. Database Entities

The database consists of six primary tables:

1. `tenants` – Stores customer organizations.
2. `plans` – Defines Free and Pro subscription plans.
3. `subscriptions` – Tracks tenant subscriptions.
4. `usage_events` – Records individual API and AI token usage.
5. `payments` – Stores payment transaction records.
6. `webhook_events` – Tracks incoming payment provider webhook events.

## 3. Table Definitions

### 3.1 tenants

Represents organizations using the billing platform.

| Column | Type | Constraints |
|---|---|---|
| id | UUID | PRIMARY KEY |
| name | VARCHAR(150) | NOT NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

### 3.2 plans

Defines subscription tiers and usage limits.

| Column | Type | Constraints |
|---|---|---|
| id | UUID | PRIMARY KEY |
| code | VARCHAR(30) | UNIQUE, NOT NULL |
| name | VARCHAR(50) | NOT NULL |
| api_call_limit | BIGINT | NOT NULL |
| ai_token_limit | BIGINT | NOT NULL |
| price_paise | BIGINT | NOT NULL |
| billing_interval | VARCHAR(20) | NOT NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

Initial plans:

- Free: 1,000 API calls and 100,000 AI tokens.
- Pro: 50,000 API calls and 5,000,000 AI tokens.

The proposed Pro subscription price is ₹499 per month.

### 3.3 subscriptions

Connects organizations with subscription plans.

| Column | Type | Constraints |
|---|---|---|
| id | UUID | PRIMARY KEY |
| tenant_id | UUID | FOREIGN KEY |
| plan_id | UUID | FOREIGN KEY |
| provider | VARCHAR(20) | NOT NULL |
| razorpay_customer_id | VARCHAR(100) | NULL |
| razorpay_subscription_id | VARCHAR(100) | UNIQUE |
| status | VARCHAR(30) | NOT NULL |
| current_period_start | TIMESTAMPTZ | NOT NULL |
| current_period_end | TIMESTAMPTZ | NOT NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() |

Free subscriptions use the internal provider. Paid subscriptions use Razorpay.

### 3.4 usage_events

Stores individual billable usage records.

| Column | Type | Constraints |
|---|---|---|
| id | UUID | PRIMARY KEY |
| tenant_id | UUID | FOREIGN KEY |
| subscription_id | UUID | FOREIGN KEY |
| usage_type | VARCHAR(20) | NOT NULL |
| quantity | BIGINT | NOT NULL |
| idempotency_key | VARCHAR(255) | NOT NULL |
| model_name | VARCHAR(100) | NULL |
| input_tokens | BIGINT | DEFAULT 0 |
| cached_input_tokens | BIGINT | DEFAULT 0 |
| output_tokens | BIGINT | DEFAULT 0 |
| reasoning_tokens | BIGINT | DEFAULT 0 |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

Supported usage types:

- API_CALL
- AI_TOKEN

Idempotency keys prevent duplicate usage records when clients retry requests.

### 3.5 payments

Stores payment transaction history.

| Column | Type | Constraints |
|---|---|---|
| id | UUID | PRIMARY KEY |
| tenant_id | UUID | FOREIGN KEY |
| subscription_id | UUID | FOREIGN KEY |
| razorpay_payment_id | VARCHAR(100) | UNIQUE |
| amount_paise | BIGINT | NOT NULL |
| currency | VARCHAR(3) | DEFAULT 'INR' |
| status | VARCHAR(30) | NOT NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

### 3.6 webhook_events

Stores incoming payment provider events.

| Column | Type | Constraints |
|---|---|---|
| id | UUID | PRIMARY KEY |
| provider | VARCHAR(20) | NOT NULL |
| provider_event_id | VARCHAR(150) | NOT NULL |
| event_type | VARCHAR(100) | NOT NULL |
| status | VARCHAR(20) | NOT NULL |
| received_at | TIMESTAMPTZ | DEFAULT NOW() |
| processed_at | TIMESTAMPTZ | NULL |

A unique constraint on `(provider, provider_event_id)` prevents duplicate webhook processing.

## 4. Database Relationships

- One tenant can have multiple subscription records over time.
- Each subscription belongs to one plan.
- One tenant can generate multiple usage events.
- Each usage event belongs to a subscription.
- One subscription can have multiple payment records.
- One tenant can have multiple payment records.
- Webhook events are independently tracked by provider.

## 5. Important Constraints

- UUID primary keys for all entities.
- Foreign keys maintain referential integrity.
- Unique `(tenant_id, idempotency_key)` on usage events.
- Unique `(provider, provider_event_id)` on webhook events.
- Unique Razorpay payment identifiers.
- Positive usage quantities.
- Non-negative payment amounts.
- Valid subscription billing periods.

## 6. Indexing Strategy

Recommended indexes:

- `usage_events(tenant_id, created_at)`
- `usage_events(subscription_id, created_at)`
- `subscriptions(tenant_id, status)`
- `payments(tenant_id, created_at)`
- `webhook_events(provider, provider_event_id)`

Unique constraints automatically create supporting indexes where appropriate.

## 7. Financial Precision

All monetary values are stored as integer paise.

Example:

- ₹499 = 49,900 paise.
- ₹99.50 = 9,950 paise.

This avoids floating-point precision errors.

## 8. Data Integrity and Reliability

The billing engine will use PostgreSQL transactions to ensure atomic usage recording and quota enforcement.

Idempotency constraints will prevent duplicate usage records, while webhook event identifiers will prevent duplicate payment event processing.

## 9. Payment Integration

Razorpay Test Mode will be used for payment integration.

The payment integration will support:
- Subscription creation.
- Payment verification.
- Webhook signature verification.
- Duplicate webhook prevention.
- Payment status synchronization.

No real customer payments will be processed during development.

## 10. Future Improvements

Potential extensions include:
- Usage aggregation tables.
- Model-specific LLM pricing.
- API key management.
- Billing history exports.
- Multiple payment providers.
S