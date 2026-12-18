"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BackendEvent, eventService } from "@/lib/event";
import { EventTicket, eventTicketService } from "@/lib/eventTicket";
import {
  calculateOrderAdminFee,
  CreateOfflineOrderPayload,
  Order,
  OrderApiError,
  orderService,
} from "@/lib/order";
import {
  formatCustomerTicketLabel,
  getCustomerSelectableTickets,
} from "@/lib/ticketDisplay";
import TicketPassCard from "@/app/components/tickets/TicketPassCard";

function formatRupiah(amount: number): string {
  return `Rp${Math.round(amount || 0).toLocaleString("id-ID")}`;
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

function getOrderStatusBadge(status: string): {
  label: string;
  badgeClass: string;
} {
  switch ((status || "").trim().toLowerCase()) {
    case "paid":
      return {
        label: "Lunas (Paid)",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "pending":
      return {
        label: "Menunggu Bayar",
        badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
      };
    case "cancelled":
      return {
        label: "Dibatalkan",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
      };
    case "expired":
      return {
        label: "Kedaluwarsa",
        badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
      };
    default:
      return {
        label: status || "Tidak Diketahui",
        badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
      };
  }
}

function getPaymentMethodLabel(method?: string | null): string {
  const m = (method || "").trim().toLowerCase();
  if (m === "cash") return "Cash (Tunai)";
  if (m === "transfer") return "Transfer Bank";
  return m ? m.toUpperCase() : "-";
}

function isEventSellableOffline(ev?: BackendEvent | null): boolean {
  if (!ev) return false;
  const st = (ev.status || "").trim().toLowerCase();
  return (st === "upcoming" || st === "ongoing") && Boolean(ev.penjualan_dibuka);
}

function getEventSortRank(ev: BackendEvent): number {
  const st = (ev.status || "").trim().toLowerCase();
  const openBoost = ev.penjualan_dibuka ? 0 : 10;
  if (st === "ongoing") return 1 + openBoost;
  if (st === "upcoming") return 2 + openBoost;
  if (st === "draft") return 30;
  if (st === "ended") return 40;
  if (st === "cancelled") return 50;
  return 60;
}

export default function OfflineOrdersPage() {
  const searchParams = useSearchParams();
  const initialEventId = useMemo(() => {
    const raw = searchParams.get("event_id");
    const parsed = raw ? Number(raw) : 0;
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
  }, [searchParams]);

  // Orders list & filters
  const [orders, setOrders] = useState<Order[]>([]);
  const [events, setEvents] = useState<BackendEvent[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [pageFeedback, setPageFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>("");
  const [eventFilterId, setEventFilterId] = useState<number>(initialEventId);
  const [searchInput, setSearchInput] = useState<string>("");
  const [activeSearchQuery, setActiveSearchQuery] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [totalOrders, setTotalOrders] = useState<number>(0);

  // Create Offline Order modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createEventId, setCreateEventId] = useState<number>(0);
  const [createTickets, setCreateTickets] = useState<EventTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [ticketsError, setTicketsError] = useState<string | null>(null);
  const [selectedQtyMap, setSelectedQtyMap] = useState<Record<number, number>>(
    {}
  );
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "transfer">(
    "cash"
  );
  const [submittingCreate, setSubmittingCreate] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Detail & Confirm Payment modal state
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [confirmNotes, setConfirmNotes] = useState("");
  const [submittingConfirm, setSubmittingConfirm] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [confirmSuccessMsg, setConfirmSuccessMsg] = useState<string | null>(
    null
  );

  const sortedEvents = useMemo(() => {
    return [...events].sort((a, b) => {
      const rankDiff = getEventSortRank(a) - getEventSortRank(b);
      if (rankDiff !== 0) return rankDiff;
      return a.id - b.id;
    });
  }, [events]);

  const fetchOrders = useCallback(
    async (opts?: {
      page?: number;
      status?: string;
      eventId?: number;
      q?: string;
      showLoader?: boolean;
    }) => {
      const nextPage = opts?.page ?? page;
      const nextStatus = opts?.status ?? statusFilter;
      const nextEventId = opts?.eventId ?? eventFilterId;
      const nextQ = opts?.q ?? activeSearchQuery;

      if (opts?.showLoader !== false) {
        setLoadingOrders(true);
      }
      setListError(null);

      try {
        const res = await orderService.getOrganizerOfflineOrders({
          page: nextPage,
          limit: 15,
          status: nextStatus || undefined,
          eventId: nextEventId > 0 ? nextEventId : undefined,
          q: nextQ || undefined,
        });
        setOrders(res.data);
        setPage(res.pagination.page || nextPage);
        setTotalPages(res.pagination.total_pages || 0);
        setTotalOrders(res.pagination.total || 0);
      } catch (err) {
        const msg =
          err instanceof OrderApiError || err instanceof Error
            ? err.message
            : "Gagal memuat daftar order offline";
        setListError(msg);
      } finally {
        setLoadingOrders(false);
      }
    },
    [activeSearchQuery, eventFilterId, page, statusFilter]
  );

  // Initial load on mount (all setState calls occur after async await)
  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const [evList, orderListRes] = await Promise.all([
          eventService
            .getOrganizerEvents(undefined, {
              throwOnError: true,
              forceRefresh: true,
            })
            .catch(() => [] as BackendEvent[]),
          orderService.getOrganizerOfflineOrders({
            page: 1,
            limit: 15,
            eventId: initialEventId > 0 ? initialEventId : undefined,
          }),
        ]);

        if (!active) return;

        setEvents(evList);
        setOrders(orderListRes.data);
        setPage(orderListRes.pagination.page || 1);
        setTotalPages(orderListRes.pagination.total_pages || 0);
        setTotalOrders(orderListRes.pagination.total || 0);
      } catch (err) {
        if (!active) return;
        const msg =
          err instanceof OrderApiError || err instanceof Error
            ? err.message
            : "Gagal memuat data order offline";
        setListError(msg);
      } finally {
        if (active) {
          setLoadingOrders(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [initialEventId]);

  const loadTicketsForEvent = useCallback(async (evId: number) => {
    if (evId <= 0) {
      setCreateTickets([]);
      return;
    }
    setLoadingTickets(true);
    setTicketsError(null);
    try {
      const list = await eventTicketService.getByEventId(evId, {
        authenticated: true,
        throwOnError: true,
        forceRefresh: true,
      });
      setCreateTickets(list);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal memuat area tiket event";
      setTicketsError(msg);
      setCreateTickets([]);
    } finally {
      setLoadingTickets(false);
    }
  }, []);

  const handleOpenCreateModal = () => {
    setPageFeedback(null);
    setCreateError(null);
    setSelectedQtyMap({});
    setBuyerName("");
    setBuyerEmail("");
    setBuyerPhone("");
    setPaymentMethod("cash");

    const preferredEvent =
      (eventFilterId > 0
        ? sortedEvents.find((ev) => ev.id === eventFilterId)
        : undefined) ||
      sortedEvents.find((ev) => isEventSellableOffline(ev)) ||
      sortedEvents[0];

    const defaultId = preferredEvent?.id ?? 0;
    setCreateEventId(defaultId);
    setIsCreateOpen(true);

    if (defaultId > 0) {
      void loadTicketsForEvent(defaultId);
    } else {
      setCreateTickets([]);
    }
  };

  const handleSelectCreateEvent = (newEventId: number) => {
    setCreateEventId(newEventId);
    setSelectedQtyMap({});
    setCreateError(null);
    void loadTicketsForEvent(newEventId);
  };

  const selectedCreateEvent = useMemo(
    () => sortedEvents.find((ev) => ev.id === createEventId) || null,
    [createEventId, sortedEvents]
  );

  const selectableCreateTickets = useMemo(
    () => getCustomerSelectableTickets(createTickets),
    [createTickets]
  );

  const createTotals = useMemo(() => {
    let totalQty = 0;
    let subtotal = 0;
    const items: Array<{ event_ticket_id: number; quantity: number }> = [];

    for (const item of selectableCreateTickets) {
      const qty = selectedQtyMap[item.ticket.id] || 0;
      if (qty > 0) {
        totalQty += qty;
        subtotal += item.ticket.harga * qty;
        items.push({
          event_ticket_id: item.ticket.id,
          quantity: qty,
        });
      }
    }

    const adminFee = calculateOrderAdminFee(subtotal);
    const total = subtotal + adminFee;
    return { totalQty, subtotal, adminFee, total, items };
  }, [selectableCreateTickets, selectedQtyMap]);

  const adjustTicketQty = (ticket: EventTicket, delta: number) => {
    const remaining = Math.max(0, ticket.kuota - ticket.terjual);
    setSelectedQtyMap((prev) => {
      const cur = prev[ticket.id] || 0;
      const next = Math.max(0, Math.min(remaining, cur + delta));
      if (next === 0) {
        const copy = { ...prev };
        delete copy[ticket.id];
        return copy;
      }
      return { ...prev, [ticket.id]: next };
    });
  };

  const openOrderDetailModal = useCallback(async (orderId: number) => {
    setDetailError(null);
    setConfirmError(null);
    setConfirmSuccessMsg(null);
    setConfirmNotes("");
    setLoadingDetail(true);
    setDetailOrder(null);

    try {
      const fresh = await orderService.getOrganizerOfflineOrderById(orderId);
      setDetailOrder(fresh);
    } catch (err) {
      const msg =
        err instanceof OrderApiError || err instanceof Error
          ? err.message
          : "Gagal memuat detail order offline";
      setDetailError(msg);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const handleSubmitCreateOfflineOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (createEventId <= 0) {
      setCreateError("Pilih event terlebih dahulu.");
      return;
    }
    if (!isEventSellableOffline(selectedCreateEvent)) {
      setCreateError(
        "Event yang dipilih tidak membuka penjualan atau berstatus draft/ended/cancelled."
      );
      return;
    }
    if (createTotals.items.length === 0) {
      setCreateError("Pilih minimal 1 tiket untuk dibuatkan order offline.");
      return;
    }
    if (!buyerName.trim() || !buyerEmail.trim() || !buyerPhone.trim()) {
      setCreateError("Nama, email, dan nomor HP pembeli wajib diisi.");
      return;
    }

    const payload: CreateOfflineOrderPayload = {
      event_id: createEventId,
      nama_pemesan: buyerName.trim(),
      email_pemesan: buyerEmail.trim().toLowerCase(),
      no_hp: buyerPhone.trim(),
      metode_pembayaran: paymentMethod,
      items: createTotals.items,
    };

    setSubmittingCreate(true);
    try {
      const res = await orderService.createOfflineOrder(payload);
      eventTicketService.clearCache();
      setIsCreateOpen(false);
      setPageFeedback({
        type: "success",
        text:
          res.message ||
          "Order offline berhasil dibuat. Konfirmasi pembayaran setelah dana diterima.",
      });
      await fetchOrders({ page: 1, showLoader: false });
      if (res.data?.id) {
        void openOrderDetailModal(res.data.id);
      }
    } catch (err) {
      const msg =
        err instanceof OrderApiError || err instanceof Error
          ? err.message
          : "Gagal membuat order offline";
      setCreateError(msg);
    } finally {
      setSubmittingCreate(false);
    }
  };

  const handleConfirmOfflinePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailOrder) return;

    setConfirmError(null);
    setConfirmSuccessMsg(null);
    setSubmittingConfirm(true);

    try {
      const res = await orderService.confirmOfflineOrderPayment(
        detailOrder.id,
        confirmNotes
      );
      const updated = await orderService.getOrganizerOfflineOrderById(
        detailOrder.id
      );
      setDetailOrder(updated);
      setConfirmNotes("");
      setConfirmSuccessMsg(
        res.message ||
          "Pembayaran dikonfirmasi dan e-ticket QR berhasil diterbitkan."
      );
      setPageFeedback({
        type: "success",
        text: `Order ${updated.kode_order} berhasil dikonfirmasi (${
          res.data?.total_tiket ?? updated.tickets?.length ?? 0
        } tiket diterbitkan).`,
      });
      await fetchOrders({ showLoader: false });
    } catch (err) {
      const msg =
        err instanceof OrderApiError || err instanceof Error
          ? err.message
          : "Gagal mengonfirmasi pembayaran offline";
      setConfirmError(msg);
    } finally {
      setSubmittingConfirm(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    setActiveSearchQuery(trimmed);
    void fetchOrders({ page: 1, q: trimmed });
  };

  const handleStatusFilterChange = (nextStatus: string) => {
    setStatusFilter(nextStatus);
    void fetchOrders({ page: 1, status: nextStatus });
  };

  const handleEventFilterChange = (nextEventId: number) => {
    setEventFilterId(nextEventId);
    void fetchOrders({ page: 1, eventId: nextEventId });
  };

  const handleResetFilters = () => {
    setStatusFilter("");
    setEventFilterId(0);
    setSearchInput("");
    setActiveSearchQuery("");
    void fetchOrders({ page: 1, status: "", eventId: 0, q: "" });
  };

  const canConfirmDetailOrder =
    detailOrder &&
    (detailOrder.status || "").toLowerCase() === "pending" &&
    (detailOrder.payment?.status || "pending").toLowerCase() === "pending";

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#EEF4FF] text-[#1D63E8] text-xs font-bold mb-2">
            On-Site Booth Sales
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Offline Orders & Konfirmasi Pembayaran
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Buat pesanan tiket langsung di lokasi konser, konfirmasi pembayaran
            cash atau transfer setelah dana diterima, dan lihat QR e-ticket
            untuk pembeli.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void fetchOrders({ showLoader: true })}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            Refresh Data
          </button>
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D63E8] hover:bg-[#1752C4] text-white text-sm font-bold shadow-sm transition cursor-pointer"
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 5v14M5 12h14"
              />
            </svg>
            Buat Order Offline
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {pageFeedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium flex items-center justify-between gap-3 ${
            pageFeedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{pageFeedback.text}</span>
          <button
            type="button"
            onClick={() => setPageFeedback(null)}
            className="text-xs font-bold opacity-70 hover:opacity-100 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <form
            onSubmit={handleSearchSubmit}
            className="md:col-span-5 flex gap-2"
          >
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari kode order, nama, email, atau no. HP..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D63E8]/20 focus:border-[#1D63E8]"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold shrink-0 transition cursor-pointer"
            >
              Cari
            </button>
          </form>

          <div className="md:col-span-4">
            <select
              aria-label="Filter Event"
              value={eventFilterId}
              onChange={(e) =>
                handleEventFilterChange(Number(e.target.value) || 0)
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#1D63E8]/20 focus:border-[#1D63E8]"
            >
              <option value={0}>Semua Event Organizer</option>
              {sortedEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.nama_konser} ({ev.status})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex gap-2">
            <select
              aria-label="Filter Status Order"
              value={statusFilter}
              onChange={(e) => handleStatusFilterChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#1D63E8]/20 focus:border-[#1D63E8]"
            >
              <option value="">Semua Status</option>
              <option value="pending">Pending (Belum Bayar)</option>
              <option value="paid">Paid (Lunas)</option>
              <option value="cancelled">Cancelled</option>
              <option value="expired">Expired</option>
            </select>
            {(statusFilter || eventFilterId > 0 || activeSearchQuery) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 shrink-0 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Orders Table */}
        {listError ? (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 flex items-center justify-between gap-3">
            <span>{listError}</span>
            <button
              type="button"
              onClick={() => void fetchOrders({ showLoader: true })}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        ) : loadingOrders ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Memuat daftar order offline...
          </div>
        ) : orders.length === 0 ? (
          <div className="py-12 text-center space-y-3 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
            <p className="text-sm font-semibold text-slate-700">
              Belum ada order offline yang sesuai filter.
            </p>
            <p className="text-xs text-slate-500">
              Klik tombol &ldquo;Buat Order Offline&rdquo; untuk membuat pesanan
              tiket bagi pembeli di lokasi.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-4 font-bold">Kode Order</th>
                  <th className="py-3 pr-4 font-bold">Pembeli</th>
                  <th className="py-3 pr-4 font-bold">Event & Tiket</th>
                  <th className="py-3 pr-4 font-bold">Metode</th>
                  <th className="py-3 pr-4 font-bold text-right">Total</th>
                  <th className="py-3 pr-4 font-bold">Status</th>
                  <th className="py-3 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {orders.map((ord) => {
                  const badge = getOrderStatusBadge(ord.status);
                  const totalQty =
                    ord.order_items?.reduce(
                      (acc, it) => acc + (it.quantity || 0),
                      0
                    ) || 0;
                  const isPending =
                    (ord.status || "").toLowerCase() === "pending";
                  return (
                    <tr
                      key={ord.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 pr-4 align-top">
                        <p className="font-mono font-bold text-slate-900">
                          {ord.kode_order}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {formatDateTime(ord.created_at)}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 align-top">
                        <p className="font-semibold text-slate-900">
                          {ord.nama_pemesan}
                        </p>
                        <p className="text-xs text-slate-500">
                          {ord.email_pemesan}
                        </p>
                        <p className="text-xs text-slate-400 font-mono">
                          {ord.no_hp}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 align-top max-w-[260px]">
                        <p className="font-semibold text-slate-800 truncate">
                          {ord.event?.nama_konser || "-"}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {totalQty} tiket ·{" "}
                          {ord.order_items
                            ?.map(
                              (it) =>
                                `${formatCustomerTicketLabel(
                                  it.nama_tiket
                                )} x${it.quantity}`
                            )
                            .join(", ") || "-"}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 align-top whitespace-nowrap">
                        <span className="inline-flex px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                          {getPaymentMethodLabel(ord.payment?.metode_pembayaran)}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 align-top text-right tabular-nums whitespace-nowrap">
                        <p className="font-bold text-slate-900">
                          {formatRupiah(ord.total_harga)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Fee {formatRupiah(ord.admin_fee)}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full border text-xs font-bold ${badge.badgeClass}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {isPending ? (
                            <button
                              type="button"
                              onClick={() => void openOrderDetailModal(ord.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#1D63E8] hover:bg-[#1752C4] text-white text-xs font-bold transition cursor-pointer"
                            >
                              Konfirmasi Bayar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void openOrderDetailModal(ord.id)}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition cursor-pointer"
                            >
                              Detail / E-Ticket
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalOrders > 0 && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <span>
              Menampilkan halaman{" "}
              <strong className="text-slate-700">{page}</strong> dari{" "}
              <strong className="text-slate-700">
                {Math.max(1, totalPages)}
              </strong>{" "}
              ({totalOrders} order offline)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loadingOrders}
                onClick={() => void fetchOrders({ page: page - 1 })}
                className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={page >= totalPages || loadingOrders}
                onClick={() => void fetchOrders({ page: page + 1 })}
                className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed"
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create Offline Order Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Buat Order Offline Baru
                </h2>
                <p className="text-xs text-slate-500">
                  Kuota tiket akan langsung direservasi dengan status pending
                  hingga pembayaran dikonfirmasi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup modal"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleSubmitCreateOfflineOrder}
              className="p-6 space-y-6 overflow-y-auto"
            >
              {createError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
                  {createError}
                </div>
              )}

              {/* Step 1: Select Event */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  1. Pilih Event Konser
                </label>
                {sortedEvents.length === 0 ? (
                  <p className="text-sm text-rose-600">
                    Tidak ada event organizer yang tersedia.
                  </p>
                ) : (
                  <select
                    value={createEventId}
                    onChange={(e) =>
                      handleSelectCreateEvent(Number(e.target.value) || 0)
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1D63E8]/20 focus:border-[#1D63E8]"
                  >
                    {sortedEvents.map((ev) => {
                      const canSell = isEventSellableOffline(ev);
                      return (
                        <option key={ev.id} value={ev.id}>
                          {ev.nama_konser} — {ev.status.toUpperCase()}
                          {canSell
                            ? " (Penjualan Dibuka)"
                            : " (Penjualan Ditutup)"}
                        </option>
                      );
                    })}
                  </select>
                )}

                {selectedCreateEvent &&
                  !isEventSellableOffline(selectedCreateEvent) && (
                    <p className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      Event ini tidak memenuhi syarat penjualan offline (status
                      harus upcoming/ongoing dan penjualan_dibuka aktif).
                    </p>
                  )}
              </div>

              {/* Step 2: Select Tickets & Quantities */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    2. Pilih Area & Jumlah Tiket
                  </label>
                  <span className="text-xs text-slate-400">
                    Kursi seating dialokasikan otomatis saat konfirmasi
                  </span>
                </div>

                {loadingTickets ? (
                  <div className="py-6 text-center text-sm text-slate-500 border border-slate-200 rounded-xl">
                    Memuat area tiket...
                  </div>
                ) : ticketsError ? (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                    {ticketsError}
                  </div>
                ) : selectableCreateTickets.length === 0 ? (
                  <div className="py-6 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                    Event ini belum memiliki tiket yang terdaftar.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {selectableCreateTickets.map((item) => {
                      const tk = item.ticket;
                      const remaining = Math.max(0, tk.kuota - tk.terjual);
                      const qty = selectedQtyMap[tk.id] || 0;
                      const isFreeTicket = tk.harga <= 0;
                      const disabledSelect =
                        remaining === 0 ||
                        isFreeTicket ||
                        !isEventSellableOffline(selectedCreateEvent);

                      return (
                        <div
                          key={tk.id}
                          className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            qty > 0
                              ? "border-[#1D63E8] bg-[#F5F9FF]"
                              : "border-slate-200 bg-white"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-slate-900">
                                {item.displayName}
                              </span>
                              {item.venueAreaName && (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                  {item.venueAreaName}
                                </span>
                              )}
                              {item.venueAreaType && (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 capitalize">
                                  {item.venueAreaType}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1 tabular-nums">
                              <span className="font-bold text-slate-800">
                                {isFreeTicket
                                  ? "Gratis (Khusus Online)"
                                  : formatRupiah(tk.harga)}
                              </span>
                              <span>·</span>
                              <span
                                className={
                                  remaining === 0
                                    ? "text-rose-600 font-semibold"
                                    : ""
                                }
                              >
                                Sisa kuota: {remaining} / {tk.kuota}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={qty <= 0 || submittingCreate}
                              onClick={() => adjustTicketQty(tk, -1)}
                              className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 font-bold hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                            >
                              -
                            </button>
                            <span className="w-9 text-center text-sm font-bold tabular-nums text-slate-900">
                              {qty}
                            </span>
                            <button
                              type="button"
                              disabled={
                                disabledSelect ||
                                qty >= remaining ||
                                submittingCreate
                              }
                              onClick={() => adjustTicketQty(tk, 1)}
                              className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 font-bold hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Step 3: Buyer Info & Payment Method */}
              <div className="space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  3. Data Pembeli & Metode Pembayaran
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Pembeli
                    </label>
                    <input
                      type="text"
                      required
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Contoh: Andi Wijaya"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D63E8]/20 focus:border-[#1D63E8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nomor HP Pembeli
                    </label>
                    <input
                      type="tel"
                      required
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      placeholder="081234567890"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D63E8]/20 focus:border-[#1D63E8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Pembeli
                    </label>
                    <input
                      type="email"
                      required
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      placeholder="andi@example.com"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D63E8]/20 focus:border-[#1D63E8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Metode Pembayaran
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["cash", "transfer"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPaymentMethod(m)}
                          className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                            paymentMethod === m
                              ? "border-[#1D63E8] bg-[#EEF4FF] text-[#1D63E8]"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {m === "cash" ? "Cash (Tunai)" : "Transfer Bank"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Price Summary */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm tabular-nums">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal ({createTotals.totalQty} tiket)</span>
                  <span className="font-semibold text-slate-800">
                    {formatRupiah(createTotals.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Admin Fee (5%)</span>
                  <span className="font-semibold text-slate-800">
                    {formatRupiah(createTotals.adminFee)}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between text-base font-extrabold text-slate-900">
                  <span>Total Tagihan Offline</span>
                  <span className="text-[#1D63E8]">
                    {formatRupiah(createTotals.total)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  disabled={submittingCreate}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    submittingCreate ||
                    createTotals.items.length === 0 ||
                    !isEventSellableOffline(selectedCreateEvent)
                  }
                  className="px-5 py-2.5 rounded-xl bg-[#1D63E8] hover:bg-[#1752C4] disabled:opacity-50 text-white text-sm font-bold transition cursor-pointer disabled:cursor-not-allowed"
                >
                  {submittingCreate ? "Menyimpan Order..." : "Buat Order Offline"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail & Confirm Payment Modal */}
      {(loadingDetail || detailError || detailOrder) && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Detail Order Offline{" "}
                  {detailOrder ? `· ${detailOrder.kode_order}` : ""}
                </h2>
                <p className="text-xs text-slate-500">
                  Ringkasan tagihan, konfirmasi pembayaran loket, dan e-ticket
                  QR.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailOrder(null);
                  setDetailError(null);
                }}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup detail"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto">
              {loadingDetail ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Memuat detail order offline...
                </div>
              ) : detailError ? (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
                  {detailError}
                </div>
              ) : detailOrder ? (
                <>
                  {confirmSuccessMsg && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-800">
                      {confirmSuccessMsg}
                    </div>
                  )}

                  {/* Top Metadata Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Pembeli & Event
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${
                            getOrderStatusBadge(detailOrder.status).badgeClass
                          }`}
                        >
                          {getOrderStatusBadge(detailOrder.status).label}
                        </span>
                      </div>
                      <p className="font-bold text-slate-900">
                        {detailOrder.nama_pemesan}
                      </p>
                      <p className="text-xs text-slate-600">
                        {detailOrder.email_pemesan} · {detailOrder.no_hp}
                      </p>
                      <div className="pt-2 border-t border-slate-100 text-xs text-slate-600">
                        <p className="font-semibold text-slate-800">
                          {detailOrder.event?.nama_konser || "-"}
                        </p>
                        <p>
                          {[detailOrder.venue?.nama, detailOrder.venue?.kota]
                            .filter(Boolean)
                            .join(", ") || "-"}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-sm tabular-nums">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                        Rincian Pembayaran
                      </span>
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>Metode Pembayaran</span>
                        <span className="font-bold text-slate-900">
                          {getPaymentMethodLabel(
                            detailOrder.payment?.metode_pembayaran
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>Status Payment</span>
                        <span className="font-bold text-slate-900 uppercase">
                          {detailOrder.payment?.status || "pending"}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>Subtotal Tiket</span>
                        <span>{formatRupiah(detailOrder.subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>Admin Fee (5%)</span>
                        <span>{formatRupiah(detailOrder.admin_fee)}</span>
                      </div>
                      <div className="pt-2 border-t border-slate-100 flex justify-between font-extrabold text-slate-900">
                        <span>Total Bayar</span>
                        <span className="text-[#1D63E8]">
                          {formatRupiah(detailOrder.total_harga)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Order Items Breakdown */}
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Item Tiket
                    </div>
                    <div className="divide-y divide-slate-100">
                      {(detailOrder.order_items || []).map((it) => (
                        <div
                          key={it.id}
                          className="px-4 py-3 flex items-center justify-between text-sm tabular-nums"
                        >
                          <div>
                            <p className="font-bold text-slate-900">
                              {formatCustomerTicketLabel(it.nama_tiket)}
                            </p>
                            <p className="text-xs text-slate-500">
                              {it.quantity} x {formatRupiah(it.harga)}
                            </p>
                          </div>
                          <span className="font-bold text-slate-900">
                            {formatRupiah(it.subtotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Confirm Payment Action Box (if pending) */}
                  {canConfirmDetailOrder && (
                    <form
                      onSubmit={handleConfirmOfflinePayment}
                      className="rounded-2xl border border-blue-200 bg-[#F4F8FF] p-5 space-y-4"
                    >
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">
                          Konfirmasi Pembayaran Loket
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Pastikan uang{" "}
                          <strong>
                            {getPaymentMethodLabel(
                              detailOrder.payment?.metode_pembayaran
                            )}
                          </strong>{" "}
                          sebesar{" "}
                          <strong>
                            {formatRupiah(detailOrder.total_harga)}
                          </strong>{" "}
                          sudah diterima sebelum mengonfirmasi dan menerbitkan
                          QR tiket.
                        </p>
                      </div>

                      {confirmError && (
                        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800 font-medium">
                          {confirmError}
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Catatan Kasir / Referensi (Opsional)
                        </label>
                        <input
                          type="text"
                          value={confirmNotes}
                          onChange={(e) => setConfirmNotes(e.target.value)}
                          placeholder="Contoh: Pembayaran cash diterima di booth A"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D63E8]/20 focus:border-[#1D63E8]"
                        />
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={submittingConfirm}
                          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold transition cursor-pointer disabled:cursor-not-allowed"
                        >
                          {submittingConfirm
                            ? "Mengonfirmasi & Menerbitkan Tiket..."
                            : "Konfirmasi Pembayaran & Terbitkan Tiket"}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Issued E-Tickets & QR Codes */}
                  {detailOrder.status === "paid" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          E-Ticket & QR Check-In Terbit (
                          {detailOrder.tickets?.length || 0} Tiket)
                        </h3>
                      </div>

                      {!detailOrder.tickets ||
                      detailOrder.tickets.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500 text-center">
                          Belum ada tiket yang tercatat pada order ini.
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {detailOrder.tickets.map((tk, idx) => (
                            <TicketPassCard
                              key={tk.id}
                              index={idx}
                              showOrderLink={false}
                              ticket={{
                                ...tk,
                                order_id: detailOrder.id,
                                kode_order: detailOrder.kode_order,
                                nama_konser: detailOrder.event?.nama_konser,
                                event_status: detailOrder.event?.status,
                                tanggal_mulai: detailOrder.event?.tanggal_mulai,
                                nama_venue:
                                  detailOrder.venue?.nama ||
                                  detailOrder.event?.nama_venue,
                                kota_venue: detailOrder.venue?.kota,
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
