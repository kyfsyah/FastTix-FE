import React, { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import EventDetailDashboardPage from "@/app/components/dashboard/events/EventDetailDashboardPage";

export const metadata: Metadata = {
  title: "Event Details - FastTix Dashboard",
  description: "View event overview, ticket tiers, and sales summary.",
};

interface EventDetailRouteProps {
  params: Promise<{ id: string }>;
}

async function EventDetailContent({ params }: EventDetailRouteProps) {
  const { id } = await params;
  const parsedId = Number(id);

  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    notFound();
  }

  return <EventDetailDashboardPage eventId={parsedId} />;
}

export default function DashboardEventDetailRoute({
  params,
}: EventDetailRouteProps) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-400">
          Loading event details...
        </div>
      }
    >
      <EventDetailContent params={params} />
    </Suspense>
  );
}
