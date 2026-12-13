
require("dotenv").config();

const fs = require("fs");
const path = require("path");
const pool = require("../config/database");

const migrationsDirectory = path.join(__dirname, "migrations");

const runMigrations = async () => {
  let client;
  let lockAcquired = false;

  try {
    client = await pool.connect();

    // Prevent multiple processes from running migrations simultaneously.
    await client.query("SELECT pg_advisory_lock(481516, 2342)");
    lockAcquired = true;

    console.log("Migration lock acquired.");

    // Create migration tracking table.
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        migration_name VARCHAR(255) UNIQUE NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log("Migration tracking table ready.");

    // Read SQL files in alphabetical order.
    const files = fs
      .readdirSync(migrationsDirectory)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    for (const file of files) {
      const result = await client.query(
        `SELECT migration_name
         FROM schema_migrations
         WHERE migration_name = $1`,
        [file]
      );

      if (result.rows.length > 0) {
        console.log(`Skipping already applied migration: ${file}`);
        continue;
      }

      const filePath = path.join(migrationsDirectory, file);
      const sql = fs.readFileSync(filePath, "utf8");

      try {
        await client.query("BEGIN");

        await client.query(sql);

        await client.query(
          `INSERT INTO schema_migrations (migration_name)
           VALUES ($1)`,
          [file]
        );

        await client.query("COMMIT");

        console.log(`Applied migration: ${file}`);
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Rollback failed:", rollbackError.message);
        }

        throw error;
      }
    }

    console.log("All migrations completed successfully.");
  } catch (error) {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  } finally {
    if (client) {
      if (lockAcquired) {
        try {
          await client.query("SELECT pg_advisory_unlock(481516, 2342)");
          console.log("Migration lock released.");
        } catch (error) {
          console.error("Could not release migration lock:", error.message);
        }
      }

      client.release();
    }

    await pool.end();
  }
};

runMigrations();
