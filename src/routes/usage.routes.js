
const express = require("express");
const { recordApiCall } = require("../controllers/usage.controller");
const { getUsageHistoryController } = require("../controllers/report.controller");
const { requireAuth } = require("../middleware/auth.middleware");

const router = express.Router();

router.use(requireAuth);

// Record one API call with idempotency protection.
router.post("/api-calls", recordApiCall);

// Fetch paginated usage history for the authenticated tenant.
router.get("/history", getUsageHistoryController);

module.exports = router;
