import React from "react";
import type { Metadata } from "next";
import AccountShell from "@/app/components/profile/AccountShell";
import TransactionsContent from "@/app/components/profile/TransactionsContent";

export const metadata: Metadata = {
  title: "Transactions - FastTix",
  description: "Track your FastTix ticket orders and payment history.",
};

export default function TransactionsPage() {
  return (
    <AccountShell>
      <TransactionsContent />
    </AccountShell>
  );
}
