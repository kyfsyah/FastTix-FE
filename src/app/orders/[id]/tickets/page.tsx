import React, { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import OrderTicketsPage from "@/app/components/orders/OrderTicketsPage";

export const metadata: Metadata = {
  title: "E-Ticket & QR Check-In - FastTix",
  description:
    "Lihat dan unduh QR Code e-ticket FastTix untuk proses check-in di lokasi konser.",
};

interface OrderTicketsRouteProps {
  params: Promise<{ id: string }>;
}

async function OrderTicketsContent({ params }: OrderTicketsRouteProps) {
  const { id } = await params;
  const parsedId = Number(id);

  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    notFound();
  }

  return <OrderTicketsPage orderId={parsedId} />;
}

export default function OrderTicketsRoute({ params }: OrderTicketsRouteProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6 text-sm text-slate-500">
          Memuat e-ticket...
        </div>
      }
    >
      <OrderTicketsContent params={params} />
    </Suspense>
  );
}
