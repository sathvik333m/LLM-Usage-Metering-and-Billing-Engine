
-- Migration 003: Payments and webhook events

-- 1. Payment transactions
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    tenant_id UUID NOT NULL,
    subscription_id UUID NOT NULL,

    razorpay_payment_id VARCHAR(100) UNIQUE,

    amount_paise BIGINT NOT NULL
        CHECK (amount_paise > 0),

    currency VARCHAR(10) NOT NULL DEFAULT 'INR',

    status VARCHAR(30) NOT NULL
        CHECK (
            status IN (
                'CREATED',
                'AUTHORIZED',
                'CAPTURED',
                'FAILED',
                'REFUNDED'
            )
        ),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT payments_tenant_subscription_fk
        FOREIGN KEY (tenant_id, subscription_id)
        REFERENCES subscriptions(tenant_id, id)
        ON DELETE RESTRICT,

    CONSTRAINT payments_currency_valid
        CHECK (LENGTH(currency) = 3)
);

-- 2. Razorpay webhook events
CREATE TABLE webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    provider VARCHAR(30) NOT NULL
        CHECK (provider = 'RAZORPAY'),

    provider_event_id VARCHAR(150) NOT NULL,

    event_type VARCHAR(100) NOT NULL,

    status VARCHAR(30) NOT NULL
        CHECK (
            status IN (
                'RECEIVED',
                'PROCESSING',
                'PROCESSED',
                'FAILED'
            )
        ),

    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    processed_at TIMESTAMPTZ,

    CONSTRAINT webhook_events_provider_event_unique
        UNIQUE (provider, provider_event_id),

    CONSTRAINT webhook_events_processed_consistency
        CHECK (
            (status = 'PROCESSED' AND processed_at IS NOT NULL)
            OR
            (status <> 'PROCESSED' AND processed_at IS NULL)
        )
);

-- 3. Payment history index
CREATE INDEX idx_payments_tenant_created
    ON payments(tenant_id, created_at);

-- 4. Webhook processing index
CREATE INDEX idx_webhook_events_status
    ON webhook_events(status);
