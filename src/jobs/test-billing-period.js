
require("dotenv").config();

const pool = require("../config/database");

const {
  runBillingPeriodMaintenance,
} = require("./billing-period.job");

const main = async () => {
  try {
    const result = await runBillingPeriodMaintenance();
    console.log("Job result:", result);
  } catch (error) {
    console.error("Job test failed:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

main();
