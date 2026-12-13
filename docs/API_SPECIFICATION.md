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

- `X-Tenant-ID`: Required tenant identifier.
- `Idempotency-Key`: Required unique request identifier for the billable operation.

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

Idempotency behavior:

- A new idempotency key executes the operation and stores its result.
- Repeating the same key with the same request body returns the original response.
- Reusing the same key with a different request body returns `409 Conflict`.
- If the original request is still being processed, a duplicate request returns `409 Conflict` with an appropriate error code.
- Repeated requests must never create additional usage events.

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

- `X-Tenant-ID`: Required tenant identifier.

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
| 409 | Idempotency key conflict or request already processing |
| 429 | Usage quota exceeded |
| 500 | Internal server error |

Example idempotency conflict response:

```json
{
  "success": false,
  "error": {
    "code": "IDEMPOTENCY_KEY_REUSED",
    "message": "This idempotency key was already used with a different request."
  }
}
```

Example request-in-progress response:

```json
{
  "success": false,
  "error": {
    "code": "IDEMPOTENCY_REQUEST_IN_PROGRESS",
    "message": "A request with this idempotency key is still being processed. Please retry."
  }
}
```

## 5. Idempotency Strategy

The `Idempotency-Key` header identifies a unique billable request.

Idempotency information will be stored in the `idempotency_records` database table.

The table will maintain:

- Tenant identifier.
- Idempotency key.
- Request hash.
- Processing status.
- Original HTTP response status.
- Original response body.
- Creation and update timestamps.

### Processing Rules

1. A new key creates a new billable operation.
2. The request hash is calculated from the request payload.
3. A repeated key with the same request hash and a completed status returns the original response.
4. A repeated key with a different request hash returns `409 Conflict`.
5. A repeated key while the original request is processing returns `409 Conflict` with an appropriate error code.
6. Duplicate requests must never create additional usage events.

### Data Consistency

- Idempotency keys must be unique per tenant.
- A unique database constraint will be enforced on `(tenant_id, idempotency_key)`.
- Usage events and the completed idempotency response must be persisted safely using a database transaction.
- Failed operations must not leave permanently stuck processing records.
- Concurrent requests using the same key must not execute the billable operation more than once.

The same request with the same idempotency key must return the original response without creating additional usage or billing records.

## 6. Tenant Isolation

All tenant-specific endpoints must operate only on data belonging to the tenant identified by `X-Tenant-ID`.

The backend must ensure:

- Tenants cannot access another tenant's usage records.
- Tenants cannot access another tenant's subscription information.
- Idempotency keys are scoped to individual tenants.
- Payment and billing information remains tenant-specific.

The `X-Tenant-ID` header is used only for initial development and will be replaced by authenticated tenant identification in a production environment.