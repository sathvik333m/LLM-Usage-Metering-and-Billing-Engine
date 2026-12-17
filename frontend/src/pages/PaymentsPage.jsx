import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Receipt } from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import {
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  Skeleton,
  StatusBadge,
} from "../components/ui/Primitives";
import { paymentsApi } from "../api/services";
import { normalizeApiError } from "../api/client";
import { formatDateTime, formatInrFromPaise, formatNumber } from "../lib/format";

export default function PaymentsPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState({
    items: [],
    pagination: { page: 1, totalPages: 1, total: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPayments = useCallback(
    async (signal) => {
      setError("");
      setLoading(true);
      try {
        const res = await paymentsApi.list({ page, limit: 15 }, signal);
        setData(res);
      } catch (err) {
        const normalized = normalizeApiError(err);
        if (!normalized.cancelled) setError(normalized.message);
      } finally {
        setLoading(false);
      }
    },
    [page]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadPayments(controller.signal);
    return () => controller.abort();
  }, [loadPayments]);

  return (
    <AppLayout
      title="Payment History"
      subtitle="Tenant-scoped Razorpay transactions and order receipts"
    >
      <div className="space-y-6">
        {error && <ErrorBanner message={error} onRetry={() => loadPayments()} />}

        <Card>
          <CardHeader
            title="Transactions"
            subtitle={`${formatNumber(data.pagination.total)} payment record(s)`}
          />

          {loading ? (
            <div className="p-5 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No payments recorded yet"
              description="Upgrade to the Pro plan to see your Razorpay transactions here."
              action={
                <Link
                  to="/billing"
                  className="inline-flex items-center rounded-lg bg-[#A84B4B] hover:bg-[#923E3E] dark:bg-[#C87575] dark:hover:bg-[#D48787] dark:text-[#090909] px-4 py-2 text-xs font-semibold text-white"
                >
                  View Plans
                </Link>
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">Date</th>
                      <th className="px-5 py-3 font-medium">Plan</th>
                      <th className="px-5 py-3 font-medium">Amount</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium">Order / Payment Ref</th>
                      <th className="px-5 py-3 font-medium">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {data.items.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 text-slate-500">
                          {formatDateTime(p.createdAt)}
                        </td>
                        <td className="px-5 py-3 font-medium">{p.planName}</td>
                        <td className="px-5 py-3 font-mono-num font-semibold">
                          {formatInrFromPaise(p.amountPaise)}{" "}
                          <span className="text-slate-400 font-normal">{p.currency}</span>
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge status={p.status} />
                        </td>
                        <td className="px-5 py-3 font-mono-num text-[11px] text-slate-600 dark:text-slate-400">
                          <div>{p.razorpayPaymentId || "—"}</div>
                          <div className="text-slate-400">{p.razorpayOrderId || "—"}</div>
                        </td>
                        <td className="px-5 py-3 font-mono-num text-[11px] text-slate-500">
                          {p.receipt || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 px-5 py-3 text-xs text-slate-500">
                <span>
                  Page {data.pagination.page} of {data.pagination.totalPages}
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
                    disabled={page >= data.pagination.totalPages}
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
