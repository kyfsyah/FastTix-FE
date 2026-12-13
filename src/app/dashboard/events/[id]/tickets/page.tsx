import React, { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import EventTicketsPage from "@/app/components/dashboard/events/EventTicketsPage";

export const metadata: Metadata = {
  title: "Event Tickets - FastTix Dashboard",
  description:
    "Manage ticket tiers, venue areas, pricing, and quotas for a FastTix event.",
};

interface EventTicketsRouteProps {
  params: Promise<{ id: string }>;
}

async function EventTicketsContent({ params }: EventTicketsRouteProps) {
  const { id } = await params;
  const parsedId = Number(id);

  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    notFound();
  }

  return <EventTicketsPage eventId={parsedId} />;
}

export default function DashboardEventTicketsRoute({
  params,
}: EventTicketsRouteProps) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-400">
          Loading event tickets...
        </div>
      }
    >
      <EventTicketsContent params={params} />
    </Suspense>
  );
}
