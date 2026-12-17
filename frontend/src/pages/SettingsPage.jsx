import { Moon, Sun } from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import { Card, CardHeader, StatusBadge } from "../components/ui/Primitives";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { formatDate, formatInrFromPaise, formatNumber } from "../lib/format";

export default function SettingsPage() {
  const { user, tenant, subscription, plan } = useAuth();
  const { theme, setTheme } = useTheme();

  return (
    <AppLayout
      title="Settings"
      subtitle="Tenant workspace, account details, and appearance preferences"
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Tenant Workspace" subtitle="Isolated multi-tenant organization record" />
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 px-5 text-sm">
            <div className="py-3.5 flex justify-between gap-4">
              <dt className="text-slate-500">Tenant Name</dt>
              <dd className="font-medium text-right">{tenant?.name || "—"}</dd>
            </div>
            <div className="py-3.5 flex justify-between gap-4">
              <dt className="text-slate-500">Tenant ID</dt>
              <dd className="font-mono-num text-xs text-slate-600 dark:text-slate-300 text-right break-all">
                {tenant?.id || "—"}
              </dd>
            </div>
            <div className="py-3.5 flex justify-between gap-4">
              <dt className="text-slate-500">Created On</dt>
              <dd className="text-right">{formatDate(tenant?.created_at)}</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <CardHeader title="Account Profile" subtitle="Authenticated user session" />
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 px-5 text-sm">
            <div className="py-3.5 flex justify-between gap-4">
              <dt className="text-slate-500">Full Name</dt>
              <dd className="font-medium text-right">{user?.fullName || "—"}</dd>
            </div>
            <div className="py-3.5 flex justify-between gap-4">
              <dt className="text-slate-500">Email</dt>
              <dd className="text-right">{user?.email || "—"}</dd>
            </div>
            <div className="py-3.5 flex justify-between gap-4">
              <dt className="text-slate-500">Role</dt>
              <dd className="text-right">
                <StatusBadge status={user?.role || "OWNER"} />
              </dd>
            </div>
          </dl>
        </Card>

        <Card>
          <CardHeader title="Subscription Summary" subtitle="Current plan & billing period" />
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 px-5 text-sm">
            <div className="py-3.5 flex justify-between gap-4">
              <dt className="text-slate-500">Plan</dt>
              <dd className="font-medium text-right">
                {plan?.name || "—"} ({formatInrFromPaise(plan?.price_paise || 0)}/mo)
              </dd>
            </div>
            <div className="py-3.5 flex justify-between gap-4">
              <dt className="text-slate-500">Status</dt>
              <dd className="text-right">
                {subscription?.status ? <StatusBadge status={subscription.status} /> : "—"}
              </dd>
            </div>
            <div className="py-3.5 flex justify-between gap-4">
              <dt className="text-slate-500">Monthly Quotas</dt>
              <dd className="font-mono-num text-xs text-right">
                {formatNumber(plan?.api_call_limit)} calls / {formatNumber(plan?.ai_token_limit)} tokens
              </dd>
            </div>
          </dl>
        </Card>

        <Card>
          <CardHeader title="Appearance" subtitle="Choose your preferred interface theme" />
          <div className="p-5 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-medium transition-colors ${
                theme === "light"
                  ? "border-[#A84B4B] bg-[#F7EBEB] text-[#8F3D3D]"
                  : "border-[#E8DFDD] dark:border-[#282222] text-[#6E6262] dark:text-[#A39A9A]"
              }`}
            >
              <Sun className="h-4 w-4" />
              Light
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-medium transition-colors ${
                theme === "dark"
                  ? "border-[#C87575] bg-[#241A1A] text-[#F5F0F0]"
                  : "border-slate-200 dark:border-[#282222] text-slate-600 dark:text-[#A39A9A]"
              }`}
            >
              <Moon className="h-4 w-4" />
              Dark
            </button>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
