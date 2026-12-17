"use client";

import React, { useEffect, useRef, useState } from "react";
import { authService, User } from "@/lib/auth";
import { ALLOWED_UPLOAD_MIME_TYPES, validatePhotoFile } from "@/lib/upload";
import UserAvatar from "../common/UserAvatar";

interface ProfileFormProps {
  user: User | null;
  avatarPreview: string | null;
  onDraftAvatarChange: (previewUrl: string | null) => void;
  onUserUpdated: (user: User) => void;
  onSaveProfile: (payload: { nama: string }) => Promise<void>;
  nameInputRef?: React.RefObject<HTMLInputElement | null>;
}

export default function ProfileForm({
  user,
  avatarPreview,
  onDraftAvatarChange,
  onUserUpdated,
  onSaveProfile,
  nameInputRef,
}: ProfileFormProps) {
  const [nama, setNama] = useState(user?.nama || "");
  const [prevUserKey, setPrevUserKey] = useState(
    `${user?.id || ""}|${user?.nama || ""}`
  );
  const [saving, setSaving] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [pendingAvatarPreview, setPendingAvatarPreview] = useState<string | null>(
    null
  );
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [deletingAvatar, setDeletingAvatar] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (pendingAvatarPreview) {
        URL.revokeObjectURL(pendingAvatarPreview);
      }
    };
  }, [pendingAvatarPreview]);

  // Sync form fields whenever backend user profile arrives
  const currentUserKey = `${user?.id || ""}|${user?.nama || ""}`;
  if (currentUserKey !== prevUserKey) {
    setPrevUserKey(currentUserKey);
    setNama(user?.nama || "");
  }

  const displayEmail = user?.email || "";
  const displayPhone = user?.no_hp || "-";

  const clearDraftAvatar = () => {
    setPendingAvatarFile(null);
    setPendingAvatarPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    onDraftAvatarChange(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (!file) return;

    const validationError = validatePhotoFile(file);
    if (validationError) {
      setFeedback({
        type: "error",
        message: validationError,
      });
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setPendingAvatarFile(file);
    setPendingAvatarPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return previewUrl;
    });
    onDraftAvatarChange(previewUrl);
    setFeedback(null);
  };

  const handleSaveAvatar = async () => {
    if (!pendingAvatarFile) return;

    try {
      setUploadingAvatar(true);
      setFeedback(null);

      const hasExisting = Boolean(user?.avatar_url?.trim());
      const res = await authService.uploadMyAvatar(
        pendingAvatarFile,
        hasExisting
      );

      if (res.user) {
        onUserUpdated(res.user);
      }
      clearDraftAvatar();
      setFeedback({
        type: "success",
        message:
          res.message ||
          (hasExisting
            ? "Profile photo updated successfully."
            : "Profile photo uploaded successfully."),
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Failed to upload profile photo.",
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleDeleteAvatar = async () => {
    if (!user?.avatar_url?.trim()) return;
    if (!window.confirm("Remove your current profile photo?")) {
      return;
    }

    try {
      setDeletingAvatar(true);
      setFeedback(null);

      const res = await authService.deleteMyAvatar();
      if (res.user) {
        onUserUpdated(res.user);
      }
      clearDraftAvatar();
      setFeedback({
        type: "success",
        message: res.message || "Profile photo removed successfully.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Failed to remove profile photo.",
      });
    } finally {
      setDeletingAvatar(false);
    }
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
    if (trimmedName.length > 150) {
      setFeedback({
        type: "error",
        message: "Full name must be 150 characters or fewer.",
      });
      return;
    }

    try {
      setSaving(true);
      await onSaveProfile({ nama: trimmedName });
      setFeedback({
        type: "success",
        message: "Full name updated successfully.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Failed to update full name.",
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
          {/* 1. Profile Picture */}
          <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-y-2.5 gap-x-6">
            <label className="text-[13px] font-semibold text-slate-800">
              Profile Picture
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <UserAvatar
                name={nama || displayEmail}
                avatarUrl={avatarPreview}
                className="w-[58px] h-[58px] rounded-full bg-[#CBD2DC] text-slate-700 flex items-center justify-center text-lg font-medium overflow-hidden shrink-0"
              />

              <input
                ref={fileInputRef}
                type="file"
                accept={ALLOWED_UPLOAD_MIME_TYPES.join(",")}
                onChange={handleFileChange}
                className="hidden"
              />
              {!pendingAvatarFile ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingAvatar || deletingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 h-[38px] px-4 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-[12.5px] font-semibold shadow-2xs transition cursor-pointer disabled:opacity-50"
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
                    <span>
                      {user?.avatar_url?.trim() ? "Replace Photo" : "Upload Photo"}
                    </span>
                  </button>

                  {user?.avatar_url?.trim() && (
                    <button
                      type="button"
                      disabled={uploadingAvatar || deletingAvatar}
                      onClick={handleDeleteAvatar}
                      className="inline-flex items-center h-[38px] px-4 rounded-full border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-600 text-[12.5px] font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      {deletingAvatar ? "Removing..." : "Remove Photo"}
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={handleSaveAvatar}
                    className="inline-flex items-center h-[38px] px-4 rounded-full bg-[#2F66F5] hover:bg-[#1D53DE] text-white text-[12.5px] font-semibold shadow-2xs transition cursor-pointer disabled:opacity-50"
                  >
                    {uploadingAvatar ? "Saving..." : "Save Photo"}
                  </button>
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={clearDraftAvatar}
                    className="inline-flex items-center h-[38px] px-4 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[12.5px] font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <p className="w-full text-[11px] text-slate-400">
                {pendingAvatarFile
                  ? `Previewing "${pendingAvatarFile.name}". Click Save Photo to update your profile.`
                  : "Supports JPEG, PNG, or WebP (max 5 MB)."}
              </p>
            </div>
          </div>

          {/* 2. Full Name */}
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
              maxLength={150}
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

          {/* 4. Phone Number (Read-only) */}
          <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-y-2 gap-x-6">
            <label
              htmlFor="profile-phone"
              className="text-[13px] font-semibold text-slate-800"
            >
              Phone Number
            </label>
            <input
              id="profile-phone"
              type="text"
              value={displayPhone}
              readOnly
              disabled
              className="w-full h-[42px] px-3.5 rounded-lg border border-slate-200/80 bg-[#F8FAFC] text-[13px] text-slate-400 cursor-not-allowed outline-none"
            />
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-slate-100 my-7" />

        {/* Submit Action */}
        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={saving || !user}
            className="h-[40px] px-5 rounded-lg bg-[#3366FF] hover:bg-[#2554E6] text-white text-[13px] font-semibold shadow-xs transition cursor-pointer disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
