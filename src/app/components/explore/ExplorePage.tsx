"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import ExploreFilter, { FilterState } from "./ExploreFilter";
import { categoryService, EventCategory } from "@/lib/category";
import { BackendEvent, eventService } from "@/lib/event";
import {
  eventTicketService,
  formatStartingPrice,
} from "@/lib/eventTicket";

interface EventItem {
  id: number;
  title: string;
  date: string;
  price: string;
  priceNumber?: number;
  organizer: string;
  organizerAvatarBg?: string;
  organizerAvatarText?: string;
  location?: string;
  venueName?: string;
  category?: string;
  performerNames?: string[];
  image?: string;
}

const INITIAL_FILTER: FilterState = {
  location: "All Locations",
  category: "All Categories",
  time: "All Dates",
  price: "All Prices",
  sort: "",
};

interface ExplorePageProps {
  initialCategory?: string;
  initialQuery?: string;
}

function resolveCategory(
  rawStr?: string | null,
  knownCategories: string[] = ["All Categories"]
): string {
  if (!rawStr) return "All Categories";
  const trimmed = rawStr.trim();
  if (!trimmed) return "All Categories";

  const raw = trimmed.toLowerCase();
  if (raw === "all" || raw === "all categories") return "All Categories";

  const exactMatch = knownCategories.find((c) => c.toLowerCase() === raw);
  if (exactMatch) return exactMatch;

  return trimmed;
}

function mapBackendEventsForExplore(
  beEvents: BackendEvent[],
  priceMap: Record<number, number | null>
): EventItem[] {
  return beEvents.map((item) => {
    const dateParsed = new Date(item.tanggal_mulai);
    const formattedDate = !isNaN(dateParsed.getTime())
      ? dateParsed.toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "long",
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
      priceNumber:
        typeof startingPrice === "number" ? startingPrice : undefined,
      organizer:
        item.organizer?.nama_organizer ||
        item.venue?.nama ||
        "Official FastTix Partner",
      organizerAvatarBg: "bg-blue-900 text-white",
      organizerAvatarText: (item.nama_konser || "FT")
        .substring(0, 2)
        .toUpperCase(),
      location: item.venue?.kota || "",
      venueName: item.venue?.nama || "",
      category: item.category?.nama_kategori || "",
      performerNames: (item.performers || [])
        .map((p) => p.singer?.nama_penyanyi || p.band?.nama_band || "")
        .filter(Boolean),
      image: item.foto,
    };
  });
}

