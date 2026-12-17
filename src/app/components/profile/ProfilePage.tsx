"use client";

import React, { useEffect, useRef, useState } from "react";
import { authService, USER_PROFILE_UPDATED_EVENT, User } from "@/lib/auth";
import AccountShell from "./AccountShell";
import ProfileForm from "./ProfileForm";

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [draftAvatarPreview, setDraftAvatarPreview] = useState<string | null>(
    null
  );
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

    const handleProfileUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<User | null>;
      if (isMounted && customEvent.detail !== undefined) {
        setUser(customEvent.detail);
      }
    };
    window.addEventListener(USER_PROFILE_UPDATED_EVENT, handleProfileUpdated);

    return () => {
      isMounted = false;
      window.removeEventListener(
        USER_PROFILE_UPDATED_EVENT,
        handleProfileUpdated
      );
    };
  }, []);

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
      avatarOverride={draftAvatarPreview ?? undefined}
      onEditProfileClick={handleEditProfile}
    >
      <ProfileForm
        user={user}
        avatarPreview={draftAvatarPreview ?? user?.avatar_url ?? null}
        onDraftAvatarChange={setDraftAvatarPreview}
        onUserUpdated={setUser}
        onSaveProfile={handleSaveProfile}
        nameInputRef={nameInputRef}
      />
    </AccountShell>
  );
}
