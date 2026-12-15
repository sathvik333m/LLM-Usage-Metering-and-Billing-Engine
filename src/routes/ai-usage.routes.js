
const express = require("express");
const {
  recordAiUsageController,
} = require("../controllers/ai-usage.controller");

const router = express.Router();

router.post("/", recordAiUsageController);

module.exports = router;
