import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { normalizeApiError } from "../api/client";

export default function LoginPage() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState("");

  const redirectTo = location.state?.from?.pathname || "/dashboard";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values) => {
    setServerError("");
    try {
      await login(values);
      addToast({
        type: "success",
        title: "Signed in",
        message: "Welcome back to LLM Tally.",
      });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError(normalized.message);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#FAF7F6] dark:bg-[#090909]">
      {/* Left: Form Column */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt="LLM Tally"
              className="h-8 w-8 rounded-lg shadow-xs shrink-0"
            />
            <span className="text-base font-bold tracking-tight text-[#181313] dark:text-[#F5F0F0]">
              LLM Tally
            </span>
          </Link>
        </div>

        <div className="mx-auto w-full max-w-sm py-10">
          <h1 className="text-2xl font-bold tracking-tight text-[#181313] dark:text-[#F5F0F0]">
            Sign in to your workspace
          </h1>
          <p className="mt-1.5 text-sm text-[#6E6262] dark:text-[#A39A9A]">
            Access your metering dashboard, analytics, and billing.
          </p>

          {serverError && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-[#E2BEBE] dark:border-[#C87575]/50 bg-[#F7EBEB] dark:bg-[#241A1A] px-3.5 py-2.5 text-xs text-[#8F3D3D] dark:text-[#E5B0B0]"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-4" noValidate>
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium text-[#181313] dark:text-[#F5F0F0] mb-1.5"
              >
                Email Address
              </label>
              <input
                id="email"
                type="email"
                placeholder="ada@acme.ai"
                {...register("email", { required: "Email is required." })}
                className="w-full rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] px-3.5 py-2.5 text-sm text-[#181313] dark:text-[#F5F0F0] focus:border-[#A84B4B] dark:focus:border-[#C87575] focus:outline-none focus:ring-2 focus:ring-[#A84B4B]/20 dark:focus:ring-[#C87575]/20"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-[#A84B4B] dark:text-[#C87575]">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-medium text-[#181313] dark:text-[#F5F0F0] mb-1.5"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                placeholder="••••••••"
                {...register("password", { required: "Password is required." })}
                className="w-full rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] px-3.5 py-2.5 text-sm text-[#181313] dark:text-[#F5F0F0] focus:border-[#A84B4B] dark:focus:border-[#C87575] focus:outline-none focus:ring-2 focus:ring-[#A84B4B]/20 dark:focus:ring-[#C87575]/20"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-[#A84B4B] dark:text-[#C87575]">
                  {errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#A84B4B] hover:bg-[#923E3E] dark:bg-[#C87575] dark:hover:bg-[#D48787] dark:text-[#090909] disabled:opacity-60 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#6E6262] dark:text-[#A39A9A]">
            New to LLM Tally?{" "}
            <Link
              to="/register"
              className="font-semibold text-[#A84B4B] dark:text-[#C87575] hover:underline"
            >
              Register a tenant
            </Link>
          </p>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[#6E6262] dark:text-[#A39A9A]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#A84B4B] dark:text-[#C87575]" />
          <span>Protected with HttpOnly JWT cookies &amp; tenant-scoped isolation</span>
        </div>
      </div>

      {/* Right: Editorial Visual Panel */}
      <div className="hidden lg:block relative overflow-hidden bg-[#090909] border-l border-[#E8DFDD] dark:border-[#282222]">
        <img
          src="/images/auth-visual.jpg"
          alt="Abstract 3D metering monoliths"
          className="absolute inset-0 h-full w-full object-cover opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090909] via-[#090909]/45 to-transparent" />
        <div className="relative z-10 flex h-full flex-col justify-end p-12 text-[#F5F0F0]">
          <div className="max-w-md">
            <span className="inline-block rounded-full border border-[#C87575]/40 bg-[#171414]/80 px-3 py-1 text-[11px] font-medium text-[#C87575] mb-4">
              Multi-Tenant Billing Engine
            </span>
            <h2 className="text-2xl font-semibold tracking-tight leading-snug">
              Every API call and AI token, metered with ledger-grade precision.
            </h2>
            <p className="mt-2.5 text-sm text-[#A39A9A] leading-relaxed">
              Row-locked quota enforcement, micro-paise integer costing, and verified
              Razorpay subscriptions in one unified workspace.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-[11px] text-[#D1C8C8]">
              <span className="rounded-md border border-[#282222] bg-[#171414]/90 px-2.5 py-1">
                SHA-256 Idempotency
              </span>
              <span className="rounded-md border border-[#282222] bg-[#171414]/90 px-2.5 py-1">
                BigInt Micro-Paise
              </span>
              <span className="rounded-md border border-[#282222] bg-[#171414]/90 px-2.5 py-1">
                Razorpay Verified
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
