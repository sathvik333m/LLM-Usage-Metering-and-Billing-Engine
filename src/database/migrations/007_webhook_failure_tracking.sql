
-- Migration 007: Webhook failure tracking

ALTER TABLE webhook_events
ADD COLUMN failure_reason TEXT;

COMMENT ON COLUMN webhook_events.failure_reason IS
'Reason why webhook event processing failed, retained for troubleshooting and retry handling.';
