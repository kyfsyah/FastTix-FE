import React from "react";
import type { Metadata } from "next";
import DashboardProfilePage from "@/app/components/dashboard/account/DashboardProfilePage";

export const metadata: Metadata = {
  title: "My Profile - FastTix Dashboard",
  description: "View your FastTix dashboard profile, permissions, and security.",
};

export default function DashboardProfileRoute() {
  return <DashboardProfilePage />;
}
