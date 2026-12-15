"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus_Jakarta_Sans } from "next/font/google";
import { authService, isValidEmailFormat } from "@/lib/auth";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

function PasswordEyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-[18px] h-[18px]"
      aria-hidden="true"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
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
      aria-hidden="true"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function VerifyOtpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = (searchParams.get("email") || "").trim().toLowerCase();

  // OTP & Reset Password state
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [verifySuccess, setVerifySuccess] = useState<string | null>(null);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 60-second countdown timer
  const [timeLeft, setTimeLeft] = useState(60);
  const [canResend, setCanResend] = useState(false);

  const isBusy = isVerifying || isRedirecting;

  // Auto-focus first input on load & clear redirect timer on unmount
  useEffect(() => {
    inputRefs.current[0]?.focus();
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  // Countdown timer: 60s decreasing to 0
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [timeLeft]);

  // Handle single digit input & auto-advance
  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (error) setError(null);

    // Auto-advance to next box if digit entered
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  // Handle backspace to focus previous box
  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  // Handle paste 6 digits from clipboard
  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasteData = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (pasteData) {
      const newOtp = [...otp];
      for (let i = 0; i < pasteData.length; i++) {
        newOtp[i] = pasteData[i];
      }
      setOtp(newOtp);
      if (error) setError(null);
      const nextIndex = Math.min(pasteData.length, 5);
      inputRefs.current[nextIndex]?.focus();
    }
  };

  // Resend OTP via POST /api/forgot-password & restart 60s countdown
  const handleResend = async () => {
    if (isBusy || isResending || !canResend) return;

    setError(null);
    setResendNotice(null);
    setVerifySuccess(null);

    if (!email || !isValidEmailFormat(email)) {
      setError(
        "Email address is missing or invalid. Please return to Forgot Password."
      );
      return;
    }

    setIsResending(true);
    try {
      const res = await authService.forgotPassword({ email });
      setTimeLeft(60);
      setCanResend(false);
      setOtp(["", "", "", "", "", ""]);
      setResendNotice(
        res.message ||
          "Jika email terdaftar di sistem kami, kode OTP 6 digit telah dikirim ke email Anda"
      );
      inputRefs.current[0]?.focus();
    } catch (err: unknown) {
      if (err instanceof TypeError) {
        setError(
          "Unable to reach the server. Please check your connection and try again."
        );
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to resend OTP code. Please try again.");
      }
    } finally {
      setIsResending(false);
    }
  };

  // Verify OTP + Reset Password submit handler
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy || isResending) return;

    setError(null);
    setResendNotice(null);
    setVerifySuccess(null);

    if (!email || !isValidEmailFormat(email)) {
      setError(
        "Email address is missing or invalid. Please click Change Email Address and enter your email."
      );
      return;
    }

    const fullOtp = otp.join("").trim();
    if (!/^\d{6}$/.test(fullOtp)) {
      setError("Please enter a valid 6-digit OTP code.");
      return;
    }

    if (!newPassword.trim()) {
      setError("New password is required.");
      return;
    }
    if ([...newPassword].length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (new Blob([newPassword]).size > 72) {
      setError("New password must not exceed 72 bytes.");
      return;
    }
    if (!confirmPassword) {
      setError("Please confirm your new password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setIsVerifying(true);
    try {
      const res = await authService.resetPassword({
        email,
        otp: fullOtp,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });

      setOtp(["", "", "", "", "", ""]);
      setNewPassword("");
      setConfirmPassword("");
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setVerifySuccess(
        res.message ||
          "Password berhasil direset. Silakan login dengan password baru Anda."
      );
      setIsRedirecting(true);
      redirectTimerRef.current = setTimeout(() => {
        router.push("/login");
      }, 1200);
    } catch (err: unknown) {
      if (err instanceof TypeError) {
        setError(
          "Unable to reach the server. Please check your connection and try again."
        );
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to verify OTP and reset password. Please try again.");
      }
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div
      className={`${jakarta.className} min-h-screen w-full flex bg-white text-[#111827]`}
    >
      {/* Left Blue Decorative Panel with Centered Logo matching screenshot */}
      <div className="hidden lg:flex lg:w-[52%] relative overflow-hidden bg-[#1D35B8] items-center justify-center">
        {/* Overlapping Circular Rings SVG */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 1000 920"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <filter
              id="ringShadow"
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

          {/* Upper-left circle ring */}
          <circle
            cx="115"
            cy="495"
            r="445"
            stroke="#2D47CC"
            strokeWidth="78"
          />

          {/* Lower-right overlapping circle ring with subtle shadow */}
          <circle
            cx="635"
            cy="1285"
            r="755"
            stroke="#2D47CC"
            strokeWidth="78"
            filter="url(#ringShadow)"
          />
        </svg>

        {/* Centered White Logo matching screenshot */}
        <div className="relative z-10 flex items-center gap-3 text-white">
          <svg
            className="w-11 h-11 text-white"
            viewBox="0 0 28 28"
            fill="none"
          >
            <path
              d="M14 3.5L3.5 23.5H9.5L14 14.5L18.5 23.5H24.5L14 3.5Z"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M11 20.5H17"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
          <span className="text-[38px] font-extrabold tracking-tight leading-none text-white">
            FastT<span className="text-[#F59E0B]">i</span>x
          </span>
        </div>
      </div>

      {/* Right OTP Verification Panel matching screenshots 1 & 2 */}
      <div className="w-full lg:w-[48%] min-h-screen flex items-center justify-center px-6 sm:px-12 bg-white">
        <div className="w-full max-w-[420px]">
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-[25px] sm:text-[27px] font-bold text-[#111827] tracking-tight">
              Enter OTP code
            </h1>
            <p className="mt-2 text-[13px] text-[#64748B] leading-relaxed">
              Enter the 6-digit OTP code sent to{" "}
              <span className="font-semibold text-[#1D35B8]">
                {email || "your email"}
              </span>{" "}
              along with your new password.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium leading-relaxed">
              {error}
            </div>
          )}

          {resendNotice && !verifySuccess && (
            <div className="mb-5 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-[#1D35B8] text-xs font-medium leading-relaxed">
              {resendNotice}
            </div>
          )}

          {verifySuccess && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
              <svg
                className="w-4 h-4 text-emerald-600 shrink-0"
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
              <span>{verifySuccess}</span>
            </div>
          )}

          {/* OTP & Reset Password Form */}
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            {/* 6 Digit Input Boxes */}
            <div className="flex items-center justify-between gap-2 sm:gap-2.5">
              {otp.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  disabled={isBusy || isResending}
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  onPaste={handleOtpPaste}
                  aria-label={`OTP digit ${idx + 1}`}
                  className="w-11 h-12 sm:w-12 sm:h-13 rounded-xl border border-slate-200 bg-white text-center text-xl font-bold text-slate-800 focus:outline-none focus:border-[#1D35B8] focus:ring-2 focus:ring-[#1D35B8]/15 disabled:bg-gray-50 disabled:cursor-not-allowed transition shadow-2xs"
                />
              ))}
            </div>

            {/* 60 Seconds Countdown or Resend Button */}
            <div className="text-center">
              <p className="text-[12.5px] text-[#64748B]">
                Didn&apos;t receive the OTP code?{" "}
                {canResend ? (
                  <button
                    type="button"
                    disabled={isBusy || isResending}
                    onClick={handleResend}
                    className="font-semibold text-[#1D35B8] hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isResending ? "Sending..." : "Resend OTP"}
                  </button>
                ) : (
                  <>
                    <span className="font-semibold text-[#1D35B8]">
                      {timeLeft}
                    </span>{" "}
                    seconds to resend
                  </>
                )}
              </p>
            </div>

            {/* New Password */}
            <div>
              <label
                htmlFor="new-password"
                className="block text-[13.5px] font-medium text-[#111827] mb-2"
              >
                New Password
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  name="new_password"
                  type={showNewPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  disabled={isBusy}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Minimum 8 characters"
                  className="w-full h-[42px] pl-3.5 pr-10 rounded-[8px] border border-[#E2E8F0] bg-white text-[13.5px] text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D35B8] focus:ring-2 focus:ring-[#1D35B8]/15 disabled:bg-gray-50 disabled:cursor-not-allowed transition-all"
                />
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#64748B] transition-colors cursor-pointer disabled:opacity-50"
                  aria-label={
                    showNewPassword ? "Hide new password" : "Show new password"
                  }
                >
                  <PasswordEyeIcon visible={showNewPassword} />
                </button>
              </div>
            </div>

            {/* Confirm New Password */}
            <div>
              <label
                htmlFor="confirm-password"
                className="block text-[13.5px] font-medium text-[#111827] mb-2"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  id="confirm-password"
                  name="confirm_password"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  disabled={isBusy}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Re-enter your new password"
                  className="w-full h-[42px] pl-3.5 pr-10 rounded-[8px] border border-[#E2E8F0] bg-white text-[13.5px] text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D35B8] focus:ring-2 focus:ring-[#1D35B8]/15 disabled:bg-gray-50 disabled:cursor-not-allowed transition-all"
                />
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#64748B] transition-colors cursor-pointer disabled:opacity-50"
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                >
                  <PasswordEyeIcon visible={showConfirmPassword} />
                </button>
              </div>
              {confirmPassword.length > 0 && (
                <p
                  className={`mt-1.5 text-[12px] font-medium ${
                    newPassword === confirmPassword
                      ? "text-emerald-600"
                      : "text-red-600"
                  }`}
                >
                  {newPassword === confirmPassword
                    ? "Passwords match"
                    : "Passwords do not match"}
                </p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isBusy || isResending || otp.join("").length < 6}
              className="w-full h-[44px] rounded-xl bg-[#2A52BE] hover:bg-[#1D35B8] active:bg-[#152068] disabled:bg-[#98A8F8] text-white font-semibold text-[13.5px] flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed shadow-xs"
            >
              {isVerifying ? (
                <span>Resetting Password...</span>
              ) : isRedirecting ? (
                <span>Redirecting to Sign In...</span>
              ) : (
                <>
                  <svg
                    className="w-4 h-4 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                  <span>Reset Password</span>
                </>
              )}
            </button>

            {/* Back button */}
            <div className="text-center pt-2">
              <Link
                href="/forgot-password"
                className="text-[12.5px] text-slate-500 hover:text-slate-800 transition"
              >
                ← Change Email Address
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white text-slate-500 text-xs">
          Loading OTP verification...
        </div>
      }
    >
      <VerifyOtpContent />
    </Suspense>
  );
}
