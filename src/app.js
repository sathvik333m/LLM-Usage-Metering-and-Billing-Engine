const tenantRoutes = require("./routes/tenant.routes");
const express=require("express")
const cors = require("cors");
const helmet = require("helmet");

const app=express();

app.use(cors());
app.use(helmet());
app.use(express.json());
app.use("/api/v1/tenants", tenantRoutes);

app.get('/health',(req,res)=>{
    return res.status(200).json({
         status: "success",
        message: "Usage Metering and Billing Engine API is running.",
    });
});

module.exports=app;
