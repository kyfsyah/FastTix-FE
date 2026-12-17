"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { authService, User } from "@/lib/auth";
import { BackendEvent, eventService } from "@/lib/event";
import { EventTicket, eventTicketService } from "@/lib/eventTicket";
import { categoryService, EventCategory } from "@/lib/category";
import { Singer, singerService } from "@/lib/singer";
import { Band, bandService } from "@/lib/band";
import { Venue, venueService } from "@/lib/venue";
import EventFormModal, { statusBadgeClass } from "./EventFormModal";
import EventTicketsPage from "./EventTicketsPage";
import EventRefundsPanel from "./EventRefundsPanel";
import { refundService } from "@/lib/refund";
import {
  getEventTicketDisplayTitle,
  isInternalRegularCategory,
  sortEventTicketsForDisplay,
} from "@/lib/ticketDisplay";

interface EventDetailDashboardPageProps {
  eventId: number;
}

type DetailTab = "transactions" | "tickets" | "refunds";

function formatRupiah(amount: number): string {
  return "Rp" + amount.toLocaleString("id-ID");
}

function formatDateRange(startIso?: string, endIso?: string): string {
  if (!startIso) return "-";
  const start = new Date(startIso);
  if (isNaN(start.getTime())) return "-";

  const fmt = (d: Date) =>
    d.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

  if (!endIso) return fmt(start);
  const end = new Date(endIso);
  if (isNaN(end.getTime())) return fmt(start);

  if (
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate()
  ) {
    return fmt(start);
  }

  return `${start.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  })} - ${fmt(end)}`;
}

function formatTimeRange(startIso?: string, endIso?: string): string {
  if (!startIso) return "-";
  const start = new Date(startIso);
  if (isNaN(start.getTime())) return "-";

  const fmtTime = (d: Date) =>
    d.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });

  if (!endIso) return fmtTime(start);
  const end = new Date(endIso);
  if (isNaN(end.getTime())) return fmtTime(start);

  return `${fmtTime(start)} - ${fmtTime(end)}`;
}

