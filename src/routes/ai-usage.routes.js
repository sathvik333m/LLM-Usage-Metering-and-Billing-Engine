
const express = require("express");
const {
  recordAiUsageController,
} = require("../controllers/ai-usage.controller");
const { requireAuth } = require("../middleware/auth.middleware");

const router = express.Router();

router.post("/", requireAuth, recordAiUsageController);

module.exports = router;
