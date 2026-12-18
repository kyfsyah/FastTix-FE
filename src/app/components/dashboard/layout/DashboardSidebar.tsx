"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { authService, User } from "@/lib/auth";

interface DashboardSidebarProps {
  isOpen: boolean;
  onCloseMobile: () => void;
}

interface SidebarNavItem {
  label: string;
  href: string;
  matchPaths?: string[];
  exact?: boolean;
  adminOnly?: boolean;
  icon: React.ReactNode;
}

interface SidebarNavSection {
  title: string;
  items: SidebarNavItem[];
}

const NAV_SECTIONS: SidebarNavSection[] = [
  {
    title: "Overview",
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        exact: true,
        icon: (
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
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
        ),
      },
      {
        label: "Events",
        href: "/dashboard/events",
        icon: (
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
            <rect x="3" y="4" width="18" height="18" rx="2.5" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        ),
      },
      {
        label: "QR Check-In",
        href: "/dashboard/check-in",
        icon: (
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
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <path d="M14 14h3v3h-3zM19 14h2v2h-2zM14 19h2v2h-2zM18 18h3v3h-3z" />
          </svg>
        ),
      },
      {
        label: "Offline Orders",
        href: "/dashboard/offline-orders",
        icon: (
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
            <path d="M4 7h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z" />
            <path d="M16 3H8l-2 4h12l-2-4Z" />
            <path d="M9 12h6" />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Master Data",
    items: [
      {
        label: "Event Categories",
        href: "/dashboard/categories",
        adminOnly: true,
        icon: (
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
            <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
            <line x1="7" y1="7" x2="7.01" y2="7" />
          </svg>
        ),
      },
      {
        label: "Ticket Categories",
        href: "/dashboard/ticket-categories",
        adminOnly: true,
        icon: (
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
            <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
            <path d="M13 5v2" />
            <path d="M13 17v2" />
            <path d="M13 11v2" />
          </svg>
        ),
      },
      {
        label: "Singers",
        href: "/dashboard/singers",
        adminOnly: true,
        icon: (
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
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" y1="19" x2="12" y2="22" />
          </svg>
        ),
      },
      {
        label: "Bands",
        href: "/dashboard/bands",
        adminOnly: true,
        icon: (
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
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        ),
      },
      {
        label: "Venues",
        href: "/dashboard/venues",
        adminOnly: true,
        icon: (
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
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0Z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
        ),
      },
      {
        label: "Organizers",
        href: "/dashboard/organizers",
        adminOnly: true,
        icon: (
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
            <path d="M3 21h18" />
            <path d="M5 21V7l8-4v18" />
            <path d="M19 21V11l-6-4" />
            <path d="M9 9h.01" />
            <path d="M9 13h.01" />
            <path d="M9 17h.01" />
          </svg>
        ),
      },
      {
        label: "Users",
        href: "/dashboard/users",
        matchPaths: ["/dashboard/users", "/dashboard/manage-user"],
        adminOnly: true,
        icon: (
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
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Account",
    items: [
      {
        label: "My Profile",
        href: "/dashboard/profile",
        matchPaths: ["/dashboard/profile", "/dashboard/change-password"],
        icon: (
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
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
          </svg>
        ),
      },
    ],
  },
];

function DashboardSidebarInner({
  isOpen,
  onCloseMobile,
}: DashboardSidebarProps) {
  const pathname = usePathname() || "";
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let isMounted = true;

    const loadUser = async () => {
      const cached = authService.getUser();
      if (cached && isMounted) {
        setUser(cached);
      }

      if (authService.isAuthenticated()) {
        try {
          const res = await authService.getProfile();
          if (res?.user && isMounted) {
            setUser(res.user);
          }
        } catch {
          // Keep cached user if refresh/profile temporarily fails
        }
      }
    };

    loadUser();
    return () => {
      isMounted = false;
    };
  }, []);

  const isOrganizerOnly =
    user !== null &&
    !authService.isGlobalAdmin(user) &&
    user.role?.trim().toLowerCase() === "organizer";

  const visibleSections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => !(item.adminOnly && isOrganizerOnly)),
  })).filter((section) => section.items.length > 0);

  const isItemActive = (item: SidebarNavItem) => {
    if (item.exact) {
      return pathname === item.href;
    }
    if (item.matchPaths && item.matchPaths.length > 0) {
      return item.matchPaths.some((p) => pathname.startsWith(p));
    }
    return pathname.startsWith(item.href);
  };

  const handleLinkClick = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      onCloseMobile();
    }
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-white border-r border-slate-200/80 shadow-2xl lg:shadow-none lg:static lg:z-auto shrink-0 overflow-hidden transition-all duration-200 ease-out ${
        isOpen
          ? "w-[264px] translate-x-0 opacity-100"
          : "w-[264px] -translate-x-full lg:translate-x-0 lg:w-0 lg:border-r-0 opacity-0 pointer-events-none"
      }`}
    >
      <div className="w-[264px] h-screen flex flex-col bg-white">
        {/* Brand Header (64px aligned with top navbar) */}
        <div className="h-[64px] px-5 flex items-center justify-between border-b border-slate-100 shrink-0">
          <Link
            href="/dashboard"
            onClick={handleLinkClick}
            className="flex items-center gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#152D9C] to-[#1D63E8] text-white flex items-center justify-center shadow-sm shadow-blue-900/20 group-hover:scale-[1.03] transition-transform">
              <svg
                className="w-5 h-5"
                viewBox="0 0 28 28"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M14 3.5L3.5 23.5H9.5L14 14.5L18.5 23.5H24.5L14 3.5Z"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M11 20.5H17"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="leading-tight">
              <div className="text-[19px] font-extrabold tracking-tight text-slate-900">
                FastT<span className="text-[#F59E0B]">i</span>x
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                Admin Console
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
            aria-label="Close sidebar"
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Scrollable Navigation Groups */}
        <nav
          className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6"
          aria-label="Dashboard sidebar navigation"
        >
          {visibleSections.map((section) => (
            <div key={section.title}>
              <p className="px-3 mb-2 text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-400 select-none">
                {section.title}
              </p>
              <ul className="space-y-1">
                {section.items.map((item) => {
                  const active = isItemActive(item);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={handleLinkClick}
                        className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] transition-all duration-150 ${
                          active
                            ? "bg-[#EEF4FF] text-[#1D63E8] font-semibold shadow-[inset_0_0_0_1px_rgba(29,99,232,0.14)]"
                            : "text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900"
                        }`}
                      >
                        {active && (
                          <span
                            className="absolute left-0 top-1/2 -translate-y-1/2 w-[3.5px] h-5 rounded-r-full bg-[#1D63E8]"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`shrink-0 transition-colors ${
                            active
                              ? "text-[#1D63E8]"
                              : "text-slate-400 group-hover:text-[#1D63E8]"
                          }`}
                        >
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </aside>
  );
}

export default function DashboardSidebar(props: DashboardSidebarProps) {
  return (
    <Suspense
      fallback={
        <aside
          className={`hidden lg:block shrink-0 bg-white h-screen border-r border-slate-200/80 ${
            props.isOpen ? "w-[264px]" : "w-0 border-r-0"
          }`}
        />
      }
    >
      <DashboardSidebarInner {...props} />
    </Suspense>
  );
}
