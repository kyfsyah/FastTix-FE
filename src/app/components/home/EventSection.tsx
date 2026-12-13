"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { categoryService, EventCategory } from "@/lib/category";
import { BackendEvent, eventService } from "@/lib/event";
import {
  eventTicketService,
  formatStartingPrice,
} from "@/lib/eventTicket";

interface HomeEventItem {
  id: number;
  title: string;
  date: string;
  price: string;
  organizer: string;
  avatarBg: string;
  avatarText: string;
  image?: string;
}

interface HomeCategoryItem {
  id: number;
  name: string;
  icon: React.ReactNode;
}

function getCategoryIcon(name: string): React.ReactNode {
  const lower = name.toLowerCase();

  if (lower.includes("solo") || lower.includes("singer")) {
    return (
      <svg className="w-6 h-6 text-[#1E52E8]" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 14a3.5 3.5 0 0 0 3.5-3.5V6a3.5 3.5 0 1 0-7 0v4.5A3.5 3.5 0 0 0 12 14Zm5.5-3.5a1 1 0 0 0-2 0 3.5 3.5 0 0 1-7 0 1 1 0 0 0-2 0 5.5 5.5 0 0 0 4.5 5.41V19H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-3.09a5.5 5.5 0 0 0 4.5-5.41Z" />
      </svg>
    );
  }
  if (lower.includes("band")) {
    return (
      <svg className="w-6 h-6 text-[#1E52E8]" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z" />
      </svg>
    );
  }
  if (lower.includes("fan") || lower.includes("meet")) {
    return (
      <svg className="w-6 h-6 text-[#1E52E8]" viewBox="0 0 24 24" fill="currentColor">
        <path d="M16 11a3 3 0 1 0-3-3 3 3 0 0 0 3 3Zm-8 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3Zm0 2c-2.67 0-8 1.34-8 4v2h10v-2c0-1.5.62-2.77 1.61-3.71A11.4 11.4 0 0 0 8 13Zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2c0-2.66-5.33-4-7-4Z" />
      </svg>
    );
  }
  if (lower.includes("showcase") || lower.includes("festival")) {
    return (
      <svg className="w-6 h-6 text-[#1E52E8]" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2l2.4 7.4H22l-6.15 4.47 2.35 7.43L12 16.83l-6.2 4.47 2.35-7.43L2 9.4h7.6L12 2Z" />
      </svg>
    );
  }
  if (lower.includes("exhibition") || lower.includes("pameran")) {
    return (
      <svg className="w-6 h-6 text-[#1E52E8]" viewBox="0 0 24 24" fill="currentColor">
        <path d="M4 3h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm2 2v7h12V5H6Zm-1 11h2v3h3v2H3v-2h2v-3Zm12 0h2v3h2v2h-7v-2h3v-3Zm-9 1a4 4 0 0 0 8 0h-2a2 2 0 0 1-4 0H8Z" />
      </svg>
    );
  }
  if (lower.includes("theater") || lower.includes("teater")) {
    return (
      <svg className="w-6 h-6 text-[#1E52E8]" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8Zm-3-9c.55 0 1-.45 1-1s-.45-1-1-1-1 .45-1 1 .45 1 1 1Zm6 0c.55 0 1-.45 1-1s-.45-1-1-1-1 .45-1 1 .45 1 1 1Zm-3 4.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5Z" />
      </svg>
    );
  }
  if (lower.includes("sport") || lower.includes("olahraga")) {
    return (
      <svg className="w-6 h-6 text-[#1E52E8]" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm0 18c-4.41 0-8-3.59-8-8 0-.55.06-1.09.17-1.61L8 14.23V16c0 1.1.9 2 2 2v1.93c.64.05 1.31.07 2 .07Zm6.9-2.54c-.26-.81-1-1.46-1.9-1.46h-1v-3c0-.55-.45-1-1-1h-6v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.46Z" />
      </svg>
    );
  }
  if (lower.includes("workshop")) {
    return (
      <svg className="w-6 h-6 text-[#1E52E8]" viewBox="0 0 24 24" fill="currentColor">
        <path d="M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z" />
      </svg>
    );
  }
  if (lower.includes("seminar") || lower.includes("talkshow")) {
    return (
      <svg className="w-6 h-6 text-[#1E52E8]" viewBox="0 0 24 24" fill="currentColor">
        <path d="M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82zM12 3L1 9l11 6 9-4.91V17h2V9L12 3z" />
      </svg>
    );
  }
  if (lower.includes("competition") || lower.includes("kompetisi")) {
    return (
      <svg className="w-6 h-6 text-[#1E52E8]" viewBox="0 0 24 24" fill="currentColor">
        <path d="M6 2h12v2h3a1 1 0 0 1 1 1v3a4 4 0 0 1-4 4h-.3A6 6 0 0 1 13 15.9V19h4v2H7v-2h4v-3.1A6 6 0 0 1 6.3 12H6a4 4 0 0 1-4-4V5a1 1 0 0 1 1-1h3V2Zm0 4H4v2a2 2 0 0 0 2 2V6Zm12 4a2 2 0 0 0 2-2V6h-2v4Z" />
      </svg>
    );
  }

  return (
    <svg className="w-6 h-6 text-[#1E52E8]" viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.44 3.11a1.5 1.5 0 0 0-2.12 0l-4.6 4.6-1.88-.47a2 2 0 0 0-1.9.53l-1.5 1.5a1 1 0 0 0 0 1.41l.7.71-2.83 2.83a3.5 3.5 0 1 0 3.54 3.54l2.83-2.83.71.7a1 1 0 0 0 1.41 0l1.5-1.5a2 2 0 0 0 .53-1.9l-.47-1.88 4.6-4.6a1.5 1.5 0 0 0 0-2.12l-.52-.52ZM8.5 17.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
    </svg>
  );
}

