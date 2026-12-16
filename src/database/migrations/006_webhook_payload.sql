
-- Migration 006: Store Razorpay webhook payloads

ALTER TABLE webhook_events
ADD COLUMN payload JSONB;

COMMENT ON COLUMN webhook_events.payload IS
'Original Razorpay webhook event payload used for processing and troubleshooting.';
