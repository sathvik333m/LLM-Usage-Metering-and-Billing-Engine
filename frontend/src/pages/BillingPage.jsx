import { useCallback, useEffect, useState } from "react";
import { Check, CreditCard, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import {
  Card,
  CardHeader,
  ConfirmModal,
  ErrorBanner,
  Skeleton,
  StatusBadge,
} from "../components/ui/Primitives";
import { paymentsApi, plansApi, subscriptionsApi } from "../api/services";
import { normalizeApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatDate, formatInrFromPaise, formatNumber } from "../lib/format";

export default function BillingPage() {
  const { user, tenant, refreshSession } = useAuth();
  const { addToast } = useToast();

  const [overview, setOverview] = useState(null);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [upgrading, setUpgrading] = useState(false);

  const loadBilling = useCallback(async (signal) => {
    setError("");
    setLoading(true);
    try {
      const [subData, planList] = await Promise.all([
        subscriptionsApi.getCurrent(signal),
        plansApi.list(signal),
      ]);
      setOverview(subData);
      setPlans(planList || []);
    } catch (err) {
      const normalized = normalizeApiError(err);
      if (!normalized.cancelled) setError(normalized.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadBilling(controller.signal);
    return () => controller.abort();
  }, [loadBilling]);

  const handleStartUpgrade = async () => {
    if (upgrading) return;
    setUpgrading(true);

    try {
      const orderData = await paymentsApi.createOrder("PRO");
      setConfirmOpen(false);

      if (!window.Razorpay) {
        addToast({
          type: "error",
          title: "Checkout unavailable",
          message: "Razorpay Checkout script failed to load. Please refresh the page.",
        });
        setUpgrading(false);
        return;
      }

      const options = {
        key: orderData.keyId,
        amount: orderData.order.amount,
        currency: orderData.order.currency,
        name: "LLM Tally",
        description: "Pro Monthly Subscription",
        order_id: orderData.order.id,
        prefill: {
          name: user?.fullName || "",
          email: user?.email || "",
        },
        notes: {
          tenantName: tenant?.name || "",
        },
        handler: async (response) => {
          try {
            await paymentsApi.verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            addToast({
              type: "success",
              title: "Pro plan activated",
              message: "Payment verified by server and your Pro subscription is now active.",
            });
            await Promise.all([loadBilling(), refreshSession()]);
          } catch (verifyErr) {
            addToast({
              type: "error",
              title: "Verification failed",
              message: normalizeApiError(verifyErr).message,
            });
          } finally {
            setUpgrading(false);
          }
        },
        modal: {
          ondismiss: () => {
            setUpgrading(false);
            addToast({
              type: "info",
              title: "Checkout closed",
              message: "Payment was not completed.",
            });
          },
        },
        theme: { color: "#4f46e5" },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (resp) => {
        setUpgrading(false);
        addToast({
          type: "error",
          title: "Payment failed",
          message: resp?.error?.description || "Razorpay payment failed.",
        });
      });
      rzp.open();
    } catch (err) {
      setConfirmOpen(false);
      setUpgrading(false);
      addToast({
        type: "error",
        title: "Unable to create order",
        message: normalizeApiError(err).message,
      });
    }
  };

  const sub = overview?.subscription;
  const currentPlan = overview?.plan;
  const isProActive = currentPlan?.code === "PRO" && sub?.status === "ACTIVE";

  return (
    <AppLayout
      title="Subscription & Billing"
      subtitle="Manage your active plan, limits, and Razorpay Test Mode upgrades"
    >
      <div className="space-y-6">
        {error && <ErrorBanner message={error} onRetry={() => loadBilling()} />}

        {/* Current Subscription Card */}
        <Card>
          <CardHeader
            title="Current Subscription"
            subtitle="Active billing cycle and monthly quota limits"
            action={sub?.status && <StatusBadge status={sub.status} />}
          />
          {loading ? (
            <div className="p-5 grid gap-4 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : (
            <div className="p-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Plan</p>
                <p className="mt-1 text-lg font-bold">{currentPlan?.name || "—"}</p>
                <p className="text-xs text-slate-500 font-mono-num">
                  {currentPlan ? `${formatInrFromPaise(currentPlan.pricePaise)} / month` : ""}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Period Start</p>
                <p className="mt-1 text-sm font-semibold">{formatDate(sub?.currentPeriodStart)}</p>
                <p className="text-xs text-slate-500">Provider: {sub?.provider || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Period End</p>
                <p className="mt-1 text-sm font-semibold">{formatDate(sub?.currentPeriodEnd)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Monthly Limits</p>
                <p className="mt-1 text-xs font-mono-num">
                  {formatNumber(currentPlan?.apiCallLimit)} API calls
                </p>
                <p className="text-xs font-mono-num text-slate-500">
                  {formatNumber(currentPlan?.aiTokenLimit)} AI tokens
                </p>
              </div>
            </div>
          )}
        </Card>

        {/* Plan Comparison */}
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
            Available Plans
          </h2>
          <div className="grid gap-5 md:grid-cols-2">
            {loading ? (
              Array.from({ length: 2 }).map((_, i) => (
                <Card key={i} className="p-6 space-y-4">
                  <Skeleton className="h-6 w-32" />
                  <Skeleton className="h-8 w-24" />
                  <Skeleton className="h-24 w-full" />
                </Card>
              ))
            ) : (
              plans.map((p) => {
                const isCurrent = currentPlan?.code === p.code && sub?.status === "ACTIVE";
                const isPro = p.code === "PRO";
                return (
                  <Card
                    key={p.id}
                    className={`p-6 flex flex-col justify-between ${
                      isPro ? "border-[#D8A3A3] dark:border-[#C87575]/50" : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-bold">{p.name}</h3>
                          {isCurrent && <StatusBadge status="ACTIVE" label="CURRENT" />}
                        </div>
                        {isPro && <Sparkles className="h-4 w-4 text-[#A84B4B] dark:text-[#C87575]" />}
                      </div>

                      <div className="mt-3 flex items-baseline gap-1">
                        <span className="font-mono-num text-3xl font-bold">
                          {formatInrFromPaise(p.pricePaise)}
                        </span>
                        <span className="text-xs text-slate-500">/ month</span>
                      </div>

                      <ul className="mt-5 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>
                            <strong className="font-mono-num">{formatNumber(p.apiCallLimit)}</strong>{" "}
                            API calls / month
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>
                            <strong className="font-mono-num">{formatNumber(p.aiTokenLimit)}</strong>{" "}
                            AI tokens / month
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>
                            {isPro
                              ? "Razorpay Test Mode checkout & signature verification"
                              : "Automatic monthly renewal"}
                          </span>
                        </li>
                      </ul>
                    </div>

                    <div className="mt-6">
                      {isPro ? (
                        isProActive ? (
                          <button
                            type="button"
                            disabled
                            className="w-full rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 py-2.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300"
                          >
                            Pro Plan Active
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={upgrading || overview?.hasPendingUpgrade}
                            onClick={() => setConfirmOpen(true)}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#A84B4B] hover:bg-[#923E3E] dark:bg-[#C87575] dark:hover:bg-[#D48787] dark:text-[#090909] disabled:opacity-60 py-2.5 text-sm font-semibold text-white transition-colors"
                          >
                            {upgrading ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Processing...
                              </>
                            ) : overview?.hasPendingUpgrade ? (
                              "Pending Order Exists"
                            ) : (
                              <>
                                <CreditCard className="h-4 w-4" />
                                Upgrade to Pro (₹499/mo)
                              </>
                            )}
                          </button>
                        )
                      ) : (
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 py-2.5 text-center text-xs font-medium text-slate-500">
                          {isCurrent ? "Your current plan" : "Default starter tier"}
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>
            Payments are verified server-side via HMAC signature and Razorpay Payment Fetch API before activating Pro.
          </span>
        </div>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="Upgrade to Pro Plan"
        description="You will be charged ₹499.00 (Razorpay Test Mode) for a 1-month Pro subscription with 50,000 API calls and 5,000,000 AI tokens."
        confirmLabel="Proceed to Razorpay"
        loading={upgrading}
        onConfirm={handleStartUpgrade}
        onClose={() => setConfirmOpen(false)}
      />
    </AppLayout>
  );
}
