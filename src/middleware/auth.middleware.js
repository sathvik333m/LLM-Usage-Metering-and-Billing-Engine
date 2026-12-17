const jwt = require("jsonwebtoken");

const getJwtSecret = () => {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) {
    return process.env.JWT_SECRET.trim();
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable is required in production.");
  }
  return "dev-insecure-jwt-secret-change-me";
};

const extractToken = (req) => {
  if (req.cookies && typeof req.cookies.access_token === "string") {
    return req.cookies.access_token;
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null;
};

const requireAuth = (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());

    if (!payload || !payload.userId || !payload.tenantId) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    req.user = {
      userId: payload.userId,
      tenantId: payload.tenantId,
      email: payload.email,
      role: payload.role || "OWNER",
    };

    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token.",
    });
  }
};

const resolveAuthorizedTenantId = (req, suppliedTenantId) => {
  if (
    suppliedTenantId !== undefined &&
    suppliedTenantId !== null &&
    String(suppliedTenantId).trim() !== "" &&
    String(suppliedTenantId).trim() !== req.user.tenantId
  ) {
    const error = new Error("Access denied: cannot access another tenant's resources.");
    error.code = "TENANT_FORBIDDEN";
    throw error;
  }

  return req.user.tenantId;
};

module.exports = {
  getJwtSecret,
  requireAuth,
  resolveAuthorizedTenantId,
};
