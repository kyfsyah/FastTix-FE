import React from "react";
import type { Metadata } from "next";
import ChangePasswordPage from "@/app/components/dashboard/account/ChangePasswordPage";

export const metadata: Metadata = {
  title: "Change Password - FastTix Dashboard",
  description: "Update your FastTix dashboard account password securely.",
};

export default function DashboardChangePasswordRoute() {
  return <ChangePasswordPage />;
}
