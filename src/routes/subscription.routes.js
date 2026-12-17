const express = require("express");
const { getCurrentSubscription } = require("../controllers/subscription.controller");
const { requireAuth } = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/current", requireAuth, getCurrentSubscription);

module.exports = router;
