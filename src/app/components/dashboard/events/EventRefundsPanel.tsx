"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  EMPTY_REFUND_SUMMARY,
  EventRefundItem,
  EventRefundSummary,
  getRefundChannelLabel,
  getRefundStatusMeta,
  refundService,
} from "@/lib/refund";

interface EventRefundsPanelProps {
  eventId: number;
  eventStatus: string;
  refreshKey: number;
  onOpenCancelModal?: () => void;
  onNotice?: (type: "success" | "error", message: string) => void;
}

const FILTER_OPTIONS = [
  { key: "", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "processing", label: "Processing" },
  { key: "succeeded", label: "Succeeded" },
  { key: "failed", label: "Failed" },
] as const;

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

export default function EventRefundsPanel({
  eventId,
  eventStatus,
  refreshKey,
  onOpenCancelModal,
  onNotice,
}: EventRefundsPanelProps) {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [summary, setSummary] =
    useState<EventRefundSummary>(EMPTY_REFUND_SUMMARY);
  const [refunds, setRefunds] = useState<EventRefundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<number | null>(null);

  // Manual resolution modal state
  const [manualModalRefund, setManualModalRefund] =
    useState<EventRefundItem | null>(null);
  const [manualReference, setManualReference] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [submittingManual, setSubmittingManual] = useState(false);

  const fetchRefundsList = useCallback(async () => {
    try {
      setPanelError(null);
      const res = await refundService.getEventRefunds(eventId, statusFilter);
      setSummary(res.summary || EMPTY_REFUND_SUMMARY);
      setRefunds(res.data || []);
    } catch (err) {
      setPanelError(
        err instanceof Error ? err.message : "Gagal memuat data refund event"
      );
    } finally {
      setLoading(false);
    }
  }, [eventId, statusFilter]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await refundService.getEventRefunds(eventId, statusFilter);
        if (cancelled) return;
        setPanelError(null);
        setSummary(res.summary || EMPTY_REFUND_SUMMARY);
        setRefunds(res.data || []);
      } catch (err) {
        if (!cancelled) {
          setPanelError(
            err instanceof Error
              ? err.message
              : "Gagal memuat data refund event"
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [eventId, statusFilter, refreshKey]);

  const handleRefresh = async () => {
    setLoading(true);
    await fetchRefundsList();
  };

  const handleSelectStatusFilter = (nextStatus: string) => {
    setLoading(true);
    setStatusFilter(nextStatus);
  };

  const handleMidtransProcess = async (rf: EventRefundItem) => {
    try {
      setProcessingId(rf.id);
      setPanelError(null);
      const res = await refundService.processRefund(rf.id);
      await fetchRefundsList();

      if (res.data.status.toLowerCase() === "succeeded") {
        onNotice?.(
          "success",
          `Refund ${rf.refund_key} berhasil diproses melalui Midtrans.`
        );
      } else {
        onNotice?.(
          "error",
          res.data.failure_reason ||
            res.message ||
            "Refund Midtrans belum berhasil; coba lagi atau gunakan Resolve Manual."
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal memproses refund Midtrans";
      setPanelError(msg);
      onNotice?.("error", msg);
    } finally {
      setProcessingId(null);
    }
  };

  const handleOpenManualModal = (rf: EventRefundItem) => {
    setManualModalRefund(rf);
    setManualReference(rf.manual_reference || "");
    setManualError(null);
  };

  const handleSubmitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualModalRefund) return;

    const cleanRef = manualReference.trim();
    if (!cleanRef) {
      setManualError("Referensi transfer / kwitansi manual wajib diisi.");
      return;
    }

    try {
      setSubmittingManual(true);
      setManualError(null);
      const res = await refundService.processRefund(
        manualModalRefund.id,
        cleanRef
      );
      setManualModalRefund(null);
      setManualReference("");
      await fetchRefundsList();
      onNotice?.(
        "success",
        res.message ||
          `Refund ${res.data.refund_key} berhasil diselesaikan secara manual.`
      );
    } catch (err) {
      setManualError(
        err instanceof Error
          ? err.message
          : "Gagal menyelesaikan refund secara manual"
      );
    } finally {
      setSubmittingManual(false);
    }
  };

  const isEventCancelled =
    (eventStatus || "").trim().toLowerCase() === "cancelled";

  return (
    <div className="p-5 space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">
            Total Refund
          </p>
          <p className="text-lg font-extrabold text-slate-900 mt-1">
            {formatRupiah(summary.total_refund_amount)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {summary.total_refunds} order terdampak
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
          <p className="text-[11px] font-semibold text-emerald-700 uppercase">
            Succeeded
          </p>
          <p className="text-lg font-extrabold text-emerald-800 mt-1">
            {formatRupiah(summary.succeeded_amount)}
          </p>
          <p className="text-[11px] text-emerald-700 mt-0.5">
            {summary.succeeded_count} selesai dikembalikan
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
          <p className="text-[11px] font-semibold text-amber-700 uppercase">
            Pending / Processing
          </p>
          <p className="text-lg font-extrabold text-amber-800 mt-1">
            {summary.pending_count + summary.processing_count}
          </p>
          <p className="text-[11px] text-amber-700 mt-0.5">
            Menunggu penyelesaian
          </p>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5">
          <p className="text-[11px] font-semibold text-rose-700 uppercase">
            Failed / Outstanding
          </p>
          <p className="text-lg font-extrabold text-rose-800 mt-1">
            {formatRupiah(summary.outstanding_amount)}
          </p>
          <p className="text-[11px] text-rose-700 mt-0.5">
            {summary.failed_count} gagal gateway
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.key || "all"}
              type="button"
              onClick={() => handleSelectStatusFilter(opt.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                statusFilter === opt.key
                  ? "bg-[#1D63E8] text-white border-[#1D63E8]"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh Refunds"}
        </button>
      </div>

      {panelError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          {panelError}
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5 animate-pulse">
          <div className="h-14 rounded-xl bg-slate-100" />
          <div className="h-14 rounded-xl bg-slate-100" />
        </div>
      ) : refunds.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">
            {isEventCancelled
              ? statusFilter
                ? `Tidak ada refund berstatus "${statusFilter}"`
                : "Belum ada order berbayar yang memerlukan refund"
              : "Belum ada proses refund"}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            {isEventCancelled
              ? "Event sudah dibatalkan. Jika ada transaksi paid yang terdampak, daftar refund akan muncul di sini."
              : "Di FastTix, refund hanya dipicu ketika event dibatalkan oleh Organizer atau Admin agar seluruh pembeli tiket terproteksi otomatis."}
          </p>
          {!isEventCancelled &&
            (eventStatus || "").trim().toLowerCase() !== "completed" &&
            onOpenCancelModal && (
              <button
                type="button"
                onClick={onOpenCancelModal}
                className="mt-2 inline-flex items-center px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
              >
                Cancel Event &amp; Issue Refunds
              </button>
            )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200/80">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4">Order / Pembeli</th>
                <th className="py-3 px-4">Channel &amp; Key</th>
                <th className="py-3 px-4">Nominal Refund</th>
                <th className="py-3 px-4">Status &amp; Referensi</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {refunds.map((rf) => {
                const stMeta = getRefundStatusMeta(rf.status);
                const isSucceeded =
                  rf.status.trim().toLowerCase() === "succeeded";
                const isMidtrans =
                  rf.refund_channel.trim().toLowerCase() === "midtrans";
                const isBusy = processingId === rf.id;

                return (
                  <tr key={rf.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3.5 px-4 space-y-0.5">
                      <p className="font-bold text-slate-900">
                        {rf.nama_pemesan || `Order #${rf.order_id}`}
                      </p>
                      <p className="font-mono text-[11px] font-semibold text-[#1D63E8]">
                        {rf.kode_order || `ORD-${rf.order_id}`}
                      </p>
                      {(rf.email_pemesan || rf.no_hp) && (
                        <p className="text-[11px] text-slate-500">
                          {[rf.email_pemesan, rf.no_hp]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                      {rf.reason && (
                        <p className="text-[11px] text-slate-500 pt-0.5">
                          Alasan: {rf.reason}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-4 space-y-1">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px]">
                        {getRefundChannelLabel(rf.refund_channel)}
                      </span>
                      <p className="font-mono text-[11px] text-slate-500 break-all">
                        {rf.refund_key}
                      </p>
                      <p className="text-[10.5px] text-slate-400">
                        Dibuat: {formatDateTime(rf.requested_at)}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 space-y-0.5">
                      <p className="font-extrabold text-slate-900">
                        {formatRupiah(rf.total_refund_amount)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Tiket {formatRupiah(rf.ticket_amount)}
                        {rf.admin_fee_amount > 0
                          ? ` + Admin ${formatRupiah(rf.admin_fee_amount)}`
                          : ""}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 space-y-1.5 max-w-[260px]">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${stMeta.badgeClass}`}
                      >
                        {stMeta.label}
                      </span>

                      {rf.midtrans_refund_id && (
                        <p className="font-mono text-[11px] text-emerald-700 break-all">
                          Midtrans ID: {rf.midtrans_refund_id}
                        </p>
                      )}
                      {rf.manual_reference && (
                        <p className="font-mono text-[11px] text-emerald-700 break-all">
                          Manual Ref: {rf.manual_reference}
                        </p>
                      )}
                      {rf.failure_reason && !isSucceeded && (
                        <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded-md px-2 py-1 leading-snug">
                          {rf.failure_reason}
                        </p>
                      )}
                      {rf.processed_at && (
                        <p className="text-[10.5px] text-slate-400">
                          Selesai: {formatDateTime(rf.processed_at)}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {isSucceeded ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          Selesai
                        </span>
                      ) : (
                        <div className="inline-flex flex-col sm:flex-row items-end sm:items-center gap-1.5">
                          {isMidtrans && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleMidtransProcess(rf)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#1D63E8] hover:bg-[#152D9C] text-white text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                            >
                              {isBusy
                                ? "Processing..."
                                : rf.status.toLowerCase() === "processing"
                                  ? "Sync Status Midtrans"
                                  : "Retry Midtrans"}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleOpenManualModal(rf)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                          >
                            Resolve Manual
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Manual Resolution Modal */}
      {manualModalRefund && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Selesaikan Refund Secara Manual
                </h3>
                <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                  {manualModalRefund.kode_order ||
                    `Order #${manualModalRefund.order_id}`}{" "}
                  · {formatRupiah(manualModalRefund.total_refund_amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualModalRefund(null)}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitManual} className="p-5 space-y-4">
              {manualError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {manualError}
                </div>
              )}

              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs space-y-1">
                <p className="text-slate-600">
                  Pembeli:{" "}
                  <strong className="text-slate-900">
                    {manualModalRefund.nama_pemesan || "-"}
                  </strong>
                </p>
                <p className="text-slate-600">
                  Channel Asal:{" "}
                  <strong className="text-slate-900">
                    {getRefundChannelLabel(manualModalRefund.refund_channel)}
                  </strong>
                </p>
                {manualModalRefund.failure_reason && (
                  <p className="text-[11px] text-rose-600 pt-1">
                    Catatan Gateway: {manualModalRefund.failure_reason}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Referensi Bukti Pengembalian Dana{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={manualReference}
                  onChange={(e) => setManualReference(e.target.value)}
                  placeholder="Contoh: TRF-BCA-20261218-01 atau KWITANSI-LOKET-05"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg outline-none focus:border-[#1D63E8]"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Ditampilkan ke pembeli sebagai bukti bahwa pengembalian dana
                  telah diselesaikan.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setManualModalRefund(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingManual}
                  className="px-4 py-2 rounded-lg bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                >
                  {submittingManual ? "Menyimpan..." : "Tandai Succeeded"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
