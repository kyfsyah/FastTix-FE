import React, { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import EditUserPage from "@/app/components/dashboard/users/EditUserPage";

export const metadata: Metadata = {
  title: "Edit User - FastTix Dashboard",
  description: "Update user details and role assignment on FastTix.",
};

interface EditUserRouteProps {
  params: Promise<{ id: string }>;
}

async function EditUserContent({ params }: EditUserRouteProps) {
  const { id } = await params;
  const parsedId = Number(id);

  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    notFound();
  }

  return <EditUserPage userId={parsedId} />;
}

export default function DashboardEditUserRoute({ params }: EditUserRouteProps) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-400">
          Loading user...
        </div>
      }
    >
      <EditUserContent params={params} />
    </Suspense>
  );
}
