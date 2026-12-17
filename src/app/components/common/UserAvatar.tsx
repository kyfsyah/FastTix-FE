"use client";

import React, { useState } from "react";

interface UserAvatarProps {
  name?: string | null;
  avatarUrl?: string | null;
  alt?: string;
  className?: string;
  textClassName?: string;
}

export function getUserInitial(name?: string | null): string {
  const trimmed = name?.trim() || "";
  if (!trimmed) return "U";
  return trimmed.charAt(0).toUpperCase();
}

export default function UserAvatar({
  name,
  avatarUrl,
  alt,
  className = "w-9 h-9 rounded-full bg-[#152D9C] text-white flex items-center justify-center font-extrabold text-sm overflow-hidden shrink-0",
  textClassName = "",
}: UserAvatarProps) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const normalizedUrl = avatarUrl?.trim() || "";
  const canShowImage =
    normalizedUrl.length > 0 && brokenUrl !== normalizedUrl;
  const initial = getUserInitial(name);

  return (
    <div className={className}>
      {canShowImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={normalizedUrl}
          alt={alt || (name ? `Foto profil ${name}` : "Foto profil pengguna")}
          onError={() => setBrokenUrl(normalizedUrl)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className={textClassName}>{initial}</span>
      )}
    </div>
  );
}
