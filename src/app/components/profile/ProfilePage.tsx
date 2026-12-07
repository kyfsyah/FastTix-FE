"use client";

import React, { useEffect, useRef, useState } from "react";
import { authService, User } from "@/lib/auth";
import AccountShell from "./AccountShell";
import ProfileForm from "./ProfileForm";

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let isMounted = true;

    const syncProfile = async () => {
      const cached = await Promise.resolve(authService.getUser());
      if (cached && isMounted) {
        setUser(cached);
        try {
          const savedAvatar = localStorage.getItem(
            `fasttix_avatar_${cached.id}`
          );
          if (savedAvatar) {
            setAvatarPreview(savedAvatar);
          }
        } catch {
          // Ignore storage read errors
        }
      }

      if (authService.isAuthenticated()) {
        try {
          const res = await authService.getProfile();
          if (res?.user && isMounted) {
            setUser(res.user);
            try {
              const savedAvatar = localStorage.getItem(
                `fasttix_avatar_${res.user.id}`
              );
              if (savedAvatar) {
                setAvatarPreview(savedAvatar);
              }
            } catch {
              // Ignore storage read errors
            }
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

  const handleAvatarChange = (previewUrl: string) => {
    setAvatarPreview(previewUrl);
    if (user?.id) {
      try {
        localStorage.setItem(`fasttix_avatar_${user.id}`, previewUrl);
      } catch {
        // Ignore storage quota errors
      }
    }
  };

  const handleEditProfile = () => {
    nameInputRef.current?.focus();
  };

  const handleSaveProfile = async (payload: {
    nama: string;
    no_hp: string;
  }) => {
    if (!user) {
      throw new Error("User session not found. Please sign in again.");
    }

    const updatedUser: User = {
      ...user,
      nama: payload.nama,
      no_hp: payload.no_hp,
    };

    setUser(updatedUser);
    try {
      localStorage.setItem("user_profile", JSON.stringify(updatedUser));
    } catch {
      // Ignore storage errors
    }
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
        onAvatarChange={handleAvatarChange}
        onSaveProfile={handleSaveProfile}
        nameInputRef={nameInputRef}
      />
    </AccountShell>
  );
}
