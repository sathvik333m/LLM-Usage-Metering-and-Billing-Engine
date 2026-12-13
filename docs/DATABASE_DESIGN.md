# Database Design

## 1. Overview

This document describes the database structure for the Usage Metering and Billing Engine.

The system uses PostgreSQL to store tenant information, subscription plans, usage records, payment details, webhook events, and idempotency records.

The database design focuses on:

- Multi-tenant data isolation.
- Accurate API and LLM token usage tracking.
- Subscription and quota management.
- Reliable payment processing.
- Idempotent API requests.
- Data consistency and integrity.

## 2. Database Entities

The database consists of seven primary tables:

1. `tenants` – Stores registered tenants.
2. `plans` – Stores available subscription plans.
3. `subscriptions` – Stores tenant subscription information.
4. `usage_events` – Stores API and LLM usage records.
5. `payments` – Stores payment transactions.
6. `webhook_events` – Stores received payment webhook events.
7. `idempotency_records` – Stores idempotency keys and previously generated API responses.

## 3. Table Definitions

### 3.1 tenants

Stores information about registered tenants.

| Column | Data Type | Constraints |
|---|---|---|
| id | UUID | Primary Key |
| name | VARCHAR(150) | NOT NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

### 3.2 plans

Stores subscription plan details and usage limits.

| Column | Data Type | Constraints |
|---|---|---|
| id | UUID | Primary Key |
| code | VARCHAR(50) | UNIQUE, NOT NULL |
| name | VARCHAR(100) | NOT NULL |
| api_call_limit | BIGINT | NOT NULL |
| ai_token_limit | BIGINT | NOT NULL |
| price_paise | BIGINT | NOT NULL |
| billing_interval | VARCHAR(20) | NOT NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

Initial plans:

| Plan | API Call Limit | AI Token Limit | Monthly Price |
|---|---:|---:|---:|
| Free | 1,000 | 100,000 | ₹0 |
| Pro | 50,000 | 5,000,000 | ₹499 |

The Pro plan limits and price are initial project configuration values and can be adjusted later.

### 3.3 subscriptions

Stores subscription information for each tenant.

| Column | Data Type | Constraints |
|---|---|---|
| id | UUID | Primary Key |
| tenant_id | UUID | Foreign Key → tenants.id |
| plan_id | UUID | Foreign Key → plans.id |
| provider | VARCHAR(30) | NOT NULL |
| razorpay_customer_id | VARCHAR(100) | NULL |
| razorpay_subscription_id | VARCHAR(100) | NULL |
| status | VARCHAR(30) | NOT NULL |
| current_period_start | TIMESTAMPTZ | NOT NULL |
| current_period_end | TIMESTAMPTZ | NOT NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() |

The `provider` field identifies the subscription provider.

- Free subscriptions use an internal provider.
- Paid subscriptions use Razorpay.

The subscription status represents the current state of the subscription, such as `ACTIVE`, `PENDING`, or `CANCELLED`.

### 3.4 usage_events

Stores API usage and LLM token consumption.

| Column | Data Type | Constraints |
|---|---|---|
| id | UUID | Primary Key |
| tenant_id | UUID | Foreign Key → tenants.id |
| subscription_id | UUID | Foreign Key → subscriptions.id |
| usage_type | VARCHAR(30) | NOT NULL |
| quantity | BIGINT | NOT NULL |
| idempotency_key | VARCHAR(255) | NULL |
| model_name | VARCHAR(100) | NULL |
| input_tokens | BIGINT | DEFAULT 0 |
| cached_input_tokens | BIGINT | DEFAULT 0 |
| output_tokens | BIGINT | DEFAULT 0 |
| reasoning_tokens | BIGINT | DEFAULT 0 |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

Supported usage types:

- `API_CALL`
- `AI_TOKEN`

For API calls, `quantity` represents the number of calls consumed.

For AI usage, token-related columns record the token breakdown. This supports cost calculation based on input, cached input, output, and reasoning tokens.

The `idempotency_key` field can associate a usage event with the request that generated it.

### 3.5 payments

Stores payment transaction information.

| Column | Data Type | Constraints |
|---|---|---|
| id | UUID | Primary Key |
| tenant_id | UUID | Foreign Key → tenants.id |
| subscription_id | UUID | Foreign Key → subscriptions.id |
| razorpay_payment_id | VARCHAR(100) | UNIQUE |
| amount_paise | BIGINT | NOT NULL |
| currency | VARCHAR(10) | DEFAULT 'INR' |
| status | VARCHAR(30) | NOT NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

All payment amounts are stored as integer paise to avoid floating-point precision errors.

### 3.6 webhook_events

Stores payment webhook events received from Razorpay.

