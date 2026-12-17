const jwt = require("jsonwebtoken");
const { getJwtSecret } = require("../middleware/auth.middleware");
const {
  registerAccount,
  loginAccount,
  getCurrentAccount,
} = require("../services/auth.service");

const COOKIE_NAME = "access_token";
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const setAuthCookie = (res, user) => {
  const token = jwt.sign(
    {
      userId: user.id,
      tenantId: user.tenantId,
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: "7d" }
  );

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: TOKEN_TTL_MS,
    path: "/",
  });
};

const register = async (req, res) => {
  try {
    const { tenantName, fullName, email, password } = req.body || {};
    const result = await registerAccount({ tenantName, fullName, email, password });

    setAuthCookie(res, result.user);

    return res.status(201).json({
      success: true,
      message: "Account registered successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Account registration failed:", error.message);

    const statusMap = {
      INVALID_INPUT: 400,
      EMAIL_ALREADY_EXISTS: 409,
      FREE_PLAN_NOT_FOUND: 500,
    };

    const statusCode = statusMap[error.code] || 500;
    return res.status(statusCode).json({
      success: false,
      message: statusCode === 500 ? "Unable to register account." : error.message,
    });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const result = await loginAccount({ email, password });

    setAuthCookie(res, result.user);

    return res.status(200).json({
      success: true,
      message: "Signed in successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Login failed:", error.message);

    if (error.code === "INVALID_CREDENTIALS") {
      return res.status(401).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to sign in.",
    });
  }
};

const logout = (req, res) => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });

  return res.status(200).json({
    success: true,
    message: "Signed out successfully.",
  });
};

const me = async (req, res) => {
  try {
    const result = await getCurrentAccount(req.user.userId, req.user.tenantId);

    return res.status(200).json({
      success: true,
      message: "Account profile fetched successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Fetch current account failed:", error.message);

    if (error.code === "USER_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to fetch account profile.",
    });
  }
};

module.exports = {
  register,
  login,
  logout,
  me,
};
