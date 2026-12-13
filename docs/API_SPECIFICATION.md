# API Specification

## 1. Base URL

`http://localhost:5000/api/v1`

## 2. Tenant Identification

For the initial development version, requests will identify the tenant using:

`X-Tenant-ID: <tenant-uuid>`

This is a development approach. It does not replace production authentication.

## 3. API Endpoints

### 3.1 Generate Usage

**POST** `/generate`

Executes a simulated billable operation and records API call and AI token usage.

Headers:

- `X-Tenant-ID`: Tenant identifier.
- `Idempotency-Key`: Unique request identifier.

Request body:

```json
{
  "input": "Explain how API billing works"
}
```

Successful response — `200 OK`:

```json
{
  "success": true,
  "message": "Generation completed",
  "usage": {
    "api_calls": 1,
    "input_tokens": 120,
    "cached_input_tokens": 0,
    "output_tokens": 250,
    "reasoning_tokens": 30
  }
}
```

Repeated requests with the same idempotency key must return the original result without creating another usage event.

### 3.2 Get Usage Summary

**GET** `/usage`

Returns the current tenant's monthly usage summary.

Successful response — `200 OK`:

```json
{
  "plan": "Free",
  "usage": {
    "api_calls": {
      "used": 120,
      "limit": 1000
    },
    "ai_tokens": {
      "used": 25000,
      "limit": 100000
    }
  },
  "monthly_cost_paise": 0
}
```

The cost field will reflect the configured pricing rules in the completed implementation.

### 3.3 Get Subscription Plans

**GET** `/plans`

Returns available subscription plans and their quotas.

Successful response — `200 OK`:

```json
{
  "plans": [
    {
      "code": "FREE",
      "name": "Free",
      "api_call_limit": 1000,
      "ai_token_limit": 100000
    },
    {
      "code": "PRO",
      "name": "Pro",
      "api_call_limit": 50000,
      "ai_token_limit": 5000000
    }
  ]
}
```

Pro limits are initial project configuration values and can be adjusted.

### 3.4 Create Checkout

**POST** `/billing/checkout`

Initiates a Razorpay Test Mode checkout for upgrading to Pro.

Headers:

- `X-Tenant-ID`: Tenant identifier.

Request body:

```json
{
  "plan_code": "PRO"
}
```

The response will contain the checkout information required by the client.

The tenant's plan will only change after a verified successful payment event.

### 3.5 Razorpay Webhook

**POST** `/webhooks/razorpay`

Receives payment and subscription events from Razorpay.

Responsibilities:

- Verify the webhook signature.
- Reject invalid signatures with `400 Bad Request`.
- Prevent duplicate event processing.
- Update subscription and tenant plan information.

The endpoint uses the raw request body for signature verification.

## 4. Common Error Responses

| Status | Description |
|---|---|
| 400 | Invalid request |
| 401 | Unauthorized |
| 402 | Payment or upgrade required |
| 404 | Resource not found |
| 409 | Idempotency key conflict |
| 429 | Usage quota exceeded |
| 500 | Internal server error |

## 5. Idempotency Strategy

The `Idempotency-Key` header identifies a unique billable request.

Rules:

1. A new key creates a new billable operation.
2. A repeated key with the same request returns the original response.
3. A repeated key with a different request body returns `409 Conflict`.
4. Duplicate requests must never create additional usage events.

Idempotency records and usage events must be persisted safely to prevent duplicate processing, including when requests are retried after failures.