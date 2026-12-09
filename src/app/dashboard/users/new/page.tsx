import React from "react";
import type { Metadata } from "next";
import AddUserPage from "@/app/components/dashboard/users/AddUserPage";

export const metadata: Metadata = {
  title: "Add User - FastTix Dashboard",
  description: "Create a new user account and assign roles on FastTix.",
};

export default function DashboardAddUserRoute() {
  return <AddUserPage />;
}
