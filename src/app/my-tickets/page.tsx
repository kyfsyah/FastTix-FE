import React from "react";
import type { Metadata } from "next";
import AccountShell from "@/app/components/profile/AccountShell";

export const metadata: Metadata = {
  title: "Event Tickets - FastTix",
  description: "View and manage your active FastTix event tickets.",
};

export default function MyTicketsPage() {
  return (
    <AccountShell>
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-100 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
        <h1 className="text-[17px] font-bold text-slate-900 mb-6">
          Event Tickets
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
              <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
              <path d="M13 5v2" />
              <path d="M13 17v2" />
              <path d="M13 11v2" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-slate-800">
            No Event Tickets Yet
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">
            Your active event tickets and QR entry passes will appear here.
          </p>
        </div>
      </div>
    </AccountShell>
  );
}
