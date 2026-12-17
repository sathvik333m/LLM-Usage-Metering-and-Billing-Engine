const { rateLimit } = require("express-rate-limit");

const createLimiter = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === "test",
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });

const authLimiter = createLimiter(
  15 * 60 * 1000,
  25,
  "Too many authentication attempts. Please try again later."
);

const paymentLimiter = createLimiter(
  15 * 60 * 1000,
  30,
  "Too many payment requests. Please try again later."
);

const apiLimiter = createLimiter(
  15 * 60 * 1000,
  300,
  "Too many API requests. Please slow down."
);

module.exports = {
  authLimiter,
  paymentLimiter,
  apiLimiter,
};