export default function ExplorePage({
  initialCategory,
  initialQuery,
}: ExplorePageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [categoriesList, setCategoriesList] = useState<string[]>([
    "All Categories",
  ]);
  const [rawEvents, setRawEvents] = useState<BackendEvent[]>([]);
  const [priceMap, setPriceMap] = useState<Record<number, number | null>>({});
  const [loading, setLoading] = useState(true);
  const lastEventSigRef = useRef<string | null>(null);
  const lastCategorySigRef = useRef<string | null>(null);

  const events = useMemo(
    () => mapBackendEventsForExplore(rawEvents, priceMap),
    [rawEvents, priceMap]
  );

  const activeQuery = (searchParams.get("q") ?? initialQuery ?? "").trim();

  // Immediately resolve URL/initial category
  const resolvedUrlCategory = resolveCategory(
    searchParams.get("category") || initialCategory,
    categoriesList
  );

  const [filter, setFilter] = useState<FilterState>(() => ({
    ...INITIAL_FILTER,
    category: resolvedUrlCategory,
  }));
  const [prevUrlCategory, setPrevUrlCategory] = useState(resolvedUrlCategory);
  const [prevQuery, setPrevQuery] = useState(activeQuery);

  const PAGE_SIZE = 8;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Sync category filter when URL query parameter changes (without setState inside useEffect)
  if (resolvedUrlCategory !== prevUrlCategory) {
    setPrevUrlCategory(resolvedUrlCategory);
    setFilter((prev) =>
      prev.category !== resolvedUrlCategory
        ? { ...prev, category: resolvedUrlCategory }
        : prev
    );
    setVisibleCount(PAGE_SIZE);
  }

  if (activeQuery !== prevQuery) {
    setPrevQuery(activeQuery);
    setVisibleCount(PAGE_SIZE);
  }

  // SWR sync: hydrate from cache immediately, then revalidate in background
  // and only update state when events or categories actually changed.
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

    const applyCategoriesIfChanged = (beCategories: EventCategory[]) => {
      if (!isMounted) return;
      const sig = categoryService.getSignature(beCategories);
      if (sig === lastCategorySigRef.current) return;
      lastCategorySigRef.current = sig;
      const beNames = beCategories.map((c) => c.nama_kategori);
      setCategoriesList(Array.from(new Set(["All Categories", ...beNames])));
    };

    const syncData = async () => {
      try {
        // 1. Immediately hydrate from cache if available (0ms, no skeleton)
        const cachedEvents = await Promise.resolve(eventService.getCached());
        if (cachedEvents !== null && isMounted) {
          applyEventsIfChanged(cachedEvents);
          setLoading(false);
        }
        const cachedCats = await Promise.resolve(categoryService.getCached());
        if (cachedCats !== null && isMounted) {
          applyCategoriesIfChanged(cachedCats);
        }

        // 2. Revalidate events, categories, and live starting ticket prices in parallel
        const [freshEvents, freshCats] = await Promise.all([
          eventService.getAll(),
          categoryService.getAll(),
        ]);

        applyEventsIfChanged(freshEvents);
        applyCategoriesIfChanged(freshCats);
        await syncPrices(freshEvents);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    syncData();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleFilterChange = (newFilter: FilterState) => {
    setFilter(newFilter);
    setVisibleCount(PAGE_SIZE);
  };

  const handleClearSearch = () => {
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("q");
    const qs = nextParams.toString();
    router.push(qs ? `/explore?${qs}` : "/explore");
  };

  const handleReset = () => {
    setFilter(INITIAL_FILTER);
    setVisibleCount(PAGE_SIZE);
    if (searchParams.get("q") || searchParams.get("category")) {
      router.push("/explore");
    }
  };

  // Filter & Sort Logic
  const filteredEvents = useMemo(() => {
    let result = [...events];

    // 0. Search Query (from Navbar / URL ?q=)
    if (activeQuery) {
      const q = activeQuery.toLowerCase();
      result = result.filter(
        (evt) =>
          evt.title.toLowerCase().includes(q) ||
          (evt.category || "").toLowerCase().includes(q) ||
          evt.organizer.toLowerCase().includes(q) ||
          (evt.location || "").toLowerCase().includes(q) ||
          (evt.venueName || "").toLowerCase().includes(q) ||
          (evt.performerNames || []).some((name) =>
            name.toLowerCase().includes(q)
          )
      );
    }

    // 1. Filter Location
    if (filter.location !== "All Locations") {
      result = result.filter(
        (evt) =>
          evt.location?.toLowerCase().includes(filter.location.toLowerCase()) ||
          evt.organizer?.toLowerCase().includes(filter.location.toLowerCase())
      );
    }

    // 2. Filter Category
    if (filter.category !== "All Categories") {
      const filterCatLower = filter.category.toLowerCase();
      result = result.filter((evt) => {
        if (!evt.category) return false;
        const evtCatLower = evt.category.toLowerCase();
        return (
          evtCatLower === filterCatLower ||
          evtCatLower.includes(filterCatLower) ||
          filterCatLower.includes(evtCatLower)
        );
      });
    }

    // 3. Filter Price
    if (filter.price !== "All Prices") {
      if (filter.price === "Free") {
        result = result.filter(
          (evt) =>
            evt.priceNumber === 0 ||
            evt.price.toLowerCase().includes("free") ||
            evt.price.toLowerCase().includes("gratis")
        );
      } else if (filter.price === "Under Rp50.000") {
        result = result.filter(
          (evt) => evt.priceNumber !== undefined && evt.priceNumber < 50000
        );
      } else if (filter.price === "Rp50.000 - Rp100.000") {
        result = result.filter(
          (evt) =>
            evt.priceNumber !== undefined &&
            evt.priceNumber >= 50000 &&
            evt.priceNumber <= 100000
        );
      } else if (filter.price === "Above Rp100.000") {
        result = result.filter(
          (evt) => evt.priceNumber !== undefined && evt.priceNumber > 100000
        );
      }
    }

    // 4. Sorting
    if (filter.sort === "farthest") {
      result.reverse();
    } else if (filter.sort === "name_asc") {
      result.sort((a, b) => a.title.localeCompare(b.title));
    } else if (filter.sort === "name_desc") {
      result.sort((a, b) => b.title.localeCompare(a.title));
    }

    return result;
  }, [events, filter, activeQuery]);

  // Progressive scroll-based rendering
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const hasMore = visibleCount < filteredEvents.length;

  useEffect(() => {
    if (!hasMore || loading) return;
    const sentinel = loadMoreRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) =>
            Math.min(prev + PAGE_SIZE, filteredEvents.length)
          );
        }
      },
      { rootMargin: "200px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loading, visibleCount, filteredEvents.length]);

  const displayedEvents = filteredEvents.slice(0, visibleCount);

  return (
    <div className="w-full">
      {/* Filter & Sort Controls */}
      <ExploreFilter
        filter={filter}
        onFilterChange={handleFilterChange}
        onReset={handleReset}
        categories={categoriesList}
      />

      {/* Active Search Query Indicator */}
      {activeQuery && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F4F7FF] border border-blue-100 px-4 py-2.5 text-xs text-slate-700">
          <span>
            Showing{" "}
            <strong className="text-slate-900">{filteredEvents.length}</strong>{" "}
            {filteredEvents.length === 1 ? "result" : "results"} for{" "}
            <strong className="text-[#1D63E8]">&ldquo;{activeQuery}&rdquo;</strong>
          </span>
          <button
            type="button"
            onClick={handleClearSearch}
            className="font-semibold text-[#1D63E8] hover:underline cursor-pointer"
          >
            Clear search
          </button>
        </div>
      )}

      {/* Events Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="bg-white rounded-2xl p-2.5 border border-slate-100 shadow-xs animate-pulse flex flex-col justify-between h-[270px]"
            >
              <div>
                <div className="w-full aspect-[2.1/1] rounded-xl bg-slate-200 mb-3" />
                <div className="h-4 bg-slate-200 rounded w-3/4 mb-2" />
                <div className="h-3 bg-slate-100 rounded w-1/2 mb-2" />
                <div className="h-4 bg-slate-200 rounded w-1/3" />
              </div>
              <div className="border-t border-slate-100 pt-2 flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-slate-200" />
                <div className="h-3 bg-slate-100 rounded w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="w-full py-16 flex flex-col items-center justify-center text-center bg-white rounded-2xl border border-slate-200/80 my-4">
          <svg
            className="w-12 h-12 text-slate-300 mb-3"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <h3 className="text-base font-bold text-slate-800">
            No events found
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">
            Try adjusting your search criteria or reset your filters to see more events.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="mt-4 px-4 py-2 rounded-xl bg-[#1E52E8] text-white text-xs font-semibold hover:bg-[#163FB8] transition cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {displayedEvents.map((evt) => (
              <Link
                key={evt.id}
                href={`/events/${evt.id}`}
                className="bg-white rounded-2xl p-2.5 border border-slate-200/70 shadow-[0_2px_12px_rgba(0,0,0,0.04)] hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group cursor-pointer"
              >
                <div>
                  {/* Event Poster Box */}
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
                      <svg
                        className="w-6 h-6 text-slate-300"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      >
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <polyline points="21 15 16 10 5 21" />
                      </svg>
                    )}
                  </div>

                  <div className="px-1">
                    {/* Event Title */}
                    <h3
                      className="text-[13px] font-bold text-slate-900 truncate leading-snug"
                      title={evt.title}
                    >
                      {evt.title}
                    </h3>

                    {/* Event Date */}
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
                      <svg
                        className="w-3.5 h-3.5 text-[#3B82F6] shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <span>{evt.date}</span>
                    </div>

                    {/* Event Price */}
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
                      className={`w-6 h-6 rounded-full ${
                        evt.organizerAvatarBg || "bg-slate-800 text-white"
                      } flex items-center justify-center text-[9px] font-bold shrink-0 shadow-xs`}
                    >
                      {evt.organizerAvatarText || "FT"}
                    </div>
                    <span
                      className="text-[11px] font-medium text-slate-500 truncate"
                      title={evt.organizer}
                    >
                      {evt.organizer}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {/* Invisible scroll sentinel for IntersectionObserver */}
          {hasMore && (
            <div
              ref={loadMoreRef}
              className="w-full h-10 mt-4"
              aria-hidden="true"
            />
          )}
        </>
      )}
    </div>
  );
}
