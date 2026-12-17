-- Migration 008: Track webhook processing leases

ALTER TABLE webhook_events
ADD COLUMN processing_started_at TIMESTAMPTZ;

-- Existing PROCESSING events are considered stale.
UPDATE webhook_events
SET processing_started_at = NOW() - INTERVAL '10 minutes'
WHERE status = 'PROCESSING';

COMMENT ON COLUMN webhook_events.processing_started_at IS
'Timestamp when webhook processing was claimed, used to recover stale processing events.';