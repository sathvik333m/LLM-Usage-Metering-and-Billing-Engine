const { registerTenant } = require("../services/tenant.service");

const createTenant = async (req, res) => {
  const { name } = req.body || {};

  // Validate the request before calling the service.
  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({
      success: false,
      message: "Tenant name is required.",
    });
  }

  if (name.trim().length > 150) {
    return res.status(400).json({
      success: false,
      message: "Tenant name cannot exceed 150 characters.",
    });
  }

  try {
    const result = await registerTenant(name);

    return res.status(201).json({
      success: true,
      message: "Tenant registered successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Tenant registration failed:", error);

    if (error.code === "FREE_PLAN_NOT_FOUND") {
      return res.status(500).json({
        success: false,
        message: "Free subscription plan is not configured.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to register tenant.",
    });
  }
};

module.exports = { createTenant };