import React from "react";
import type { Metadata } from "next";
import AccountShell from "@/app/components/profile/AccountShell";
import MyTicketsContent from "@/app/components/profile/MyTicketsContent";

export const metadata: Metadata = {
  title: "Event Tickets - FastTix",
  description: "View and manage your active FastTix event tickets and QR check-in codes.",
};

export default function MyTicketsPage() {
  return (
    <AccountShell>
      <MyTicketsContent />
    </AccountShell>
  );
}
