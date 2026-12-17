"use client";

import React, { useState } from "react";
import Link from "next/link";
import TicketQRCode from "./TicketQRCode";
import { OrderRefundSummary, TicketSeatInfo, formatTicketSeat } from "@/lib/order";
import { formatCustomerTicketLabel } from "@/lib/ticketDisplay";
import { getRefundChannelLabel, getRefundStatusMeta } from "@/lib/refund";

export interface TicketPassItem extends TicketSeatInfo {
  id: number;
  order_id?: number;
  kode_order?: string;
  kode_tiket: string;
  qr_token: string;
  status: string;
  issued_at?: string | null;
  used_at?: string | null;
  nama_tiket: string;
  nama_konser?: string;
  event_status?: string;
  tanggal_mulai?: string | null;
  nama_venue?: string;
  kota_venue?: string;
  refund?: OrderRefundSummary | null;
}

interface TicketPassCardProps {
  ticket: TicketPassItem;
  index?: number;
  compact?: boolean;
  showOrderLink?: boolean;
}

function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getTicketStatusConfig(status: string) {
  const s = (status || "").trim().toLowerCase();
  if (s === "valid") {
    return {
      label: "Siap Check-In",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      isUnused: true,
    };
  }
  if (s === "used") {
    return {
      label: "Sudah Dipakai",
      badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
      isUnused: false,
    };
  }
  if (s === "cancelled") {
    return {
      label: "Dibatalkan",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
      isUnused: false,
    };
  }
  return {
    label: status || "Tidak Diketahui",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
    isUnused: false,
  };
}

