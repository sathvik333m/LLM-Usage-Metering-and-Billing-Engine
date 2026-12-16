
-- Migration 005: Add Razorpay order support

ALTER TABLE payments
ADD COLUMN razorpay_order_id VARCHAR(100) UNIQUE;

CREATE INDEX idx_payments_subscription_created
ON payments(subscription_id, created_at);
