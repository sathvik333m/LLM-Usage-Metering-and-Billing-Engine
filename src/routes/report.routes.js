
const express = require("express");

const {
  getUsageReportController,
} = require("../controllers/report.controller");

const router = express.Router();

router.get("/usage", getUsageReportController);

module.exports = router;
