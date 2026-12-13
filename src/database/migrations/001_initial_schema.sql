
-- Migration 001: Initial database schema
-- Creates tenants, plans, and subscriptions.

-- 1. Tenants
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL CHECK (LENGTH(TRIM(name)) > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Subscription plans
CREATE TABLE plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    api_call_limit BIGINT NOT NULL CHECK (api_call_limit >= 0),
    ai_token_limit BIGINT NOT NULL CHECK (ai_token_limit >= 0),
    price_paise BIGINT NOT NULL CHECK (price_paise >= 0),
    billing_interval VARCHAR(20) NOT NULL
        CHECK (billing_interval IN ('MONTHLY', 'YEARLY')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT plans_code_not_empty
        CHECK (LENGTH(TRIM(code)) > 0),

    CONSTRAINT plans_name_not_empty
        CHECK (LENGTH(TRIM(name)) > 0)
);

-- 3. Tenant subscriptions
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    tenant_id UUID NOT NULL
        REFERENCES tenants(id) ON DELETE RESTRICT,

    plan_id UUID NOT NULL
        REFERENCES plans(id) ON DELETE RESTRICT,

    provider VARCHAR(30) NOT NULL
        CHECK (provider IN ('INTERNAL', 'RAZORPAY')),

    razorpay_customer_id VARCHAR(100),
    razorpay_subscription_id VARCHAR(100),

    status VARCHAR(30) NOT NULL
        CHECK (status IN ('ACTIVE', 'PENDING', 'CANCELLED')),

    current_period_start TIMESTAMPTZ NOT NULL,
    current_period_end TIMESTAMPTZ NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT subscriptions_valid_period
        CHECK (current_period_end > current_period_start),

    CONSTRAINT subscriptions_provider_consistency
        CHECK (
            (provider = 'INTERNAL'
                AND razorpay_subscription_id IS NULL)
            OR
            (provider = 'RAZORPAY')
        ),

    CONSTRAINT subscriptions_tenant_id_unique UNIQUE (tenant_id, id)
);

-- Only one active subscription per tenant.
CREATE UNIQUE INDEX idx_subscriptions_one_active_per_tenant
    ON subscriptions(tenant_id)
    WHERE status = 'ACTIVE';

-- Prevent duplicate Razorpay subscription references.
CREATE UNIQUE INDEX idx_subscriptions_razorpay_id
    ON subscriptions(razorpay_subscription_id)
    WHERE razorpay_subscription_id IS NOT NULL;

-- Query subscriptions by tenant and status.
CREATE INDEX idx_subscriptions_tenant
    ON subscriptions(tenant_id);

CREATE INDEX idx_subscriptions_status
    ON subscriptions(status);
