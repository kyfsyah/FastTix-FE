"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { authService, PROFILE_UPDATED_EVENT, User } from "@/lib/auth";

interface DashboardNavbarProps {
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
}

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/dashboard/events": "Events",
  "/dashboard/check-in": "QR Check-In",
  "/dashboard/categories": "Event Categories",
  "/dashboard/ticket-categories": "Ticket Categories",
  "/dashboard/singers": "Singers",
  "/dashboard/bands": "Bands",
  "/dashboard/venues": "Venues",
  "/dashboard/organizers": "Organizers",
  "/dashboard/users": "Users",
  "/dashboard/users/new": "Add User",
  "/dashboard/profile": "My Profile",
  "/dashboard/change-password": "Change Password",
  "/dashboard/support": "Support",
};

function DashboardNavbarInner({
  isSidebarOpen,
  onToggleSidebar,
}: DashboardNavbarProps) {
  const router = useRouter();
  const pathname = usePathname() || "/dashboard";
  const [user, setUser] = useState<User | null>(null);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isMounted = true;

    const syncUser = async () => {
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
          if (isMounted) {
            setUser(cached);
          }
        }
      }
    };

    const handleProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<User>).detail;
      if (detail && isMounted) {
        setUser(detail);
      }
    };

    syncUser();
    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);

    return () => {
      isMounted = false;
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleLogout = async () => {
    setIsDropdownOpen(false);
    await authService.logout();
    setUser(null);
    window.location.replace("/login");
  };

  const displayName = user?.nama || user?.email?.split("@")[0] || "User";
  const displayEmail = user?.email || "Not signed in";
  const displayRole = user?.role ? user.role.toUpperCase() : "GUEST";
  const initial = displayName.charAt(0).toUpperCase();
  const avatarUrl = user?.avatar_url?.trim() || null;
  const showAvatar = Boolean(avatarUrl && failedAvatarUrl !== avatarUrl);
  const pageTitle =
    ROUTE_TITLES[pathname] ||
    (/^\/dashboard\/users\/\d+\/edit$/.test(pathname)
      ? "Edit User"
      : /^\/dashboard\/users\/\d+$/.test(pathname)
        ? "User Details"
        : /^\/dashboard\/venues\/\d+$/.test(pathname)
          ? "Venue Details"
          : /^\/dashboard\/events\/\d+\/tickets$/.test(pathname)
            ? "Event Tickets"
            : /^\/dashboard\/events\/\d+$/.test(pathname)
              ? "Event Details"
              : "Dashboard");

  return (
    <header
      className="h-[64px] flex items-center justify-between bg-gradient-to-r from-[#152D9C] to-[#1D63E8] text-white px-4 sm:px-6 border-b border-white/10 shadow-xs shrink-0"
      aria-label="Dashboard top navigation"
    >
      {/* Left: Toggle + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white inline-flex items-center justify-center cursor-pointer transition shrink-0"
          onClick={onToggleSidebar}
          aria-label={isSidebarOpen ? "Close sidebar" : "Open sidebar"}
          aria-expanded={isSidebarOpen}
          title={isSidebarOpen ? "Close sidebar" : "Open sidebar"}
        >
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
            <rect x="3" y="3" width="18" height="18" rx="3" />
            <line x1="9" y1="3" x2="9" y2="21" />
          </svg>
        </button>

        <div className="hidden sm:flex items-center gap-2 text-xs min-w-0">
          <span className="text-white/65 font-medium">Dashboard</span>
          {pathname !== "/dashboard" && (
            <>
              <span className="text-white/40">/</span>
              <span className="text-white font-semibold truncate">
                {pageTitle}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Right: Profile Dropdown */}
      <div className="ml-auto flex items-center">
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            className="inline-flex items-center gap-2.5 bg-white/10 hover:bg-white/15 border border-white/15 rounded-full pl-1.5 pr-3 py-1 text-white cursor-pointer transition"
            id="dashboardProfileDropdown"
            onClick={() => setIsDropdownOpen((prev) => !prev)}
            aria-expanded={isDropdownOpen}
            aria-haspopup="menu"
          >
            <span
              className="w-7 h-7 rounded-full bg-[#F59E0B] text-slate-950 inline-flex items-center justify-center text-xs font-extrabold shrink-0 overflow-hidden"
              aria-hidden="true"
            >
              {showAvatar && avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={displayName}
                  onError={() => setFailedAvatarUrl(avatarUrl)}
                  className="w-full h-full object-cover"
                />
              ) : (
                initial
              )}
            </span>
            <span className="hidden sm:inline text-[13px] font-semibold leading-none max-w-[140px] truncate">
              {displayName}
            </span>
            <svg
              className={`w-3.5 h-3.5 text-white/80 transition-transform duration-150 ${
                isDropdownOpen ? "rotate-180" : ""
              }`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {isDropdownOpen && (
            <div
              className="absolute right-0 top-[calc(100%+8px)] z-50 w-60 rounded-2xl bg-white border border-slate-200/80 shadow-[0_14px_36px_rgba(15,23,42,0.16)] p-1.5 text-left"
              role="menu"
              aria-labelledby="dashboardProfileDropdown"
            >
              {/* User Summary Header */}
              <div className="px-3 py-2.5 border-b border-slate-100 mb-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-bold text-slate-900 truncate">
                    {displayName}
                  </p>
                  <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#1D63E8] shrink-0">
                    {displayRole}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-500 truncate mt-0.5">
                  {displayEmail}
                </p>
              </div>

              <button
                type="button"
                role="menuitem"
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition cursor-pointer text-left"
                onClick={() => {
                  setIsDropdownOpen(false);
                  router.push("/dashboard/profile");
                }}
              >
                <svg
                  className="w-4 h-4 text-slate-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>Manage Profile</span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition cursor-pointer text-left"
                onClick={() => {
                  setIsDropdownOpen(false);
                  router.push("/dashboard/change-password");
                }}
              >
                <svg
                  className="w-4 h-4 text-slate-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span>Change Password</span>
              </button>

              <div className="border-t border-slate-100 my-1" />

              <button
                type="button"
                role="menuitem"
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer text-left"
                onClick={handleLogout}
              >
                <svg
                  className="w-4 h-4 text-rose-500"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default function DashboardNavbar(props: DashboardNavbarProps) {
  return (
    <Suspense
      fallback={
        <header className="h-[64px] bg-gradient-to-r from-[#152D9C] to-[#1D63E8] shrink-0" />
      }
    >
      <DashboardNavbarInner {...props} />
    </Suspense>
  );
}
