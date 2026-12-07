import React from "react";
import type { Metadata } from "next";
import AccountShell from "@/app/components/profile/AccountShell";

export const metadata: Metadata = {
  title: "Transactions - FastTix",
  description: "Track your FastTix ticket orders and payment history.",
};

export default function TransactionsPage() {
  return (
    <AccountShell>
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-100 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
        <h1 className="text-[17px] font-bold text-slate-900 mb-6">
          Transactions
        </h1>
        <div className="py-12 flex flex-col items-center justify-center text-center rounded-xl bg-[#FAFBFE] border border-dashed border-slate-200 px-4">
          <div className="w-12 h-12 rounded-full bg-[#E8F0FE] text-[#3366FF] flex items-center justify-center mb-3">
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <circle cx="12" cy="12" r="2.5" />
              <path d="M6 12h.01M18 12h.01" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-slate-800">
            No Transactions Yet
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">
            Your ticket purchase history and payment statuses will appear here.
          </p>
        </div>
      </div>
    </AccountShell>
  );
}
