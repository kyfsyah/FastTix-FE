"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Order, formatTicketSeat, orderService } from "@/lib/order";
import { formatCustomerTicketLabel } from "@/lib/ticketDisplay";
import TicketQRCode from "@/app/components/tickets/TicketQRCode";
import RefundStatusBox from "@/app/components/orders/RefundStatusBox";
import { getRefundStatusMeta } from "@/lib/refund";

function formatRupiah(amount: number): string {
  return "Rp" + amount.toLocaleString("id-ID");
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

function orderStatusBadge(status: string): string {
  switch (status.toLowerCase()) {
    case "paid":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "cancelled":
    case "expired":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-amber-50 text-amber-700 border-amber-200";
  }
}

export default function TransactionsContent() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await orderService.getMyOrders(page, 10);
        if (!cancelled) {
          setOrders(res.data);
          setTotalPages(res.pagination.total_pages);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load transaction history."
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
  }, [page]);

  const handleOpenDetail = async (order: Order) => {
    setSelectedOrder(order);
    try {
      setLoadingDetail(true);
      const fresh = await orderService.getMyOrderById(order.id);
      setSelectedOrder(fresh);
    } catch {
      // Keep list payload if detail refresh temporarily fails
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-100 shadow-[0_2px_12px_rgba(15,23,42,0.03)] space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[17px] font-bold text-slate-900">Transactions</h1>
        <Link
          href="/explore"
          className="text-xs font-semibold text-[#3366FF] hover:underline"
        >
          Explore Events →
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-24 rounded-xl bg-slate-100 animate-pulse"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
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
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-xl border border-slate-200/80 hover:border-[#3366FF]/40 p-4 transition bg-white"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-mono font-bold text-slate-900">
                    {order.kode_order}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border capitalize ${orderStatusBadge(
                      order.status
                    )}`}
                  >
                    {order.status}
                  </span>
                  {order.event?.status?.toLowerCase() === "cancelled" && (
                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full border bg-rose-50 text-rose-700 border-rose-200">
                      Event Dibatalkan
                    </span>
                  )}
                  {order.refund && (
                    <span
                      className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full border ${
                        getRefundStatusMeta(order.refund.status).badgeClass
                      }`}
                    >
                      Refund: {getRefundStatusMeta(order.refund.status).customerLabel}
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400">
                  {formatDateTime(order.created_at)}
                </span>
              </div>

              <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 text-xs text-slate-600 min-w-0">
                  {order.event?.nama_konser && (
                    <p className="font-bold text-slate-900 truncate">
                      {order.event.nama_konser}
                    </p>
                  )}
                  {(order.order_items || []).map((item) => (
                    <p key={item.id} className="truncate">
                      <span className="font-semibold text-slate-800">
                        {formatCustomerTicketLabel(item.nama_tiket)}
                      </span>{" "}
                      × {item.quantity}
                    </p>
                  ))}
                  {order.status === "pending" && order.expired_at && (
                    <p className="text-[11px] text-amber-600">
                      Expires: {formatDateTime(order.expired_at)}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
                  <div className="text-left sm:text-right mr-1">
                    <span className="block text-[11px] text-slate-400">
                      Total
                    </span>
                    <span className="text-sm font-extrabold text-[#3366FF]">
                      {formatRupiah(order.total_harga)}
                    </span>
                  </div>
                  {order.status.toLowerCase() === "pending" &&
                    (order.sales_channel || "online") === "online" && (
                      <Link
                        href={`/orders/${order.id}/pay`}
                        className="px-3.5 py-2 rounded-lg bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-bold transition"
                      >
                        Bayar Sekarang
                      </Link>
                    )}
                  {order.status.toLowerCase() === "paid" && (
                    <Link
                      href={`/orders/${order.id}/tickets`}
                      className="px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition"
                    >
                      QR Tiket
                    </Link>
                  )}
                  {order.status.toLowerCase() === "cancelled" &&
                    (Boolean(order.paid_at) || Boolean(order.refund)) && (
                      <Link
                        href={`/orders/${order.id}/tickets`}
                        className="px-3.5 py-2 rounded-lg bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold transition"
                      >
                        Info Refund
                      </Link>
                    )}
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(order)}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 hover:border-[#3366FF]/50 hover:bg-[#EEF4FF]/50 text-xs font-semibold text-slate-700 transition cursor-pointer"
                  >
                    Details
                  </button>
                </div>
              </div>
            </div>
          ))}

          {totalPages > 1 && (
            <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => Math.max(1, p - 1));
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => Math.min(totalPages, p + 1));
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto my-8">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Order Details
                </h2>
                <p className="text-xs font-mono text-slate-500 mt-0.5">
                  {selectedOrder.kode_order}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="text-slate-400 hover:text-slate-600 text-xl leading-none cursor-pointer"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {loadingDetail && (
                <p className="text-[11px] text-slate-400">Refreshing...</p>
              )}

              <div className="grid grid-cols-2 gap-3 bg-slate-50 rounded-xl p-3.5 border border-slate-100">
                <div>
                  <span className="text-slate-400 block">Status</span>
                  <span
                    className={`inline-block mt-1 font-semibold px-2 py-0.5 rounded-full border capitalize ${orderStatusBadge(
                      selectedOrder.status
                    )}`}
                  >
                    {selectedOrder.status}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Order Date</span>
                  <span className="font-semibold text-slate-800 mt-1 block">
                    {formatDateTime(selectedOrder.created_at)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Buyer Name</span>
                  <span className="font-semibold text-slate-800 mt-0.5 block truncate">
                    {selectedOrder.nama_pemesan}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Phone</span>
                  <span className="font-semibold text-slate-800 mt-0.5 block truncate">
                    {selectedOrder.no_hp}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 divide-y divide-slate-100">
                <div className="p-3.5 space-y-2">
                  {(selectedOrder.order_items || []).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="text-slate-700 font-medium">
                        {formatCustomerTicketLabel(item.nama_tiket)} ×{" "}
                        {item.quantity}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {formatRupiah(item.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="p-3.5 bg-slate-50/70 space-y-1.5">
                  <div className="flex justify-between text-slate-500">
                    <span>Subtotal</span>
                    <span>{formatRupiah(selectedOrder.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Admin Fee (5%)</span>
                    <span>{formatRupiah(selectedOrder.admin_fee)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1.5 border-t border-slate-200/70">
                    <span>Total</span>
                    <span className="text-[#3366FF]">
                      {formatRupiah(selectedOrder.total_harga)}
                    </span>
                  </div>
                </div>
              </div>

              {(selectedOrder.refund ||
                selectedOrder.event?.status?.toLowerCase() === "cancelled") && (
                <RefundStatusBox
                  refund={selectedOrder.refund}
                  eventStatus={selectedOrder.event?.status}
                />
              )}

              {(selectedOrder.status.toLowerCase() === "paid" ||
                (selectedOrder.status.toLowerCase() === "cancelled" &&
                  (Boolean(selectedOrder.paid_at) ||
                    Boolean(selectedOrder.refund)))) &&
                selectedOrder.tickets &&
                selectedOrder.tickets.length > 0 && (
                  <div className="rounded-xl border border-slate-200/80 p-3.5 space-y-3 bg-[#FAFBFE]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        {selectedOrder.status.toLowerCase() === "cancelled"
                          ? "Tiket Terkait (Dibatalkan)"
                          : "QR Tiket Check-In"}
                      </span>
                      <Link
                        href={`/orders/${selectedOrder.id}/tickets`}
                        className="text-[11px] font-bold text-[#1D63E8] hover:underline"
                      >
                        Buka Layar Penuh →
                      </Link>
                    </div>

                    <div className="space-y-2.5">
                      {selectedOrder.tickets.map((tk) => {
                        const isUnused =
                          tk.status.toLowerCase() === "valid" &&
                          selectedOrder.status.toLowerCase() !== "cancelled" &&
                          Boolean(tk.qr_token);
                        const seatLabel = formatTicketSeat(tk);
                        return (
                          <div
                            key={tk.id}
                            className="rounded-xl bg-white border border-slate-200/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-1 min-w-0">
                              <p className="font-bold text-slate-900">
                                {formatCustomerTicketLabel(tk.nama_tiket)}
                              </p>
                              {seatLabel && (
                                <p className="text-xs font-semibold text-[#1D63E8]">
                                  {seatLabel}
                                </p>
                              )}
                              <p className="font-mono text-[11px] text-slate-500">
                                {tk.kode_tiket}
                              </p>
                              <span
                                className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                  isUnused
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : tk.status.toLowerCase() === "used"
                                      ? "bg-slate-100 text-slate-600 border-slate-200"
                                      : "bg-rose-50 text-rose-700 border-rose-200"
                                }`}
                              >
                                {isUnused
                                  ? "Belum Dipakai · Siap Check-In"
                                  : tk.status.toLowerCase() === "used"
                                    ? "Sudah Dipakai"
                                    : "Dibatalkan"}
                              </span>
                            </div>

                            {isUnused ? (
                              <TicketQRCode
                                value={tk.qr_token}
                                size={116}
                                label={`QR ${tk.kode_tiket}`}
                                showDownload
                                downloadFilename={`${tk.kode_tiket}-qr.png`}
                              />
                            ) : (
                              <span className="text-[11px] text-slate-400 italic shrink-0">
                                QR tidak aktif
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                {selectedOrder.status.toLowerCase() === "pending" &&
                  (selectedOrder.sales_channel || "online") === "online" && (
                    <Link
                      href={`/orders/${selectedOrder.id}/pay`}
                      className="px-4 py-2 rounded-lg bg-[#1D63E8] hover:bg-[#152D9C] text-white font-bold transition"
                    >
                      Bayar Sekarang
                    </Link>
                  )}
                {selectedOrder.status.toLowerCase() === "paid" && (
                  <Link
                    href={`/orders/${selectedOrder.id}/tickets`}
                    className="px-4 py-2 rounded-lg bg-[#1D63E8] hover:bg-[#152D9C] text-white font-bold transition"
                  >
                    Lihat E-Ticket QR
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
