const express = require("express");
const { getPlans } = require("../controllers/subscription.controller");

const router = express.Router();

router.get("/", getPlans);

module.exports = router;
