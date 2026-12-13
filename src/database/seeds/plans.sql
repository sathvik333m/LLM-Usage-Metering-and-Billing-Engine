
-- Initial subscription plans
-- Safe to execute multiple times without creating duplicates.

INSERT INTO plans (
    code,
    name,
    api_call_limit,
    ai_token_limit,
    price_paise,
    billing_interval
)
VALUES
    (
        'FREE',
        'Free',
        1000,
        100000,
        0,
        'MONTHLY'
    ),
    (
        'PRO',
        'Pro',
        50000,
        5000000,
        49900,
        'MONTHLY'
    )
ON CONFLICT (code) DO NOTHING;
