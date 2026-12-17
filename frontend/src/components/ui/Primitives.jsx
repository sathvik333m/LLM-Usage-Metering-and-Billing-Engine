import { AlertTriangle, Inbox, RefreshCw, X } from "lucide-react";

export function Card({ children, className = "" }) {
  return (
    <div
      className={`rounded-xl border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] shadow-xs ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#EFE8E6] dark:border-[#282222]">
      <div>
        <h3 className="text-sm font-semibold text-[#181313] dark:text-[#F5F0F0]">{title}</h3>
        {subtitle && (
          <p className="text-xs text-[#6E6262] dark:text-[#A39A9A] mt-0.5">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

const BADGE_STYLES = {
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60",
  CAPTURED: "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60",
  AUTHORIZED: "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60",
  PENDING: "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60",
  CREATED: "bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200/80 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
  FAILED: "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60",
  REFUNDED: "bg-purple-50 text-purple-700 border-purple-200/80 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800/60",
  API_CALL: "bg-[#F7EBEB] text-[#8F3D3D] border-[#E8CECE] dark:bg-[#241A1A] dark:text-[#E5B0B0] dark:border-[#C87575]/30",
  AI_TOKEN: "bg-[#F4E3E3] text-[#7D3232] border-[#DFBCBC] dark:bg-[#241A1A] dark:text-[#C87575] dark:border-[#C87575]/40",
  FREE: "bg-[#F3ECEA] text-[#574C4C] border-[#E3D7D4] dark:bg-[#211D1D] dark:text-[#D1C8C8] dark:border-[#332B2B]",
  PRO: "bg-[#F7EBEB] text-[#8F3D3D] border-[#E2BEBE] dark:bg-[#2A1B1B] dark:text-[#E8A0A0] dark:border-[#C87575]/45",
};

export function StatusBadge({ status, label }) {
  const key = String(status || "").toUpperCase();
  const style =
    BADGE_STYLES[key] ||
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide ${style}`}
    >
      {label || key}
    </span>
  );
}

export function Skeleton({ className = "h-4 w-full" }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-[#EFE8E6] dark:bg-[#252020] ${className}`}
    />
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="h-11 w-11 rounded-full bg-[#F3ECEA] dark:bg-[#211D1D] flex items-center justify-center text-[#8A7D7D] dark:text-[#A39A9A] mb-3">
        <Icon className="h-5 w-5" />
      </div>
      <p className="text-sm font-medium text-[#181313] dark:text-[#F5F0F0]">{title}</p>
      {description && (
        <p className="text-xs text-[#6E6262] dark:text-[#A39A9A] mt-1 max-w-sm">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-4 py-3 text-sm text-rose-800 dark:text-rose-200"
    >
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-3 py-1 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  loading = false,
  onConfirm,
  onClose,
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <h3 className="text-base font-semibold text-[#181313] dark:text-[#F5F0F0]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-[#8A7D7D] hover:text-[#181313] dark:text-[#A39A9A] dark:hover:text-[#F5F0F0]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-sm text-[#6E6262] dark:text-[#A39A9A]">{description}</p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg border border-[#E8DFDD] dark:border-[#2F2828] px-3.5 py-2 text-sm font-medium text-[#181313] dark:text-[#F5F0F0] hover:bg-[#FAF7F6] dark:hover:bg-[#221D1D] transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="rounded-lg bg-[#A84B4B] hover:bg-[#923E3E] dark:bg-[#C87575] dark:hover:bg-[#D48787] dark:text-[#090909] disabled:opacity-60 px-4 py-2 text-sm font-semibold text-white transition-colors"
          >
            {loading ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
