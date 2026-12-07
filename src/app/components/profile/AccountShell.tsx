"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/app/components/common/Navbar";
import { authService, User } from "@/lib/auth";
import ProfileSidebar, { AccountSummary } from "./ProfileSidebar";
import ProfileTabs from "./ProfileTabs";

interface AccountShellProps {
  children: React.ReactNode;
  userOverride?: User | null;
  avatarOverride?: string | null;
  onEditProfileClick?: () => void;
}

export default function AccountShell({
  children,
  userOverride,
  avatarOverride,
  onEditProfileClick,
}: AccountShellProps) {
  const router = useRouter();
  const [internalUser, setInternalUser] = useState<User | null>(null);
  const [internalAvatar, setInternalAvatar] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    if (userOverride !== undefined) return;
    let isMounted = true;

    const loadUser = async () => {
      const cached = await Promise.resolve(authService.getUser());
      if (cached && isMounted) {
        setInternalUser(cached);
        try {
          const saved = localStorage.getItem(`fasttix_avatar_${cached.id}`);
          if (saved) setInternalAvatar(saved);
        } catch {
          // Ignore storage read errors
        }
      }

      if (authService.isAuthenticated()) {
        try {
          const res = await authService.getProfile();
          if (res?.user && isMounted) {
            setInternalUser(res.user);
            try {
              const saved = localStorage.getItem(
                `fasttix_avatar_${res.user.id}`
              );
              if (saved) setInternalAvatar(saved);
            } catch {
              // Ignore storage read errors
            }
          }
        } catch (err) {
          console.warn("Failed fetching /api/profile:", err);
        }
      }
    };

    loadUser();
    return () => {
      isMounted = false;
    };
  }, [userOverride]);

  const user = userOverride !== undefined ? userOverride : internalUser;
  const avatarPreview =
    avatarOverride !== undefined ? avatarOverride : internalAvatar;

  const handleEditProfile = () => {
    if (onEditProfileClick) {
      onEditProfileClick();
    } else {
      router.push("/profile");
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await authService.logout();
    window.location.replace("/login");
  };

  const summary: AccountSummary = {
    eventCount: null,
    successTransactionCount: null,
    eventTicketCount: null,
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] flex flex-col font-sans text-slate-800 overflow-x-hidden">
      <Navbar />

      <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="flex flex-col lg:flex-row items-start gap-6">
          <ProfileSidebar
            user={user}
            avatarPreview={avatarPreview}
            summary={summary}
            onEditProfile={handleEditProfile}
            onLogout={handleLogout}
            isLoggingOut={isLoggingOut}
          />

          <div className="flex-1 w-full min-w-0 space-y-4">
            <ProfileTabs />
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
