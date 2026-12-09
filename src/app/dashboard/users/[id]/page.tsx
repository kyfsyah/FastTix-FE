import React, { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ViewUserPage from "@/app/components/dashboard/users/ViewUserPage";

export const metadata: Metadata = {
  title: "User Details - FastTix Dashboard",
  description: "View user account details and role assignment on FastTix.",
};

interface ViewUserRouteProps {
  params: Promise<{ id: string }>;
}

async function ViewUserContent({ params }: ViewUserRouteProps) {
  const { id } = await params;
  const parsedId = Number(id);

  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    notFound();
  }

  return <ViewUserPage userId={parsedId} />;
}

export default function DashboardViewUserRoute({ params }: ViewUserRouteProps) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-400">
          Loading user details...
        </div>
      }
    >
      <ViewUserContent params={params} />
    </Suspense>
  );
}
