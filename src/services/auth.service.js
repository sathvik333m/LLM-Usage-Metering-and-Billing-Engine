const bcrypt = require("bcryptjs");
const pool = require("../config/database");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SALT_ROUNDS = 12;

const sanitizeUser = (row) => ({
  id: row.id,
  tenantId: row.tenant_id,
  email: row.email,
  fullName: row.full_name,
  role: row.role,
  createdAt: row.created_at,
});

const getActiveOrLatestSubscription = async (client, tenantId) => {
  const result = await client.query(
    `SELECT
       s.id,
       s.tenant_id,
       s.plan_id,
       s.provider,
       s.status,
       s.current_period_start,
       s.current_period_end,
       s.created_at,
       p.code AS plan_code,
       p.name AS plan_name,
       p.api_call_limit,
       p.ai_token_limit,
       p.price_paise,
       p.billing_interval
     FROM subscriptions s
     JOIN plans p ON p.id = s.plan_id
     WHERE s.tenant_id = $1
     ORDER BY
       CASE s.status WHEN 'ACTIVE' THEN 0 WHEN 'PENDING' THEN 1 ELSE 2 END,
       s.created_at DESC
     LIMIT 1`,
    [tenantId]
  );

  if (result.rows.length === 0) {
    return { subscription: null, plan: null };
  }

  const row = result.rows[0];
  return {
    subscription: {
      id: row.id,
      tenant_id: row.tenant_id,
      plan_id: row.plan_id,
      provider: row.provider,
      status: row.status,
      current_period_start: row.current_period_start,
      current_period_end: row.current_period_end,
      created_at: row.created_at,
    },
    plan: {
      id: row.plan_id,
      code: row.plan_code,
      name: row.plan_name,
      api_call_limit: Number(row.api_call_limit),
      ai_token_limit: Number(row.ai_token_limit),
      price_paise: Number(row.price_paise),
      billing_interval: row.billing_interval,
    },
  };
};

const registerAccount = async ({ tenantName, fullName, email, password }) => {
  if (typeof tenantName !== "string" || !tenantName.trim() || tenantName.trim().length > 150) {
    const error = new Error("Company/tenant name must be between 1 and 150 characters.");
    error.code = "INVALID_INPUT";
    throw error;
  }

  if (typeof fullName !== "string" || !fullName.trim() || fullName.trim().length > 150) {
    const error = new Error("Full name must be between 1 and 150 characters.");
    error.code = "INVALID_INPUT";
    throw error;
  }

  if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim()) || email.trim().length > 255) {
    const error = new Error("A valid email address is required.");
    error.code = "INVALID_INPUT";
    throw error;
  }

  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    const error = new Error("Password must be between 8 and 128 characters.");
    error.code = "INVALID_INPUT";
    throw error;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingUser = await client.query(
      `SELECT id FROM users WHERE LOWER(email) = $1`,
      [normalizedEmail]
    );

    if (existingUser.rows.length > 0) {
      const error = new Error("An account with this email already exists.");
      error.code = "EMAIL_ALREADY_EXISTS";
      throw error;
    }

    const planResult = await client.query(
      `SELECT id, code, name, api_call_limit, ai_token_limit, price_paise, billing_interval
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

    const tenantResult = await client.query(
      `INSERT INTO tenants (name)
       VALUES ($1)
       RETURNING id, name, created_at`,
      [tenantName.trim()]
    );

    const tenant = tenantResult.rows[0];

    const subscriptionResult = await client.query(
      `INSERT INTO subscriptions (
         tenant_id,
         plan_id,
         provider,
         status,
         current_period_start,
         current_period_end
       )
       VALUES ($1, $2, 'INTERNAL', 'ACTIVE', NOW(), NOW() + INTERVAL '1 month')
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

    const userResult = await client.query(
      `INSERT INTO users (tenant_id, email, password_hash, full_name, role)
       VALUES ($1, $2, $3, $4, 'OWNER')
       RETURNING id, tenant_id, email, full_name, role, created_at`,
      [tenant.id, normalizedEmail, passwordHash, fullName.trim()]
    );

    await client.query("COMMIT");

    return {
      user: sanitizeUser(userResult.rows[0]),
      tenant,
      subscription: subscriptionResult.rows[0],
      plan: {
        id: freePlan.id,
        code: freePlan.code,
        name: freePlan.name,
        api_call_limit: Number(freePlan.api_call_limit),
        ai_token_limit: Number(freePlan.ai_token_limit),
        price_paise: Number(freePlan.price_paise),
        billing_interval: freePlan.billing_interval,
      },
    };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Registration rollback failed:", rollbackError.message);
    }

    if (error.code === "23505") {
      const conflictError = new Error("An account with this email already exists.");
      conflictError.code = "EMAIL_ALREADY_EXISTS";
      throw conflictError;
    }

    throw error;
  } finally {
    client.release();
  }
};

const loginAccount = async ({ email, password }) => {
  if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
    const error = new Error("Email and password are required.");
    error.code = "INVALID_CREDENTIALS";
    throw error;
  }

  const normalizedEmail = email.trim().toLowerCase();

  const userResult = await pool.query(
    `SELECT id, tenant_id, email, password_hash, full_name, role, created_at
     FROM users
     WHERE LOWER(email) = $1`,
    [normalizedEmail]
  );

  if (userResult.rows.length === 0) {
    const error = new Error("Invalid email or password.");
    error.code = "INVALID_CREDENTIALS";
    throw error;
  }

  const userRow = userResult.rows[0];
  const passwordValid = await bcrypt.compare(password, userRow.password_hash);

  if (!passwordValid) {
    const error = new Error("Invalid email or password.");
    error.code = "INVALID_CREDENTIALS";
    throw error;
  }

  const tenantResult = await pool.query(
    `SELECT id, name, created_at FROM tenants WHERE id = $1`,
    [userRow.tenant_id]
  );

  const { subscription, plan } = await getActiveOrLatestSubscription(pool, userRow.tenant_id);

  return {
    user: sanitizeUser(userRow),
    tenant: tenantResult.rows[0] || null,
    subscription,
    plan,
  };
};

const getCurrentAccount = async (userId, tenantId) => {
  const userResult = await pool.query(
    `SELECT id, tenant_id, email, full_name, role, created_at
     FROM users
     WHERE id = $1 AND tenant_id = $2`,
    [userId, tenantId]
  );

  if (userResult.rows.length === 0) {
    const error = new Error("User account not found.");
    error.code = "USER_NOT_FOUND";
    throw error;
  }

  const tenantResult = await pool.query(
    `SELECT id, name, created_at FROM tenants WHERE id = $1`,
    [tenantId]
  );

  const { subscription, plan } = await getActiveOrLatestSubscription(pool, tenantId);

  return {
    user: sanitizeUser(userResult.rows[0]),
    tenant: tenantResult.rows[0] || null,
    subscription,
    plan,
  };
};

module.exports = {
  registerAccount,
  loginAccount,
  getCurrentAccount,
};
