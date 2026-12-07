"use client";

import React from "react";
import { User } from "@/lib/auth";

export interface AccountSummary {
  eventCount: number | null;
  successTransactionCount: number | null;
  eventTicketCount: number | null;
}

interface ProfileSidebarProps {
  user: User | null;
  avatarPreview: string | null;
  summary: AccountSummary;
  onEditProfile: () => void;
  onLogout: () => void;
  isLoggingOut?: boolean;
}

export default function ProfileSidebar({
  user,
  avatarPreview,
  summary,
  onEditProfile,
  onLogout,
  isLoggingOut = false,
}: ProfileSidebarProps) {
  const displayName = user?.nama || user?.email || "User";
  const displayEmail = user?.email || "-";
  const initial = displayName.charAt(0).toUpperCase();

  const summaryItems = [
    {
      label: "Events",
      value: summary.eventCount !== null ? String(summary.eventCount) : "-",
      icon: (
        <svg
          className="w-4 h-4 text-[#2F66F5]"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 16H5V10h14v10Z" />
        </svg>
      ),
    },
    {
      label: "Successful Transactions",
      value:
        summary.successTransactionCount !== null
          ? String(summary.successTransactionCount)
          : "-",
      icon: (
        <svg
          className="w-4 h-4 text-[#2F66F5]"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M3 6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2H3Zm9 9a3 3 0 1 1 0-6 3 3 0 0 1 0 6Zm-7-1.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm14 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
        </svg>
      ),
    },
    {
      label: "Event Tickets",
      value:
        summary.eventTicketCount !== null
          ? String(summary.eventTicketCount)
          : "-",
      icon: (
        <svg
          className="w-4 h-4 text-[#2F66F5]"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M22 10V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v4a2 2 0 1 1 0 4v4a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-4a2 2 0 1 1 0-4Zm-9 6.5h-2v-2h2v2Zm0-4h-2v-2h2v2Zm0-4h-2v-2h2v2Z" />
        </svg>
      ),
    },
  ];

  return (
    <aside className="w-full lg:w-[272px] xl:w-[280px] shrink-0 space-y-5">
      {/* User Identity Card */}
      <div className="bg-white rounded-2xl px-5 py-6 border border-slate-100 shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex flex-col items-center text-center">
        <div className="w-[68px] h-[68px] rounded-full bg-[#ECEFF5] text-slate-700 flex items-center justify-center text-xl font-medium overflow-hidden mb-3.5 shrink-0">
          {avatarPreview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarPreview}
              alt={displayName}
              className="w-full h-full object-cover"
            />
          ) : (
            <span>{initial}</span>
          )}
        </div>

        <h2 className="text-[15px] font-bold text-slate-900 leading-snug break-all">
          {displayName}
        </h2>
        <p className="text-[12px] text-slate-500 mt-0.5 break-all">
          {displayEmail}
        </p>

        <div className="mt-5 flex items-center justify-center gap-2.5 w-full">
          <button
            type="button"
            onClick={onEditProfile}
            className="flex-1 inline-flex items-center justify-center gap-1.5 h-[36px] px-3 rounded-full bg-[#E8F0FE] hover:bg-[#DAE7FD] text-[#2F66F5] text-[12px] font-semibold transition cursor-pointer whitespace-nowrap"
          >
            <svg
              className="w-3.5 h-3.5 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
            <span>Edit Profile</span>
          </button>

          <button
            type="button"
            disabled={isLoggingOut}
            onClick={onLogout}
            className="flex-1 inline-flex items-center justify-center gap-1.5 h-[36px] px-3 rounded-full bg-[#FCEAEA] hover:bg-[#F9D9D9] text-[#E5484D] text-[12px] font-semibold transition cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <svg
              className="w-3.5 h-3.5 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>{isLoggingOut ? "..." : "Log out"}</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Akun Card */}
      <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
        <h3 className="text-[13.5px] font-bold text-slate-900 mb-3.5">
          Account Summary
        </h3>

        <div className="space-y-3">
          {summaryItems.map((item) => (
            <div
              key={item.label}
              className="rounded-xl bg-[#FAFBFE] border border-slate-100 px-4 py-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-slate-500">
                  {item.label}
                </span>
                <span className="shrink-0">{item.icon}</span>
              </div>
              <p className="mt-2 text-[15px] font-bold text-slate-900 leading-none">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
