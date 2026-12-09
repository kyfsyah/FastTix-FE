import React from "react";
import type { Metadata } from "next";
import OrganizersPage from "@/app/components/dashboard/organizers/OrganizersPage";

export const metadata: Metadata = {
  title: "Organizers - FastTix Dashboard",
  description:
    "Manage event organizers, approval statuses, and organization members on FastTix.",
};

export default function DashboardOrganizersRoute() {
  return <OrganizersPage />;
}
