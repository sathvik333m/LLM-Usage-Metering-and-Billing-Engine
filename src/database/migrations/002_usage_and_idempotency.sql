
-- Migration 002: Usage tracking and idempotency

-- 1. Usage events
CREATE TABLE usage_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    tenant_id UUID NOT NULL
        REFERENCES tenants(id) ON DELETE RESTRICT,

    subscription_id UUID NOT NULL
        REFERENCES subscriptions(id) ON DELETE RESTRICT,

    usage_type VARCHAR(30) NOT NULL
        CHECK (usage_type IN ('API_CALL', 'AI_TOKEN')),

    quantity BIGINT NOT NULL CHECK (quantity > 0),

    model_name VARCHAR(100),

    input_tokens BIGINT NOT NULL DEFAULT 0
        CHECK (input_tokens >= 0),

    cached_input_tokens BIGINT NOT NULL DEFAULT 0
        CHECK (cached_input_tokens >= 0),

    output_tokens BIGINT NOT NULL DEFAULT 0
        CHECK (output_tokens >= 0),

    reasoning_tokens BIGINT NOT NULL DEFAULT 0
        CHECK (reasoning_tokens >= 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT usage_events_tenant_subscription_consistency
        FOREIGN KEY (tenant_id, subscription_id)
        REFERENCES subscriptions(tenant_id, id)
        ON DELETE RESTRICT,

    CONSTRAINT usage_events_cached_tokens_valid
    CHECK (cached_input_tokens <= input_tokens)
);

-- Ensure API call records do not contain AI token usage.
ALTER TABLE usage_events
ADD CONSTRAINT usage_events_type_consistency
CHECK (
    (
        usage_type = 'API_CALL'
        AND input_tokens = 0
        AND cached_input_tokens = 0
        AND output_tokens = 0
        AND reasoning_tokens = 0
    )
    OR
    (
        usage_type = 'AI_TOKEN'
        AND quantity = input_tokens
            + output_tokens
            + reasoning_tokens
    )
);

-- 2. Idempotency records
CREATE TABLE idempotency_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    tenant_id UUID NOT NULL
        REFERENCES tenants(id) ON DELETE RESTRICT,

    idempotency_key VARCHAR(255) NOT NULL,
    request_hash VARCHAR(64) NOT NULL,

    status VARCHAR(20) NOT NULL
        CHECK (status IN ('PROCESSING', 'COMPLETED')),

    response_status INTEGER,
    response_body JSONB,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT idempotency_records_tenant_key_unique
        UNIQUE (tenant_id, idempotency_key),

    CONSTRAINT idempotency_records_key_not_empty
        CHECK (LENGTH(TRIM(idempotency_key)) > 0),

    CONSTRAINT idempotency_records_hash_valid
        CHECK (request_hash ~ '^[a-fA-F0-9]{64}$'),

    CONSTRAINT idempotency_records_response_consistency
        CHECK (
            (
                status = 'PROCESSING'
                AND response_status IS NULL
                AND response_body IS NULL
            )
            OR
            (
                status = 'COMPLETED'
                AND response_status BETWEEN 100 AND 599
                AND response_body IS NOT NULL
            )
        )
);

-- 3. Usage query indexes
CREATE INDEX idx_usage_events_tenant_created
    ON usage_events(tenant_id, created_at);

CREATE INDEX idx_usage_events_subscription
    ON usage_events(subscription_id);
