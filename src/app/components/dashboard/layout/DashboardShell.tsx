"use client";

import React, { useState, useSyncExternalStore } from "react";
import DashboardSidebar from "./DashboardSidebar";
import DashboardNavbar from "./DashboardNavbar";

interface DashboardShellProps {
  children: React.ReactNode;
}

const DESKTOP_QUERY = "(min-width: 1024px)";

function subscribeViewport(callback: () => void) {
  const mql = window.matchMedia(DESKTOP_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getIsDesktopSnapshot() {
  return window.matchMedia(DESKTOP_QUERY).matches;
}

function getIsDesktopServerSnapshot() {
  return true;
}

export default function DashboardShell({ children }: DashboardShellProps) {
  const isDesktop = useSyncExternalStore(
    subscribeViewport,
    getIsDesktopSnapshot,
    getIsDesktopServerSnapshot
  );
  const [sidebarOverride, setSidebarOverride] = useState<boolean | null>(null);
  const isSidebarOpen = sidebarOverride ?? isDesktop;

  const handleToggleSidebar = () => {
    setSidebarOverride(!isSidebarOpen);
  };

  const handleCloseSidebar = () => {
    setSidebarOverride(false);
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50">
      <DashboardSidebar
        isOpen={isSidebarOpen}
        onCloseMobile={handleCloseSidebar}
      />

      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[2px] lg:hidden"
          onClick={handleCloseSidebar}
          aria-hidden="true"
        />
      )}

      <div className="flex flex-col h-screen flex-1 min-w-0 overflow-hidden">
        <DashboardNavbar
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={handleToggleSidebar}
        />

        <main className="flex-1 overflow-y-auto min-w-0 bg-slate-50">
          <div className="max-w-[1400px] mx-auto p-5 sm:p-7 lg:p-8 min-h-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
