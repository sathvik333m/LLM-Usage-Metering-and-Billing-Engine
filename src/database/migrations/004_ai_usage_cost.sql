
-- Store the calculated monetary cost for each usage event.
-- Costs are stored in micro-paise to preserve fractional-paise precision.

ALTER TABLE usage_events
ADD COLUMN cost_micro_paise BIGINT NOT NULL DEFAULT 0;

ALTER TABLE usage_events
ADD COLUMN currency VARCHAR(3) NOT NULL DEFAULT 'INR';

ALTER TABLE usage_events
ADD CONSTRAINT usage_events_cost_non_negative
CHECK (cost_micro_paise >= 0);

ALTER TABLE usage_events
ADD CONSTRAINT usage_events_currency_valid
CHECK (currency ~ '^[A-Z]{3}$');
