"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CustomerTicket, orderService } from "@/lib/order";
import TicketPassCard from "@/app/components/tickets/TicketPassCard";

type TicketHistoryFilter = "unused" | "used" | "all";

export default function MyTicketsContent() {
  const [tickets, setTickets] = useState<CustomerTicket[]>([]);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [filter, setFilter] = useState<TicketHistoryFilter>("unused");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAllTickets = useCallback(async () => {
    const firstPage = await orderService.getMyOrders(1, 50);
    const allOrders = [...firstPage.data];

    const totalPages = firstPage.pagination?.total_pages || 1;
    if (totalPages > 1) {
      const remainingPages = Array.from(
        { length: Math.min(totalPages - 1, 9) },
        (_, idx) => idx + 2
      );
      const pageResponses = await Promise.all(
        remainingPages.map((p) => orderService.getMyOrders(p, 50))
      );
      for (const pageRes of pageResponses) {
        allOrders.push(...pageRes.data);
      }
    }

    const pendingOnline = allOrders.filter(
      (o) =>
        o.status.toLowerCase() === "pending" &&
        (o.sales_channel || "online") === "online"
    ).length;

    const ticketOrders = allOrders.filter(
      (o) =>
        o.status.toLowerCase() === "paid" ||
        (o.status.toLowerCase() === "cancelled" &&
          (Boolean(o.paid_at) || Boolean(o.refund)))
    );

    const ticketBatches = await Promise.all(
      ticketOrders.map((o) => orderService.getMyOrderTickets(o.id))
    );

    return {
      tickets: ticketBatches.flat(),
      pendingOrdersCount: pendingOnline,
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await fetchAllTickets();
        if (!cancelled) {
          setTickets(result.tickets);
          setPendingOrdersCount(result.pendingOrdersCount);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat daftar e-ticket Anda."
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
  }, [fetchAllTickets]);

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      setError(null);
      const result = await fetchAllTickets();
      setTickets(result.tickets);
      setPendingOrdersCount(result.pendingOrdersCount);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memperbarui daftar e-ticket Anda."
      );
    } finally {
      setRefreshing(false);
    }
  };

  const unusedTickets = useMemo(
    () => tickets.filter((t) => t.status.toLowerCase() === "valid"),
    [tickets]
  );

  const usedOrInactiveTickets = useMemo(
    () => tickets.filter((t) => t.status.toLowerCase() !== "valid"),
    [tickets]
  );

  const displayedTickets = useMemo(() => {
    if (filter === "unused") return unusedTickets;
    if (filter === "used") return usedOrInactiveTickets;
    return tickets;
  }, [filter, tickets, unusedTickets, usedOrInactiveTickets]);

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-100 shadow-[0_2px_12px_rgba(15,23,42,0.03)] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[17px] font-bold text-slate-900">
            Event Tickets &amp; QR Check-In
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            QR Check-In akan selalu tampil di sini selama tiket belum dipakai.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={refreshing || loading}
            onClick={handleRefresh}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer disabled:opacity-50"
          >
            {refreshing ? "Menyegarkan..." : "Refresh"}
          </button>
          <Link
            href="/explore"
            className="px-3.5 py-2 rounded-xl bg-[#EEF4FF] text-[#1D63E8] hover:bg-[#E1ECFF] text-xs font-bold transition"
          >
            Explore Events →
          </Link>
        </div>
      </div>

      {/* Filter Tabs */}
      {!loading && tickets.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-4">
          <button
            type="button"
            onClick={() => setFilter("unused")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              filter === "unused"
                ? "bg-[#1D63E8] text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Belum Dipakai ({unusedTickets.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("used")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              filter === "used"
                ? "bg-[#1D63E8] text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Sudah Dipakai / Nonaktif ({usedOrInactiveTickets.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              filter === "all"
                ? "bg-[#1D63E8] text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Semua ({tickets.length})
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-700">
          {error}
        </div>
      )}

      {pendingOrdersCount > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-amber-800 font-medium">
            Anda memiliki {pendingOrdersCount} pesanan menunggu pembayaran.
            QR tiket akan terbit setelah pembayaran selesai.
          </span>
          <Link
            href="/transactions"
            className="font-bold text-[#1D63E8] hover:underline"
          >
            Bayar di Transaksi →
          </Link>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((idx) => (
            <div
              key={idx}
              className="h-48 rounded-2xl bg-slate-100 animate-pulse"
            />
          ))}
        </div>
      ) : displayedTickets.length === 0 ? (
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
            {tickets.length === 0
              ? "Belum Ada Tiket Aktif"
              : filter === "unused"
                ? "Tidak Ada Tiket yang Belum Dipakai"
                : "Tidak Ada Riwayat Tiket Nonaktif"}
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">
            {tickets.length === 0
              ? "E-Ticket dan QR Check-In Anda akan muncul di sini segera setelah pembayaran berhasil."
              : "Gunakan tab lain di atas untuk melihat tiket Anda."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedTickets.map((ticket) => (
            <TicketPassCard
              key={ticket.id}
              ticket={ticket}
              showOrderLink
            />
          ))}
        </div>
      )}
    </div>
  );
}
