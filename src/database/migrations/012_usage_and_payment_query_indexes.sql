-- Migration 012: Query optimization indexes for usage history and payment history

CREATE INDEX IF NOT EXISTS idx_usage_events_tenant_type_created
    ON usage_events (tenant_id, usage_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payments_tenant_created_desc
    ON payments (tenant_id, created_at DESC);
