"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authService, User } from "@/lib/auth";
import { RoleItem, userService } from "@/lib/user";

interface UserFormProps {
  mode: "create" | "edit";
  userId?: number;
}

interface UserFormState {
  nama: string;
  email: string;
  no_hp: string;
  role_id: string;
  password: string;
  confirm_password: string;
}

const EMPTY_FORM: UserFormState = {
  nama: "",
  email: "",
  no_hp: "",
  role_id: "",
  password: "",
  confirm_password: "",
};

export default function UserForm({ mode, userId }: UserFormProps) {
  const router = useRouter();
  const isEdit = mode === "edit";

  const [form, setForm] = useState<UserFormState>(EMPTY_FORM);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [rolesData, profileRes, targetUser] = await Promise.all([
          userService.getRoles({ throwOnError: true }),
          authService.getProfile().catch(() => null),
          isEdit && userId
            ? userService.getById(userId)
            : Promise.resolve(null),
        ]);

        if (cancelled) return;

        const caller = profileRes?.user ?? authService.getUser();
        setCurrentUser(caller);
        setRoles(rolesData);

        if (isEdit && targetUser) {
          setForm({
            nama: targetUser.nama || "",
            email: targetUser.email || "",
            no_hp: targetUser.no_hp || "",
            role_id: String(targetUser.role_id || ""),
            password: "",
            confirm_password: "",
          });
        }

        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load form data"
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
  }, [isEdit, userId]);

  const isCallerSuperadmin =
    (currentUser?.role || "").trim().toLowerCase() === "superadmin";
  const isEditingSelf = isEdit && Boolean(userId && currentUser?.id === userId);

  const selectableRoles = useMemo(() => {
    return roles.filter((r) => {
      const roleName = r.nama_role.trim().toLowerCase();
      if (roleName === "organizer" && String(r.id) !== form.role_id) {
        return false;
      }
      if (roleName === "superadmin" && !isCallerSuperadmin) {
        return false;
      }
      return true;
    });
  }, [roles, isCallerSuperadmin, form.role_id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = form.nama.trim();
    const cleanEmail = form.email.trim().toLowerCase();
    const cleanPhone = form.no_hp.trim();
    const roleIdNum = Number(form.role_id);

    if (!cleanName) {
      setError("Full name is required.");
      return;
    }

    if (!cleanEmail) {
      setError("Email address is required.");
      return;
    }

    if (!roleIdNum || roleIdNum <= 0) {
      setError("Please select a system role.");
      return;
    }

    if (!isEdit && form.password.length < 8) {
      setError("Initial password must be at least 8 characters.");
      return;
    }

    if (!isEdit && form.password !== form.confirm_password) {
      setError("Passwords do not match.");
      return;
    }

    if (
      isEdit &&
      (form.password.length > 0 || form.confirm_password.length > 0)
    ) {
      if (form.password.length < 8) {
        setError("New password must be at least 8 characters.");
        return;
      }
      if (form.password !== form.confirm_password) {
        setError("Passwords do not match.");
        return;
      }
    }

    try {
      setSubmitting(true);

      if (isEdit && userId) {
        await userService.update(userId, {
          nama: cleanName,
          email: cleanEmail,
          no_hp: cleanPhone,
          ...(isEditingSelf ? {} : { role_id: roleIdNum }),
          ...(form.password ? { password: form.password } : {}),
        });
      } else {
        await userService.create({
          nama: cleanName,
          email: cleanEmail,
          password: form.password,
          no_hp: cleanPhone || null,
          role_id: roleIdNum,
        });
      }

      router.push("/dashboard/users");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save user");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-2 space-y-6">
      {/* Page Header */}
      <div>
        <Link
          href="/dashboard/users"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D63E8] transition mb-3"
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
          <span>Back to User Management</span>
        </Link>

        <h1 className="text-[26px] font-bold tracking-tight text-slate-900">
          {isEdit ? "Edit User" : "Add New User"}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {isEdit
            ? "Update system user account details and manage access roles."
            : "Create a new system user account and assign access roles."}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-10 text-center text-sm text-slate-400">
          Loading user form...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Card 1: Identity Information */}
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
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <circle cx="8" cy="11" r="2" />
                <path d="M5.5 16a3 3 0 0 1 5 0" />
                <line x1="14" y1="9" x2="19" y2="9" />
                <line x1="14" y1="13" x2="19" y2="13" />
              </svg>
              <h2 className="text-[15px] font-semibold text-[#1D63E8]">
                Identity Information
              </h2>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-5">
              {/* Full Name */}
              <div>
                <label
                  htmlFor="user-name"
                  className="block text-[13px] font-semibold text-slate-700 mb-2"
                >
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="user-name"
                  type="text"
                  required
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  placeholder="e.g. Jane Doe"
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300/90 rounded-lg outline-none focus:border-[#1D63E8] focus:ring-2 focus:ring-[#1D63E8]/10 transition"
                />
              </div>

              {/* Email Address */}
              <div>
                <label
                  htmlFor="user-email"
                  className="block text-[13px] font-semibold text-slate-700 mb-2"
                >
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  id="user-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="e.g. jane.doe@fasttix.id"
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300/90 rounded-lg outline-none focus:border-[#1D63E8] focus:ring-2 focus:ring-[#1D63E8]/10 transition"
                />
              </div>

              {/* Phone Number */}
              <div className="md:col-span-2">
                <label
                  htmlFor="user-phone"
                  className="block text-[13px] font-semibold text-slate-700 mb-2"
                >
                  Phone Number
                </label>
                <input
                  id="user-phone"
                  type="tel"
                  value={form.no_hp}
                  onChange={(e) => setForm({ ...form, no_hp: e.target.value })}
                  placeholder="e.g. 081234567890"
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300/90 rounded-lg outline-none focus:border-[#1D63E8] focus:ring-2 focus:ring-[#1D63E8]/10 transition"
                />
              </div>

              {/* Initial / New Password */}
              <div>
                <label
                  htmlFor="user-password"
                  className="block text-[13px] font-semibold text-slate-700 mb-2"
                >
                  {isEdit ? "New Password" : "Initial Password"}{" "}
                  {!isEdit && <span className="text-rose-500">*</span>}
                </label>
                <div className="relative">
                  <input
                    id="user-password"
                    type={showPassword ? "text" : "password"}
                    required={!isEdit}
                    minLength={8}
                    value={form.password}
                    onChange={(e) =>
                      setForm({ ...form, password: e.target.value })
                    }
                    placeholder={
                      isEdit
                        ? "Leave blank to keep current password"
                        : "Enter initial password"
                    }
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300/90 rounded-lg outline-none focus:border-[#1D63E8] focus:ring-2 focus:ring-[#1D63E8]/10 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-700 cursor-pointer"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? (
                      <svg
                        className="w-[18px] h-[18px]"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    ) : (
                      <svg
                        className="w-[18px] h-[18px]"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <label
                  htmlFor="user-confirm-password"
                  className="block text-[13px] font-semibold text-slate-700 mb-2"
                >
                  {isEdit ? "Confirm New Password" : "Confirm Password"}{" "}
                  {(!isEdit || form.password.length > 0) && (
                    <span className="text-rose-500">*</span>
                  )}
                </label>
                <div className="relative">
                  <input
                    id="user-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    required={!isEdit || form.password.length > 0}
                    minLength={
                      !isEdit || form.password.length > 0 ? 8 : undefined
                    }
                    value={form.confirm_password}
                    onChange={(e) =>
                      setForm({ ...form, confirm_password: e.target.value })
                    }
                    placeholder={
                      isEdit
                        ? "Re-enter new password"
                        : "Re-enter initial password"
                    }
                    className={`w-full pl-3.5 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border rounded-lg outline-none focus:ring-2 transition ${
                      form.confirm_password.length > 0 &&
                      form.password !== form.confirm_password
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/10"
                        : "border-slate-300/90 focus:border-[#1D63E8] focus:ring-[#1D63E8]/10"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-700 cursor-pointer"
                    aria-label={
                      showConfirmPassword
                        ? "Hide confirm password"
                        : "Show confirm password"
                    }
                  >
                    {showConfirmPassword ? (
                      <svg
                        className="w-[18px] h-[18px]"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    ) : (
                      <svg
                        className="w-[18px] h-[18px]"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    )}
                  </button>
                </div>
                {form.confirm_password.length > 0 &&
                  form.password !== form.confirm_password && (
                    <p className="text-xs text-rose-600 mt-1.5">
                      Passwords do not match.
                    </p>
                  )}
              </div>
            </div>
          </section>

          {/* Card 2: Access & Roles */}
          <section className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
              <svg
                className="w-[18px] h-[18px] text-[#1D63E8] shrink-0"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2L4 5.5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5.5L12 2z" />
              </svg>
              <h2 className="text-[15px] font-semibold text-[#1D63E8]">
                Access &amp; Roles
              </h2>
            </div>

            <div className="p-6">
              <label
                htmlFor="user-role"
                className="block text-[13px] font-semibold text-slate-700 mb-2"
              >
                System Role <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  id="user-role"
                  required
                  disabled={isEditingSelf}
                  value={form.role_id}
                  onChange={(e) =>
                    setForm({ ...form, role_id: e.target.value })
                  }
                  className={`w-full appearance-none pl-3.5 pr-10 py-2.5 text-sm bg-white border border-slate-300/90 rounded-lg outline-none focus:border-[#1D63E8] focus:ring-2 focus:ring-[#1D63E8]/10 transition disabled:bg-slate-50 disabled:text-slate-500 ${
                    form.role_id ? "text-slate-900" : "text-slate-500"
                  }`}
                >
                  <option value="" disabled>
                    Select a system role...
                  </option>
                  {selectableRoles.map((role) => (
                    <option
                      key={role.id}
                      value={role.id}
                      className="text-slate-900"
                    >
                      {role.nama_role.charAt(0).toUpperCase() +
                        role.nama_role.slice(1)}
                    </option>
                  ))}
                </select>
                <svg
                  className="pointer-events-none w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </div>
              {isEditingSelf && (
                <p className="text-xs text-slate-400 mt-2">
                  You cannot change the role of your own account.
                </p>
              )}
            </div>
          </section>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-1">
            <Link
              href="/dashboard/users"
              className="px-5 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 shadow-2xs transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-semibold shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="8.5" cy="7" r="4" />
                <line x1="20" y1="8" x2="20" y2="14" />
                <line x1="23" y1="11" x2="17" y2="11" />
              </svg>
              <span>
                {submitting
                  ? "Saving..."
                  : isEdit
                    ? "Save Changes"
                    : "Save User"}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