function formatLastEdited(updatedIso?: string, createdIso?: string): string {
  const raw = updatedIso || createdIso;
  if (!raw) return "-";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function EventDetailDashboardPage({
  eventId,
}: EventDetailDashboardPageProps) {
  const [event, setEvent] = useState<BackendEvent | null>(null);
  const [tickets, setTickets] = useState<EventTicket[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loadingEvent, setLoadingEvent] = useState(true);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>("tickets");
  const [togglingSales, setTogglingSales] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showFullDescription, setShowFullDescription] = useState(false);

  // Lazy-loaded lookup data for Edit Event Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [loadingEditOptions, setLoadingEditOptions] = useState(false);
  const [categories, setCategories] = useState<EventCategory[]>([]);
  const [singers, setSingers] = useState<Singer[]>([]);
  const [bands, setBands] = useState<Band[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [hasLoadedLookups, setHasLoadedLookups] = useState(false);
  const [ticketsRefreshKey, setTicketsRefreshKey] = useState(0);
  const [refundsRefreshKey, setRefundsRefreshKey] = useState(0);

  // Cancel event & refunds modal state
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [autoProcessMidtrans, setAutoProcessMidtrans] = useState(true);
  const [cancellingEvent, setCancellingEvent] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  const loadDetail = useCallback(
    async (options?: { forceRefresh?: boolean }) => {
      try {
        setError(null);
        const [evData, ticketList] = await Promise.all([
          eventService.getById(eventId, {
            authenticated: true,
            forceRefresh: options?.forceRefresh,
          }),
          eventTicketService.getByEventId(eventId, {
            authenticated: true,
            throwOnError: true,
            forceRefresh: options?.forceRefresh,
          }),
        ]);
        setEvent(evData);
        setTickets(ticketList);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load event details"
        );
      }
    },
    [eventId]
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // Wait a microtask so cache hydration does not synchronously trigger setState in useEffect
      const [cachedEvent, cachedTickets, cachedUser] = await Promise.all([
        Promise.resolve(
          eventService.getCachedById(eventId, { authenticated: true })
        ),
        Promise.resolve(
          eventTicketService.getCachedByEventId(eventId, {
            authenticated: true,
          })
        ),
        Promise.resolve(authService.getUser()),
      ]);

      if (cancelled) return;

      if (cachedUser) {
        setCurrentUser(cachedUser);
      }
      if (cachedEvent) {
        setEvent(cachedEvent);
        setLoadingEvent(false);
      } else {
        setEvent(null);
        setLoadingEvent(true);
      }

      if (cachedTickets) {
        setTickets(cachedTickets);
        setLoadingTickets(false);
      } else {
        setTickets([]);
        setLoadingTickets(true);
      }

      const eventPromise = (async () => {
        try {
          const evData = await eventService.getById(eventId, {
            authenticated: true,
          });
          if (!cancelled && evData) {
            setEvent(evData);
          } else if (!cancelled && !evData && !cachedEvent) {
            setEvent(null);
          }
        } catch (err) {
          if (!cancelled) {
            setError(
              err instanceof Error ? err.message : "Failed to load event details"
            );
          }
        } finally {
          if (!cancelled) {
            setLoadingEvent(false);
          }
        }
      })();

      const ticketsPromise = (async () => {
        try {
          const ticketList = await eventTicketService.getByEventId(eventId, {
            authenticated: true,
            throwOnError: true,
          });
          if (!cancelled) {
            setTickets(ticketList);
          }
        } catch (err) {
          if (!cancelled) {
            setError(
              err instanceof Error
                ? err.message
                : "Failed to load event tickets"
            );
          }
        } finally {
          if (!cancelled) {
            setLoadingTickets(false);
          }
        }
      })();

      // Refresh profile passively without blocking page render
      authService
        .getProfile()
        .then((res) => {
          if (!cancelled && res?.user) {
            setCurrentUser(res.user);
          }
        })
        .catch(() => {});

      await Promise.all([eventPromise, ticketsPromise]);
    })();

    return () => {
      cancelled = true;
    };
  }, [eventId]);

  const handleOpenEdit = async () => {
    setError(null);
    setSuccess(null);

    if (!hasLoadedLookups) {
      try {
        setLoadingEditOptions(true);
        const [catList, singerList, bandList, venueList] = await Promise.all([
          categoryService.getAll(),
          singerService.getAll(),
          bandService.getAll(),
          venueService.getAll(),
        ]);
        setCategories(catList);
        setSingers(singerList);
        setBands(bandList);
        setVenues(venueList);
        setHasLoadedLookups(true);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load form options for editing"
        );
        return;
      } finally {
        setLoadingEditOptions(false);
      }
    }

    setIsEditModalOpen(true);
  };

  const handleToggleSales = async () => {
    if (!event) return;
    setError(null);
    setSuccess(null);

    try {
      setTogglingSales(true);
      const nextOpen = !event.penjualan_dibuka;
      await eventService.update(event.id, { penjualan_dibuka: nextOpen });
      setSuccess(
        `Ticket sales are now ${nextOpen ? "Open" : "Closed"} for "${
          event.nama_konser
        }".`
      );
      await loadDetail({ forceRefresh: true });
      setTicketsRefreshKey((k) => k + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to update ticket sales status"
      );
    } finally {
      setTogglingSales(false);
    }
  };

  const handleCopyPublicLink = async () => {
    if (!event || typeof window === "undefined") return;
    const url = `${window.location.origin}/events/${event.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setSuccess(`Public event URL: ${url}`);
    }
  };

  const handleOpenCancelModal = () => {
    setError(null);
    setSuccess(null);
    setCancelReason("");
    setAutoProcessMidtrans(true);
    setCancelModalError(null);
    setIsCancelModalOpen(true);
  };

  const handleConfirmCancelEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event) return;

    const cleanReason = cancelReason.trim();
    if (!cleanReason) {
      setCancelModalError(
        "Alasan pembatalan event wajib diisi untuk catatan pembeli."
      );
      return;
    }

    try {
      setCancellingEvent(true);
      setCancelModalError(null);
      const res = await refundService.cancelEvent(
        event.id,
        cleanReason,
        autoProcessMidtrans
      );
      const d = res.data;
      setIsCancelModalOpen(false);
      setActiveTab("refunds");
      setSuccess(
        `Event "${event.nama_konser}" dibatalkan. ${d.cancelled_orders} order & ${d.cancelled_tickets} tiket dibatalkan, ${d.refunds_created} refund dibuat (Midtrans sukses: ${d.midtrans_succeeded}, Midtrans gagal: ${d.midtrans_failed}, Offline pending: ${d.offline_pending}).`
      );
      await loadDetail({ forceRefresh: true });
      setTicketsRefreshKey((k) => k + 1);
      setRefundsRefreshKey((k) => k + 1);
    } catch (err) {
      setCancelModalError(
        err instanceof Error
          ? err.message
          : "Gagal membatalkan event dan memproses refund"
      );
    } finally {
      setCancellingEvent(false);
    }
  };

  const metrics = useMemo(() => {
    const totalSold = tickets.reduce((sum, t) => sum + (t.terjual || 0), 0);
    const totalQuota = tickets.reduce((sum, t) => sum + (t.kuota || 0), 0);
    const grossSales = tickets.reduce(
      (sum, t) => sum + (t.terjual || 0) * (t.harga || 0),
      0
    );

    let priceRange =
      loadingTickets && tickets.length === 0 ? "Loading prices..." : "No tickets yet";
    if (tickets.length > 0) {
      const prices = tickets.map((t) => t.harga);
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      priceRange =
        min === max
          ? min === 0
            ? "Free"
            : formatRupiah(min)
          : `${formatRupiah(min)} - ${formatRupiah(max)}`;
    }

    return {
      totalSold,
      totalQuota,
      remainingQuota: Math.max(0, totalQuota - totalSold),
      grossSales,
      priceRange,
    };
  }, [tickets, loadingTickets]);

  const performerSummary = useMemo(() => {
    if (!event?.performers || event.performers.length === 0) {
      return "No performers assigned";
    }
    const names = event.performers
      .map(
        (p) =>
          p.singer?.nama_penyanyi ||
          p.band?.nama_band ||
          (p.singer_id
            ? `Singer #${p.singer_id}`
            : p.band_id
              ? `Band #${p.band_id}`
              : null)
      )
      .filter((name): name is string => Boolean(name));
    return names.length > 0 ? names.join(", ") : "No performers assigned";
  }, [event]);

  return (
    <div className="space-y-5">
      {/* Header & Breadcrumb */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Event Details</h1>
        <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
          <Link
            href="/dashboard/events"
            className="hover:text-[#1D63E8] font-medium transition"
          >
            Events
          </Link>
          <span>•</span>
          <span className="text-slate-600 font-medium truncate">
            {event ? event.nama_konser : `Event #${eventId}`}
          </span>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {loadingEvent ? (
        <div className="space-y-5 animate-pulse">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col md:flex-row gap-6">
            <div className="w-full md:w-[270px] aspect-[4/3] rounded-xl bg-slate-200 shrink-0" />
            <div className="flex-1 space-y-4">
              <div className="flex gap-2">
                <div className="h-6 w-20 bg-slate-200 rounded-full" />
                <div className="h-6 w-24 bg-slate-200 rounded-full" />
              </div>
              <div className="h-7 w-2/3 bg-slate-200 rounded" />
              <div className="h-4 w-1/3 bg-slate-100 rounded" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="h-4 bg-slate-100 rounded" />
                <div className="h-4 bg-slate-100 rounded" />
                <div className="h-4 bg-slate-100 rounded" />
                <div className="h-4 bg-slate-100 rounded" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-32 rounded-2xl bg-slate-100" />
            <div className="h-32 rounded-2xl bg-slate-100" />
          </div>
        </div>
      ) : !event ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-8 text-center">
          <p className="text-base font-semibold text-slate-800">
            Event not found
          </p>
          <p className="text-sm text-slate-500 mt-1">
            This event may have been removed or you do not have access to view
            it.
          </p>
          <Link
            href="/dashboard/events"
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-semibold mt-4 transition"
          >
            Back to Events
          </Link>
        </div>
      ) : (
        <>
          {/* Hero Summary Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
            <div className="flex flex-col md:flex-row gap-6">
              {/* Left Poster */}
              <div className="w-full md:w-[260px] lg:w-[290px] aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 shrink-0 flex items-center justify-center">
                {event.foto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={event.foto}
                    alt={event.nama_konser}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-300 gap-2 p-4 text-center">
                    <svg
                      className="w-10 h-10"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    >
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <polyline points="21 15 16 10 5 21" />
                    </svg>
                    <span className="text-xs text-slate-400 font-medium">
                      No poster uploaded
                    </span>
                  </div>
                )}
              </div>

              {/* Right Details */}
              <div className="flex-1 min-w-0 flex flex-col justify-between gap-4">
                <div>
                  {/* Top Badges & Quick Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border capitalize ${statusBadgeClass(
                          event.status
                        )}`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {event.status}
                      </span>

                      <button
                        type="button"
                        disabled={
                          togglingSales ||
                          (event.status || "").trim().toLowerCase() ===
                            "cancelled"
                        }
                        onClick={handleToggleSales}
                        title={
                          (event.status || "").trim().toLowerCase() ===
                          "cancelled"
                            ? "Penjualan ditutup permanen karena event dibatalkan"
                            : "Click to toggle Ticket Sales Open / Closed"
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer disabled:opacity-50 ${
                          event.penjualan_dibuka
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                            : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            event.penjualan_dibuka
                              ? "bg-emerald-500"
                              : "bg-slate-400"
                          }`}
                        />
                        {togglingSales
                          ? "Updating..."
                          : event.penjualan_dibuka
                            ? "Sales Open"
                            : "Sales Closed"}
                      </button>
                    </div>

                    <div className="flex items-center gap-3.5">
                      {!["draft", "cancelled"].includes(
                        (event.status || "").trim().toLowerCase()
                      ) && (
                        <Link
                          href={`/dashboard/check-in?eventId=${event.id}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-xs font-semibold transition"
                        >
                          <svg
                            className="w-3.5 h-3.5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <rect x="3" y="3" width="7" height="7" rx="1" />
                            <rect x="14" y="3" width="7" height="7" rx="1" />
                            <rect x="3" y="14" width="7" height="7" rx="1" />
                            <path d="M14 14h3v3h-3zM18 18h3v3h-3z" />
                          </svg>
                          <span>QR Check-In</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        disabled={loadingEditOptions}
                        onClick={handleOpenEdit}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D63E8] hover:text-[#152D9C] transition cursor-pointer disabled:opacity-50"
                      >
                        <svg
                          className="w-3.5 h-3.5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
                        </svg>
                        <span>{loadingEditOptions ? "Loading..." : "Edit"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyPublicLink}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition cursor-pointer"
                      >
                        <svg
                          className="w-3.5 h-3.5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                          <polyline points="15 3 21 3 21 9" />
                          <line x1="10" y1="14" x2="21" y2="3" />
                        </svg>
                        <span>
                          {copiedLink ? "Link Copied!" : "Copy Event Link"}
                        </span>
                      </button>

                      {!["cancelled", "completed"].includes(
                        (event.status || "").trim().toLowerCase()
                      ) && (
                        <button
                          type="button"
                          onClick={handleOpenCancelModal}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-semibold text-rose-700 transition cursor-pointer"
                        >
                          <svg
                            className="w-3.5 h-3.5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <circle cx="12" cy="12" r="10" />
                            <line x1="15" y1="9" x2="9" y2="15" />
                            <line x1="9" y1="9" x2="15" y2="15" />
                          </svg>
                          <span>Cancel Event</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Title & Organizer */}
                  <div className="mt-3">
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
                      {event.nama_konser}
                    </h2>
                    <p className="text-sm text-slate-500 mt-0.5">
                      {event.organizer?.nama_organizer ||
                        (event.organizer_id
                          ? `Organizer #${event.organizer_id}`
                          : "FastTix Organizer")}
                    </p>
                  </div>

                  {/* 2-Column Metadata Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 mt-4 text-xs sm:text-[13px] text-slate-600">
                    {/* Venue */}
                    <div className="flex items-center gap-2 min-w-0">
                      <svg
                        className="w-4 h-4 text-slate-400 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                      <span className="truncate">
                        {event.venue?.nama
                          ? `${event.venue.nama}${
                              event.venue.kota ? `, ${event.venue.kota}` : ""
                            }`
                          : "No venue assigned"}
                      </span>
                      {event.venue?.layout_image_url && (
                        <a
                          href={event.venue.layout_image_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-semibold text-[#1D63E8] hover:underline shrink-0"
                        >
                          Denah ↗
                        </a>
                      )}
                    </div>

                    {/* Performers / Live Show */}
                    <div className="flex items-center gap-2 min-w-0">
                      <svg
                        className="w-4 h-4 text-slate-400 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                        <line x1="12" y1="19" x2="12" y2="22" />
                      </svg>
                      <span className="truncate" title={performerSummary}>
                        {performerSummary}
                      </span>
                    </div>

                    {/* Date */}
                    <div className="flex items-center gap-2 min-w-0">
                      <svg
                        className="w-4 h-4 text-slate-400 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="3" y="4" width="18" height="18" rx="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <span className="truncate">
                        {formatDateRange(
                          event.tanggal_mulai,
                          event.tanggal_selesai
                        )}
                      </span>
                    </div>

                    {/* Time */}
                    <div className="flex items-center gap-2 min-w-0">
                      <svg
                        className="w-4 h-4 text-slate-400 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                      <span className="truncate">
                        {formatTimeRange(
                          event.tanggal_mulai,
                          event.tanggal_selesai
                        )}
                      </span>
                    </div>

                    {/* Category */}
                    <div className="flex items-center gap-2 min-w-0">
                      <svg
                        className="w-4 h-4 text-slate-400 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                        <line x1="7" y1="7" x2="7.01" y2="7" />
                      </svg>
                      <span className="truncate">
                        {event.category?.nama_kategori ||
                          `Category #${event.category_id}`}
                      </span>
                    </div>

                    {/* Price Range */}
                    <div className="flex items-center gap-2 min-w-0">
                      <svg
                        className="w-4 h-4 text-slate-400 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="2" y="6" width="20" height="12" rx="2" />
                        <circle cx="12" cy="12" r="2" />
                        <path d="M6 12h.01M18 12h.01" />
                      </svg>
                      <span className="truncate font-semibold text-slate-800">
                        {metrics.priceRange}
                      </span>
                    </div>
                  </div>

                  {event.deskripsi && (
                    <div className="mt-3.5 pt-3 border-t border-slate-100 text-xs text-slate-500">
                      <p
                        className={
                          showFullDescription
                            ? "whitespace-pre-line"
                            : "line-clamp-2 whitespace-pre-line"
                        }
                      >
                        {event.deskripsi}
                      </p>
                      {event.deskripsi.length > 130 && (
                        <button
                          type="button"
                          onClick={() =>
                            setShowFullDescription((prev) => !prev)
                          }
                          className="text-[#1D63E8] hover:underline font-medium mt-1 cursor-pointer"
                        >
                          {showFullDescription ? "Show less" : "Show more"}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer metadata */}
                <div className="text-[11px] text-slate-400">
                  Last edited:{" "}
                  {formatLastEdited(event.updated_at, event.created_at)}
                </div>
              </div>
            </div>
          </div>

          {/* 2 Metric Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Tickets Sold Card (Green soft card) */}
            <div className="bg-[#EEF8DB] border border-[#DCEBBF] rounded-2xl p-5 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-emerald-800">
                  Tickets Sold
                </p>
                <p className="text-3xl font-extrabold text-emerald-700 mt-1.5 tracking-tight">
                  {loadingTickets && tickets.length === 0
                    ? "—"
                    : metrics.totalSold.toLocaleString("id-ID")}
                </p>
                <p className="text-xs text-emerald-800/80 mt-2">
                  {loadingTickets && tickets.length === 0
                    ? "Loading ticket statistics..."
                    : metrics.totalQuota > 0
                      ? `Out of ${metrics.totalQuota.toLocaleString(
                          "id-ID"
                        )} total quota (${metrics.remainingQuota.toLocaleString(
                          "id-ID"
                        )} remaining).`
                      : "Total ticket purchases across all event tiers."}
                </p>
              </div>
              <div className="w-10 h-10 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0 shadow-xs">
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
              </div>
            </div>

            {/* Total Sales Card (Blue soft card) */}
            <div className="bg-[#DCEBFE] border border-[#BFD9FC] rounded-2xl p-5 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-slate-800">
                  Total Sales
                </p>
                <p className="text-3xl font-extrabold text-[#152D9C] mt-1.5 tracking-tight">
                  {loadingTickets && tickets.length === 0
                    ? "—"
                    : formatRupiah(metrics.grossSales)}
                </p>
                <p className="text-xs text-slate-600 mt-2">
                  {loadingTickets && tickets.length === 0
                    ? "Calculating ticket revenue..."
                    : tickets.length > 0
                      ? `Gross ticket revenue across ${tickets.length} ticket tiers.`
                      : "Add ticket tiers below to begin tracking ticket sales."}
                </p>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#152D9C] text-white flex items-center justify-center shrink-0 shadow-xs">
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </div>
            </div>
          </div>

          {/* Bottom Tabbed Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="border-b border-slate-200 px-5 flex items-center gap-6">
              <button
                type="button"
                onClick={() => setActiveTab("transactions")}
                className={`py-3.5 text-sm border-b-2 transition cursor-pointer ${
                  activeTab === "transactions"
                    ? "border-[#1D63E8] text-[#1D63E8] font-bold"
                    : "border-transparent text-slate-500 hover:text-slate-800 font-medium"
                }`}
              >
                Transactions
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("tickets")}
                className={`py-3.5 text-sm border-b-2 transition cursor-pointer ${
                  activeTab === "tickets"
                    ? "border-[#1D63E8] text-[#1D63E8] font-bold"
                    : "border-transparent text-slate-500 hover:text-slate-800 font-medium"
                }`}
              >
                Ticket List
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("refunds")}
                className={`py-3.5 text-sm border-b-2 transition cursor-pointer inline-flex items-center gap-1.5 ${
                  activeTab === "refunds"
                    ? "border-[#1D63E8] text-[#1D63E8] font-bold"
                    : "border-transparent text-slate-500 hover:text-slate-800 font-medium"
                }`}
              >
                <span>Refunds</span>
                {(event.status || "").trim().toLowerCase() === "cancelled" && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                    Event Cancelled
                  </span>
                )}
              </button>
            </div>

            {activeTab === "tickets" ? (
              <EventTicketsPage
                eventId={eventId}
                embedded
                refreshKey={ticketsRefreshKey}
                externalEvent={event}
                externalTickets={tickets}
                externalLoading={loadingTickets}
                onDataChanged={() => loadDetail({ forceRefresh: true })}
                onAssignVenue={handleOpenEdit}
              />
            ) : activeTab === "refunds" ? (
              <EventRefundsPanel
                eventId={eventId}
                eventStatus={event.status}
                refreshKey={refundsRefreshKey}
                onOpenCancelModal={handleOpenCancelModal}
                onNotice={(type, msg) => {
                  if (type === "success") {
                    setError(null);
                    setSuccess(msg);
                  } else {
                    setSuccess(null);
                    setError(msg);
                  }
                }}
              />
            ) : (
              <div className="p-5 space-y-5">
                {tickets.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                          <th className="py-3 px-4">Ticket Tier</th>
                          <th className="py-3 px-4">Unit Price</th>
                          <th className="py-3 px-4">Sold / Quota</th>
                          <th className="py-3 px-4 text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {sortEventTicketsForDisplay(tickets).map((t) => (
                          <tr key={t.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-semibold text-slate-800">
                              {getEventTicketDisplayTitle(t)}
                              {isInternalRegularCategory(
                                t.kategori?.nama_kategori
                              ) ? (
                                <span className="block text-xs font-normal text-slate-400">
                                  Internal:{" "}
                                  {t.kategori?.nama_kategori ||
                                    `Category #${t.kategori_id}`}
                                </span>
                              ) : (
                                t.venue_area?.nama_area && (
                                  <span className="block text-xs font-normal text-slate-400">
                                    Area: {t.venue_area.nama_area}
                                  </span>
                                )
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              {formatRupiah(t.harga)}
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              {t.terjual.toLocaleString("id-ID")} /{" "}
                              {t.kuota.toLocaleString("id-ID")}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-slate-900">
                              {formatRupiah(t.terjual * t.harga)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-5 py-8 text-center">
                  <p className="text-sm font-semibold text-slate-700">
                    No customer transaction records yet
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    Detailed order history and buyer receipts will appear here
                    once checkout &amp; payment order APIs are connected.
                  </p>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {isEditModalOpen && event && (
        <EventFormModal
          editingEvent={event}
          categories={categories}
          singers={singers}
          bands={bands}
          venues={venues}
          isGlobalAdmin={authService.isGlobalAdmin(currentUser)}
          onClose={() => setIsEditModalOpen(false)}
          onSaved={async (msg) => {
            setSuccess(msg);
            await loadDetail({ forceRefresh: true });
            setTicketsRefreshKey((k) => k + 1);
            setRefundsRefreshKey((k) => k + 1);
          }}
        />
      )}

      {isCancelModalOpen && event && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-rose-700">
                  Cancel Event &amp; Process Refunds
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {event.nama_konser}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-xl leading-none cursor-pointer"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleConfirmCancelEvent}
              className="p-5 space-y-4 text-xs"
            >
              {cancelModalError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-rose-700">
                  {cancelModalError}
                </div>
              )}

              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 space-y-1.5 text-rose-900">
                <p className="font-bold">
                  Tindakan ini akan membatalkan event secara permanen:
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-rose-800">
                  <li>
                    Status event menjadi <strong>Cancelled</strong> dan
                    penjualan tiket langsung ditutup.
                  </li>
                  <li>
                    Total <strong>{metrics.totalSold.toLocaleString("id-ID")}</strong>{" "}
                    tiket terjual ({formatRupiah(metrics.grossSales)} estimasi
                    penjualan tiket) akan dibatalkan sehingga QR tidak dapat
                    dipakai check-in.
                  </li>
                  <li>
                    Seluruh order berstatus <strong>Paid</strong> otomatis dibuatkan
                    catatan refund penuh beserta rincian tiketnya.
                  </li>
                </ul>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Alasan Pembatalan Event <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Jelaskan alasan pembatalan (ditampilkan ke pembeli di halaman Transaksi & Tiket)..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg outline-none focus:border-rose-500"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoProcessMidtrans}
                  onChange={(e) => setAutoProcessMidtrans(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#1D63E8]"
                />
                <span className="text-[11px] text-slate-700 leading-relaxed">
                  Langsung ajukan refund Midtrans Core API untuk order online
                  setelah event dibatalkan. Order offline (cash/transfer) dan
                  Midtrans yang gagal tetap dapat diselesaikan melalui tab{" "}
                  <strong>Refunds</strong>.
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsCancelModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  disabled={cancellingEvent}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold transition cursor-pointer disabled:opacity-50"
                >
                  {cancellingEvent
                    ? "Membatalkan Event..."
                    : "Konfirmasi Cancel & Refund"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
