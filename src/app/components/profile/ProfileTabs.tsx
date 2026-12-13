"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface TabItem {
  href: string;
  label: string;
  icon: (isActive: boolean) => React.ReactNode;
}

const TABS: TabItem[] = [
  {
    href: "/my-tickets",
    label: "Event Tickets",
    icon: () => (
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
        <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
        <path d="M13 5v2" />
        <path d="M13 17v2" />
        <path d="M13 11v2" />
      </svg>
    ),
  },
  {
    href: "/transactions",
    label: "Transactions",
    icon: () => (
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
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <circle cx="12" cy="12" r="2.5" />
        <path d="M6 12h.01M18 12h.01" />
      </svg>
    ),
  },
  {
    href: "/profile",
    label: "Profile",
    icon: (isActive) => (
      <svg
        className="w-3.5 h-3.5 shrink-0"
        viewBox="0 0 24 24"
        fill={isActive ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
  {
    href: "/change-password",
    label: "Change Password",
    icon: () => (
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
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
  },
];

function ProfileTabsInner() {
  const pathname = usePathname() || "";

  return (
    <nav
      className="flex items-center gap-2.5 flex-wrap"
      aria-label="Account navigation"
    >
      {TABS.map((tab) => {
        const isActive =
          pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={`inline-flex items-center gap-2 h-[38px] px-4 rounded-full text-[12.5px] transition ${
              isActive
                ? "bg-[#3366FF] text-white border border-[#3366FF] font-semibold shadow-[0_2px_8px_rgba(51,102,255,0.28)]"
                : "bg-[#F1F5FA] hover:bg-[#E7EEF8] text-slate-600 border border-slate-200/70 font-medium"
            }`}
          >
            {tab.icon(isActive)}
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export default function ProfileTabs() {
  return (
    <Suspense
      fallback={
        <div className="h-[38px] flex items-center gap-2.5">
          {TABS.map((tab) => (
            <div
              key={tab.href}
              className="h-[38px] w-28 rounded-full bg-[#F1F5FA]"
            />
          ))}
        </div>
      }
    >
      <ProfileTabsInner />
    </Suspense>
  );
}
