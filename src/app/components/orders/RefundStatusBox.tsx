"use client";

import React from "react";
import { OrderRefundSummary } from "@/lib/order";
import { getRefundChannelLabel, getRefundStatusMeta } from "@/lib/refund";

interface RefundStatusBoxProps {
  refund?: OrderRefundSummary | null;
  eventStatus?: string;
  compact?: boolean;
}

function formatRupiah(amount: number): string {
  return "Rp" + (amount || 0).toLocaleString("id-ID");
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function RefundStatusBox({
  refund,
  eventStatus,
  compact = false,
}: RefundStatusBoxProps) {
  const isEventCancelled =
    (eventStatus || "").trim().toLowerCase() === "cancelled";

  if (!refund && !isEventCancelled) {
    return null;
  }

  const stMeta = getRefundStatusMeta(refund?.status || "pending");
  const isSucceeded =
    (refund?.status || "").trim().toLowerCase() === "succeeded";

  return (
    <div
      className={`rounded-xl border p-3.5 space-y-2.5 ${
        isSucceeded
          ? "border-emerald-200 bg-emerald-50/60"
          : "border-rose-200 bg-rose-50/60"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`text-xs font-bold ${
            isSucceeded ? "text-emerald-900" : "text-rose-900"
          }`}
        >
          {isEventCancelled
            ? "Event Dibatalkan · Status Pengembalian Dana"
            : "Informasi Pengembalian Dana"}
        </span>
        {refund && (
          <span
            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${stMeta.badgeClass}`}
          >
            {stMeta.customerLabel}
          </span>
        )}
      </div>

      {!refund ? (
        <p className="text-[11.5px] text-rose-800 leading-relaxed">
          Event ini telah dibatalkan oleh penyelenggara. Jika pesanan Anda sudah
          berstatus lunas, dana akan diproses melalui pencatatan refund.
        </p>
      ) : (
        <div
          className={`grid gap-2 text-[11.5px] ${
            compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
          }`}
        >
          <div>
            <span className="text-slate-500 block text-[10.5px]">
              Total Pengembalian
            </span>
            <span className="font-extrabold text-slate-900">
              {formatRupiah(refund.total_refund_amount)}
            </span>
            {refund.admin_fee_amount > 0 && (
              <span className="text-[10.5px] text-slate-500 block">
                Tiket {formatRupiah(refund.ticket_amount)} + Admin{" "}
                {formatRupiah(refund.admin_fee_amount)}
              </span>
            )}
          </div>

          <div>
            <span className="text-slate-500 block text-[10.5px]">
              Channel &amp; Kode Refund
            </span>
            <span className="font-semibold text-slate-800 block">
              {getRefundChannelLabel(refund.refund_channel)}
            </span>
            <span className="font-mono text-[10.5px] text-slate-600 break-all">
              {refund.refund_key}
            </span>
          </div>

          {refund.reason && (
            <div className={compact ? "" : "sm:col-span-2"}>
              <span className="text-slate-500 block text-[10.5px]">
                Alasan Pembatalan
              </span>
              <span className="font-medium text-slate-800">
                {refund.reason}
              </span>
            </div>
          )}

          {(refund.midtrans_refund_id || refund.manual_reference) && (
            <div className={compact ? "" : "sm:col-span-2"}>
              <span className="text-slate-500 block text-[10.5px]">
                Referensi Penyelesaian Dana
              </span>
              <span className="font-mono font-semibold text-emerald-800 break-all">
                {refund.midtrans_refund_id
                  ? `Midtrans ID: ${refund.midtrans_refund_id}`
                  : `Ref Transfer/Loket: ${refund.manual_reference}`}
              </span>
            </div>
          )}

          <div className={compact ? "" : "sm:col-span-2"}>
            <span className="text-[10.5px] text-slate-500">
              {refund.processed_at
                ? `Dana selesai diproses pada ${formatDateTime(refund.processed_at)}`
                : `Diajukan pada ${formatDateTime(refund.requested_at)} · Menunggu penyelesaian refund oleh penyelenggara.`}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
