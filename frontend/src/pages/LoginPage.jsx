import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { ArrowRight, Loader2 } from "lucide-react";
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
    <div className="min-h-screen flex items-center justify-center bg-[#FAF7F6] dark:bg-[#090909] px-4 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center justify-center gap-2.5 mb-8">
          <img
            src="/favicon.svg"
            alt="LLM Tally"
            className="h-9 w-9 rounded-lg shadow-xs shrink-0"
          />
          <span className="text-lg font-bold tracking-tight text-[#181313] dark:text-[#F5F0F0]">
            LLM Tally
          </span>
        </Link>

        <div className="rounded-2xl border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] p-7 shadow-xs">
          <h1 className="text-xl font-bold text-[#181313] dark:text-[#F5F0F0]">
            Sign in to your workspace
          </h1>
          <p className="mt-1 text-sm text-[#6E6262] dark:text-[#A39A9A]">
            Access your metering dashboard, analytics, and billing.
          </p>

          {serverError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Email Address
              </label>
              <input
                id="email"
                type="email"
                placeholder="ada@acme.ai"
                {...register("email", { required: "Email is required." })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                placeholder="••••••••"
                {...register("password", { required: "Password is required." })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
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
      </div>
    </div>
  );
}
