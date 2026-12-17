import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { ArrowRight, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { normalizeApiError } from "../api/client";

export default function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      tenantName: "",
      fullName: "",
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values) => {
    setServerError("");
    try {
      await registerAccount(values);
      addToast({
        type: "success",
        title: "Workspace created",
        message: "Your Free plan subscription is now active.",
      });
      navigate("/dashboard", { replace: true });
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
            Create your tenant workspace
          </h1>
          <p className="mt-1 text-sm text-[#6E6262] dark:text-[#A39A9A]">
            Includes 1,000 API calls &amp; 100,000 AI tokens/month on the Free plan.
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
                htmlFor="tenantName"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Company / Tenant Name
              </label>
              <input
                id="tenantName"
                type="text"
                placeholder="Acme AI Labs"
                {...register("tenantName", {
                  required: "Company or tenant name is required.",
                  maxLength: { value: 150, message: "Maximum 150 characters." },
                })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.tenantName && (
                <p className="mt-1 text-xs text-rose-600">{errors.tenantName.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="fullName"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Your Full Name
              </label>
              <input
                id="fullName"
                type="text"
                placeholder="Ada Lovelace"
                {...register("fullName", {
                  required: "Full name is required.",
                  maxLength: { value: 150, message: "Maximum 150 characters." },
                })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Work Email
              </label>
              <input
                id="email"
                type="email"
                placeholder="ada@acme.ai"
                {...register("email", {
                  required: "Email address is required.",
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: "Enter a valid email address.",
                  },
                })}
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
                placeholder="Minimum 8 characters"
                {...register("password", {
                  required: "Password is required.",
                  minLength: { value: 8, message: "Password must be at least 8 characters." },
                })}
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
                  Creating workspace...
                </>
              ) : (
                <>
                  Create Workspace
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#6E6262] dark:text-[#A39A9A]">
            Already have a workspace?{" "}
            <Link
              to="/login"
              className="font-semibold text-[#A84B4B] dark:text-[#C87575] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
