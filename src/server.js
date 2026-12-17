
require("dotenv").config();

const app = require("./app");
const pool = require("./config/database");

const {
    runBillingPeriodMaintenance,
} = require("./jobs/billing-period.job");

const PORT = process.env.PORT || 5000;
const BILLING_JOB_INTERVAL = 60 * 60 * 1000;

const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 5000;

let billingJobRunning = false;

const delay = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds));

const executeBillingMaintenance = async () => {
    if (billingJobRunning) {
        console.log("Billing job skipped: previous execution is running.");
        return;
    }

    billingJobRunning = true;

    try {
        for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
            try {
                console.log(
                    `Billing maintenance attempt ${attempt}/${MAX_RETRIES}`
                );

                const result = await runBillingPeriodMaintenance();

                console.log("Billing maintenance result:", result);

                return;
            } catch (error) {
                console.error(
                    `Billing maintenance attempt ${attempt} failed:`,
                    error.message
                );

                if (attempt === MAX_RETRIES) {
                    console.error(
                        "Billing maintenance failed after all retry attempts."
                    );
                    break;
                }

                const retryDelay =
                    INITIAL_RETRY_DELAY * Math.pow(2, attempt - 1);

                console.log(
                    `Retrying billing maintenance in ${retryDelay / 1000} seconds...`
                );

                await delay(retryDelay);
            }
        }
    } finally {
        billingJobRunning = false;
    }
};

const startServer = async () => {
    try {
        await pool.query("SELECT 1");

        console.log("Connected to PostgreSQL.");

        app.listen(PORT, () => {
            console.log(`Server is running on http://localhost:${PORT}`);

            executeBillingMaintenance();

            setInterval(
                executeBillingMaintenance,
                BILLING_JOB_INTERVAL
            );

            console.log(
                "Billing maintenance scheduler started (every hour)."
            );
        });
    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
};

startServer();
