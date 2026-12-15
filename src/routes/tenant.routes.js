const express = require("express");
const { createTenant } = require("../controllers/tenant.controller");

const router = express.Router();

// Register a new tenant.
router.post("/", createTenant);

module.exports = router;