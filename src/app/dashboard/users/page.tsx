import React from "react";
import type { Metadata } from "next";
import UsersPage from "@/app/components/dashboard/users/UsersPage";

export const metadata: Metadata = {
  title: "Users - FastTix Dashboard",
  description: "Manage registered users and role assignments on FastTix.",
};

export default function DashboardUsersRoute() {
  return <UsersPage />;
}