export default function TicketPassCard({
  ticket,
  index,
  compact = false,
  showOrderLink = false,
}: TicketPassCardProps) {
  const [copiedToken, setCopiedToken] = useState(false);
  const statusInfo = getTicketStatusConfig(ticket.status);
  const isEventCancelled =
    (ticket.event_status || "").trim().toLowerCase() === "cancelled";
  const canShowQR =
    statusInfo.isUnused && !isEventCancelled && Boolean(ticket.qr_token);
  const categoryLabel = formatCustomerTicketLabel(ticket.nama_tiket);
  const seatLabel = formatTicketSeat(ticket);
  const refundMeta = ticket.refund
    ? getRefundStatusMeta(ticket.refund.status)
    : null;

  const handleCopyToken = async () => {
    if (!ticket.qr_token || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(ticket.qr_token);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted browser contexts
    }
  };

  return (
    <div
      className={`rounded-2xl border bg-white overflow-hidden transition ${
        canShowQR
          ? "border-[#D6E4FF] shadow-[0_6px_24px_rgba(29,99,232,0.06)]"
          : "border-slate-200 opacity-90"
      }`}
    >
      {/* Header strip */}
      <div
        className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 border-b ${
          canShowQR
            ? "bg-[#F4F8FF] border-[#E1ECFF]"
            : "bg-slate-50 border-slate-100"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {typeof index === "number" && (
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#1D63E8] text-white text-[11px] font-bold shrink-0">
              {index + 1}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900 truncate">
              {categoryLabel}
            </p>
            <p className="text-[11px] font-mono font-semibold text-slate-500">
              {ticket.kode_tiket}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {ticket.nomor_kursi && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#1D63E8]/10 text-[#1D63E8] border border-[#1D63E8]/20">
              Kursi {ticket.nomor_kursi}
            </span>
          )}
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusInfo.badgeClass}`}
          >
            {statusInfo.label}
          </span>
        </div>
      </div>

      {/* Body */}
      <div
        className={`p-5 flex flex-col ${
          compact ? "sm:flex-row sm:items-center" : "md:flex-row md:items-center"
        } gap-5 justify-between`}
      >
        {/* Left: Concert & metadata */}
        <div className="flex-1 min-w-0 space-y-3">
          {ticket.nama_konser && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Event
              </p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {ticket.nama_konser}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {seatLabel && (
              <div>
                <p className="text-[11px] text-slate-400 font-medium">
                  Nomor Kursi
                </p>
                <p className="font-bold text-[#1D63E8] mt-0.5">{seatLabel}</p>
              </div>
            )}
            {ticket.tanggal_mulai && (
              <div>
                <p className="text-[11px] text-slate-400 font-medium">
                  Jadwal Konser
                </p>
                <p className="font-semibold text-slate-700 mt-0.5">
                  {formatDateTime(ticket.tanggal_mulai)}
                </p>
              </div>
            )}
            {(ticket.nama_venue || ticket.kota_venue) && (
              <div>
                <p className="text-[11px] text-slate-400 font-medium">Venue</p>
                <p className="font-semibold text-slate-700 mt-0.5">
                  {[ticket.nama_venue, ticket.kota_venue]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
            )}
            {ticket.kode_order && (
              <div>
                <p className="text-[11px] text-slate-400 font-medium">
                  Kode Order
                </p>
                <p className="font-mono font-semibold text-slate-700 mt-0.5">
                  {ticket.kode_order}
                </p>
              </div>
            )}
            {ticket.used_at && (
              <div>
                <p className="text-[11px] text-slate-400 font-medium">
                  Waktu Check-In
                </p>
                <p className="font-semibold text-slate-700 mt-0.5">
                  {formatDateTime(ticket.used_at)}
                </p>
              </div>
            )}
          </div>

          {canShowQR && (
            <div className="rounded-xl bg-[#EEF4FF] border border-blue-100 p-3 text-[11.5px] text-[#152D9C]">
              Tunjukkan QR Code ini kepada petugas saat check-in di lokasi konser.
              QR tetap tersimpan di halaman <strong>My Tickets</strong> selama
              belum dipakai.
            </div>
          )}

          {(isEventCancelled || ticket.refund) && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-[11.5px] space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-rose-900">
                  {isEventCancelled
                    ? "Event Dibatalkan"
                    : "Status Pengembalian Dana"}
                </span>
                {refundMeta && (
                  <span
                    className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full border ${refundMeta.badgeClass}`}
                  >
                    {refundMeta.customerLabel}
                  </span>
                )}
              </div>
              {ticket.refund && (
                <p className="text-rose-800">
                  Refund{" "}
                  <strong>
                    Rp
                    {ticket.refund.total_refund_amount.toLocaleString("id-ID")}
                  </strong>{" "}
                  via{" "}
                  <strong>
                    {getRefundChannelLabel(ticket.refund.refund_channel)}
                  </strong>
                  {ticket.refund.reason ? ` · ${ticket.refund.reason}` : ""}
                </p>
              )}
              {(ticket.refund?.midtrans_refund_id ||
                ticket.refund?.manual_reference) && (
                <p className="font-mono text-[10.5px] text-emerald-800">
                  Ref:{" "}
                  {ticket.refund.midtrans_refund_id ||
                    ticket.refund.manual_reference}
                </p>
              )}
            </div>
          )}

          {showOrderLink && ticket.order_id && (
            <div className="pt-1">
              <Link
                href={`/orders/${ticket.order_id}/tickets`}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D63E8] hover:underline"
              >
                Buka Halaman E-Ticket
                <svg
                  className="w-3.5 h-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </Link>
            </div>
          )}
        </div>

        {/* Right: QR Check-in area */}
        <div className="shrink-0 flex flex-col items-center justify-center sm:border-l sm:border-dashed sm:border-slate-200 sm:pl-5">
          {canShowQR ? (
            <>
              <TicketQRCode
                value={ticket.qr_token}
                size={compact ? 140 : 168}
                label={`QR Check-in ${ticket.kode_tiket}`}
                showDownload={!compact}
                downloadFilename={`${ticket.kode_tiket}-qr.png`}
              />
              <button
                type="button"
                onClick={handleCopyToken}
                className="mt-2 inline-flex items-center gap-1 text-[10.5px] font-mono text-slate-400 hover:text-[#1D63E8] transition cursor-pointer"
                title={ticket.qr_token}
              >
                <span>
                  {copiedToken
                    ? "Token disalin!"
                    : `ID: ${ticket.qr_token.slice(0, 8)}...`}
                </span>
              </button>
            </>
          ) : (
            <div className="w-[148px] h-[148px] rounded-xl border border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center p-3 text-center">
              <svg
                className="w-8 h-8 text-slate-400 mb-2"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                {ticket.status === "used" ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                )}
              </svg>
              <span className="text-[11px] font-bold text-slate-600">
                {statusInfo.label}
              </span>
              <span className="text-[10px] text-slate-400 mt-0.5">
                QR tidak lagi aktif
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
