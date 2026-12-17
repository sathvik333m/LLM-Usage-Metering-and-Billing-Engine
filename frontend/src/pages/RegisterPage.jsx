import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { ArrowRight, Check, Loader2 } from "lucide-react";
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

        <div className="mx-auto w-full max-w-sm py-8">
          <h1 className="text-2xl font-bold tracking-tight text-[#181313] dark:text-[#F5F0F0]">
            Create your tenant workspace
          </h1>
          <p className="mt-1.5 text-sm text-[#6E6262] dark:text-[#A39A9A]">
            Includes 1,000 API calls &amp; 100,000 AI tokens/month on the Free plan.
          </p>

          {serverError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-[#E2BEBE] dark:border-[#C87575]/50 bg-[#F7EBEB] dark:bg-[#241A1A] px-3.5 py-2.5 text-xs text-[#8F3D3D] dark:text-[#E5B0B0]"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div>
              <label
                htmlFor="tenantName"
                className="block text-xs font-medium text-[#181313] dark:text-[#F5F0F0] mb-1.5"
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
                className="w-full rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] px-3.5 py-2 text-sm text-[#181313] dark:text-[#F5F0F0] focus:border-[#A84B4B] dark:focus:border-[#C87575] focus:outline-none focus:ring-2 focus:ring-[#A84B4B]/20 dark:focus:ring-[#C87575]/20"
              />
              {errors.tenantName && (
                <p className="mt-1 text-xs text-[#A84B4B] dark:text-[#C87575]">
                  {errors.tenantName.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="fullName"
                className="block text-xs font-medium text-[#181313] dark:text-[#F5F0F0] mb-1.5"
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
                className="w-full rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] px-3.5 py-2 text-sm text-[#181313] dark:text-[#F5F0F0] focus:border-[#A84B4B] dark:focus:border-[#C87575] focus:outline-none focus:ring-2 focus:ring-[#A84B4B]/20 dark:focus:ring-[#C87575]/20"
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-[#A84B4B] dark:text-[#C87575]">
                  {errors.fullName.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium text-[#181313] dark:text-[#F5F0F0] mb-1.5"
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
                className="w-full rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] px-3.5 py-2 text-sm text-[#181313] dark:text-[#F5F0F0] focus:border-[#A84B4B] dark:focus:border-[#C87575] focus:outline-none focus:ring-2 focus:ring-[#A84B4B]/20 dark:focus:ring-[#C87575]/20"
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
                placeholder="Minimum 8 characters"
                {...register("password", {
                  required: "Password is required.",
                  minLength: { value: 8, message: "Password must be at least 8 characters." },
                })}
                className="w-full rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] px-3.5 py-2 text-sm text-[#181313] dark:text-[#F5F0F0] focus:border-[#A84B4B] dark:focus:border-[#C87575] focus:outline-none focus:ring-2 focus:ring-[#A84B4B]/20 dark:focus:ring-[#C87575]/20"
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

        <div className="text-[11px] text-[#6E6262] dark:text-[#A39A9A]">
          Free plan renews monthly automatically. Upgrade to Pro anytime.
        </div>
      </div>

      {/* Right: Editorial Visual Panel */}
      <div className="hidden lg:block relative overflow-hidden bg-[#090909] border-l border-[#E8DFDD] dark:border-[#282222]">
        <img
          src="/images/auth-visual.jpg"
          alt="Abstract 3D metering monoliths"
          className="absolute inset-0 h-full w-full object-cover opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090909] via-[#090909]/50 to-transparent" />
        <div className="relative z-10 flex h-full flex-col justify-end p-12 text-[#F5F0F0]">
          <div className="max-w-md">
            <span className="inline-block rounded-full border border-[#C87575]/40 bg-[#171414]/80 px-3 py-1 text-[11px] font-medium text-[#C87575] mb-4">
              Instant Provisioning
            </span>
            <h2 className="text-2xl font-semibold tracking-tight leading-snug">
              Start metering your LLM &amp; API workloads in under a minute.
            </h2>
            <ul className="mt-4 space-y-2 text-sm text-[#D1C8C8]">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#C87575]" />
                <span>1,000 API calls &amp; 100,000 AI tokens/month free</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#C87575]" />
                <span>Isolated tenant ledger &amp; UTC daily analytics</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#C87575]" />
                <span>Seamless Pro upgrade via Razorpay Test Mode</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
