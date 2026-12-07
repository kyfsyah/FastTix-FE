import React from "react";
import type { Metadata } from "next";
import ProfilePage from "@/app/components/profile/ProfilePage";

export const metadata: Metadata = {
  title: "My Profile - FastTix",
  description: "Manage your FastTix account profile information.",
};

export default function ProfileRoute() {
  return <ProfilePage />;
}
