"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/app/components/common/Navbar";
import Footer from "@/app/components/common/Footer";
import TicketPassCard from "@/app/components/tickets/TicketPassCard";
import RefundStatusBox from "@/app/components/orders/RefundStatusBox";
import { authService } from "@/lib/auth";
import {
  CustomerTicket,
  Order,
  OrderApiError,
  orderService,
} from "@/lib/order";
import { formatCustomerTicketLabel } from "@/lib/ticketDisplay";

interface OrderTicketsPageProps {
  orderId: number;
}

function formatRupiah(amount: number): string {
  return "Rp" + amount.toLocaleString("id-ID");
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function OrderTicketsPage({ orderId }: OrderTicketsPageProps) {
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [tickets, setTickets] = useState<CustomerTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrderAndTickets = useCallback(
    async (silent = false) => {
      if (!authService.isAuthenticated()) {
        router.replace(
          `/login?redirect=${encodeURIComponent(
            `/orders/${orderId}/tickets`
          )}&reason=auth_required`
        );
        return;
      }

      try {
        const [orderRes, ticketsRes] = await Promise.all([
          orderService.getMyOrderById(orderId),
          orderService.getMyOrderTickets(orderId),
        ]);
        setOrder(orderRes);
        setTickets(ticketsRes);
        setError(null);
      } catch (err) {
        if (err instanceof OrderApiError && err.status === 401) {
          authService.clearSession();
          router.replace(
            `/login?redirect=${encodeURIComponent(
              `/orders/${orderId}/tickets`
            )}`
          );
          return;
        }
        if (!silent) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal mengambil data e-ticket pesanan."
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [orderId, router]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      await loadOrderAndTickets(false);
    })();
    return () => {
      active = false;
    };
  }, [loadOrderAndTickets]);

  // If order just transitioned or is paid while tickets haven't synced yet, poll briefly
  useEffect(() => {
    if (!order || order.status !== "paid" || tickets.length > 0) {
      return;
    }
    const timer = setInterval(() => {
      loadOrderAndTickets(true);
    }, 2500);
    return () => clearInterval(timer);
  }, [loadOrderAndTickets, order, tickets.length]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadOrderAndTickets(false);
    setRefreshing(false);
  };

  const validTicketsCount = tickets.filter(
    (t) => t.status.toLowerCase() === "valid"
  ).length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between text-slate-900">
      <Navbar />

      <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 flex-1">
        {/* Breadcrumb */}
        <div className="flex items-center justify-between flex-wrap gap-3 mb-6">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link href="/" className="hover:text-[#1D63E8] transition">
              Home
            </Link>
            <span>/</span>
            <Link
              href="/transactions"
              className="hover:text-[#1D63E8] transition"
            >
              Transactions
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-700">
              E-Ticket &amp; QR Check-In
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/my-tickets"
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Semua Tiket Saya
            </Link>
            <button
              type="button"
              disabled={refreshing}
              onClick={handleRefresh}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
            >
              {refreshing ? "Menyegarkan..." : "Refresh"}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="h-32 bg-white rounded-2xl border border-slate-200 animate-pulse" />
            <div className="h-56 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-4">
            <h1 className="text-lg font-bold text-slate-900">
              Gagal Memuat E-Ticket
            </h1>
            <p className="text-sm text-rose-600">{error}</p>
            <Link
              href="/transactions"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#1D63E8] text-white text-xs font-bold hover:bg-[#152D9C] transition"
            >
              Kembali ke Transaksi
            </Link>
          </div>
        ) : !order ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
            <h1 className="text-lg font-bold text-slate-900">
              Pesanan Tidak Ditemukan
            </h1>
            <Link
              href="/transactions"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#1D63E8] text-white text-xs font-bold hover:bg-[#152D9C] transition"
            >
              Kembali ke Transaksi
            </Link>
          </div>
        ) : order.status.toLowerCase() !== "paid" &&
          !(
            order.status.toLowerCase() === "cancelled" &&
            (Boolean(order.paid_at) ||
              Boolean(order.refund) ||
              order.event?.status?.toLowerCase() === "cancelled")
          ) ? (
          <div className="bg-white rounded-2xl border border-amber-200 p-8 text-center space-y-4 shadow-xs">
            <div className="w-14 h-14 mx-auto rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
              <svg
                className="w-7 h-7"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <h1 className="text-lg font-extrabold text-slate-900">
              E-Ticket Belum Diterbitkan
            </h1>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Status pesanan <span className="font-mono font-bold">{order.kode_order}</span>{" "}
              saat ini masih{" "}
              <span className="font-bold uppercase">{order.status}</span>. QR
              tiket check-in akan diterbitkan otomatis segera setelah pembayaran
              berhasil dikonfirmasi.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {order.status === "pending" && (
                <Link
                  href={`/orders/${order.id}/pay`}
                  className="px-6 py-2.5 rounded-xl bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-bold transition shadow-xs"
                >
                  Lanjutkan Pembayaran
                </Link>
              )}
              <Link
                href="/transactions"
                className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition"
              >
                Lihat Transaksi
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Issued or Cancelled Event Banner & Summary */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="space-y-1">
                  {order.status.toLowerCase() === "cancelled" ||
                  order.event?.status?.toLowerCase() === "cancelled" ? (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-3 py-1 text-[11px] font-bold text-rose-700">
                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                      Event Dibatalkan · E-Ticket Dinonaktifkan
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-emerald-700">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Pembayaran Lunas · E-Ticket Terbit
                    </div>
                  )}
                  <h1 className="text-xl font-extrabold text-slate-900 pt-1">
                    {order.event?.nama_konser || "E-Ticket Konser"}
                  </h1>
                  <p className="text-xs text-slate-500">
                    Order{" "}
                    <span className="font-mono font-bold text-slate-700">
                      {order.kode_order}
                    </span>{" "}
                    · Dibayar pada{" "}
                    {formatDateTime(order.paid_at || order.updated_at)}
                  </p>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <span className="text-[11px] text-slate-400 font-medium block">
                    Total Dibayar
                  </span>
                  <span className="text-lg font-black text-[#1D63E8]">
                    {formatRupiah(order.total_harga)}
                  </span>
                  <span className="block text-[11px] font-semibold text-slate-600 mt-0.5">
                    {order.status.toLowerCase() === "cancelled"
                      ? `${tickets.length} tiket dibatalkan`
                      : `${validTicketsCount} dari ${tickets.length} tiket siap check-in`}
                  </span>
                </div>
              </div>

              {(order.refund ||
                order.event?.status?.toLowerCase() === "cancelled") && (
                <RefundStatusBox
                  refund={order.refund}
                  eventStatus={order.event?.status}
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 text-xs">
                <div>
                  <span className="text-slate-400 block">Pemegang Pesanan</span>
                  <span className="font-semibold text-slate-800">
                    {order.nama_pemesan}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Venue</span>
                  <span className="font-semibold text-slate-800">
                    {[order.venue?.nama, order.venue?.kota]
                      .filter(Boolean)
                      .join(", ") ||
                      order.event?.nama_venue ||
                      "-"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Item Tiket</span>
                  <span className="font-semibold text-slate-800">
                    {(order.order_items || [])
                      .map(
                        (item) =>
                          `${formatCustomerTicketLabel(item.nama_tiket)} (×${
                            item.quantity
                          })`
                      )
                      .join(", ") || "-"}
                  </span>
                </div>
              </div>
            </div>

            {/* Ticket QR List */}
            {tickets.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
                <span className="inline-block w-6 h-6 rounded-full border-2 border-[#1D63E8] border-t-transparent animate-spin" />
                <p className="text-sm font-semibold text-slate-800">
                  Menyiapkan QR Code E-Ticket Anda...
                </p>
                <p className="text-xs text-slate-500">
                  Jika tiket belum muncul dalam beberapa detik, tekan tombol
                  Refresh di kanan atas.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">
                    Daftar QR Tiket Check-In ({tickets.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tersimpan otomatis di halaman{" "}
                    <Link
                      href="/my-tickets"
                      className="text-[#1D63E8] font-semibold hover:underline"
                    >
                      My Tickets
                    </Link>{" "}
                    selama belum dipakai.
                  </p>
                </div>

                {tickets.map((ticket, idx) => (
                  <TicketPassCard key={ticket.id} ticket={ticket} index={idx} />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
