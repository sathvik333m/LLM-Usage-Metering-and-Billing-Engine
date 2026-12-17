
const pool = require("../config/database");

const runBillingPeriodMaintenance = async () => {
    const startedAt = Date.now();
    let executionId = null;
    let client;

    try {
        
        const logResult = await pool.query(
            `INSERT INTO job_executions (job_name, status)
             VALUES ($1, 'RUNNING')
             RETURNING id`,
            ["billing-period-maintenance"]
        );

        executionId = logResult.rows[0].id;
    

        client = await pool.connect();

        await client.query("BEGIN");

        const lockResult = await client.query(
            `SELECT pg_try_advisory_xact_lock(481516, 2343) AS locked`
        );

        if (!lockResult.rows[0].locked) {
            await client.query("ROLLBACK");

            const result = {
                skipped: true,
                reason: "Another billing maintenance job is already running.",
            };

            await completeExecution(executionId, startedAt, result);

            return result;
        }

        const freeRenewalResult = await client.query(
            `UPDATE subscriptions s
             SET current_period_start = NOW(),
                 current_period_end = NOW() + INTERVAL '1 month',
                 updated_at = NOW()
             FROM plans p
             WHERE s.plan_id = p.id
               AND p.code = 'FREE'
               AND s.provider = 'INTERNAL'
               AND s.status = 'ACTIVE'
               AND s.current_period_end <= NOW()
             RETURNING s.id`
        );

        const paidExpiryResult = await client.query(
            `UPDATE subscriptions s
             SET status = 'CANCELLED',
                 updated_at = NOW()
             FROM plans p
             WHERE s.plan_id = p.id
               AND s.provider = 'RAZORPAY'
               AND p.code <> 'FREE'
               AND s.status = 'ACTIVE'
               AND s.current_period_end <= NOW()
             RETURNING s.id`
        );

        await client.query("COMMIT");

        const result = {
            skipped: false,
            freeSubscriptionsRenewed: freeRenewalResult.rowCount,
            paidSubscriptionsExpired: paidExpiryResult.rowCount,
            executedAt: new Date().toISOString(),
        };

        console.log("Billing period maintenance completed:", result);

        await completeExecution(executionId, startedAt, result);

        return result;

    } catch (error) {
        if (client) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error("Rollback failed:", rollbackError.message);
            }
        }

        if (executionId) {
            try {
                await pool.query(
                    `UPDATE job_executions
                     SET status = 'FAILED',
                         completed_at = NOW(),
                         duration_ms = $2,
                         error_message = $3
                     WHERE id = $1`,
                    [
                        executionId,
                        Date.now() - startedAt,
                        error.message,
                    ]
                );
            } catch (logError) {
                console.error("Failed to record job failure:", logError.message);
            }
        }

        console.error("Billing maintenance failed:", error.message);
        throw error;

    } finally {
        if (client) {
            client.release();
        }
    }
};

const completeExecution = async (executionId, startedAt, metadata) => {
    await pool.query(
        `UPDATE job_executions
         SET status = 'SUCCESS',
             completed_at = NOW(),
             duration_ms = $2,
             metadata = $3
         WHERE id = $1`,
        [
            executionId,
            Date.now() - startedAt,
            JSON.stringify(metadata),
        ]
    );
};

module.exports = { runBillingPeriodMaintenance };
