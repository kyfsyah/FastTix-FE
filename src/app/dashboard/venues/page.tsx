import React from "react";
import type { Metadata } from "next";
import VenuesPage from "@/app/components/dashboard/venues/VenuesPage";

export const metadata: Metadata = {
  title: "Venues - FastTix Dashboard",
  description: "Manage venues, venue areas, and seating charts on FastTix.",
};

export default function DashboardVenuesRoute() {
  return <VenuesPage />;
}
