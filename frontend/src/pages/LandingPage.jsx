import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Cpu,
  CreditCard,
  Database,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  Zap,
} from "lucide-react";
import { plansApi } from "../api/services";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { formatInrFromPaise, formatNumber } from "../lib/format";

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    plansApi
      .list(controller.signal)
      .then((data) => setPlans(data || []))
      .catch(() => setPlans([]))
      .finally(() => setPlansLoading(false));
    return () => controller.abort();
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF7F6] dark:bg-[#090909] text-[#181313] dark:text-[#F5F0F0]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#E8DFDD] dark:border-[#282222] bg-[#FAF7F6]/90 dark:bg-[#090909]/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt="LLM Tally"
              className="h-8 w-8 rounded-lg shadow-xs shrink-0"
            />
            <span className="text-base font-bold tracking-tight">LLM Tally</span>
          </Link>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-lg border border-[#E8DFDD] bg-white dark:border-[#282222] dark:bg-[#171414] p-2 text-[#181313] dark:text-[#F5F0F0] hover:bg-[#F3ECEA] dark:hover:bg-[#221D1D] transition-colors"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#A84B4B] hover:bg-[#923E3E] dark:bg-[#C87575] dark:hover:bg-[#D48787] dark:text-[#090909] px-4 py-2 text-sm font-semibold text-white transition-colors"
              >
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#6E6262] dark:text-[#A39A9A] hover:bg-[#F3ECEA] dark:hover:bg-[#171414] hover:text-[#181313] dark:hover:text-[#F5F0F0] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#A84B4B] hover:bg-[#923E3E] dark:bg-[#C87575] dark:hover:bg-[#D48787] dark:text-[#090909] px-4 py-2 text-sm font-semibold text-white transition-colors"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-12 pb-14 lg:pt-16 lg:pb-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E2BEBE] dark:border-[#C87575]/35 bg-[#F7EBEB] dark:bg-[#171414] px-3 py-1 text-xs font-medium text-[#8F3D3D] dark:text-[#C87575] mb-5">
              <Zap className="h-3.5 w-3.5" />
              <span>Multi-Tenant LLM Usage Metering &amp; Billing Engine</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#181313] dark:text-[#F5F0F0] leading-[1.12]">
              Meter every API call and AI token with ledger-grade precision.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#6E6262] dark:text-[#A39A9A] leading-relaxed max-w-2xl">
              Track input, cached, output, and reasoning tokens in real time. Enforce
              subscription quotas atomically with PostgreSQL row locks, and automate
              Pro upgrades via Razorpay.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to={isAuthenticated ? "/dashboard" : "/register"}
                className="inline-flex items-center gap-2 rounded-xl bg-[#A84B4B] hover:bg-[#923E3E] dark:bg-[#C87575] dark:hover:bg-[#D48787] dark:text-[#090909] px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors"
              >
                {isAuthenticated ? "Open Workspace" : "Start Free Workspace"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#plans"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] hover:bg-[#F3ECEA] dark:hover:bg-[#221D1D] px-5 py-3 text-sm font-semibold text-[#181313] dark:text-[#F5F0F0] transition-colors"
              >
                Compare Plans
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-2xl border border-[#E8DFDD] dark:border-[#282222] bg-[#090909] shadow-lg">
              <img
                src="/images/hero-visual.jpg"
                alt="Precision optical prism representing LLM usage metering"
                className="w-full aspect-[4/3] object-cover"
              />
              <div className="flex items-center justify-between border-t border-[#282222] bg-[#171414]/95 px-4 py-2.5 text-[11px] text-[#A39A9A]">
                <span className="font-medium text-[#F5F0F0]">Ledger-Grade Telemetry</span>
                <span className="font-mono-num text-[#C87575]">INR • Micro-Paise</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-[#E8DFDD] dark:border-[#282222] bg-[#F3ECEA]/60 dark:bg-[#0D0C0C] py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-xl font-semibold tracking-tight">How it works</h2>
          <p className="text-sm text-[#6E6262] dark:text-[#A39A9A] mt-1">
            Built for SaaS teams shipping AI-powered APIs.
          </p>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Register Tenant Workspace",
                desc: "Provision an isolated tenant with an active Free monthly subscription automatically inside a single PostgreSQL transaction.",
              },
              {
                step: "02",
                title: "Meter & Enforce Quotas",
                desc: "Record API calls and AI token usage with Idempotency-Key protection. Quotas are serialized via subscription row locks.",
              },
              {
                step: "03",
                title: "Analyze & Upgrade",
                desc: "Inspect daily usage, model-wise INR costs, and upgrade to Pro seamlessly through Razorpay Checkout and verified webhooks.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] p-5"
              >
                <span className="font-mono-num text-xs font-semibold text-[#A84B4B] dark:text-[#C87575]">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-base font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm text-[#6E6262] dark:text-[#A39A9A] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Plans Comparison */}
      <section id="plans" className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
        <div className="max-w-xl">
          <h2 className="text-2xl font-bold tracking-tight">Simple, predictable plans</h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Start free and upgrade to Pro when your workload scales. All prices in INR.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2 max-w-4xl">
          {plansLoading ? (
            <div className="col-span-2 text-sm text-slate-500">Loading plans...</div>
          ) : plans.length > 0 ? (
            plans.map((p) => {
              const isPro = p.code === "PRO";
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl border p-6 flex flex-col justify-between ${
                    isPro
                      ? "border-[#D8A3A3] dark:border-[#C87575]/50 bg-white dark:bg-[#171414] shadow-sm"
                      : "border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold">{p.name}</h3>
                      {isPro && (
                        <span className="rounded-full bg-[#F7EBEB] dark:bg-[#241A1A] px-2.5 py-0.5 text-xs font-medium text-[#8F3D3D] dark:text-[#C87575]">
                          Recommended
                        </span>
                      )}
                    </div>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="font-mono-num text-3xl font-bold">
                        {formatInrFromPaise(p.pricePaise)}
                      </span>
                      <span className="text-xs text-[#6E6262] dark:text-[#A39A9A]">/ {p.billingInterval.toLowerCase()}</span>
                    </div>

                    <ul className="mt-6 space-y-2.5 text-sm text-[#4A4040] dark:text-[#D1C8C8]">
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
                        <span>Idempotent usage metering &amp; daily analytics</span>
                      </li>
                      {isPro && (
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>Razorpay verified checkout &amp; webhook activation</span>
                        </li>
                      )}
                    </ul>
                  </div>

                  <Link
                    to={isAuthenticated ? "/billing" : "/register"}
                    className={`mt-7 block w-full rounded-xl py-2.5 text-center text-sm font-semibold transition-colors ${
                      isPro
                        ? "bg-[#A84B4B] hover:bg-[#923E3E] dark:bg-[#C87575] dark:hover:bg-[#D48787] dark:text-[#090909] text-white"
                        : "border border-[#E8DFDD] dark:border-[#282222] hover:bg-[#F3ECEA] dark:hover:bg-[#221D1D] text-[#181313] dark:text-[#F5F0F0]"
                    }`}
                  >
                    {isPro ? "Upgrade to Pro" : "Start with Free"}
                  </Link>
                </div>
              );
            })
          ) : (
            <div className="col-span-2 rounded-xl border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] p-6 text-sm text-[#6E6262] dark:text-[#A39A9A]">
              Plan catalog is available once the backend API is connected.
            </div>
          )}
        </div>
      </section>

      {/* Technical Highlights */}
      <section className="border-t border-[#E8DFDD] dark:border-[#282222] bg-[#F3ECEA]/60 dark:bg-[#0D0C0C] py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-xl font-semibold tracking-tight">Technical architecture</h2>
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Lock,
                title: "Idempotent Requests",
                desc: "SHA-256 request hashing + row locks prevent double-billing on retries.",
              },
              {
                icon: Cpu,
                title: "Integer Cost Math",
                desc: "BigInt micro-paise arithmetic eliminates floating-point drift.",
              },
              {
                icon: Database,
                title: "Advisory Job Locks",
                desc: "PostgreSQL advisory locks coordinate billing period renewals safely.",
              },
              {
                icon: ShieldCheck,
                title: "Verified Webhooks",
                desc: "HMAC-SHA256 verification and 5-minute processing leases.",
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-xl border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] p-4"
              >
                <Icon className="h-5 w-5 text-[#A84B4B] dark:text-[#C87575]" />
                <h3 className="mt-3 text-sm font-semibold">{title}</h3>
                <p className="mt-1 text-xs text-[#6E6262] dark:text-[#A39A9A] leading-relaxed">
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E8DFDD] dark:border-[#282222] py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#6E6262] dark:text-[#A39A9A]">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[#A84B4B] dark:text-[#C87575]" />
            <span>LLM Tally — Usage Metering &amp; Billing Engine</span>
          </div>
          <span>Powered by PostgreSQL, Express 5 &amp; Razorpay Test Mode</span>
        </div>
      </footer>
    </div>
  );
}
