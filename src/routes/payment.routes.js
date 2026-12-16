
const express = require("express");

const {
  createOrder,
  verifyPayment,
} = require("../controllers/payment.controller");

const router = express.Router();

router.post("/orders", createOrder);
router.post("/verify", verifyPayment);

module.exports = router;
