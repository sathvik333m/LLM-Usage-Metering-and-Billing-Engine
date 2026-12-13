# System Architecture — Usage Metering & Billing Engine

## 1. Project Overview

The Usage Metering & Billing Engine is a multi-tenant backend service that tracks customer usage, enforces subscription quotas, calculates usage costs, and manages subscriptions.

The system supports two subscription plans:

- **Free:** 1,000 API calls and 100,000 AI tokens per month.
- **Pro:** Higher limits than Free. Exact limits and pricing will be configured and documented in `README.md`.

The application uses simulated AI token counts, so an external AI API is not required.

**Payment integration:** Razorpay Test Mode is used instead of the Stripe integration specified in the original FlyRank brief. This is a deliberate provider substitution and should be confirmed with FlyRank.

## 2. Technology Stack

| Component | Technology |
|---|---|
| Runtime | Node.js |
| Backend Framework | Express.js |
| Language | JavaScript (CommonJS) |
| Database | PostgreSQL |
| Database Container | Docker |
| Payment Gateway | Razorpay Test Mode |
| Payment Webhooks | Razorpay Webhooks |
| Testing | Jest and Supertest |
| Environment Configuration | dotenv |

## 3. High-Level Architecture

The application follows a layered architecture to separate HTTP handling, business logic, and database operations.

```text
                 CLIENT APPLICATION
                         |
                         v
                    EXPRESS API
                         |
                         v
                ROUTE / CONTROLLER
                         |
                         v
                  SERVICE LAYER
                         |
          +--------------+--------------+
          |              |              |
          v              v              v
      Metering       Quota Service   Billing Service
       Service                         |
          |              |            |
          +--------------+------------+
                         |
                         v
                  DATA ACCESS LAYER
                         |
                         v
                     POSTGRESQL
                         |
          +--------------+--------------+
          |              |              |
       Tenants         Plans        Subscriptions
          |              |              |
          +--------------+--------------+
                         |
          +--------------+--------------+
          |              |              |
      Usage Events    Payments    Webhook Events
                         |
                 Idempotency Records
```

## 4. Core Components

### 4.1 API Layer

The Express.js API layer receives client requests and returns HTTP responses.

Responsibilities:

- Handle incoming HTTP requests.
- Validate request parameters and payloads.
- Extract tenant identification.
- Pass requests to the appropriate service.
- Return appropriate HTTP status codes and response data.

### 4.2 Metering Service

The Metering Service records billable activity for each tenant.

Supported usage types:

- API calls.
- AI tokens.

Responsibilities:

- Create usage events.
- Associate usage with the correct tenant and subscription.
- Accept and process idempotency keys.
- Store idempotency information in the `idempotency_records` table.
- Prevent duplicate usage records.
- Store the original response for completed requests.
- Return the original result when a request is retried with the same idempotency key.

A repeated request must never create a second usage event.

The same idempotency key with a different request payload must return HTTP `409 Conflict`.

### 4.3 Quota Enforcement Service

The Quota Service checks whether a tenant has sufficient remaining usage before allowing a billable operation.

Processing flow:

1. Identify the tenant's active subscription.
2. Retrieve the subscription plan and its limits.
3. Calculate the tenant's current monthly usage.
4. Compare current usage plus requested usage against the plan limits.
5. Allow or reject the operation.

Expected responses:

- `429 Too Many Requests` — usage quota exceeded.
- `402 Payment Required` — upgrade or payment required.

The quota check must happen before the billable operation is executed.

### 4.4 Cost Calculation Service

The Cost Calculation Service calculates monthly usage costs.

It supports:

- API call pricing.
- AI input token pricing.
- Cached input token pricing.
- Output token pricing.
- Reasoning tokens counted as output tokens.

Pricing constants will be maintained in application configuration.

Money will be stored using integer monetary units (paise), never floating-point values.

AI token counts will be simulated rather than generated using an external AI provider.

### 4.5 Subscription and Payment Service

The Billing Service manages subscription checkout and payment-related operations.

Payment provider: **Razorpay Test Mode**

Responsibilities:

- Initiate Pro subscription checkout.
- Integrate with Razorpay's test environment.
- Process payment results through verified webhooks.
- Update subscription status.
- Synchronize tenant plan information.
- Prevent duplicate webhook processing.

The database will only update subscription state based on verified payment-provider events.

Razorpay credentials and webhook secrets must be stored in environment variables and must never be committed to GitHub.

### 4.6 Webhook Handler

The webhook handler receives payment-provider events.

Processing flow:

1. Receive the incoming webhook.
2. Verify its signature using the configured webhook secret.
3. Reject invalid signatures with HTTP `400`.
4. Check whether the event has already been processed.
5. Process a new valid event.
6. Update the subscription and tenant plan.
7. Record the processed event.

Duplicate webhook events must not cause duplicate processing.

## 5. Database Architecture

PostgreSQL provides persistent storage and tenant-level data isolation.

The main database tables are:

| Table | Responsibility |
|---|---|
| `tenants` | Stores customer organizations. |
| `plans` | Stores Free and Pro plan details and quotas. |
| `subscriptions` | Stores tenant subscription information and status. |
| `usage_events` | Stores billable API call and AI token usage. |
| `payments` | Stores payment transaction information. |
| `webhook_events` | Tracks received and processed payment webhooks. |
| `idempotency_records` | Stores idempotency keys, request hashes, processing status, and original responses. |

