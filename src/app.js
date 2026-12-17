
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const path = require("path");

const authRoutes = require("./routes/auth.routes");
const tenantRoutes = require("./routes/tenant.routes");
const planRoutes = require("./routes/plan.routes");
const subscriptionRoutes = require("./routes/subscription.routes");
const usageRoutes = require("./routes/usage.routes");
const aiUsageRoutes = require("./routes/ai-usage.routes");
const paymentRoutes = require("./routes/payment.routes");
const webhookRoutes = require("./routes/webhook.routes");
const reportRoutes = require("./routes/report.routes");
const { apiLimiter } = require("./middleware/rate-limit.middleware");
const { notFoundHandler, errorHandler } = require("./middleware/error.middleware");

const app = express();

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("CORS origin not allowed."));
    },
    credentials: true,
  })
);


app.use(
  helmet({
    crossOriginOpenerPolicy: {
      policy: "same-origin-allow-popups",
    },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          "https://checkout.razorpay.com",
        ],
        styleSrc: ["'self'", "'unsafe-inline'"],
        connectSrc: [
          "'self'",
          "https://*.razorpay.com",
        ],
        frameSrc: [
          "'self'",
          "https://api.razorpay.com",
          "https://checkout.razorpay.com",
        ],
        imgSrc: ["'self'", "data:", "https://*.razorpay.com"],
        formAction: ["'self'", "https://api.razorpay.com"],
      },
    },
  })
);

app.use(
  "/api/v1/webhooks/razorpay",
  express.raw({ type: "application/json" }),
  webhookRoutes
);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.use(express.static(path.join(__dirname, "../public")));

app.use("/api/v1", apiLimiter);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/tenants", tenantRoutes);
app.use("/api/v1/plans", planRoutes);
app.use("/api/v1/subscriptions", subscriptionRoutes);
app.use("/api/v1/usage", usageRoutes);
app.use("/api/v1/ai-usage", aiUsageRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/reports", reportRoutes);

app.get("/health", (req, res) => {
  return res.status(200).json({
    status: "success",
    message: "Usage Metering and Billing Engine API is running.",
  });
});

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
