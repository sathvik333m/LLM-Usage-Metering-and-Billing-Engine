
const express = require("express");
const { recordApiCall } = require("../controllers/usage.controller");

const router = express.Router();

// Record one API call with idempotency protection.
router.post("/api-calls", recordApiCall);

module.exports = router;
