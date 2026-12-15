const pool=require("../config/database");

const recordApiUsage= async (tenantId,subscriptionId)=>{
    const quantity=1;

    const result=await pool.query(
        `INSERT INTO usage_events(
        tenant_id,
        subscription_id,
        usage_type,
        quantity
        )
        VALUES($1,$2,'API_CALL',$3)
        RETURNING *`
        [tenantId, subscriptionId, quantity]
    );

    return result.rows[0];
};

module.exports={
     recordApiUsage,
};