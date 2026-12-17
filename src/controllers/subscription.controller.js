const {
  listPlans,
  getCurrentSubscriptionOverview,
} = require("../services/subscription.service");

const getPlans = async (req, res) => {
  try {
    const plans = await listPlans();

    return res.status(200).json({
      success: true,
      message: "Subscription plans fetched successfully.",
      data: plans,
    });
  } catch (error) {
    console.error("Failed to fetch plans:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch subscription plans.",
    });
  }
};

const getCurrentSubscription = async (req, res) => {
  try {
    const overview = await getCurrentSubscriptionOverview(req.user.tenantId);

    if (!overview) {
      return res.status(404).json({
        success: false,
        message: "No subscription found for this tenant.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Current subscription fetched successfully.",
      data: overview,
    });
  } catch (error) {
    console.error("Failed to fetch current subscription:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch current subscription.",
    });
  }
};

module.exports = {
  getPlans,
  getCurrentSubscription,
};
