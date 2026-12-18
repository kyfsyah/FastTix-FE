import React, { Suspense } from "react";
import OfflineOrdersPage from "@/app/components/dashboard/orders/OfflineOrdersPage";

export default function DashboardOfflineOrdersRoutePage() {
  return (
    <Suspense
      fallback={
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">
          Memuat halaman Offline Orders...
        </div>
      }
    >
      <OfflineOrdersPage />
    </Suspense>
  );
}
