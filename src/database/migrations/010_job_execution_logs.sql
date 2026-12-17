
CREATE TABLE IF NOT EXISTS job_executions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    job_name VARCHAR(100) NOT NULL,

    status VARCHAR(20) NOT NULL
        CHECK (status IN ('RUNNING', 'SUCCESS', 'FAILED')),

    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    completed_at TIMESTAMPTZ,

    duration_ms BIGINT,

    error_message TEXT,

    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    CONSTRAINT job_execution_completion_check
        CHECK (
            (status = 'RUNNING' AND completed_at IS NULL)
            OR
            (status IN ('SUCCESS', 'FAILED') AND completed_at IS NOT NULL)
        )
);

CREATE INDEX IF NOT EXISTS idx_job_executions_name_started
ON job_executions (job_name, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_job_executions_status
ON job_executions (status);
