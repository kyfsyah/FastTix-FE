"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { authService, User } from "@/lib/auth";

export type ChangePasswordVariant = "dashboard" | "customer";

interface ChangePasswordPanelProps {
  variant?: ChangePasswordVariant;
}

interface PasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
  show: boolean;
  onToggleShow: () => void;
  accentRingClass: string;
  required?: boolean;
  disabled?: boolean;
  hint?: React.ReactNode;
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  show,
  onToggleShow,
  accentRingClass,
  required = true,
  disabled = false,
  hint,
}: PasswordInputProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[13px] font-semibold text-slate-700 mb-2"
      >
        {label} {required && <span className="text-rose-500">*</span>}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full pl-3.5 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300/90 rounded-lg outline-none transition disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed ${accentRingClass}`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={onToggleShow}
          aria-label={show ? `Hide ${label}` : `Show ${label}`}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        >
          {show ? (
            <svg
              className="w-[18px] h-[18px]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          ) : (
            <svg
              className="w-[18px] h-[18px]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
      {hint}
    </div>
  );
}

interface RequirementItem {
  label: string;
  met: boolean;
}

export default function ChangePasswordPanel({
  variant = "dashboard",
}: ChangePasswordPanelProps) {
  const isCustomer = variant === "customer";
  const [user, setUser] = useState<User | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isBusy = isSubmitting || isRedirecting;

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const cached = await Promise.resolve(authService.getUser());
      if (!cancelled && cached) {
        setUser(cached);
      }

      if (authService.isAuthenticated()) {
        try {
          const res = await authService.getProfile();
          if (!cancelled && res?.user) {
            setUser(res.user);
          }
        } catch {
          // Keep cached user info if profile fetch temporarily fails
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const checks = useMemo(() => {
    const byteLength = new Blob([newPassword]).size;
    const hasMinLength = newPassword.length >= 8 && byteLength <= 72;
    const hasMixedCase =
      /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword);
    const hasNumber = /\d/.test(newPassword);
    const hasSymbol = /[^A-Za-z0-9]/.test(newPassword);
    const isDifferent =
      newPassword.length > 0 &&
      currentPassword.length > 0 &&
      newPassword !== currentPassword;

    const requirements: RequirementItem[] = [
      { label: "8 to 72 characters (bytes max)", met: hasMinLength },
      { label: "Uppercase & lowercase letters", met: hasMixedCase },
      { label: "At least one number (0-9)", met: hasNumber },
      { label: "At least one special symbol (!@#$...)", met: hasSymbol },
      { label: "Different from current password", met: isDifferent },
    ];

    const score = [hasMinLength, hasMixedCase, hasNumber, hasSymbol].filter(
      Boolean
    ).length;

    let strengthLabel = "Enter a password";
    let barColor = "bg-slate-200";
    let labelColor = "text-slate-400";

    if (newPassword.length > 0) {
      if (score <= 1 || newPassword.length < 8) {
        strengthLabel = "Weak";
        barColor = "bg-rose-500";
        labelColor = "text-rose-600";
      } else if (score === 2) {
        strengthLabel = "Fair";
        barColor = "bg-amber-500";
        labelColor = "text-amber-600";
      } else if (score === 3) {
        strengthLabel = "Good";
        barColor = isCustomer ? "bg-[#3366FF]" : "bg-[#1D63E8]";
        labelColor = isCustomer ? "text-[#3366FF]" : "text-[#1D63E8]";
      } else {
        strengthLabel = "Strong";
        barColor = "bg-emerald-500";
        labelColor = "text-emerald-600";
      }
    }

    const activeBars =
      newPassword.length === 0
        ? 0
        : newPassword.length < 8
          ? 1
          : Math.max(1, score);

    return {
      byteLength,
      requirements,
      activeBars,
      strengthLabel,
      barColor,
      labelColor,
    };
  }, [newPassword, currentPassword, isCustomer]);

  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;
  const passwordsMismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword;

  const handleReset = () => {
    if (isBusy) return;
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;

    setError(null);
    setNotice(null);

    if (!currentPassword.trim()) {
      setError("Current password is required.");
      return;
    }
    if (!newPassword.trim()) {
      setError("New password is required.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (checks.byteLength > 72) {
      setError("New password must not exceed 72 bytes.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("New password must be different from your current password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });

      // Backend revokes all active refresh tokens, so clear local session and re-authenticate
      authService.clearSession();
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice(
        res.message ||
          "Password updated successfully. Please sign in again with your new password."
      );
      setIsRedirecting(true);
      redirectTimerRef.current = setTimeout(() => {
        window.location.replace("/login");
      }, 1200);
    } catch (err: unknown) {
      if (err instanceof TypeError) {
        setError(
          "Unable to reach the server. Please check your connection and try again."
        );
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("An unexpected error occurred while updating password.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const accentRingClass = isCustomer
    ? "focus:border-[#3366FF] focus:ring-2 focus:ring-[#3366FF]/15"
    : "focus:border-[#1D63E8] focus:ring-2 focus:ring-[#1D63E8]/10";

  const primaryButtonClass = isCustomer
    ? "px-5 py-2.5 rounded-lg bg-[#3366FF] hover:bg-[#2554E6] text-white text-[13px] font-semibold shadow-xs transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
    : "px-5 py-2 rounded-lg bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-semibold shadow-xs transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";

  const submitButtonLabel = isSubmitting
    ? "Updating..."
    : isRedirecting
      ? "Redirecting..."
      : "Update Password";

  const renderFormFields = () => (
    <div className="space-y-5">
      <PasswordInput
        id="current-password"
        label="Current Password"
        value={currentPassword}
        disabled={isBusy}
        onChange={(val) => {
          setCurrentPassword(val);
          if (error) setError(null);
        }}
        placeholder="Enter your current password"
        autoComplete="current-password"
        show={showCurrent}
        onToggleShow={() => setShowCurrent((prev) => !prev)}
        accentRingClass={accentRingClass}
      />

      <div className="border-t border-slate-100 pt-5 space-y-5">
        <PasswordInput
          id="new-password"
          label="New Password"
          value={newPassword}
          disabled={isBusy}
          onChange={(val) => {
            setNewPassword(val);
            if (error) setError(null);
          }}
          placeholder="Enter a strong new password"
          autoComplete="new-password"
          show={showNew}
          onToggleShow={() => setShowNew((prev) => !prev)}
          accentRingClass={accentRingClass}
          hint={
            <div className="mt-2.5 space-y-1.5">
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`h-1.5 rounded-full transition-colors ${
                      step <= checks.activeBars
                        ? checks.barColor
                        : "bg-slate-100"
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Password strength</span>
                <span className={`font-semibold ${checks.labelColor}`}>
                  {checks.strengthLabel}
                </span>
              </div>
            </div>
          }
        />

        <PasswordInput
          id="confirm-password"
          label="Confirm New Password"
          value={confirmPassword}
          disabled={isBusy}
          onChange={(val) => {
            setConfirmPassword(val);
            if (error) setError(null);
          }}
          placeholder="Re-enter your new password"
          autoComplete="new-password"
          show={showConfirm}
          onToggleShow={() => setShowConfirm((prev) => !prev)}
          accentRingClass={accentRingClass}
          hint={
            confirmPassword.length > 0 ? (
              <p
                className={`text-xs font-medium mt-1.5 flex items-center gap-1.5 ${
                  passwordsMatch
                    ? "text-emerald-600"
                    : passwordsMismatch
                      ? "text-rose-600"
                      : "text-slate-400"
                }`}
              >
                {passwordsMatch ? (
                  <>
                    <svg
                      className="w-3.5 h-3.5 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>Passwords match</span>
                  </>
                ) : (
                  <>
                    <svg
                      className="w-3.5 h-3.5 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                    <span>Passwords do not match</span>
                  </>
                )}
              </p>
            ) : null
          }
        />
      </div>
    </div>
  );

  const renderRequirementsList = (compactGrid = false) => (
    <div
      className={
        compactGrid
          ? "grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5"
          : "space-y-3"
      }
    >
      {checks.requirements.map((req) => (
        <div key={req.label} className="flex items-center gap-2.5">
          <span
            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
              req.met
                ? "bg-emerald-100 text-emerald-600"
                : "bg-slate-100 text-slate-400"
            }`}
          >
            {req.met ? (
              <svg
                className="w-3 h-3"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
            )}
          </span>
          <span
            className={`text-xs transition-colors ${
              req.met ? "text-slate-800 font-medium" : "text-slate-500"
            }`}
          >
            {req.label}
          </span>
        </div>
      ))}
    </div>
  );

  if (isCustomer) {
    return (
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-100 shadow-[0_2px_12px_rgba(15,23,42,0.03)] space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-[17px] font-bold text-slate-900">
              Change Password
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Update your account password to keep your FastTix account secure.
            </p>
          </div>
          <Link
            href="/profile"
            className="text-xs font-semibold text-[#3366FF] hover:underline"
          >
            Back to Profile
          </Link>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-700">
            {error}
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm text-emerald-700">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {renderFormFields()}

          <div className="rounded-xl bg-[#FAFBFE] border border-slate-200/70 p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-700">
              Password Requirements
            </p>
            {renderRequirementsList(true)}
          </div>

          <div className="border-t border-slate-100 pt-5 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleReset}
              className="px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[13px] font-medium transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className={primaryButtonClass}
            >
              {submitButtonLabel}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const displayName = user?.nama || user?.email?.split("@")[0] || "Account";
  const displayEmail = user?.email || "";
  const displayRole = user?.role ? user.role.toUpperCase() : "";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="max-w-5xl mx-auto py-2 space-y-6">
      {/* Page Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D63E8] transition mb-2.5"
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            <span>Back to Overview</span>
          </Link>

          <h1 className="text-[26px] font-bold tracking-tight text-slate-900">
            Change Password
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Update your account password to keep your dashboard access secure.
          </p>
        </div>

        {user && (
          <div className="inline-flex items-center gap-3 bg-white border border-slate-200/80 rounded-xl px-3.5 py-2.5 shadow-xs shrink-0">
            <span className="w-9 h-9 rounded-full bg-[#EEF4FF] text-[#1D63E8] font-bold text-sm flex items-center justify-center shrink-0">
              {initial}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-slate-900 truncate max-w-[160px]">
                  {displayName}
                </p>
                {displayRole && (
                  <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#1D63E8]">
                    {displayRole}
                  </span>
                )}
              </div>
              {displayEmail && (
                <p className="text-[11px] text-slate-500 truncate max-w-[200px]">
                  {displayEmail}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Password Form Card */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 xl:col-span-8 bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
            <svg
              className="w-[18px] h-[18px] text-[#1D63E8] shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <h2 className="text-[15px] font-semibold text-[#1D63E8]">
              Security &amp; Password
            </h2>
          </div>

          <div className="p-6">{renderFormFields()}</div>

          <div className="px-6 py-4 bg-slate-50/70 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleReset}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className={primaryButtonClass}
            >
              {submitButtonLabel}
            </button>
          </div>
        </form>

        {/* Right Column: Live Requirements & Security Tips */}
        <aside className="lg:col-span-5 xl:col-span-4 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
              <svg
                className="w-[18px] h-[18px] text-[#1D63E8] shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <polyline points="9 12 11 14 15 10" />
              </svg>
              <h2 className="text-[15px] font-semibold text-[#1D63E8]">
                Password Requirements
              </h2>
            </div>

            <div className="p-5">{renderRequirementsList(false)}</div>
          </div>

          <div className="rounded-xl border border-blue-100 bg-[#EEF4FF]/70 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#152D9C]">
              <svg
                className="w-4 h-4 text-[#1D63E8] shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <span>Security Tip</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Use a unique passphrase you don&apos;t reuse across other sites,
              and never share your FastTix organizer or admin credentials.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
