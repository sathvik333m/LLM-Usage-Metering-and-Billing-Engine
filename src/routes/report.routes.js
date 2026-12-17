
const express = require("express");

const {
  getUsageReportController,
} = require("../controllers/report.controller");
const { requireAuth } = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/usage", requireAuth, getUsageReportController);

module.exports = router;
