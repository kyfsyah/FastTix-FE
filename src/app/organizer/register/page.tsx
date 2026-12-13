import React, { Suspense } from "react";
import type { Metadata } from "next";
import OrganizerRegisterPage from "@/app/components/auth/organizer-register/OrganizerRegisterPage";

export const metadata: Metadata = {
  title: "Organizer Registration - FastTix",
  description:
    "Complete your invited FastTix organizer account and organization profile.",
};

export default function OrganizerRegistrationRoute() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white text-sm text-slate-400">
          Loading invitation...
        </div>
      }
    >
      <OrganizerRegisterPage />
    </Suspense>
  );
}