### Relationships

- One tenant can have multiple subscriptions over time.
- Each subscription belongs to one tenant and one plan.
- Each usage event belongs to one tenant and its associated subscription.
- Payment records are associated with the relevant tenant and subscription.
- Webhook event records prevent duplicate payment-event processing and may be associated with a tenant when identifiable.
- Each idempotency record belongs to one tenant.
- A tenant cannot reuse the same idempotency key for a different request.

Every tenant's data must remain isolated from other tenants.

Database schema changes will be managed through migrations.

## 6. Request Processing Flow

### 6.1 Billable API Request

Example endpoint:

`POST /generate`

```text
Client Request
      |
      v
Validate Request
      |
      v
Identify Tenant
      |
      v
Check Idempotency Key
      |
      +---- Existing Key?
      |          |
      |          +---- Same Request and Completed?
      |          |             |
      |          |             +---- Return Original Response
      |          |
      |          +---- Different Request?
      |          |             |
      |          |             +---- Return 409 Conflict
      |          |
      |          +---- Request Processing?
      |                        |
      |                        +---- Prevent Duplicate Execution
      |
      v
Check Subscription Quota
      |
      +---- Quota Exceeded?
      |          |
      |          +---- Yes: Return 429 / 402
      |
      v
Execute Dummy Billable Operation
      |
      v
Simulate AI Token Usage
      |
      v
Record Usage Event
      |
      v
Store Original Response
      |
      v
Complete Idempotency Record
      |
      v
Return Response
```

The same request with the same idempotency key must create exactly one usage event and return the original response on subsequent retries.

Usage recording and completion of the idempotency record must be handled safely using database transactions.

### 6.2 Usage Summary

Example endpoint:

`GET /usage`

The endpoint returns a monthly usage summary for the requesting tenant.

Expected information:

- Current subscription plan.
- API calls used.
- API call quota.
- AI tokens used.
- AI token quota.
- Monthly usage cost.

The usage summary must reflect the configured pricing rules and recorded usage events.

### 6.3 Subscription Checkout

```text
Client Requests Pro Upgrade
          |
          v
Backend Creates Razorpay Checkout
          |
          v
Customer Completes Test Payment
          |
          v
Razorpay Sends Webhook
          |
          v
Verify Webhook Signature
          |
          v
Check Duplicate Event
          |
          v
Update Subscription Status
          |
          v
Update Tenant Plan to Pro
```

Subscription changes are applied only after successful webhook verification and processing.

## 7. Background Job

The application will include at least one background job to move slow or bulk work away from the request-response path.

The initial background job will handle usage aggregation and periodic billing-related maintenance.

It will include:

- Scheduled execution.
- Retry handling for transient failures.
- Failure logging and alerting.
- Safe execution without duplicating billing records.

The background job must not interfere with the accuracy of usage tracking.

## 8. Error Handling and Reliability

The application will use consistent error responses.

| HTTP Status | Meaning |
|---|---|
| `400` | Invalid request or invalid webhook signature |
| `401` | Unauthorized request |
| `404` | Resource not found |
| `409` | Idempotency conflict |
| `429` | Usage quota exceeded |
| `402` | Upgrade or payment required |
| `500` | Unexpected server error |

Additional reliability measures:

- Request validation at the API boundary.
- Database transactions for critical billing operations.
- Idempotency protection.
- Webhook deduplication.
- Tenant-level data isolation.
- Environment-based secret management.
- Logging without exposing sensitive credentials.

## 9. Testing Strategy

The application will be tested for the important billing scenarios.

1. A billable request creates exactly one usage event.
2. Repeating the same request with the same idempotency key does not create another event.
3. Repeating a request with the same key and same payload returns the original response.
4. Reusing an idempotency key with a different payload returns HTTP `409`.
5. Requests within quota are accepted.
6. Requests exceeding quota receive the correct HTTP status.
7. Monthly usage totals match recorded events.
8. Cached input and reasoning token pricing rules produce correct totals.
9. Valid Razorpay webhooks update subscription information.
10. Invalid webhook signatures are rejected.
11. Replayed webhook events are processed only once.
12. Tenant data is isolated.

## 10. Security

- Store secrets in `.env`.
- Include `.env` in `.gitignore`.
- Provide `.env.example` with placeholder values.
- Verify payment webhook signatures.
- Validate all incoming request data.
- Prevent cross-tenant data access.
- Never log API secrets or payment credentials.

## 11. Scope and Limitations

The initial implementation intentionally focuses on the required capstone functionality.

Included:

- Two subscription plans: Free and Pro.
- Two usage types: API calls and AI tokens.
- One dummy billable endpoint.
- Idempotent usage tracking.
- Monthly quota enforcement.
- Usage cost calculation.
- Razorpay Test Mode subscription integration.
- Webhook verification and deduplication.
- Monthly usage summary.
- Background processing.

Not included in the core implementation:

- Real AI model API calls.
- Live payment transactions.
- Invoice generation.
- Proration.
- Overage billing.

These may be considered future enhancements after the core requirements are completed.

---

**Architecture Decision:** The project retains the original FlyRank capstone's usage metering, quota enforcement, cost calculation, persistence, and webhook correctness requirements while substituting Razorpay Test Mode for Stripe Test Mode. This substitution will be documented transparently.