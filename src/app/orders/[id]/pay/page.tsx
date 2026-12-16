import React, { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import OrderPaymentPage from "@/app/components/orders/OrderPaymentPage";

export const metadata: Metadata = {
  title: "Pembayaran Pesanan - FastTix",
  description: "Selesaikan pembayaran pesanan tiket Anda melalui Midtrans Snap.",
};

interface OrderPayRouteProps {
  params: Promise<{ id: string }>;
}

async function OrderPayContent({ params }: OrderPayRouteProps) {
  const { id } = await params;
  const parsedId = Number(id);

  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    notFound();
  }

  return <OrderPaymentPage orderId={parsedId} />;
}

export default function OrderPayRoute({ params }: OrderPayRouteProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6 text-sm text-slate-500">
          Memuat halaman pembayaran...
        </div>
      }
    >
      <OrderPayContent params={params} />
    </Suspense>
  );
}
