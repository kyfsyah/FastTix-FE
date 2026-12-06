import React, { Suspense } from "react";
import EventDetail from "@/app/components/events/EventDetail";

interface EventDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

async function EventContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EventDetail eventId={id} />;
}

export default function EventDetailPage({ params }: EventDetailPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-400 text-sm font-medium">
          Loading event...
        </div>
      }
    >
      <EventContent params={params} />
    </Suspense>
  );
}
