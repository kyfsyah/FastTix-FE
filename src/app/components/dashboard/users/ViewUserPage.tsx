"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { authService, User } from "@/lib/auth";
import { ManagedUser, userService } from "@/lib/user";

interface ViewUserPageProps {
  userId: number;
}

function roleBadgeClass(role: string): string {
  switch (role.toLowerCase()) {
    case "superadmin":
      return "bg-purple-50 text-purple-700 border-purple-200";
    case "admin":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "organizer":
      return "bg-amber-50 text-amber-700 border-amber-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export default function ViewUserPage({ userId }: ViewUserPageProps) {
  const [user, setUser] = useState<ManagedUser | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [targetUser, profileRes] = await Promise.all([
          userService.getById(userId),
          authService.getProfile().catch(() => null),
        ]);

        if (!cancelled) {
          setUser(targetUser);
          setCurrentUser(profileRes?.user ?? authService.getUser());
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load user details"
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
  }, [userId]);

  const isCallerSuperadmin =
    (currentUser?.role || "").trim().toLowerCase() === "superadmin";
  const isTargetSuperadmin =
    (user?.role || "").trim().toLowerCase() === "superadmin";
  const canEdit = !isTargetSuperadmin || isCallerSuperadmin;

  return (
    <div className="max-w-4xl mx-auto py-2 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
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
            User Details
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            View account profile and assigned system role.
          </p>
        </div>

        {user && canEdit && (
          <Link
            href={`/dashboard/users/${user.id}/edit`}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-semibold shadow-sm transition"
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
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            <span>Edit User</span>
          </Link>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-10 text-center text-sm text-slate-400">
          Loading user details...
        </div>
      ) : user ? (
        <div className="space-y-5">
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

            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  User ID
                </p>
                <p className="text-sm font-mono font-semibold text-slate-900 mt-1">
                  #{user.id}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Full Name
                </p>
                <p className="text-sm font-semibold text-slate-900 mt-1">
                  {user.nama}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Email Address
                </p>
                <p className="text-sm text-slate-700 mt-1">{user.email}</p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Phone Number
                </p>
                <p className="text-sm text-slate-700 mt-1">
                  {user.no_hp || "-"}
                </p>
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
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                System Role
              </p>
              <div className="mt-2">
                <span
                  className={`inline-block px-3 py-1 rounded-full text-xs font-semibold border capitalize ${roleBadgeClass(
                    user.role || "customer"
                  )}`}
                >
                  {user.role || "customer"}
                </span>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
