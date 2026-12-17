
const { getUsageReport, getUsageHistory } = require("../services/report.service");
const { resolveAuthorizedTenantId } = require("../middleware/auth.middleware");

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const parseDate = (value) => {
  if (value === undefined) {
    return null;
  }

  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  const timestamp = Date.parse(value);

  if (Number.isNaN(timestamp)) {
    return null;
  }

  return new Date(timestamp).toISOString();
};

const getUsageReportController = async (req, res) => {
  const { tenantId: queryTenantId, from, to } = req.query;

  let tenantId;
  try {
    tenantId = resolveAuthorizedTenantId(req, queryTenantId);
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: error.message,
    });
  }

  if (typeof tenantId !== "string" || !UUID_REGEX.test(tenantId)) {
    return res.status(400).json({
      success: false,
      message: "A valid tenantId is required.",
    });
  }

  if (
    (from !== undefined && !parseDate(from)) ||
    (to !== undefined && !parseDate(to))
  ) {
    return res.status(400).json({
      success: false,
      message: "Date filters must contain valid date values.",
    });
  }

  const parsedFrom = parseDate(from);
  const parsedTo = parseDate(to);

  if (
    parsedFrom &&
    parsedTo &&
    new Date(parsedFrom) >= new Date(parsedTo)
  ) {
    return res.status(400).json({
      success: false,
      message: "'from' must be earlier than 'to'.",
    });
  }

  try {
    const report = await getUsageReport(
      tenantId,
      parsedFrom,
      parsedTo
    );

    return res.status(200).json({
      success: true,
      message: "Usage report generated successfully.",
      data: report,
    });
  } catch (error) {
    console.error("Usage report generation failed:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate usage report.",
    });
  }
};

const getUsageHistoryController = async (req, res) => {
  const { tenantId: queryTenantId, from, to, usageType, page, limit } = req.query;

  let tenantId;
  try {
    tenantId = resolveAuthorizedTenantId(req, queryTenantId);
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: error.message,
    });
  }

  if (
    (from !== undefined && !parseDate(from)) ||
    (to !== undefined && !parseDate(to))
  ) {
    return res.status(400).json({
      success: false,
      message: "Date filters must contain valid date values.",
    });
  }

  const parsedFrom = parseDate(from);
  const parsedTo = parseDate(to);

  if (
    parsedFrom &&
    parsedTo &&
    new Date(parsedFrom) >= new Date(parsedTo)
  ) {
    return res.status(400).json({
      success: false,
      message: "'from' must be earlier than 'to'.",
    });
  }

  try {
    const history = await getUsageHistory(tenantId, {
      from: parsedFrom,
      to: parsedTo,
      usageType,
      page,
      limit,
    });

    return res.status(200).json({
      success: true,
      message: "Usage history fetched successfully.",
      data: history,
    });
  } catch (error) {
    console.error("Usage history fetch failed:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch usage history.",
    });
  }
};

module.exports = {
  getUsageReportController,
  getUsageHistoryController,
};
