
require("dotenv").config();

const fs = require("fs");
const path = require("path");
const pool = require("../config/database");

const seedFile = path.join(__dirname, "seeds", "plans.sql");

const runSeeds = async () => {
  const client = await pool.connect();

  try {
    const sql = fs.readFileSync(seedFile, "utf8");

    await client.query("BEGIN");
    await client.query(sql);
    await client.query("COMMIT");

    console.log("Database seed completed successfully.");
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Seed rollback failed:", rollbackError.message);
    }

    console.error("Database seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
};

runSeeds();
