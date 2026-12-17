import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  ArrowUpRight,
  Calendar,
  Cpu,
  IndianRupee,
  Layers,
  Play,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import {
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  Skeleton,
  StatusBadge,
} from "../components/ui/Primitives";
import { reportsApi, subscriptionsApi, usageApi } from "../api/services";
import { normalizeApiError } from "../api/client";
import RecordAiUsageModal from "../components/modals/RecordAiUsageModal";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import {
  formatCompactNumber,
  formatDate,
  formatDateTime,
  formatInrFromMicroPaise,
  formatInrFromPaise,
  formatNumber,
  microPaiseToPaise,
} from "../lib/format";

export default function DashboardPage() {
  const { tenant, refreshSession } = useAuth();
  const { theme } = useTheme();
  const { addToast } = useToast();
  const isDark = theme === "dark";
  const gridColor = isDark ? "#282222" : "#EDE6E4";
  const axisColor = isDark ? "#8A8080" : "#8A7D7D";
  const tooltipStyle = {
    borderRadius: "10px",
    border: isDark ? "1px solid #282222" : "1px solid #E8DFDD",
    backgroundColor: isDark ? "#171414" : "#ffffff",
    color: isDark ? "#F5F0F0" : "#181313",
    fontSize: "12px",
  };

  const [overview, setOverview] = useState(null);
  const [report, setReport] = useState(null);
  const [recentEvents, setRecentEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [simulating, setSimulating] = useState(false);
  const [usageModalMode, setUsageModalMode] = useState(null);

  const loadDashboard = useCallback(async (signal) => {
    setError("");
    setLoading(true);
    try {
      const [subData, reportData, historyData] = await Promise.all([
        subscriptionsApi.getCurrent(signal),
        reportsApi.getUsageReport({}, signal),
        usageApi.getHistory({ page: 1, limit: 6 }, signal),
      ]);
      setOverview(subData);
      setReport(reportData);
      setRecentEvents(historyData?.items || []);
    } catch (err) {
      const normalized = normalizeApiError(err);
      if (!normalized.cancelled) {
        setError(normalized.message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  const dailySeries = useMemo(() => {
    const rows = report?.dailyUsage || [];
    const byDate = new Map();

    for (const row of rows) {
      const date = row.usage_date;
      if (!byDate.has(date)) {
        byDate.set(date, {
          date,
          apiCalls: 0,
          aiTokens: 0,
          costInr: 0,
        });
      }
      const entry = byDate.get(date);
      const qty = Number(row.total_quantity || 0);
      const costInr = microPaiseToPaise(row.cost_micro_paise) / 100;
      if (row.usage_type === "API_CALL") {
        entry.apiCalls += qty;
      } else if (row.usage_type === "AI_TOKEN") {
        entry.aiTokens += qty;
      }
      entry.costInr = Number((entry.costInr + costInr).toFixed(2));
    }

    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [report]);

  const modelSeries = useMemo(() => {
    return (report?.modelBreakdown || []).map((m) => ({
      model: m.model_name,
      tokens: Number(m.total_tokens || 0),
      costInr: Number((microPaiseToPaise(m.cost_micro_paise) / 100).toFixed(2)),
      requests: Number(m.total_requests || 0),
    }));
  }, [report]);

  const handleRecordApiCall = async ({ modelName } = {}) => {
    if (!overview?.subscription?.id) return;
    setSimulating(true);
    try {
      await usageApi.recordApiCall({
        subscriptionId: overview.subscription.id,
        idempotencyKey: crypto.randomUUID(),
        modelName,
      });
      addToast({
        type: "success",
        title: "API call metered",
        message: modelName
          ? `1 API call (${modelName}) recorded with idempotency protection.`
          : "1 API call recorded with idempotency protection.",
      });
      setUsageModalMode(null);
      await Promise.all([loadDashboard(), refreshSession()]);
    } catch (err) {
      addToast({
        type: "error",
        title: "Metering failed",
        message: normalizeApiError(err).message,
      });
    } finally {
      setSimulating(false);
    }
  };

  const handleRecordAiUsage = async (usage) => {
    if (!overview?.subscription?.id) return;
    setSimulating(true);
    try {
      await usageApi.recordAiUsage({
        subscriptionId: overview.subscription.id,
        idempotencyKey: crypto.randomUUID(),
        usage,
      });
      const totalTokens =
        usage.inputTokens + usage.outputTokens + usage.reasoningTokens;
      addToast({
        type: "success",
        title: "AI token usage metered",
        message: `${formatNumber(totalTokens)} tokens (${usage.modelName}) recorded and costed in INR.`,
      });
      setUsageModalMode(null);
      await Promise.all([loadDashboard(), refreshSession()]);
    } catch (err) {
      addToast({
        type: "error",
        title: "AI metering failed",
        message: normalizeApiError(err).message,
      });
    } finally {
      setSimulating(false);
    }
  };

  const sub = overview?.subscription;
  const plan = overview?.plan;
  const usage = overview?.usage;

  return (
    <AppLayout
      title="Usage Overview"
      subtitle={tenant ? `${tenant.name} — Real-time metering & billing telemetry` : undefined}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setUsageModalMode("API_CALL")}
            disabled={simulating || loading || !sub}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] hover:bg-[#F3ECEA] dark:hover:bg-[#221D1D] px-3 py-1.5 text-xs font-medium text-[#181313] dark:text-[#F5F0F0] disabled:opacity-50 transition-colors"
          >
            <Play className="h-3.5 w-3.5 text-[#A84B4B] dark:text-[#C87575]" />
            +1 API Call
          </button>
          <button
            type="button"
            onClick={() => setUsageModalMode("AI_TOKEN")}
            disabled={simulating || loading || !sub}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#A84B4B] hover:bg-[#923E3E] dark:bg-[#C87575] dark:hover:bg-[#D48787] dark:text-[#090909] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            + Meter AI
          </button>
          <button
            type="button"
            onClick={() => loadDashboard()}
            disabled={loading}
            aria-label="Refresh dashboard"
            className="rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] p-1.5 text-[#181313] dark:text-[#F5F0F0] hover:bg-[#F3ECEA] dark:hover:bg-[#221D1D] transition-colors"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {error && <ErrorBanner message={error} onRetry={() => loadDashboard()} />}

        {/* KPI Row */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {loading ? (
            Array.from({ length: 5 }).map((_, idx) => (
              <Card key={idx} className="p-4 space-y-3">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-7 w-28" />
                <Skeleton className="h-2.5 w-full" />
              </Card>
            ))
          ) : (
            <>
              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Subscription
                  </span>
                  <Layers className="h-4 w-4 text-slate-400" />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-xl font-bold text-slate-900 dark:text-white">
                    {plan?.name || "—"}
                  </span>
                  {sub?.status && <StatusBadge status={sub.status} />}
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {plan ? `${formatInrFromPaise(plan.pricePaise)} / month` : "No active plan"}
                </p>
              </Card>

              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    API Calls
                  </span>
                  <Activity className="h-4 w-4 text-indigo-500" />
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="font-mono-num text-xl font-bold">
                    {formatNumber(usage?.apiCallsUsed)}
                  </span>
                  <span className="font-mono-num text-xs text-slate-500">
                    {usage?.apiUsagePercent ?? 0}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#A84B4B] dark:bg-[#C87575] transition-all"
                    style={{ width: `${usage?.apiUsagePercent ?? 0}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                  {formatNumber(usage?.apiCallsRemaining)} remaining
                </p>
              </Card>

              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    AI Tokens
                  </span>
                  <Cpu className="h-4 w-4 text-violet-500" />
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="font-mono-num text-xl font-bold">
                    {formatCompactNumber(usage?.aiTokensUsed)}
                  </span>
                  <span className="font-mono-num text-xs text-slate-500">
                    {usage?.aiTokenUsagePercent ?? 0}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#8F3D3D] dark:bg-[#D69292] transition-all"
                    style={{ width: `${usage?.aiTokenUsagePercent ?? 0}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                  {formatCompactNumber(usage?.aiTokensRemaining)} remaining
                </p>
              </Card>

              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Period AI Cost
                  </span>
                  <IndianRupee className="h-4 w-4 text-emerald-500" />
                </div>
                <div className="mt-2 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                  {formatInrFromPaise(usage?.costInPaise || 0)}
                </div>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Integer-rounded INR paise
                </p>
              </Card>

              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Billing Period
                  </span>
                  <Calendar className="h-4 w-4 text-slate-400" />
                </div>
                <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                  {formatDate(sub?.currentPeriodEnd)}
                </div>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Started {formatDate(sub?.currentPeriodStart)}
                </p>
              </Card>
            </>
          )}
        </div>

        {/* Charts Grid */}
        <div className="grid gap-5 lg:grid-cols-2">
          {/* 1. Daily API Usage */}
          <Card>
            <CardHeader
              title="Daily API Usage"
              subtitle="Metered API calls per UTC calendar day"
            />
            <div className="p-5 h-64">
              {loading ? (
                <Skeleton className="h-full w-full rounded-lg" />
              ) : dailySeries.length === 0 ? (
                <EmptyState
                  title="No API usage recorded yet"
                  description="Trigger an API call or use '+1 API Call' above to see daily volume."
                />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke={axisColor} />
                    <YAxis tick={{ fontSize: 11 }} stroke={axisColor} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar
                      dataKey="apiCalls"
                      name="API Calls"
                      fill={isDark ? "#C87575" : "#A84B4B"}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          {/* 2. Daily AI Token Usage */}
          <Card>
            <CardHeader
              title="Daily AI Token Usage"
              subtitle="Total input, output, and reasoning tokens"
            />
            <div className="p-5 h-64">
              {loading ? (
                <Skeleton className="h-full w-full rounded-lg" />
              ) : dailySeries.length === 0 ? (
                <EmptyState
                  title="No AI token usage recorded yet"
                  description="Record an AI usage event to visualize daily token consumption."
                />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailySeries}>
                    <defs>
                      <linearGradient id="tokenGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={isDark ? "#C87575" : "#A84B4B"} stopOpacity={0.28} />
                        <stop offset="95%" stopColor={isDark ? "#C87575" : "#A84B4B"} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke={axisColor} />
                    <YAxis tick={{ fontSize: 11 }} stroke={axisColor} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area
                      type="monotone"
                      dataKey="aiTokens"
                      name="AI Tokens"
                      stroke={isDark ? "#C87575" : "#A84B4B"}
                      strokeWidth={2}
                      fill="url(#tokenGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          {/* 3. Usage Cost Trend */}
          <Card>
            <CardHeader
              title="Usage Cost Trend (INR)"
              subtitle="Daily calculated AI usage cost in ₹"
            />
            <div className="p-5 h-64">
              {loading ? (
                <Skeleton className="h-full w-full rounded-lg" />
              ) : dailySeries.length === 0 ? (
                <EmptyState
                  title="No cost data yet"
                  description="Cost trends appear once AI token usage events are recorded."
                />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke={axisColor} />
                    <YAxis tick={{ fontSize: 11 }} stroke={axisColor} />
                    <Tooltip
                      formatter={(val) => [`₹${Number(val).toFixed(2)}`, "Cost"]}
                      contentStyle={tooltipStyle}
                    />
                    <Line
                      type="monotone"
                      dataKey="costInr"
                      name="Cost (INR)"
                      stroke={isDark ? "#E5A9A9" : "#059669"}
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          {/* 4. Model-wise Cost Breakdown */}
          <Card>
            <CardHeader
              title="Model-wise Cost Breakdown"
              subtitle="Consumption & INR cost grouped by model"
              action={
                <Link
                  to="/analytics"
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Full analytics
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <div className="p-5 h-64">
              {loading ? (
                <Skeleton className="h-full w-full rounded-lg" />
              ) : modelSeries.length === 0 ? (
                <EmptyState
                  title="No model breakdown available"
                  description="Record AI usage with a model name to compare model costs."
                />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={modelSeries} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11 }} stroke={axisColor} />
                    <YAxis
                      type="category"
                      dataKey="model"
                      width={100}
                      tick={{ fontSize: 11 }}
                      stroke={axisColor}
                    />
                    <Tooltip
                      formatter={(val) => [`₹${Number(val).toFixed(2)}`, "Cost (INR)"]}
                      contentStyle={tooltipStyle}
                    />
                    <Bar
                      dataKey="costInr"
                      name="Cost (INR)"
                      fill={isDark ? "#C87575" : "#181313"}
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>
        </div>

        {/* Recent Usage Activity */}
        <Card>
          <CardHeader
            title="Recent Usage Activity"
            subtitle="Latest metered events for your tenant"
            action={
              <Link
                to="/analytics"
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                View all history
              </Link>
            }
          />
          {loading ? (
            <div className="p-5 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : recentEvents.length === 0 ? (
            <EmptyState
              title="No recent usage events"
              description="Once your application sends API or AI usage events, they will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">Type</th>
                    <th className="px-5 py-3 font-medium">Model</th>
                    <th className="px-5 py-3 font-medium">Quantity</th>
                    <th className="px-5 py-3 font-medium">Cost (INR)</th>
                    <th className="px-5 py-3 font-medium">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {recentEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3">
                        <StatusBadge status={ev.usageType} />
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-700 dark:text-slate-300">
                        {ev.modelName || "—"}
                      </td>
                      <td className="px-5 py-3 font-mono-num text-xs">
                        {formatNumber(ev.quantity)}
                      </td>
                      <td className="px-5 py-3 font-mono-num text-xs">
                        {formatInrFromMicroPaise(ev.costMicroPaise)}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {formatDateTime(ev.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <RecordAiUsageModal
        open={Boolean(usageModalMode)}
        initialMode={usageModalMode || "AI_TOKEN"}
        loading={simulating}
        onClose={() => setUsageModalMode(null)}
        onSubmitApiCall={handleRecordApiCall}
        onSubmitAiUsage={handleRecordAiUsage}
      />
    </AppLayout>
  );
}
