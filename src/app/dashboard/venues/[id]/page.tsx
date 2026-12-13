import React, { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import VenueDetailPage from "@/app/components/dashboard/venues/VenueDetailPage";

export const metadata: Metadata = {
  title: "Venue Details - FastTix Dashboard",
  description: "Manage areas and seating configurations for a FastTix venue.",
};

interface VenueDetailRouteProps {
  params: Promise<{ id: string }>;
}

async function VenueDetailContent({ params }: VenueDetailRouteProps) {
  const { id } = await params;
  const parsedId = Number(id);

  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    notFound();
  }

  return <VenueDetailPage venueId={parsedId} />;
}

export default function DashboardVenueDetailRoute({
  params,
}: VenueDetailRouteProps) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-400">
          Loading venue details...
        </div>
      }
    >
      <VenueDetailContent params={params} />
    </Suspense>
  );
}
