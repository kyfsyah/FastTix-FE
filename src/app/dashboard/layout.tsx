import React from "react";
import type { Metadata } from "next";
import DashboardShell from "@/app/components/dashboard/DashboardShell";

export const metadata: Metadata = {
  title: "Dashboard - FastTix",
  description: "FastTix administration and event management dashboard.",
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <DashboardShell>{children}</DashboardShell>;
}
