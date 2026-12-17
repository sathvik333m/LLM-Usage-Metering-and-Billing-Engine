
const express = require("express");

const {
  createOrder,
  verifyPayment,
  listPayments,
} = require("../controllers/payment.controller");
const { requireAuth } = require("../middleware/auth.middleware");
const { paymentLimiter } = require("../middleware/rate-limit.middleware");

const router = express.Router();

router.use(requireAuth);

router.get("/", listPayments);
router.post("/orders", paymentLimiter, createOrder);
router.post("/verify", paymentLimiter, verifyPayment);

module.exports = router;
