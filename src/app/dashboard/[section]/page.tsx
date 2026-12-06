import React, { Suspense } from "react";
import { notFound } from "next/navigation";

const SECTION_META: Record<string, { title: string; description: string }> = {
  users: {
    title: "Users",
    description: "Manage FastTix users and role assignments.",
  },
  profile: {
    title: "My Profile",
    description: "Update your account profile information.",
  },
  "change-password": {
    title: "Change Password",
    description: "Update your account password securely.",
  },
  support: {
    title: "Support",
    description: "FastTix help center and technical support.",
  },
};

interface DashboardSectionPageProps {
  params: Promise<{ section: string }>;
}

async function DashboardSectionContent({
  params,
}: DashboardSectionPageProps) {
  const { section } = await params;
  const meta = SECTION_META[section];

  if (!meta) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{meta.title}</h1>
        <p className="text-sm text-slate-500 mt-1">{meta.description}</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200/80 p-6 shadow-xs">
        <p className="text-sm text-slate-600">
          Content for{" "}
          <span className="font-semibold text-slate-800">{meta.title}</span> is
          ready to be built here.
        </p>
      </div>
    </div>
  );
}

export default function DashboardSectionPage({
  params,
}: DashboardSectionPageProps) {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-slate-400 font-medium">
          Loading...
        </div>
      }
    >
      <DashboardSectionContent params={params} />
    </Suspense>
  );
}
