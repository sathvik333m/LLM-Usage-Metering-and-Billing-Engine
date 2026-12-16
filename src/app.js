
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const tenantRoutes = require("./routes/tenant.routes");
const usageRoutes = require("./routes/usage.routes");
const aiUsageRoutes = require("./routes/ai-usage.routes");
const paymentRoutes = require("./routes/payment.routes");
const webhookRoutes = require("./routes/webhook.routes");

const app = express();

app.use(cors());
app.use(helmet());

app.use(
  "/api/v1/webhooks/razorpay",
  express.raw({ type: "application/json" }),
  webhookRoutes
);

app.use(express.json());

app.use("/api/v1/tenants", tenantRoutes);
app.use("/api/v1/usage", usageRoutes);
app.use("/api/v1/ai-usage", aiUsageRoutes);
app.use("/api/v1/payments", paymentRoutes);

app.get("/health", (req, res) => {
  return res.status(200).json({
    status: "success",
    message: "Usage Metering and Billing Engine API is running.",
  });
});

module.exports = app;
