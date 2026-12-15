
const pool = require("../config/database");

const registerTenant = async (name) => {
  if (typeof name !== "string" || !name.trim()) {
    throw new Error("Tenant name is required.");
  }

  if (name.trim().length > 150) {
    throw new Error("Tenant name cannot exceed 150 characters.");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Find the Free subscription plan.
    const planResult = await client.query(
      `SELECT id, code, name
       FROM plans
       WHERE code = $1`,
      ["FREE"]
    );
    
    if (planResult.rows.length === 0) {
      const error = new Error("Free subscription plan is not configured.");
      error.code = "FREE_PLAN_NOT_FOUND";
      throw error;
    }

    const freePlan = planResult.rows[0];

    // Create tenant.
    const tenantResult = await client.query(
      `INSERT INTO tenants (name)
       VALUES ($1)
       RETURNING id, name, created_at`,
      [name.trim()]
    );

    const tenant = tenantResult.rows[0];

    // Create an active Free subscription.
    const subscriptionResult = await client.query(
      `INSERT INTO subscriptions (
         tenant_id,
         plan_id,
         provider,
         status,
         current_period_start,
         current_period_end
       )
       VALUES (
         $1,
         $2,
         'INTERNAL',
         'ACTIVE',
         NOW(),
         NOW() + INTERVAL '1 month'
       )
       RETURNING
         id,
         tenant_id,
         plan_id,
         provider,
         status,
         current_period_start,
         current_period_end,
         created_at`,
      [tenant.id, freePlan.id]
    );

    const subscription = subscriptionResult.rows[0];

    await client.query("COMMIT");

    return {
      tenant,
      subscription,
      plan: freePlan,
    };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Tenant registration rollback failed:", rollbackError.message);
    }

    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  registerTenant,
};
