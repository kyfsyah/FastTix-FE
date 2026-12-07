"use client";

import React, { useRef, useState } from "react";
import { User } from "@/lib/auth";

interface ProfileFormProps {
  user: User | null;
  avatarPreview: string | null;
  onAvatarChange: (previewUrl: string) => void;
  onSaveProfile: (payload: { nama: string; no_hp: string }) => Promise<void>;
  nameInputRef?: React.RefObject<HTMLInputElement | null>;
}

const COUNTRY_CODES = [
  { code: "+62", country: "ID" },
  { code: "+60", country: "MY" },
  { code: "+65", country: "SG" },
];

function splitPhone(rawPhone?: string): { dialCode: string; localNumber: string } {
  const cleaned = (rawPhone || "").trim();
  if (!cleaned) {
    return { dialCode: "+62", localNumber: "" };
  }

  for (const item of COUNTRY_CODES) {
    if (cleaned.startsWith(item.code)) {
      return {
        dialCode: item.code,
        localNumber: cleaned.slice(item.code.length).trim(),
      };
    }
  }

  if (cleaned.startsWith("0")) {
    return { dialCode: "+62", localNumber: cleaned.slice(1) };
  }

  return { dialCode: "+62", localNumber: cleaned };
}

export default function ProfileForm({
  user,
  avatarPreview,
  onAvatarChange,
  onSaveProfile,
  nameInputRef,
}: ProfileFormProps) {
  const initialPhone = splitPhone(user?.no_hp);
  const [nama, setNama] = useState(user?.nama || "");
  const [dialCode, setDialCode] = useState(initialPhone.dialCode);
  const [phoneNumber, setPhoneNumber] = useState(initialPhone.localNumber);
  const [prevUserKey, setPrevUserKey] = useState(
    `${user?.id || ""}|${user?.nama || ""}|${user?.no_hp || ""}`
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync form fields whenever backend user profile arrives
  const currentUserKey = `${user?.id || ""}|${user?.nama || ""}|${user?.no_hp || ""}`;
  if (currentUserKey !== prevUserKey) {
    setPrevUserKey(currentUserKey);
    const parsed = splitPhone(user?.no_hp);
    setNama(user?.nama || "");
    setDialCode(parsed.dialCode);
    setPhoneNumber(parsed.localNumber);
  }

  const displayEmail = user?.email || "";
  const initial = (nama || displayEmail || "U").charAt(0).toUpperCase();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setFeedback({
        type: "error",
        message: "File must be an image (JPG, PNG, or WebP).",
      });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setFeedback({
        type: "error",
        message: "Maximum image size is 2 MB.",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onAvatarChange(reader.result);
        setFeedback(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const trimmedName = nama.trim();
    if (!trimmedName) {
      setFeedback({
        type: "error",
        message: "Full name is required.",
      });
      return;
    }

    const digitsOnly = phoneNumber.replace(/[^\d]/g, "");
    const formattedPhone = digitsOnly ? `${dialCode}${digitsOnly}` : "";

    try {
      setSaving(true);
      await onSaveProfile({
        nama: trimmedName,
        no_hp: formattedPhone,
      });
      setFeedback({
        type: "success",
        message: "Profile changes saved successfully.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Failed to save profile changes.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-100 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
      <h1 className="text-[17px] font-bold text-slate-900 mb-7">Profile</h1>

      {feedback && (
        <div
          className={`mb-6 rounded-xl px-4 py-3 text-xs font-medium border ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {feedback.message}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="space-y-5">
          {/* 1. Gambar Profil */}
          <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-y-2.5 gap-x-6">
            <label className="text-[13px] font-semibold text-slate-800">
              Profile Picture
            </label>
            <div className="flex items-center gap-4">
              <div className="w-[58px] h-[58px] rounded-full bg-[#CBD2DC] text-slate-700 flex items-center justify-center text-lg font-medium overflow-hidden shrink-0">
                {avatarPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarPreview}
                    alt={nama || "Avatar"}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{initial}</span>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 h-[38px] px-4 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-[12.5px] font-semibold shadow-2xs transition cursor-pointer"
              >
                <svg
                  className="w-4 h-4 text-slate-700"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="18" height="18" rx="3" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <path d="M21 15l-5-5L5 21" />
                </svg>
                <span>Change Photo</span>
              </button>
            </div>
          </div>

          {/* 2. Nama Lengkap */}
          <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-y-2 gap-x-6">
            <label
              htmlFor="profile-nama"
              className="text-[13px] font-semibold text-slate-800"
            >
              Full Name
            </label>
            <input
              ref={nameInputRef}
              id="profile-nama"
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Enter your full name"
              className="w-full h-[42px] px-3.5 rounded-lg border border-slate-200 bg-white text-[13px] text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#3366FF] focus:ring-2 focus:ring-[#3366FF]/15 transition"
            />
          </div>

          {/* 3. Email (Read-only) */}
          <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-y-2 gap-x-6">
            <label
              htmlFor="profile-email"
              className="text-[13px] font-semibold text-slate-800"
            >
              Email
            </label>
            <input
              id="profile-email"
              type="email"
              value={displayEmail}
              readOnly
              disabled
              className="w-full h-[42px] px-3.5 rounded-lg border border-slate-200/80 bg-[#F8FAFC] text-[13px] text-slate-400 cursor-not-allowed outline-none"
            />
          </div>

          {/* 4. Nomor Telepon */}
          <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-y-2 gap-x-6">
            <label
              htmlFor="profile-phone"
              className="text-[13px] font-semibold text-slate-800"
            >
              Phone Number
            </label>
            <div className="flex items-center w-full h-[42px] rounded-lg border border-slate-200 bg-white overflow-hidden focus-within:border-[#3366FF] focus-within:ring-2 focus-within:ring-[#3366FF]/15 transition">
              {/* Country Flag Selector */}
              <div className="relative flex items-center h-full border-r border-slate-200 bg-white shrink-0">
                <div className="pointer-events-none flex items-center gap-1.5 pl-3 pr-2">
                  {/* Flag SVG (Indonesia default) */}
                  {dialCode === "+62" ? (
                    <svg
                      className="w-5 h-3.5 rounded-[2px] border border-slate-200/80 shrink-0"
                      viewBox="0 0 20 14"
                      aria-hidden="true"
                    >
                      <rect width="20" height="7" fill="#E11D48" />
                      <rect y="7" width="20" height="7" fill="#FFFFFF" />
                    </svg>
                  ) : (
                    <span className="text-[11px] font-bold text-slate-600">
                      {COUNTRY_CODES.find((c) => c.code === dialCode)?.country}
                    </span>
                  )}
                  <svg
                    className="w-3 h-3 text-slate-500"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M8 9l4-4 4 4" />
                    <path d="M16 15l-4 4-4-4" />
                  </svg>
                </div>
                <select
                  aria-label="Country code"
                  value={dialCode}
                  onChange={(e) => setDialCode(e.target.value)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.country} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Dial Code Prefix + Number Input */}
              <span className="pl-3 pr-1 text-[13px] text-slate-600 select-none shrink-0">
                {dialCode}
              </span>
              <input
                id="profile-phone"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder=""
                className="flex-1 h-full pr-3.5 text-[13px] text-slate-800 bg-transparent outline-none"
              />
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-slate-100 my-7" />

        {/* Submit Action */}
        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-[40px] px-5 rounded-lg bg-[#3366FF] hover:bg-[#2554E6] text-white text-[13px] font-semibold shadow-xs transition cursor-pointer disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
