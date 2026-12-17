import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChevronLeft, ChevronRight, Download, Filter } from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import {
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  Skeleton,
  StatusBadge,
} from "../components/ui/Primitives";
import { reportsApi, usageApi } from "../api/services";
import { normalizeApiError } from "../api/client";
import {
  downloadCsv,
  formatDateTime,
  formatInrFromMicroPaise,
  formatNumber,
} from "../lib/format";

const toUtcStartIso = (dateStr) => (dateStr ? `${dateStr}T00:00:00.000Z` : undefined);
const toUtcExclusiveEndIso = (dateStr) => {
  if (!dateStr) return undefined;
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString();
};

export default function AnalyticsPage() {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [usageType, setUsageType] = useState("");
  const [page, setPage] = useState(1);

  const [report, setReport] = useState(null);
  const [history, setHistory] = useState({ items: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const queryParams = useMemo(() => {
    const params = {};
    if (fromDate) params.from = toUtcStartIso(fromDate);
    if (toDate) params.to = toUtcExclusiveEndIso(toDate);
    return params;
  }, [fromDate, toDate]);

  const loadAnalytics = useCallback(
    async (signal) => {
      setError("");
      setLoading(true);
      try {
        const [reportData, historyData] = await Promise.all([
          reportsApi.getUsageReport(queryParams, signal),
          usageApi.getHistory(
            {
              ...queryParams,
              usageType: usageType || undefined,
              page,
              limit: 15,
            },
            signal
          ),
        ]);
        setReport(reportData);
        setHistory(historyData);
      } catch (err) {
        const normalized = normalizeApiError(err);
        if (!normalized.cancelled) setError(normalized.message);
      } finally {
        setLoading(false);
      }
    },
    [queryParams, usageType, page]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadAnalytics(controller.signal);
    return () => controller.abort();
  }, [loadAnalytics]);

  const dailyData = useMemo(() => {
    const map = new Map();
    for (const row of report?.dailyUsage || []) {
      if (!map.has(row.usage_date)) {
        map.set(row.usage_date, { date: row.usage_date, apiCalls: 0, aiTokens: 0 });
      }
      const item = map.get(row.usage_date);
      if (row.usage_type === "API_CALL") item.apiCalls += Number(row.total_quantity || 0);
      if (row.usage_type === "AI_TOKEN") item.aiTokens += Number(row.total_quantity || 0);
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [report]);

  const handleExportCsv = () => {
    if (!history.items.length) return;
    downloadCsv(
      `usage-history-page-${history.pagination.page}.csv`,
      [
        "ID",
        "Type",
        "Model",
        "Quantity",
        "Input Tokens",
        "Cached Input Tokens",
        "Output Tokens",
        "Reasoning Tokens",
        "Cost (INR)",
        "Created At (UTC)",
      ],
      history.items.map((row) => [
        row.id,
        row.usageType,
        row.modelName || "",
        row.quantity,
        row.inputTokens,
        row.cachedInputTokens,
        row.outputTokens,
        row.reasoningTokens,
        formatInrFromMicroPaise(row.costMicroPaise),
        row.createdAt,
      ])
    );
  };

  const summary = report?.summary;

  return (
    <AppLayout
      title="Usage Analytics"
      subtitle="UTC-aligned token breakdown, model costs, and event history"
      actions={
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={loading || history.items.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] hover:bg-[#F3ECEA] dark:hover:bg-[#221D1D] px-3 py-1.5 text-xs font-medium text-[#181313] dark:text-[#F5F0F0] disabled:opacity-50 transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      }
    >
      <div className="space-y-6">
        {error && <ErrorBanner message={error} onRetry={() => loadAnalytics()} />}

        {/* Filters */}
        <Card className="p-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 pb-2">
              <Filter className="h-4 w-4" />
              <span>UTC Filters</span>
            </div>

            <div>
              <label htmlFor="fromDate" className="block text-[11px] font-medium text-slate-500 mb-1">
                From Date
              </label>
              <input
                id="fromDate"
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setPage(1);
                  setFromDate(e.target.value);
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="toDate" className="block text-[11px] font-medium text-slate-500 mb-1">
                To Date (inclusive)
              </label>
              <input
                id="toDate"
                type="date"
                value={toDate}
                onChange={(e) => {
                  setPage(1);
                  setToDate(e.target.value);
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="usageType" className="block text-[11px] font-medium text-slate-500 mb-1">
                Event Type
              </label>
              <select
                id="usageType"
                value={usageType}
                onChange={(e) => {
                  setPage(1);
                  setUsageType(e.target.value);
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="">All Types</option>
                <option value="API_CALL">API Calls</option>
                <option value="AI_TOKEN">AI Tokens</option>
              </select>
            </div>

            {(fromDate || toDate || usageType) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate("");
                  setToDate("");
                  setUsageType("");
                  setPage(1);
                }}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
              >
                Clear filters
              </button>
            )}
          </div>
        </Card>

        {/* Token Breakdown Summary */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <Card key={i} className="p-4 space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-6 w-20" />
              </Card>
            ))
          ) : (
            <>
              <Card className="p-4">
                <span className="text-xs text-slate-500 dark:text-slate-400">Input Tokens</span>
                <p className="mt-1.5 font-mono-num text-lg font-bold">
                  {formatNumber(summary?.input_tokens)}
                </p>
              </Card>
              <Card className="p-4">
                <span className="text-xs text-slate-500 dark:text-slate-400">Cached Input</span>
                <p className="mt-1.5 font-mono-num text-lg font-bold">
                  {formatNumber(summary?.cached_input_tokens)}
                </p>
              </Card>
              <Card className="p-4">
                <span className="text-xs text-slate-500 dark:text-slate-400">Output Tokens</span>
                <p className="mt-1.5 font-mono-num text-lg font-bold">
                  {formatNumber(summary?.output_tokens)}
                </p>
              </Card>
              <Card className="p-4">
                <span className="text-xs text-slate-500 dark:text-slate-400">Reasoning Tokens</span>
                <p className="mt-1.5 font-mono-num text-lg font-bold">
                  {formatNumber(summary?.reasoning_tokens)}
                </p>
              </Card>
              <Card className="p-4">
                <span className="text-xs text-slate-500 dark:text-slate-400">Total Cost (INR)</span>
                <p className="mt-1.5 font-mono-num text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  {formatInrFromMicroPaise(summary?.total_cost_micro_paise)}
                </p>
              </Card>
            </>
          )}
        </div>

        {/* Daily Chart + Model Table */}
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Daily Usage Volume" subtitle="API calls vs AI tokens (UTC)" />
            <div className="p-5 h-64">
              {loading ? (
                <Skeleton className="h-full w-full" />
              ) : dailyData.length === 0 ? (
                <EmptyState title="No data in selected range" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                    <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" />
                    <Tooltip />
                    <Bar dataKey="apiCalls" name="API Calls" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="aiTokens" name="AI Tokens" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Model-wise Consumption" subtitle="Tokens & INR cost per model" />
            {loading ? (
              <div className="p-5 space-y-2.5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : !report?.modelBreakdown?.length ? (
              <EmptyState title="No AI model usage found" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Model</th>
                      <th className="px-4 py-2.5 font-medium">Requests</th>
                      <th className="px-4 py-2.5 font-medium">Tokens</th>
                      <th className="px-4 py-2.5 font-medium">Cost (INR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {report.modelBreakdown.map((m) => (
                      <tr key={m.model_name}>
                        <td className="px-4 py-2.5 font-medium">{m.model_name}</td>
                        <td className="px-4 py-2.5 font-mono-num">{formatNumber(m.total_requests)}</td>
                        <td className="px-4 py-2.5 font-mono-num">{formatNumber(m.total_tokens)}</td>
                        <td className="px-4 py-2.5 font-mono-num">
                          {formatInrFromMicroPaise(m.cost_micro_paise)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Paginated History */}
        <Card>
          <CardHeader
            title="Usage Event History"
            subtitle={`${formatNumber(history.pagination.total)} total events`}
          />
          {loading ? (
            <div className="p-5 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : history.items.length === 0 ? (
            <EmptyState title="No usage events match these filters" />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">Model</th>
                      <th className="px-4 py-3 font-medium">Quantity</th>
                      <th className="px-4 py-3 font-medium">In / Cached / Out / Reason</th>
                      <th className="px-4 py-3 font-medium">Cost (INR)</th>
                      <th className="px-4 py-3 font-medium">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {history.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <StatusBadge status={item.usageType} />
                        </td>
                        <td className="px-4 py-3">{item.modelName || "—"}</td>
                        <td className="px-4 py-3 font-mono-num">{formatNumber(item.quantity)}</td>
                        <td className="px-4 py-3 font-mono-num text-slate-500">
                          {item.usageType === "AI_TOKEN"
                            ? `${formatNumber(item.inputTokens)} / ${formatNumber(item.cachedInputTokens)} / ${formatNumber(item.outputTokens)} / ${formatNumber(item.reasoningTokens)}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 font-mono-num">
                          {formatInrFromMicroPaise(item.costMicroPaise)}
                        </td>
                        <td className="px-4 py-3 text-slate-500">{formatDateTime(item.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 px-5 py-3 text-xs text-slate-500">
                <span>
                  Page {history.pagination.page} of {history.pagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= history.pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
