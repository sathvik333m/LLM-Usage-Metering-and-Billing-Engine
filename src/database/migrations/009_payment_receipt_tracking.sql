
-- Migration 009: Add payment receipt tracking

ALTER TABLE payments
ADD COLUMN receipt VARCHAR(100) UNIQUE;

COMMENT ON COLUMN payments.receipt IS
'Unique local receipt used to correlate Razorpay orders with payment records.';
