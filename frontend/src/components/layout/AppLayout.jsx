import { useState } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import {
  BarChart3,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Receipt,
  Settings,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { StatusBadge } from "../ui/Primitives";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/analytics", label: "Usage Analytics", icon: BarChart3 },
  { to: "/billing", label: "Subscription & Billing", icon: CreditCard },
  { to: "/payments", label: "Payment History", icon: Receipt },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function AppLayout({ title, subtitle, actions, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, tenant, plan, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const SidebarContent = ({ onNavigate }) => (
    <div className="flex h-full flex-col justify-between px-3.5 py-5">
      <div>
        <Link
          to="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-2.5 px-2.5 mb-7"
        >
          <img
            src="/favicon.svg"
            alt="LLM Tally"
            className="h-8 w-8 rounded-lg shadow-xs shrink-0"
          />
          <div>
            <span className="text-sm font-bold tracking-tight text-[#181313] dark:text-[#F5F0F0]">
              LLM Tally
            </span>
            <p className="text-[11px] text-[#6E6262] dark:text-[#A39A9A] leading-none mt-0.5">
              Usage &amp; Billing
            </p>
          </div>
        </Link>

        <nav className="space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-white dark:bg-[#1E1919] text-[#8F3D3D] dark:text-[#F5F0F0] shadow-xs border border-[#E2BEBE] dark:border-[#C87575]/35"
                    : "text-[#6E6262] dark:text-[#A39A9A] hover:bg-white/60 dark:hover:bg-[#171414] hover:text-[#181313] dark:hover:text-[#F5F0F0]"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="space-y-3 pt-4">
        {plan?.code === "FREE" && (
          <div className="rounded-xl border border-[#E8DFDD] dark:border-[#2E2323] bg-white dark:bg-[#171414] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#A84B4B] dark:text-[#C87575]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Pro Plan</span>
            </div>
            <p className="mt-1 text-xs text-[#6E6262] dark:text-[#A39A9A] leading-relaxed">
              Scale to 50K API calls &amp; 5M AI tokens/month for ₹499.
            </p>
            <Link
              to="/billing"
              onClick={onNavigate}
              className="mt-3 block w-full rounded-lg bg-[#A84B4B] dark:bg-[#C87575] hover:bg-[#923E3E] dark:hover:bg-[#D48787] py-1.5 text-center text-xs font-semibold text-white dark:text-[#090909] transition-colors"
            >
              Upgrade Now
            </Link>
          </div>
        )}

        <div className="border-t border-[#E8DFDD] dark:border-[#282222] pt-3 px-1">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#181313] dark:text-[#F5F0F0]">
                {user?.fullName || "Account"}
              </p>
              <p className="truncate text-[11px] text-[#6E6262] dark:text-[#A39A9A]">
                {tenant?.name || user?.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-lg p-1.5 text-[#6E6262] dark:text-[#A39A9A] hover:bg-white dark:hover:bg-[#1E1919] hover:text-[#181313] dark:hover:text-[#F5F0F0] transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FAF7F6] dark:bg-[#090909]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-[#E8DFDD] dark:border-[#282222] bg-[#F3ECEA] dark:bg-[#100E0E]">
        <div className="sticky top-0 h-screen overflow-y-auto">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-[#F3ECEA] dark:bg-[#100E0E] border-r border-[#E8DFDD] dark:border-[#282222] h-full">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 rounded-lg p-1 text-[#6E6262] dark:text-[#A39A9A] hover:text-[#181313] dark:hover:text-[#F5F0F0]"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-[#E8DFDD] dark:border-[#282222] bg-[#FAF7F6]/90 dark:bg-[#090909]/90 backdrop-blur-md">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden rounded-lg p-1.5 text-[#181313] dark:text-[#F5F0F0] hover:bg-[#EFE8E6] dark:hover:bg-[#171414]"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-base font-semibold text-[#181313] dark:text-[#F5F0F0]">
                    {title}
                  </h1>
                  {plan?.code && <StatusBadge status={plan.code} />}
                </div>
                {subtitle && (
                  <p className="hidden sm:block truncate text-xs text-[#6E6262] dark:text-[#A39A9A]">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {actions}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] p-2 text-[#181313] dark:text-[#F5F0F0] hover:bg-[#F3ECEA] dark:hover:bg-[#211C1C] transition-colors"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
