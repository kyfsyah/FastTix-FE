"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/app/components/common/Navbar";
import Footer from "@/app/components/common/Footer";
import TicketCategoryList, { TicketCategory } from "./TicketCategoryList";
import VenueMap from "./VenueMap";
import VenueLayoutSection from "./VenueLayoutSection";
import CheckoutModal from "./CheckoutModal";
import { authService, User } from "@/lib/auth";
import { eventService, BackendEvent } from "@/lib/event";
import {
  EventTicket,
  eventTicketService,
  formatStartingPrice,
} from "@/lib/eventTicket";
import { getCustomerSelectableTickets } from "@/lib/ticketDisplay";

interface EventDetailProps {
  eventId: string;
}

function formatEventTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function EventDetail({ eventId }: EventDetailProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"deskripsi" | "syarat">(
    "deskripsi"
  );
  const [backendEvent, setBackendEvent] = useState<BackendEvent | null>(null);
  const [eventTickets, setEventTickets] = useState<EventTicket[]>([]);
  const [loadingEvent, setLoadingEvent] = useState(true);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [restoredQuantities, setRestoredQuantities] = useState<{
    [key: number]: number;
  }>({});
  const [ticketListKey, setTicketListKey] = useState(0);
  const [checkoutItems, setCheckoutItems] = useState<
    Array<{ ticket: TicketCategory; quantity: number }> | null
  >(null);

  useEffect(() => {
    let isMounted = true;

    const fetchDetail = async () => {
      // Wait a microtask so cache hydration does not synchronously trigger setState in useEffect
      const [cachedEvent, cachedTickets, loggedIn, cachedUser] =
        await Promise.all([
          Promise.resolve(eventService.getCachedById(eventId)),
          Promise.resolve(eventTicketService.getCachedByEventId(eventId)),
          Promise.resolve(authService.isAuthenticated()),
          Promise.resolve(authService.getUser()),
        ]);

      if (!isMounted) return;

      setIsAuthenticated(loggedIn);
      setCurrentUser(cachedUser);

      if (loggedIn && typeof window !== "undefined") {
        try {
          const storageKey = `fasttix_pending_checkout_${eventId}`;
          const rawSaved = sessionStorage.getItem(storageKey);
          if (rawSaved) {
            const parsed = JSON.parse(rawSaved) as { [key: number]: number };
            if (parsed && typeof parsed === "object") {
              setRestoredQuantities(parsed);
              setTicketListKey((k) => k + 1);
            }
            sessionStorage.removeItem(storageKey);
          }
        } catch {
          // Ignore invalid saved ticket selection
        }
      }

      if (cachedEvent) {
        setBackendEvent(cachedEvent);
        setLoadingEvent(false);
      } else {
        setBackendEvent(null);
        setLoadingEvent(true);
      }

      if (cachedTickets) {
        setEventTickets(cachedTickets);
        setLoadingTickets(false);
      } else {
        setEventTickets([]);
        setLoadingTickets(true);
      }

      if (loggedIn) {
        authService
          .getProfile()
          .then((res) => {
            if (isMounted && res?.user) {
              setCurrentUser(res.user);
            }
          })
          .catch(() => {});
      }

      const eventPromise = (async () => {
        try {
          const eventData = await eventService.getById(eventId);
          if (isMounted && eventData) {
            setBackendEvent(eventData);
          }
        } catch (err) {
          console.warn("Failed to load event detail:", err);
        } finally {
          if (isMounted) {
            setLoadingEvent(false);
          }
        }
      })();

      const ticketsPromise = (async () => {
        try {
          const ticketList = await eventTicketService.getByEventId(eventId);
          if (isMounted) {
            setEventTickets(ticketList);
          }
        } catch (err) {
          console.warn("Failed to load event tickets:", err);
        } finally {
          if (isMounted) {
            setLoadingTickets(false);
          }
        }
      })();

      await Promise.all([eventPromise, ticketsPromise]);
    };

    fetchDetail();
    return () => {
      isMounted = false;
    };
  }, [eventId]);

  const mappedTickets: TicketCategory[] = useMemo(() => {
    return getCustomerSelectableTickets(eventTickets).map(
      ({ ticket, displayName, description, venueAreaName, venueAreaType }) => {
        const remaining = Math.max(0, ticket.kuota - ticket.terjual);
        return {
          id: ticket.id,
          name: displayName,
          price: ticket.harga,
          description,
          available: remaining > 0,
          quota: ticket.kuota,
          sold: ticket.terjual,
          remainingQuota: remaining,
          venueAreaName,
          venueAreaType,
          maxPerOrder: 5,
        };
      }
    );
  }, [eventTickets]);

  const lowestPrice = useMemo(() => {
    if (mappedTickets.length === 0) return null;
    return mappedTickets.reduce(
      (min, t) => (t.price < min ? t.price : min),
      mappedTickets[0].price
    );
  }, [mappedTickets]);

  const handleRequireLogin = (quantities: { [key: number]: number }) => {
    if (typeof window !== "undefined") {
      const hasAny = Object.values(quantities).some((qty) => qty > 0);
      if (hasAny) {
        try {
          sessionStorage.setItem(
            `fasttix_pending_checkout_${eventId}`,
            JSON.stringify(quantities)
          );
        } catch {
          // Ignore storage quota errors
        }
      }
    }
    const redirectTarget = `/events/${eventId}`;
    router.push(
      `/login?redirect=${encodeURIComponent(
        redirectTarget
      )}&reason=auth_required`
    );
  };

  const handleCheckout = (quantities: { [key: number]: number }) => {
    if (!authService.isAuthenticated()) {
      handleRequireLogin(quantities);
      return;
    }

    const items = mappedTickets
      .map((ticket) => ({
        ticket,
        quantity: quantities[ticket.id] || 0,
      }))
      .filter((item) => item.quantity > 0);

    if (items.length === 0) return;
    setCheckoutItems(items);
  };

  const handleOrderCreated = async (createdOrder: { id: number }) => {
    eventTicketService.clearCache(eventId);
    setRestoredQuantities({});
    setTicketListKey((k) => k + 1);
    try {
      const updatedTickets = await eventTicketService.getByEventId(eventId, {
        forceRefresh: true,
      });
      setEventTickets(updatedTickets);
    } catch {
      // Ignore refresh errors; redirect directly to payment
    }
    setCheckoutItems(null);
    router.push(`/orders/${createdOrder.id}/pay?autostart=1`);
  };

  if (loadingEvent) {
    return (
      <div className="min-h-screen bg-[#FDFDFD] flex flex-col justify-between text-slate-800">
        <Navbar />
        <main className="max-w-[1240px] w-full mx-auto px-4 sm:px-6 py-8 flex-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 xl:col-span-8 space-y-5">
              <div className="h-6 w-28 rounded-full bg-slate-100 animate-pulse" />
              <div className="h-10 w-3/4 rounded-lg bg-slate-100 animate-pulse" />
              <div className="h-64 rounded-2xl bg-slate-100 animate-pulse" />
            </div>
            <div className="lg:col-span-5 xl:col-span-4">
              <div className="h-96 rounded-2xl bg-slate-100 animate-pulse" />
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!backendEvent) {
    return (
      <div className="min-h-screen bg-[#FDFDFD] flex flex-col justify-between text-slate-800">
        <Navbar />
        <main className="max-w-[1240px] w-full mx-auto px-4 sm:px-6 py-16 flex-1 flex items-center justify-center">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4 shadow-xs">
            <h1 className="text-xl font-bold text-slate-900">
              Acara Tidak Ditemukan
            </h1>
            <p className="text-sm text-slate-500">
              Acara yang kamu cari tidak tersedia atau sudah dihapus.
            </p>
            <Link
              href="/explore"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#1D63E8] hover:bg-[#1650c4] text-white text-sm font-semibold transition"
            >
              Jelajahi Acara Lainnya
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const title = backendEvent.nama_konser;
  const categoryName = backendEvent.category?.nama_kategori || "Event";
  const organizerName =
    backendEvent.organizer?.nama_organizer || "FastTix Partner";

  const formattedDate = backendEvent.tanggal_mulai
    ? new Date(backendEvent.tanggal_mulai).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "-";

  const startTimeStr = formatEventTime(backendEvent.tanggal_mulai);
  const endTimeStr = formatEventTime(backendEvent.tanggal_selesai);
  const timeRange = startTimeStr
    ? endTimeStr
      ? `${startTimeStr} - ${endTimeStr} WIB`
      : `${startTimeStr} WIB`
    : "-";

  const venueName = backendEvent.venue?.nama || "Lokasi akan diumumkan";
  const venueLocation = backendEvent.venue
    ? [
        backendEvent.venue.nama,
        backendEvent.venue.alamat,
        backendEvent.venue.kota,
        backendEvent.venue.provinsi,
      ]
        .filter(Boolean)
        .join(", ")
    : "Lokasi akan diumumkan lebih lanjut";

  const priceFormatted = formatStartingPrice(
    loadingTickets && eventTickets.length === 0 ? undefined : lowestPrice
  );

  const performerNames = (backendEvent.performers || [])
    .map((p) => p.singer?.nama_penyanyi || p.band?.nama_band)
    .filter((name): name is string => Boolean(name));

  return (
    <div className="min-h-screen bg-[#FDFDFD] flex flex-col justify-between text-slate-800">
      <Navbar />

      <main className="max-w-[1240px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 flex-1">
        {/* Breadcrumb Navigation */}
        <nav className="flex items-center gap-2 text-xs text-slate-400 mb-6 font-medium">
          <Link href="/" className="hover:text-slate-600 transition">
            Beranda
          </Link>
          <span>/</span>
          <Link href="/explore" className="hover:text-slate-600 transition">
            Jelajah
          </Link>
          <span>/</span>
          <span className="text-slate-700 font-semibold truncate max-w-[240px]">
            {title}
          </span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ================= LEFT COLUMN ================= */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-50 text-[#1D63E8] border border-blue-100 text-xs font-semibold">
                <svg
                  className="w-3.5 h-3.5 text-[#1D63E8]"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M19.44 3.11a1.5 1.5 0 0 0-2.12 0l-4.6 4.6-1.88-.47a2 2 0 0 0-1.9.53l-1.5 1.5a1 1 0 0 0 0 1.41l.7.71-2.83 2.83a3.5 3.5 0 1 0 3.54 3.54l2.83-2.83.71.7a1 1 0 0 0 1.41 0l1.5-1.5a2 2 0 0 0 .53-1.9l-.47-1.88 4.6-4.6a1.5 1.5 0 0 0 0-2.12l-.52-.52ZM8.5 17.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
                </svg>
                {categoryName}
              </span>

              <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 mt-3 tracking-tight leading-tight">
                {title}
              </h1>
            </div>

            {/* Organizer */}
            <div>
              <h2 className="text-xs text-slate-400 font-semibold tracking-wider uppercase mb-2">
                Penyelenggara
              </h2>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#1D63E8] text-white flex items-center justify-center font-black text-xs shadow-xs shrink-0">
                  {organizerName.charAt(0).toUpperCase()}
                </div>
                <span className="text-sm font-bold text-slate-900">
                  {organizerName}
                </span>
              </div>
            </div>

            {/* Performers Lineup */}
            {performerNames.length > 0 && (
              <div>
                <h2 className="text-xs text-slate-400 font-semibold tracking-wider uppercase mb-2">
                  Pengisi Acara
                </h2>
                <div className="flex items-center gap-2 flex-wrap">
                  {performerNames.map((name) => (
                    <span
                      key={name}
                      className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Tab Navigation */}
            <div className="border-b border-slate-200 mt-8">
              <div className="flex items-center gap-8 text-sm font-bold">
                <button
                  type="button"
                  onClick={() => setActiveTab("deskripsi")}
                  className={`pb-3 border-b-2 transition cursor-pointer ${
                    activeTab === "deskripsi"
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
                >
                  Deskripsi
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("syarat")}
                  className={`pb-3 border-b-2 transition cursor-pointer ${
                    activeTab === "syarat"
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
                >
                  Syarat &amp; Ketentuan
                </button>
              </div>
            </div>

            {/* Deskripsi Section */}
            <section
              className={
                activeTab === "deskripsi" ? "block" : "hidden sm:block"
              }
            >
              <h3 className="text-base font-bold text-slate-900 mb-3">
                Deskripsi
              </h3>
              <div className="text-[13px] leading-relaxed text-slate-600 space-y-4 whitespace-pre-line">
                {backendEvent.deskripsi ? (
                  <p>{backendEvent.deskripsi}</p>
                ) : (
                  <p className="text-slate-400 italic">
                    Belum ada deskripsi untuk acara ini.
                  </p>
                )}
              </div>
            </section>

            {/* Syarat & Ketentuan Section */}
            <section
              className={
                activeTab === "syarat" ? "block pt-2" : "hidden sm:block pt-4"
              }
            >
              <h3 className="text-base font-bold text-slate-900 mb-3">
                Syarat &amp; Ketentuan
              </h3>

              <ol className="list-decimal pl-4 text-[12px] leading-relaxed text-slate-600 space-y-2.5 text-justify marker:text-slate-500 marker:font-semibold">
                <li>
                  Entry Pass yang valid adalah yang dibeli melalui official
                  website.
                </li>
                <li>Satu Entry Pass berlaku untuk satu orang.</li>
                <li>
                  Panitia dan Promotor tidak bertanggung jawab atas pembelian
                  tiket acara melalui mitra tidak resmi {title}.
                </li>
                <li>
                  Tiket yang hilang/dicuri tidak akan diganti atau diterbitkan
                  ulang.
                </li>
                <li>
                  Harap membawa kartu ID asli dan e-Ticket saat melakukan
                  penukaran tiket di lokasi acara.
                </li>
                <li>
                  Dilarang membawa makanan/minuman dari luar, senjata
                  tajam/api, serta benda berbahaya ke dalam area {title}.
                </li>
              </ol>

              <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] font-bold text-slate-800 leading-relaxed uppercase">
                <p>
                  Dengan membeli tiket, pengunjung dianggap telah membaca dan
                  menyetujui seluruh syarat &amp; ketentuan penyelenggara acara.
                </p>
              </div>
            </section>

            {/* Venue Map Component */}
            {backendEvent.venue && (
              <div className="pt-4">
                <VenueMap
                  venueName={backendEvent.venue.nama}
                  address={backendEvent.venue.alamat || ""}
                  city={backendEvent.venue.kota || ""}
                  province={backendEvent.venue.provinsi || ""}
                />
              </div>
            )}

            {/* Ticket Category Selection Box */}
            <div id="pilihan-tiket" className="pt-4 space-y-5">
              {(backendEvent.venue || mappedTickets.length > 0) && (
                <VenueLayoutSection
                  venueName={backendEvent.venue?.nama}
                  layoutImageUrl={backendEvent.venue?.layout_image_url}
                  areas={mappedTickets}
                />
              )}
              <TicketCategoryList
                key={ticketListKey}
                categories={mappedTickets}
                loading={loadingTickets}
                salesOpen={Boolean(backendEvent.penjualan_dibuka)}
                eventName={title}
                isAuthenticated={isAuthenticated}
                initialQuantities={restoredQuantities}
                onRequireLogin={handleRequireLogin}
                onCheckout={handleCheckout}
              />
            </div>
          </div>

          {/* ================= RIGHT COLUMN ================= */}
          <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.06)] overflow-hidden">
              {backendEvent.foto ? (
                <div className="w-full aspect-[16/10] bg-slate-900 relative overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={backendEvent.foto}
                    alt={title}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-full aspect-[16/10] bg-[#111111] relative overflow-hidden flex flex-col justify-between p-5 text-white">
                  <div
                    className="absolute inset-0 opacity-80"
                    style={{
                      background:
                        "radial-gradient(circle at 80% 20%, #1D63E8 0%, #152D9C 45%, #0F172A 90%)",
                    }}
                  />

                  <div className="relative z-10 flex items-start justify-between">
                    <div className="bg-black/50 backdrop-blur-xs border border-white/20 px-3 py-1.5 rounded-lg text-left">
                      <span className="text-[16px] font-black tracking-wider block uppercase text-amber-300">
                        {title}
                      </span>
                      <span className="text-[10px] text-white/80 uppercase font-semibold">
                        Live Event
                      </span>
                    </div>
                  </div>

                  <div className="relative z-10 text-right space-y-0.5 mt-8">
                    <p className="text-xs font-bold tracking-tight text-white/90">
                      {formattedDate}
                    </p>
                    <p className="text-[11px] text-white/70 truncate">
                      {venueName}
                    </p>
                    <p className="text-[10px] font-semibold text-amber-400">
                      Official Ticket via FastTix
                    </p>
                  </div>
                </div>
              )}

              {/* Detail Acara Section */}
              <div className="p-5 space-y-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">
                  Detail Acara
                </h3>

                <div className="space-y-3 text-xs text-slate-600">
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#1D63E8] flex items-center justify-center shrink-0">
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <rect
                          x="3"
                          y="4"
                          width="18"
                          height="18"
                          rx="2"
                          ry="2"
                        />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">
                        {formattedDate}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Pukul {timeRange}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#1D63E8] flex items-center justify-center shrink-0">
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">
                        {timeRange}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {backendEvent.penjualan_dibuka
                          ? "Penjualan Tiket Dibuka"
                          : "Penjualan Tiket Ditutup"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#1D63E8] flex items-center justify-center shrink-0">
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                      </svg>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800 leading-snug">
                        {venueLocation}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Price and CTA */}
              <div className="p-5 bg-slate-50/70 flex items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] text-slate-500 font-medium block">
                    Harga mulai dari
                  </span>
                  <span className="text-lg font-black text-slate-900 tracking-tight">
                    {priceFormatted}
                  </span>
                </div>

                <a
                  href="#pilihan-tiket"
                  className="px-6 py-2.5 rounded-xl bg-[#1D63E8] hover:bg-[#1650c4] text-white font-bold text-xs shadow-md hover:shadow-lg transition cursor-pointer flex items-center gap-1.5"
                >
                  <span>Beli Sekarang</span>
                  <svg
                    className="w-3.5 h-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </a>
              </div>
            </div>

            {/* Security Guarantee Box */}
            <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-100 flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-blue-100 text-[#1D63E8] flex items-center justify-center shrink-0">
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                </svg>
              </div>
              <div className="text-xs">
                <p className="font-bold text-slate-800">
                  Garansi 100% Tiket Resmi
                </p>
                <p className="text-[11px] text-slate-500">
                  Tiket langsung terbit &amp; terverifikasi dengan QR Code unik.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />

      {checkoutItems && (
        <CheckoutModal
          eventName={title}
          user={currentUser}
          selectedItems={checkoutItems}
          onClose={() => setCheckoutItems(null)}
          onOrderCreated={handleOrderCreated}
        />
      )}
    </div>
  );
}