function mapBackendEventsForHome(
  beEvents: BackendEvent[],
  priceMap: Record<number, number | null>
): HomeEventItem[] {
  return beEvents.map((item) => {
    const dateObj = new Date(item.tanggal_mulai);
    const formattedDate = !isNaN(dateObj.getTime())
      ? dateObj.toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : item.tanggal_mulai;

    const hasPriceEntry = Object.prototype.hasOwnProperty.call(
      priceMap,
      item.id
    );
    const startingPrice = hasPriceEntry ? priceMap[item.id] : undefined;

    return {
      id: item.id,
      title: item.nama_konser,
      date: formattedDate,
      price: formatStartingPrice(startingPrice),
      organizer:
        item.organizer?.nama_organizer ||
        item.venue?.nama ||
        "Official FastTix Partner",
      avatarBg: "bg-blue-900 text-white",
      avatarText: (item.nama_konser || "FT").substring(0, 2).toUpperCase(),
      image: item.foto,
    };
  });
}

export default function EventSection() {
  const [rekomendasiOffset, setRekomendasiOffset] = useState(0);
  const [visibleCards, setVisibleCards] = useState(4);
  const [rawEvents, setRawEvents] = useState<BackendEvent[]>([]);
  const [priceMap, setPriceMap] = useState<Record<number, number | null>>({});
  const [categories, setCategories] = useState<HomeCategoryItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const lastEventSigRef = useRef<string | null>(null);
  const lastCategorySigRef = useRef<string | null>(null);

  const events = useMemo(
    () => mapBackendEventsForHome(rawEvents, priceMap),
    [rawEvents, priceMap]
  );

  // Progressive scroll-based rendering for Upcoming Events (4 cards per scroll batch)
  const UPCOMING_BATCH = 4;
  const [upcomingVisibleCount, setUpcomingVisibleCount] = useState(UPCOMING_BATCH);
  const upcomingSentinelRef = useRef<HTMLDivElement>(null);

  const hasMoreUpcoming = upcomingVisibleCount < events.length;

  useEffect(() => {
    if (!hasMoreUpcoming) return;
    const sentinel = upcomingSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setUpcomingVisibleCount((prev) =>
            Math.min(prev + UPCOMING_BATCH, events.length)
          );
        }
      },
      { rootMargin: "160px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreUpcoming, upcomingVisibleCount, events.length]);

  // Sync visible card count with responsive breakpoints (1 mobile, 2 sm, 4 md+)
  useEffect(() => {
    const updateVisibleCards = () => {
      if (window.innerWidth < 640) {
        setVisibleCards(1);
      } else if (window.innerWidth < 768) {
        setVisibleCards(2);
      } else {
        setVisibleCards(4);
      }
    };

    updateVisibleCards();
    window.addEventListener("resize", updateVisibleCards);
    return () => window.removeEventListener("resize", updateVisibleCards);
  }, []);

  // SWR sync: hydrate from cache immediately, fetch real events & categories in parallel,
  // and only update state when backend data actually changed.
  useEffect(() => {
    let isMounted = true;

    const applyEventsIfChanged = (beEvents: BackendEvent[]) => {
      if (!isMounted) return;
      const sig = eventService.getSignature(beEvents);
      if (sig === lastEventSigRef.current) return;
      lastEventSigRef.current = sig;
      setRawEvents(beEvents);
    };

    const syncPrices = async (beEvents: BackendEvent[]) => {
      if (beEvents.length === 0) return;
      const prices = await eventTicketService.getStartingPricesMap(
        beEvents.map((e) => e.id)
      );
      if (isMounted) {
        setPriceMap((prev) => ({ ...prev, ...prices }));
      }
    };

    const applyCategoriesIfChanged = (beCats: EventCategory[]) => {
      if (!isMounted) return;
      const sig = categoryService.getSignature(beCats);
      if (sig === lastCategorySigRef.current) return;
      lastCategorySigRef.current = sig;
      setCategories(
        beCats.map((c) => ({
          id: c.id,
          name: c.nama_kategori,
          icon: getCategoryIcon(c.nama_kategori),
        }))
      );
    };

    const syncHomeData = async () => {
      try {
        const cachedEvents = await Promise.resolve(eventService.getCached());
        if (cachedEvents !== null && isMounted) {
          applyEventsIfChanged(cachedEvents);
          setLoadingEvents(false);
        }
        const cachedCats = await Promise.resolve(categoryService.getCached());
        if (cachedCats !== null && isMounted) {
          applyCategoriesIfChanged(cachedCats);
        }

        const [beEvents, beCats] = await Promise.all([
          eventService.getAll(),
          categoryService.getAll(),
        ]);

        applyEventsIfChanged(beEvents);
        applyCategoriesIfChanged(beCats);
        await syncPrices(beEvents);
      } catch (err) {
        console.warn("Backend events fetch failed on Home:", err);
      } finally {
        if (isMounted) {
          setLoadingEvents(false);
        }
      }
    };

    syncHomeData();
    return () => {
      isMounted = false;
    };
  }, []);

  const maxOffset = Math.max(0, events.length - visibleCards);
  const clampedOffset = Math.min(rekomendasiOffset, maxOffset);
  const showCarouselControls = events.length > visibleCards;

  const nextRekomendasi = () => {
    setRekomendasiOffset((prev) => (prev + 1 > maxOffset ? 0 : prev + 1));
  };

  const prevRekomendasi = () => {
    setRekomendasiOffset((prev) => (prev - 1 < 0 ? maxOffset : prev - 1));
  };

  return (
    <>
      {/* RECOMMENDED EVENTS SECTION */}
      <section className="w-full max-w-[1240px] mx-auto px-4 pt-6 pb-4">
        <h2 className="text-[16px] font-bold text-slate-900 mb-4">
          Recommended Events
        </h2>

        {loadingEvents ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl p-2.5 border border-slate-100 shadow-xs animate-pulse h-[260px]"
              >
                <div className="w-full aspect-[2.1/1] rounded-xl bg-slate-200 mb-3" />
                <div className="h-4 bg-slate-200 rounded w-3/4 mb-2" />
                <div className="h-3 bg-slate-100 rounded w-1/2 mb-3" />
                <div className="h-4 bg-slate-200 rounded w-1/3" />
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/70 py-10 px-4 text-center text-sm text-slate-500">
            No events available yet.
          </div>
        ) : (
          <div className="relative">
            {/* Smooth Sliding Event Carousel Viewport */}
            <div
              className="overflow-hidden -mx-2 py-2"
              style={{ contain: "layout paint" }}
            >
              <div
                className="flex transition-transform duration-300 ease-out will-change-transform"
                style={{
                  transform: `translate3d(-${clampedOffset * (100 / visibleCards)}%, 0, 0)`,
                  backfaceVisibility: "hidden",
                }}
              >
                {events.map((evt) => (
                  <div
                    key={evt.id}
                    className="w-full sm:w-1/2 md:w-1/4 shrink-0 px-2"
                  >
                    <Link
                      href={`/events/${evt.id}`}
                      className="h-full bg-white rounded-2xl p-2.5 border border-slate-200/70 shadow-[0_2px_12px_rgba(0,0,0,0.04)] hover:shadow-md transition-shadow duration-200 flex flex-col justify-between group cursor-pointer"
                    >
                      <div>
                        {/* Event Image Box */}
                        <div className="w-full aspect-[2.1/1] rounded-xl bg-slate-100 border border-slate-200/60 overflow-hidden flex flex-col items-center justify-center text-slate-300 mb-3 group-hover:bg-slate-100/80 transition relative">
                          {evt.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={evt.image}
                              alt={evt.title}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <svg className="w-6 h-6 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                              <circle cx="8.5" cy="8.5" r="1.5" />
                              <polyline points="21 15 16 10 5 21" />
                            </svg>
                          )}
                        </div>

                        <div className="px-1">
                          <h3 className="text-[13px] font-bold text-slate-900 truncate" title={evt.title}>
                            {evt.title}
                          </h3>

                          <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
                            <svg className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                              <line x1="16" y1="2" x2="16" y2="6" />
                              <line x1="8" y1="2" x2="8" y2="6" />
                              <line x1="3" y1="10" x2="21" y2="10" />
                            </svg>
                            <span>{evt.date}</span>
                          </div>

                          <p className="mt-2 text-[14px] font-extrabold text-slate-900">
                            {evt.price}
                          </p>
                        </div>
                      </div>

                      {/* Dashed Divider + Organizer Footer */}
                      <div className="px-1">
                        <div className="border-t border-dashed border-slate-200 my-2.5" />
                        <div className="flex items-center gap-2 pb-0.5">
                          <div
                            className={`w-6 h-6 rounded-full ${evt.avatarBg} text-white flex items-center justify-center text-[9px] font-bold shrink-0`}
                          >
                            {evt.avatarText}
                          </div>
                          <span className="text-[11px] font-medium text-slate-500 truncate">
                            {evt.organizer}
                          </span>
                        </div>
                      </div>
                    </Link>
                  </div>
                ))}
              </div>
            </div>

            {showCarouselControls && (
              <>
                <button
                  type="button"
                  onClick={prevRekomendasi}
                  className="absolute -left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white shadow-md border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50 hover:scale-105 active:scale-95 transition cursor-pointer z-10"
                  aria-label="Previous event"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={nextRekomendasi}
                  className="absolute -right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white shadow-md border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50 hover:scale-105 active:scale-95 transition cursor-pointer z-10"
                  aria-label="Next event"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </>
            )}
          </div>
        )}
      </section>

      {/* CATEGORIES SECTION */}
      {categories.length > 0 && (
        <section className="w-full max-w-[1240px] mx-auto px-4 py-8">
          <h2 className="text-[16px] font-bold text-slate-900 mb-6">
            Explore by Category
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/explore?category=${encodeURIComponent(cat.name)}`}
                className="flex flex-col items-center justify-center gap-2 group cursor-pointer"
              >
                <div className="w-[60px] h-[60px] rounded-2xl bg-[#EBF2FF] group-hover:bg-[#DBE8FF] flex items-center justify-center transition shadow-2xs">
                  {cat.icon}
                </div>
                <span className="text-[12px] font-semibold text-slate-700 group-hover:text-blue-600 transition text-center">
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* UPCOMING EVENTS SECTION */}
      <section className="w-full max-w-[1240px] mx-auto px-4 pt-2 pb-14">
        <h2 className="text-[16px] font-bold text-slate-900 mb-4">
          Upcoming Events
        </h2>

        {loadingEvents ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl p-2.5 border border-slate-100 shadow-xs animate-pulse h-[260px]"
              >
                <div className="w-full aspect-[2.1/1] rounded-xl bg-slate-200 mb-3" />
                <div className="h-4 bg-slate-200 rounded w-3/4 mb-2" />
                <div className="h-3 bg-slate-100 rounded w-1/2 mb-3" />
                <div className="h-4 bg-slate-200 rounded w-1/3" />
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/70 py-10 px-4 text-center text-sm text-slate-500">
            No upcoming events available yet.
          </div>
        ) : (
          <>
            {/* Progressive Scroll Event Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {events.slice(0, upcomingVisibleCount).map((evt) => (
                <Link
                  key={evt.id}
                  href={`/events/${evt.id}`}
                  className="bg-white rounded-2xl p-2.5 border border-slate-200/70 shadow-[0_2px_12px_rgba(0,0,0,0.04)] hover:shadow-md transition-shadow duration-200 flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    {/* Event Image Box */}
                    <div className="w-full aspect-[2.1/1] rounded-xl bg-slate-100 border border-slate-200/60 overflow-hidden flex flex-col items-center justify-center text-slate-300 mb-3 group-hover:bg-slate-100/80 transition relative">
                      {evt.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={evt.image}
                          alt={evt.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <svg className="w-6 h-6 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                          <circle cx="8.5" cy="8.5" r="1.5" />
                          <polyline points="21 15 16 10 5 21" />
                        </svg>
                      )}
                    </div>

                    <div className="px-1">
                      <h3 className="text-[13px] font-bold text-slate-900 truncate" title={evt.title}>
                        {evt.title}
                      </h3>

                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
                        <svg className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                          <line x1="16" y1="2" x2="16" y2="6" />
                          <line x1="8" y1="2" x2="8" y2="6" />
                          <line x1="3" y1="10" x2="21" y2="10" />
                        </svg>
                        <span>{evt.date}</span>
                      </div>

                      <p className="mt-2 text-[14px] font-extrabold text-slate-900">
                        {evt.price}
                      </p>
                    </div>
                  </div>

                  {/* Dashed Divider + Organizer Footer */}
                  <div className="px-1">
                    <div className="border-t border-dashed border-slate-200 my-2.5" />
                    <div className="flex items-center gap-2 pb-0.5">
                      <div
                        className={`w-6 h-6 rounded-full ${evt.avatarBg} flex items-center justify-center text-[9px] font-bold shrink-0`}
                      >
                        {evt.avatarText}
                      </div>
                      <span className="text-[11px] font-medium text-slate-500 truncate">
                        {evt.organizer}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* Invisible scroll sentinel for IntersectionObserver */}
            {hasMoreUpcoming && (
              <div
                ref={upcomingSentinelRef}
                className="w-full h-8 mt-2"
                aria-hidden="true"
              />
            )}
          </>
        )}

        {/* "View More" Pill Button */}
        <div className="flex justify-center mt-8">
          <Link href="/explore">
            <button
              type="button"
              className="px-5 py-2 rounded-full bg-[#EBF2FF] hover:bg-[#DBE8FF] text-[#1E52E8] text-[11.5px] font-semibold transition cursor-pointer"
            >
              View More
            </button>
          </Link>
        </div>
      </section>
    </>
  );
}
