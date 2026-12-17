"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { authService, User } from "@/lib/auth";
import { BackendEvent, eventService } from "@/lib/event";
import { ALLOWED_UPLOAD_MIME_TYPES, validatePhotoFile } from "@/lib/upload";
import UserAvatar from "../../common/UserAvatar";

function formatRoleLabel(role?: string): string {
  const clean = (role || "user").trim().toLowerCase();
  if (clean === "superadmin") return "Superadmin";
  if (clean === "admin") return "Admin";
  if (clean === "organizer") return "Organizer";
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function roleBadgeStyle(role?: string): string {
  const clean = (role || "").trim().toLowerCase();
  if (clean === "superadmin") {
    return "bg-indigo-50 text-indigo-700 border-indigo-200";
  }
  if (clean === "admin") {
    return "bg-blue-50 text-[#1D63E8] border-blue-200";
  }
  return "bg-emerald-50 text-emerald-700 border-emerald-200";
}

const ADMIN_PERMISSIONS = [
  "Create, schedule, and manage all FastTix events & ticket tiers",
  "Configure venues, areas, capacities, and seat maps",
  "Manage master data (categories, ticket categories, singers, bands)",
  "Invite organizers and manage user accounts & system roles",
];

const ORGANIZER_PERMISSIONS = [
  "Create, edit, and manage events owned by your active organization",
  "Configure ticket tiers, pricing, quotas, and open/close ticket sales",
  "Monitor ticket sales performance and tier breakdowns per event",
];

export default function DashboardProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [pendingAvatarPreview, setPendingAvatarPreview] = useState<string | null>(
    null
  );
  const [organizerEvents, setOrganizerEvents] = useState<BackendEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [deletingAvatar, setDeletingAvatar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (pendingAvatarPreview) {
        URL.revokeObjectURL(pendingAvatarPreview);
      }
    };
  }, [pendingAvatarPreview]);

  const loadProfileData = useCallback(async (forceRefresh = false) => {
    try {
      setError(null);
      if (forceRefresh) {
        setRefreshing(true);
      }

      const profileRes = await authService.getProfile({ forceRefresh });
      const activeUser = profileRes?.user ?? authService.getUser();
      setUser(activeUser);

      if (activeUser && !authService.isGlobalAdmin(activeUser)) {
        const events = await eventService.getOrganizerEvents(undefined, {
          forceRefresh,
        });
        setOrganizerEvents(events);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load profile data"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const [cachedUser, cachedEvents] = await Promise.all([
        Promise.resolve(authService.getUser()),
        Promise.resolve(eventService.getCachedOrganizerEvents()),
      ]);

      if (cancelled) return;

      if (cachedUser) {
        setUser(cachedUser);
        setLoading(false);
      }
      if (cachedEvents) {
        setOrganizerEvents(cachedEvents);
      }

      try {
        const profileRes = await authService.getProfile({ forceRefresh: true });
        if (cancelled) return;

        const activeUser = profileRes?.user ?? cachedUser;
        if (activeUser) {
          setUser(activeUser);
          authService.syncStoredUser(activeUser, profileRes?.message);
        }

        if (activeUser && !authService.isGlobalAdmin(activeUser)) {
          const events = await eventService.getOrganizerEvents();
          if (!cancelled) {
            setOrganizerEvents(events);
          }
        }
        setError(null);
      } catch (err) {
        if (!cancelled && !cachedUser) {
          setError(
            err instanceof Error ? err.message : "Failed to load profile data"
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const isGlobalAdmin = authService.isGlobalAdmin(user);
  const displayName = user?.nama || user?.email?.split("@")[0] || "Account";
  const permissions = isGlobalAdmin ? ADMIN_PERMISSIONS : ORGANIZER_PERMISSIONS;

  const organizationSummary = useMemo(() => {
    const withOrg = organizerEvents.find((ev) => Boolean(ev.organizer));
    return {
      organizer: withOrg?.organizer || null,
      eventCount: organizerEvents.length,
      openSalesCount: organizerEvents.filter((ev) => ev.penjualan_dibuka)
        .length,
    };
  }, [organizerEvents]);

  const resetDraftAvatar = () => {
    setPendingAvatarFile(null);
    setPendingAvatarPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (avatarInputRef.current) {
      avatarInputRef.current.value = "";
    }
  };

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (avatarInputRef.current) {
      avatarInputRef.current.value = "";
    }
    if (!file || uploadingAvatar || deletingAvatar) return;

    setError(null);
    setPhotoNotice(null);

    const validationError = validatePhotoFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setPendingAvatarFile(file);
    setPendingAvatarPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return previewUrl;
    });
    setPhotoNotice(
      `Preview ready (${file.name}). Click Save Photo to upload.`
    );
  };

  const handleSaveAvatar = async () => {
    if (!pendingAvatarFile) return;

    try {
      setUploadingAvatar(true);
      setError(null);
      setPhotoNotice(null);

      const hasExisting = Boolean(user?.avatar_url?.trim());
      const res = await authService.uploadMyAvatar(
        pendingAvatarFile,
        hasExisting
      );

      if (res.user) {
        setUser(res.user);
      }
      resetDraftAvatar();
      setPhotoNotice(
        res.message ||
          (hasExisting
            ? "Profile photo updated successfully."
            : "Profile photo uploaded successfully.")
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload profile photo."
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!user?.avatar_url?.trim() || uploadingAvatar || deletingAvatar) return;
    if (!window.confirm("Remove your current profile photo?")) {
      return;
    }

    try {
      setDeletingAvatar(true);
      setError(null);
      setPhotoNotice(null);

      const res = await authService.deleteMyAvatar();
      if (res.user) {
        setUser(res.user);
      }
      resetDraftAvatar();
      setPhotoNotice(res.message || "Profile photo removed successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to remove profile photo."
      );
    } finally {
      setDeletingAvatar(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-2 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-slate-900">
            My Profile
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            View your dashboard account information, role permissions, and
            security settings.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void loadProfileData(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-xs transition cursor-pointer disabled:opacity-50 shrink-0"
        >
          <svg
            className={`w-3.5 h-3.5 text-slate-500 ${
              refreshing ? "animate-spin" : ""
            }`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="23 4 23 10 17 10" />
            <polyline points="1 20 1 14 7 14" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
          <span>{refreshing ? "Refreshing..." : "Refresh Profile"}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {photoNotice && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-[#152D9C]">
          {photoNotice}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse">
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200/80 p-6 h-80" />
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white rounded-xl border border-slate-200/80 p-6 h-52" />
            <div className="bg-white rounded-xl border border-slate-200/80 p-6 h-48" />
          </div>
        </div>
      ) : !user ? (
        <div className="bg-white rounded-xl border border-slate-200/80 p-8 text-center shadow-xs">
          <p className="text-sm font-semibold text-slate-800">
            Profile information is currently unavailable.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Please refresh or sign in again to load your account profile.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Summary & Quick Nav */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="h-20 bg-gradient-to-r from-[#152D9C] to-[#1D63E8]" />
              <div className="px-6 pb-6 -mt-10 text-center">
                <UserAvatar
                  name={displayName}
                  avatarUrl={pendingAvatarPreview || user.avatar_url}
                  className="w-20 h-20 mx-auto rounded-full bg-[#EEF4FF] border-4 border-white shadow-sm text-[#1D63E8] flex items-center justify-center text-2xl font-extrabold overflow-hidden"
                />

                <input
                  ref={avatarInputRef}
                  type="file"
                  accept={ALLOWED_UPLOAD_MIME_TYPES.join(",")}
                  onChange={handleAvatarFileChange}
                  className="hidden"
                />

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  {!pendingAvatarFile ? (
                    <>
                      <button
                        type="button"
                        disabled={uploadingAvatar || deletingAvatar}
                        onClick={() => avatarInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition cursor-pointer disabled:opacity-50"
                      >
                        <svg
                          className="w-3.5 h-3.5 text-slate-500"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <rect x="3" y="3" width="18" height="18" rx="3" />
                          <circle cx="8.5" cy="8.5" r="1.5" />
                          <path d="M21 15l-5-5L5 21" />
                        </svg>
                        <span>
                          {user.avatar_url?.trim()
                            ? "Replace Photo"
                            : "Upload Photo"}
                        </span>
                      </button>

                      {user.avatar_url?.trim() && (
                        <button
                          type="button"
                          disabled={uploadingAvatar || deletingAvatar}
                          onClick={handleRemoveAvatar}
                          className="inline-flex items-center px-2.5 py-1.5 rounded-full border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-600 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          {deletingAvatar ? "Removing..." : "Remove"}
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={uploadingAvatar}
                        onClick={handleSaveAvatar}
                        className="inline-flex items-center px-3 py-1.5 rounded-full bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-semibold shadow-2xs transition cursor-pointer disabled:opacity-50"
                      >
                        {uploadingAvatar ? "Saving..." : "Save Photo"}
                      </button>
                      <button
                        type="button"
                        disabled={uploadingAvatar}
                        onClick={resetDraftAvatar}
                        className="inline-flex items-center px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </div>

                <h2 className="text-lg font-bold text-slate-900 mt-3 truncate">
                  {displayName}
                </h2>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {user.email}
                </p>

                <div className="mt-3">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border uppercase ${roleBadgeStyle(
                      user.role
                    )}`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    {formatRoleLabel(user.role)}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Navigation Card */}
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-3 space-y-1.5">
              <p className="px-2.5 pt-1 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Quick Actions
              </p>

              <Link
                href="/dashboard/events"
                className="flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-[#EEF4FF]/70 hover:text-[#1D63E8] transition"
              >
                <span className="flex items-center gap-2.5">
                  <svg
                    className="w-4 h-4 text-slate-400"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  <span>Manage Events</span>
                </span>
                <span>→</span>
              </Link>

              <Link
                href="/dashboard/change-password"
                className="flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-[#EEF4FF]/70 hover:text-[#1D63E8] transition"
              >
                <span className="flex items-center gap-2.5">
                  <svg
                    className="w-4 h-4 text-slate-400"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <span>Change Password</span>
                </span>
                <span>→</span>
              </Link>

              {isGlobalAdmin && (
                <Link
                  href="/dashboard/users"
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-[#EEF4FF]/70 hover:text-[#1D63E8] transition"
                >
                  <span className="flex items-center gap-2.5">
                    <svg
                      className="w-4 h-4 text-slate-400"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                    <span>User Management</span>
                  </span>
                  <span>→</span>
                </Link>
              )}
            </div>
          </aside>

          {/* Right Column: Account Info, Organization, and Security */}
          <div className="lg:col-span-8 space-y-5">
            {/* Account Information Card */}
            <section className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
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
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <circle cx="8" cy="11" r="2" />
                    <path d="M5.5 16a3 3 0 0 1 5 0" />
                    <line x1="14" y1="9" x2="19" y2="9" />
                    <line x1="14" y1="13" x2="19" y2="13" />
                  </svg>
                  <h2 className="text-[15px] font-semibold text-[#1D63E8]">
                    Account Information
                  </h2>
                </div>

                {isGlobalAdmin && (
                  <Link
                    href={`/dashboard/users/${user.id}/edit`}
                    className="text-xs font-semibold text-[#1D63E8] hover:underline"
                  >
                    Edit Account →
                  </Link>
                )}
              </div>

              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
                    Full Name
                  </p>
                  <div className="mt-1.5 px-3.5 py-2.5 rounded-lg bg-slate-50/70 border border-slate-200/80 text-sm font-medium text-slate-900">
                    {user.nama || "-"}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
                    Email Address
                  </p>
                  <div className="mt-1.5 px-3.5 py-2.5 rounded-lg bg-slate-50/70 border border-slate-200/80 text-sm font-medium text-slate-900 truncate">
                    {user.email}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
                    Phone Number
                  </p>
                  <div className="mt-1.5 px-3.5 py-2.5 rounded-lg bg-slate-50/70 border border-slate-200/80 text-sm font-medium text-slate-900">
                    {user.no_hp || "-"}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
                    Access Role
                  </p>
                  <div className="mt-1.5 px-3.5 py-2.5 rounded-lg bg-slate-50/70 border border-slate-200/80 text-sm font-medium text-slate-900">
                    {formatRoleLabel(user.role)}
                  </div>
                </div>
              </div>
            </section>

            {/* Organizer Workspace Summary (for Organizer accounts) */}
            {!isGlobalAdmin && (
              <section className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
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
                      <path d="M3 21h18" />
                      <path d="M5 21V7l8-4v18" />
                      <path d="M19 21V11l-6-4" />
                    </svg>
                    <h2 className="text-[15px] font-semibold text-[#1D63E8]">
                      Organizer Workspace
                    </h2>
                  </div>

                  {organizationSummary.organizer?.status && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 capitalize">
                      {organizationSummary.organizer.status}
                    </span>
                  )}
                </div>

                <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-xl bg-slate-50/70 border border-slate-200/80 p-4 sm:col-span-1">
                    <p className="text-[11px] font-semibold uppercase text-slate-400">
                      Organization
                    </p>
                    <p className="text-sm font-bold text-slate-900 mt-1 truncate">
                      {organizationSummary.organizer?.nama_organizer ||
                        "Active Organizer"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#EEF4FF]/60 border border-blue-100 p-4">
                    <p className="text-[11px] font-semibold uppercase text-[#1D63E8]">
                      Total Events
                    </p>
                    <p className="text-2xl font-extrabold text-[#152D9C] mt-0.5">
                      {organizationSummary.eventCount}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 p-4">
                    <p className="text-[11px] font-semibold uppercase text-emerald-700">
                      Sales Open
                    </p>
                    <p className="text-2xl font-extrabold text-emerald-800 mt-0.5">
                      {organizationSummary.openSalesCount}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Security & Permissions Card */}
            <section className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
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
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <polyline points="9 12 11 14 15 10" />
                </svg>
                <h2 className="text-[15px] font-semibold text-[#1D63E8]">
                  Role Permissions &amp; Security
                </h2>
              </div>

              <div className="p-6 space-y-5">
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-700">
                    Assigned Capabilities ({formatRoleLabel(user.role)})
                  </p>
                  <ul className="space-y-2">
                    {permissions.map((perm) => (
                      <li
                        key={perm}
                        className="flex items-center gap-2.5 text-xs text-slate-600"
                      >
                        <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                          <svg
                            className="w-2.5 h-2.5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </span>
                        <span>{perm}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      Account Password
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Keep your dashboard credentials protected by updating your
                      password periodically.
                    </p>
                  </div>
                  <Link
                    href="/dashboard/change-password"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-semibold shadow-xs transition shrink-0"
                  >
                    <span>Change Password</span>
                    <span>→</span>
                  </Link>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
