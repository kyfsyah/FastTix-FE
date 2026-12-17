"use client";

import React, { useEffect, useRef, useState } from "react";
import { authService, User } from "@/lib/auth";
import AccountShell from "./AccountShell";
import ProfileForm from "./ProfileForm";

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let isMounted = true;

    const syncProfile = async () => {
      const cached = await Promise.resolve(authService.getUser());
      if (cached && isMounted) {
        setUser(cached);
      }

      if (authService.isAuthenticated()) {
        try {
          const res = await authService.getProfile({ forceRefresh: true });
          if (res?.user && isMounted) {
            setUser(res.user);
            authService.syncStoredUser(res.user, res.message);
          }
        } catch (err) {
          console.warn("Failed fetching /api/profile:", err);
        }
      }
    };

    syncProfile();
    return () => {
      isMounted = false;
    };
  }, []);

  const avatarPreview = user?.avatar_url?.trim() || null;

  const handleAvatarUpload = async (file: File) => {
    const res = await authService.uploadMyAvatar(file);
    setUser(res.user);
  };

  const handleAvatarRemove = async () => {
    const res = await authService.deleteMyAvatar();
    setUser(res.user);
  };

  const handleEditProfile = () => {
    nameInputRef.current?.focus();
  };

  const handleSaveProfile = async (payload: { nama: string }) => {
    if (!user) {
      throw new Error("User session not found. Please sign in again.");
    }

    const res = await authService.updateProfileName({ nama: payload.nama });
    setUser(res.user);
  };

  return (
    <AccountShell
      userOverride={user}
      avatarOverride={avatarPreview}
      onEditProfileClick={handleEditProfile}
    >
      <ProfileForm
        user={user}
        avatarPreview={avatarPreview}
        onAvatarUpload={handleAvatarUpload}
        onAvatarRemove={handleAvatarRemove}
        onSaveProfile={handleSaveProfile}
        nameInputRef={nameInputRef}
      />
    </AccountShell>
  );
}