| Column | Data Type | Constraints |
|---|---|---|
| id | UUID | Primary Key |
| provider | VARCHAR(30) | NOT NULL |
| provider_event_id | VARCHAR(150) | NOT NULL |
| event_type | VARCHAR(100) | NOT NULL |
| status | VARCHAR(30) | NOT NULL |
| received_at | TIMESTAMPTZ | DEFAULT NOW() |
| processed_at | TIMESTAMPTZ | NULL |

The `provider_event_id` identifies each webhook event and prevents duplicate processing.

### 3.7 idempotency_records

Stores idempotency keys and the results of previously processed API requests.

| Column | Data Type | Constraints |
|---|---|---|
| id | UUID | Primary Key |
| tenant_id | UUID | Foreign Key → tenants.id |
| idempotency_key | VARCHAR(255) | NOT NULL |
| request_hash | VARCHAR(64) | NOT NULL |
| status | VARCHAR(20) | NOT NULL |
| response_status | INTEGER | NULL |
| response_body | JSONB | NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() |

The combination of `tenant_id` and `idempotency_key` must be unique.

This table ensures that:

- Repeated requests with the same key and same request body return the previously stored response.
- Reusing the same key with a different request body returns a conflict response (`409`).
- A request is not executed multiple times because of retries.
- The original response can be returned without repeating the operation.

The `request_hash` stores a hash of the request payload to detect changes in the request body.

The `status` field tracks the processing state, such as `PROCESSING` or `COMPLETED`.

## 4. Database Relationships

The main relationships are:

- One tenant can have multiple subscriptions.
- One tenant can have multiple usage events.
- One tenant can have multiple payments.
- One tenant can have multiple idempotency records.
- One plan can be associated with multiple subscriptions.
- One subscription can have multiple usage events.
- One subscription can have multiple payments.
- Each idempotency record belongs to one tenant.

## 5. Important Constraints

The following database constraints help maintain data integrity:

- Unique constraint on `plans.code`.
- Unique constraint on `(tenant_id, idempotency_key)` in `usage_events`, where an idempotency key is present.
- Unique constraint on `(tenant_id, idempotency_key)` in `idempotency_records`.
- Unique constraint on `webhook_events.provider_event_id` for each provider.
- Unique constraint on `payments.razorpay_payment_id`.
- Positive usage quantities.
- Non-negative payment amounts.
- Valid subscription billing periods.
- Non-negative token counts.

The unique constraint on idempotency records prevents multiple records from being created for the same tenant and idempotency key, including during concurrent requests.

## 6. Indexing Strategy

Indexes will be created on frequently queried columns to improve database performance.

Planned indexes:

- `usage_events(tenant_id, created_at)` – Retrieve tenant usage within a billing period.
- `usage_events(subscription_id)` – Retrieve usage for a subscription.
- `subscriptions(tenant_id)` – Retrieve tenant subscriptions.
- `subscriptions(status)` – Filter subscriptions by status.
- `payments(tenant_id, created_at)` – Retrieve tenant payment history.
- `webhook_events(provider, provider_event_id)` – Identify previously received webhook events.
- `idempotency_records(tenant_id, idempotency_key)` – Retrieve idempotency records.

The unique constraints on the idempotency key combinations already create supporting indexes, so separate duplicate indexes are not required.

## 7. Financial Precision

All monetary values are stored as integer paise instead of floating-point numbers.

For example:

- ₹499.00 is stored as `49900`.
- ₹99.50 is stored as `9950`.

This avoids floating-point rounding errors during cost calculation and payment processing.

## 8. Data Integrity and Reliability

The database design supports reliable usage tracking and billing through:

- Foreign key constraints between related tables.
- Unique constraints to prevent duplicate records.
- Transactions for operations that update multiple related records.
- Idempotency records to handle repeated API requests safely.
- Webhook event records to prevent duplicate payment event processing.
- Indexes for efficient tenant usage queries.

Usage recording and quota enforcement should use database transactions to avoid inconsistent usage data during concurrent requests.

## 9. Payment Integration

Razorpay Test Mode will be used for subscription payments.

The payment flow will:

1. Allow a tenant to initiate a Pro subscription checkout.
2. Create the required Razorpay subscription or checkout transaction.
3. Receive payment updates through Razorpay webhooks.
4. Verify webhook signatures before processing events.
5. Store webhook event information to prevent duplicate processing.
6. Update the tenant subscription after successful payment confirmation.

Only verified webhook events will be allowed to update subscription or payment information.

## 10. Future Improvements

Potential improvements after completing the core requirements include:

- Usage aggregation for faster reporting.
- Automated billing summaries.
- Usage alerts when quotas approach their limits.
- Overage billing.
- Payment reconciliation.
- Subscription proration.
- Detailed tenant usage analytics.

These improvements are outside the initial core implementation scope.