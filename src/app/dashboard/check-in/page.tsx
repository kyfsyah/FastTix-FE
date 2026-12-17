import React, { Suspense } from "react";
import type { Metadata } from "next";
import QrCheckInPage from "@/app/components/dashboard/checkin/QrCheckInPage";

export const metadata: Metadata = {
  title: "QR Check-In - FastTix Dashboard",
  description:
    "Scan and validate attendee QR e-tickets for FastTix events.",
};

export default function DashboardQrCheckInRoute() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-400">
          Loading QR Check-In...
        </div>
      }
    >
      <QrCheckInPage />
    </Suspense>
  );
}
