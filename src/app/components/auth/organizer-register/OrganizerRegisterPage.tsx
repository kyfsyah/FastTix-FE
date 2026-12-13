"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus_Jakarta_Sans } from "next/font/google";
import {
  organizerInvitationService,
  ValidateOrganizerInvitationData,
} from "@/lib/organizerInvitation";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

interface ValidationState {
  token: string;
  valid: boolean;
  data?: ValidateOrganizerInvitationData;
  error?: string;
}

export default function OrganizerRegisterPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = (searchParams.get("token") || "").trim();

  const [validation, setValidation] = useState<ValidationState | null>(null);

  const [namaOrganizer, setNamaOrganizer] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [noHp, setNoHp] = useState("");
  const [alamat, setAlamat] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completedInfo, setCompletedInfo] = useState<{
    message: string;
    organizerName: string;
    email: string;
  } | null>(null);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await organizerInvitationService.validateInvitation(token);
        if (!cancelled) {
          setValidation({
            token,
            valid: true,
            data: res.data,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setValidation({
            token,
            valid: false,
            error:
              err instanceof Error
                ? err.message
                : "Invitation link is invalid or has expired.",
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const isMissingToken = !token;
  const isValidating =
    Boolean(token) && (!validation || validation.token !== token);
  const isValidInvitation =
    Boolean(token) &&
    validation?.token === token &&
    validation.valid &&
    Boolean(validation.data);
  const validationError =
    Boolean(token) && validation?.token === token && !validation.valid
      ? validation.error || "Invitation link is invalid or has expired."
      : null;

  const handleOrganizerNameChange = (val: string) => {
    setNamaOrganizer(val);
    if (!slugTouched) {
      setSlug(toSlug(val));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const cleanName = namaOrganizer.trim();
    const cleanSlug = slug.trim().toLowerCase();
    const cleanPhone = noHp.trim();

    if (!cleanName) {
      setSubmitError("Organizer name is required.");
      return;
    }

    if (!cleanSlug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
      setSubmitError(
        "Slug must contain only lowercase letters, numbers, and hyphens."
      );
      return;
    }

    if (cleanPhone && !/^\+?[0-9]{10,15}$/.test(cleanPhone)) {
      setSubmitError(
        "Phone number must be 10 to 15 digits (optional leading +)."
      );
      return;
    }

    if (password.length < 8) {
      setSubmitError("Password must be at least 8 characters.");
      return;
    }

    if (new Blob([password]).size > 72) {
      setSubmitError("Password must not exceed 72 bytes.");
      return;
    }

    if (password !== confirmPassword) {
      setSubmitError("Passwords do not match.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await organizerInvitationService.acceptInvitation({
        token,
        nama_organizer: cleanName,
        slug: cleanSlug,
        password,
        no_hp: cleanPhone || null,
        alamat: alamat.trim() || null,
        deskripsi: deskripsi.trim() || null,
      });

      setCompletedInfo({
        message:
          res.message ||
          "Organizer registration completed successfully. You can now sign in.",
        organizerName: res.data.organizer.nama_organizer,
        email: res.data.user.email,
      });

      setTimeout(() => {
        router.push("/login");
      }, 2000);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Failed to complete organizer registration."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`${jakarta.className} min-h-screen w-full flex bg-white text-[#111827]`}
    >
      {/* Left Blue Decorative Panel */}
      <div className="hidden lg:flex lg:w-[46%] relative overflow-hidden bg-[#1D35B8] items-center justify-center p-12">
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 1000 920"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <filter
              id="ringShadowOrganizer"
              x="-20%"
              y="-20%"
              width="140%"
              height="140%"
            >
              <feDropShadow
                dx="0"
                dy="6"
                stdDeviation="18"
                floodColor="#0A1563"
                floodOpacity="0.45"
              />
            </filter>
          </defs>
          <circle
            cx="115"
            cy="495"
            r="445"
            stroke="#2D47CC"
            strokeWidth="78"
          />
          <circle
            cx="635"
            cy="1285"
            r="755"
            stroke="#2D47CC"
            strokeWidth="78"
            filter="url(#ringShadowOrganizer)"
          />
        </svg>

        <div className="relative z-10 max-w-md text-white space-y-4">
          <span className="inline-block px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold tracking-wide uppercase">
            Organizer Onboarding
          </span>
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
            Launch &amp; manage your live events with FastTix.
          </h2>
          <p className="text-sm text-white/80 leading-relaxed">
            Accept your exclusive invitation to activate your organizer account,
            customize your organization profile, and start publishing events.
          </p>
        </div>
      </div>

      {/* Right Onboarding Form Panel */}
      <div className="w-full lg:w-[54%] min-h-screen flex items-center justify-center px-6 sm:px-12 py-10 bg-white overflow-y-auto">
        <div className="w-full max-w-[460px] my-auto">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center">
              <span className="text-[25px] font-extrabold tracking-[-0.02em] leading-none text-[#182677]">
                FastT<span className="text-[#F59E0B]">i</span>x
              </span>
            </Link>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#EEF4FF] text-[#1D63E8]">
              Organizer Invite
            </span>
          </div>

          {isMissingToken ? (
            <div className="mt-10 rounded-xl border border-rose-200 bg-rose-50 p-6 space-y-4">
              <h1 className="text-lg font-bold text-rose-900">
                Invitation Token Missing
              </h1>
              <p className="text-sm text-rose-700 leading-relaxed">
                This registration page requires a valid invitation link from
                your email. Please check your inbox and open the link provided
                by the FastTix team.
              </p>
              <div className="flex items-center gap-3 pt-1">
                <Link
                  href="/login"
                  className="px-4 py-2 rounded-lg bg-[#1D35B8] hover:bg-[#182677] text-white text-sm font-semibold transition"
                >
                  Go to Sign In
                </Link>
                <Link
                  href="/"
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition"
                >
                  Back to Home
                </Link>
              </div>
            </div>
          ) : isValidating ? (
            <div className="mt-10 rounded-xl border border-slate-200 bg-slate-50/70 p-8 text-center space-y-3">
              <div className="w-8 h-8 border-3 border-[#1D63E8] border-t-transparent rounded-full animate-spin mx-auto" />
              <h1 className="text-base font-bold text-slate-900">
                Verifying your invitation...
              </h1>
              <p className="text-xs text-slate-500">
                Please wait while we validate your registration link.
              </p>
            </div>
          ) : validationError ? (
            <div className="mt-10 rounded-xl border border-rose-200 bg-rose-50 p-6 space-y-4">
              <h1 className="text-lg font-bold text-rose-900">
                Invitation Unavailable
              </h1>
              <p className="text-sm text-rose-700 leading-relaxed">
                {validationError}
              </p>
              <p className="text-xs text-rose-600/90">
                If your link has expired or already been revoked, please contact
                a FastTix administrator to request a new invitation.
              </p>
              <div className="flex items-center gap-3 pt-1">
                <Link
                  href="/login"
                  className="px-4 py-2 rounded-lg bg-[#1D35B8] hover:bg-[#182677] text-white text-sm font-semibold transition"
                >
                  Sign In
                </Link>
                <Link
                  href="/"
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition"
                >
                  Back to Home
                </Link>
              </div>
            </div>
          ) : completedInfo ? (
            <div className="mt-10 rounded-xl border border-emerald-200 bg-emerald-50 p-6 space-y-4">
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
              <div>
                <h1 className="text-lg font-bold text-emerald-950">
                  Organizer Account Activated
                </h1>
                <p className="text-sm text-emerald-800 mt-1">
                  {completedInfo.message}
                </p>
              </div>
              <div className="rounded-lg bg-white border border-emerald-200/80 p-3.5 text-xs space-y-1 text-slate-700">
                <p>
                  <span className="font-semibold text-slate-900">
                    Organizer:
                  </span>{" "}
                  {completedInfo.organizerName}
                </p>
                <p>
                  <span className="font-semibold text-slate-900">
                    Login Email:
                  </span>{" "}
                  {completedInfo.email}
                </p>
              </div>
              <p className="text-xs text-emerald-700">
                Redirecting you to the Sign In page...
              </p>
              <div>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#1D35B8] hover:bg-[#182677] text-white text-sm font-semibold transition"
                >
                  Continue to Sign In
                </Link>
              </div>
            </div>
          ) : isValidInvitation && validation?.data ? (
            <>
              <div className="mt-8">
                <h1 className="text-[22px] font-bold text-[#111827] tracking-[-0.015em]">
                  Complete Organizer Registration
                </h1>
                <p className="mt-1.5 text-[13.5px] text-[#64748B]">
                  Set up your organization profile and password to activate
                  your account.
                </p>
              </div>

              {/* Invited Email Notice */}
              <div className="mt-5 rounded-xl border border-blue-100 bg-[#EEF4FF]/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1D63E8]">
                    Invited Email Address
                  </p>
                  <p className="text-sm font-bold text-slate-900 truncate mt-0.5">
                    {validation.data.email}
                  </p>
                </div>
                {validation.data.expires_at && (
                  <span className="text-[11px] text-slate-500 shrink-0">
                    Valid until{" "}
                    {new Date(validation.data.expires_at).toLocaleString(
                      "en-US",
                      {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }
                    )}
                  </span>
                )}
              </div>

              {submitError && (
                <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2">
                  <svg
                    className="w-4 h-4 mt-0.5 shrink-0 text-red-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                  <span>{submitError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="nama_organizer"
                    className="block text-[13px] font-semibold text-[#111827] mb-1.5"
                  >
                    Organizer Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="nama_organizer"
                    type="text"
                    required
                    disabled={submitting}
                    value={namaOrganizer}
                    onChange={(e) => handleOrganizerNameChange(e.target.value)}
                    placeholder="e.g. FastTix Live Creative"
                    className="w-full h-[42px] px-3.5 rounded-[8px] border border-[#E2E8F0] bg-white text-[13.5px] text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D35B8] focus:ring-2 focus:ring-[#1D35B8]/15 disabled:bg-gray-50 transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="slug"
                    className="block text-[13px] font-semibold text-[#111827] mb-1.5"
                  >
                    Organization Slug <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="slug"
                    type="text"
                    required
                    disabled={submitting}
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value);
                    }}
                    placeholder="fasttix-live-creative"
                    className="w-full h-[42px] px-3.5 rounded-[8px] border border-[#E2E8F0] bg-white font-mono text-[13px] text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D35B8] focus:ring-2 focus:ring-[#1D35B8]/15 disabled:bg-gray-50 transition-all"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Use lowercase letters, numbers, and hyphens only.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="no_hp"
                      className="block text-[13px] font-semibold text-[#111827] mb-1.5"
                    >
                      Phone Number
                    </label>
                    <input
                      id="no_hp"
                      type="tel"
                      disabled={submitting}
                      value={noHp}
                      onChange={(e) => setNoHp(e.target.value)}
                      placeholder="081234567890"
                      className="w-full h-[42px] px-3.5 rounded-[8px] border border-[#E2E8F0] bg-white text-[13.5px] text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D35B8] focus:ring-2 focus:ring-[#1D35B8]/15 disabled:bg-gray-50 transition-all"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="alamat"
                      className="block text-[13px] font-semibold text-[#111827] mb-1.5"
                    >
                      Address
                    </label>
                    <input
                      id="alamat"
                      type="text"
                      disabled={submitting}
                      value={alamat}
                      onChange={(e) => setAlamat(e.target.value)}
                      placeholder="Jakarta, Indonesia"
                      className="w-full h-[42px] px-3.5 rounded-[8px] border border-[#E2E8F0] bg-white text-[13.5px] text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D35B8] focus:ring-2 focus:ring-[#1D35B8]/15 disabled:bg-gray-50 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="deskripsi"
                    className="block text-[13px] font-semibold text-[#111827] mb-1.5"
                  >
                    Description
                  </label>
                  <textarea
                    id="deskripsi"
                    rows={2}
                    disabled={submitting}
                    value={deskripsi}
                    onChange={(e) => setDeskripsi(e.target.value)}
                    placeholder="Short overview of your event organizer team (optional)"
                    className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#E2E8F0] bg-white text-[13.5px] text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D35B8] focus:ring-2 focus:ring-[#1D35B8]/15 disabled:bg-gray-50 transition-all"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="password"
                      className="block text-[13px] font-semibold text-[#111827] mb-1.5"
                    >
                      Password <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={8}
                        disabled={submitting}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min. 8 characters"
                        className="w-full h-[42px] pl-3.5 pr-10 rounded-[8px] border border-[#E2E8F0] bg-white text-[13.5px] text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D35B8] focus:ring-2 focus:ring-[#1D35B8]/15 disabled:bg-gray-50 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#64748B] cursor-pointer"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-[18px] h-[18px]"
                          >
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        ) : (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-[18px] h-[18px]"
                          >
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="confirm_password"
                      className="block text-[13px] font-semibold text-[#111827] mb-1.5"
                    >
                      Confirm Password <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="confirm_password"
                        type={showConfirmPassword ? "text" : "password"}
                        required
                        minLength={8}
                        disabled={submitting}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className={`w-full h-[42px] pl-3.5 pr-10 rounded-[8px] border bg-white text-[13.5px] text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 disabled:bg-gray-50 transition-all ${
                          confirmPassword.length > 0 &&
                          password !== confirmPassword
                            ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15"
                            : "border-[#E2E8F0] focus:border-[#1D35B8] focus:ring-[#1D35B8]/15"
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowConfirmPassword((prev) => !prev)
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#64748B] cursor-pointer"
                        aria-label={
                          showConfirmPassword
                            ? "Hide confirm password"
                            : "Show confirm password"
                        }
                      >
                        {showConfirmPassword ? (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-[18px] h-[18px]"
                          >
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        ) : (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-[18px] h-[18px]"
                          >
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </svg>
                        )}
                      </button>
                    </div>
                    {confirmPassword.length > 0 &&
                      password !== confirmPassword && (
                        <p className="text-[11px] text-rose-600 mt-1">
                          Passwords do not match.
                        </p>
                      )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 w-full h-[44px] rounded-[8px] bg-[#1D35B8] hover:bg-[#182677] active:bg-[#152068] disabled:bg-[#98A8F8] text-white font-semibold text-[13.5px] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {submitting
                    ? "Completing Registration..."
                    : "Complete Registration"}
                </button>
              </form>
            </>
          ) : null}

          <div className="mt-6 text-center">
            <p className="text-[13px] text-[#64748B]">
              Already activated your organizer account?{" "}
              <Link
                href="/login"
                className="font-medium text-[#1D35B8] hover:underline transition-colors"
              >
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
