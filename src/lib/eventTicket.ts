import { authService } from "./auth";
import { TicketCategory } from "./ticketCategory";
import { VenueArea } from "./venue";

export interface EventTicket {
  id: number;
  event_id: number;
  kategori_id: number;
  venue_area_id: number;
  harga: number;
  kuota: number;
  terjual: number;
  created_at?: string;
  updated_at?: string;
  kategori?: TicketCategory;
  venue_area?: VenueArea;
}

export interface CreateEventTicketPayload {
  kategori_id: number;
  venue_area_id: number;
  harga: number;
  kuota: number;
}

export interface UpdateEventTicketPayload {
  kategori_id?: number;
  venue_area_id?: number;
  harga?: number;
  kuota?: number;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

const CACHE_TTL_MS = 60_000; // 60 seconds
const SESSION_TICKETS_CACHE_PREFIX = "fasttix_event_tickets_cache_";

interface TicketCacheEntry {
  data: EventTicket[];
  timestamp: number;
}

const ticketMemoryCache = new Map<string, TicketCacheEntry>();
const inflightTicketListRequests = new Map<string, Promise<EventTicket[]>>();
const inflightTicketPriceRequests = new Map<number, Promise<number | null>>();

function readTicketCacheEntry(eventKey: string): TicketCacheEntry | null {
  const mem = ticketMemoryCache.get(eventKey);
  if (mem) return mem;

  if (typeof window !== "undefined") {
    try {
      const raw = sessionStorage.getItem(
        `${SESSION_TICKETS_CACHE_PREFIX}${eventKey}`
      );
      if (raw) {
        const parsed = JSON.parse(raw) as TicketCacheEntry;
        if (Array.isArray(parsed?.data) && typeof parsed.timestamp === "number") {
          ticketMemoryCache.set(eventKey, parsed);
          return parsed;
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }
  return null;
}

function writeTicketCacheEntry(eventKey: string, data: EventTicket[]): void {
  const entry: TicketCacheEntry = {
    data,
    timestamp: Date.now(),
  };
  ticketMemoryCache.set(eventKey, entry);

  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(
        `${SESSION_TICKETS_CACHE_PREFIX}${eventKey}`,
        JSON.stringify(entry)
      );
    } catch {
      // Ignore storage quota errors
    }
  }
}

export function formatStartingPrice(
  price: number | null | undefined
): string {
  if (price === undefined) return "Memuat harga...";
  if (price === null) return "Belum tersedia";
  if (price === 0) return "Gratis";
  return `Rp${price.toLocaleString("id-ID")}`;
}

function getTicketCacheKey(
  eventId: number | string,
  authenticated?: boolean
): string {
  const rawId = String(eventId).trim();
  if (!rawId) return "";
  return authenticated ? `auth:${authService.getCacheScope()}:${rawId}` : rawId;
}

export const eventTicketService = {
  /**
   * Returns cached tickets for an event immediately (even if stale) for instant SWR rendering.
   */
  getCachedByEventId(
    eventId: number | string,
    options?: { authenticated?: boolean }
  ): EventTicket[] | null {
    const rawId = String(eventId).trim();
    if (!rawId) return null;
    if (options?.authenticated) {
      return (
        readTicketCacheEntry(getTicketCacheKey(rawId, true))?.data ||
        readTicketCacheEntry(rawId)?.data ||
        null
      );
    }
    return readTicketCacheEntry(rawId)?.data || null;
  },

  /**
   * Clears cached event tickets (called automatically after mutations).
   */
  clearCache(eventId?: number | string): void {
    if (eventId !== undefined) {
      const rawId = String(eventId).trim();
      if (rawId) {
        for (const key of Array.from(ticketMemoryCache.keys())) {
          if (key === rawId || key.endsWith(`:${rawId}`)) {
            ticketMemoryCache.delete(key);
          }
        }
        if (typeof window !== "undefined") {
          try {
            const keysToRemove: string[] = [];
            for (let i = 0; i < sessionStorage.length; i++) {
              const k = sessionStorage.key(i);
              if (
                k &&
                k.startsWith(SESSION_TICKETS_CACHE_PREFIX) &&
                (k === `${SESSION_TICKETS_CACHE_PREFIX}${rawId}` ||
                  k.endsWith(`:${rawId}`))
              ) {
                keysToRemove.push(k);
              }
            }
            keysToRemove.forEach((k) => sessionStorage.removeItem(k));
          } catch {
            // Ignore storage errors
          }
        }
      }
      return;
    }

    ticketMemoryCache.clear();
    if (typeof window !== "undefined") {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (k && k.startsWith(SESSION_TICKETS_CACHE_PREFIX)) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach((k) => sessionStorage.removeItem(k));
      } catch {
        // Ignore storage errors
      }
    }
  },

  async getByEventId(
    eventId: number | string,
    options?: {
      authenticated?: boolean;
      throwOnError?: boolean;
      forceRefresh?: boolean;
    }
  ): Promise<EventTicket[]> {
    const cacheKey = getTicketCacheKey(eventId, options?.authenticated);

    if (cacheKey && !options?.forceRefresh) {
      const cached = readTicketCacheEntry(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        return cached.data;
      }

      const existing = inflightTicketListRequests.get(cacheKey);
      if (existing) {
        return existing;
      }
    }

    const fetchPromise = (async () => {
      try {
        const url = `${API_BASE_URL}/events/${eventId}/tickets`;
        const res = options?.authenticated
          ? await authService.authFetch(url, { cache: "no-store" })
          : await fetch(url, { cache: "no-store" });

        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json.message || "Failed to load event tickets");
        }

        const tickets = Array.isArray(json.data) ? json.data : [];
        if (cacheKey) {
          writeTicketCacheEntry(cacheKey, tickets);
        }

        return tickets;
      } catch (err) {
        if (options?.throwOnError) {
          throw err;
        }
        console.warn(`Event tickets fetch failed for event ${eventId}:`, err);
        return cacheKey ? readTicketCacheEntry(cacheKey)?.data || [] : [];
      } finally {
        if (cacheKey) {
          inflightTicketListRequests.delete(cacheKey);
        }
      }
    })();

    if (cacheKey) {
      inflightTicketListRequests.set(cacheKey, fetchPromise);
    }

    return fetchPromise;
  },

  async getStartingPrice(eventId: number): Promise<number | null> {
    const existing = inflightTicketPriceRequests.get(eventId);
    if (existing) {
      return existing;
    }

    const promise = (async () => {
      try {
        // Force refresh on Home/Explore listing so lowest price stays real-time while warming detail cache
        const tickets = await this.getByEventId(eventId, {
          forceRefresh: true,
        });
        if (tickets.length === 0) return null;
        return tickets.reduce(
          (min, t) => (t.harga < min ? t.harga : min),
          tickets[0].harga
        );
      } finally {
        inflightTicketPriceRequests.delete(eventId);
      }
    })();

    inflightTicketPriceRequests.set(eventId, promise);
    return promise;
  },

  async getStartingPricesMap(
    eventIds: number[]
  ): Promise<Record<number, number | null>> {
    const uniqueIds = Array.from(
      new Set(eventIds.filter((id) => Number.isInteger(id) && id > 0))
    );
    if (uniqueIds.length === 0) {
      return {};
    }

    const results = await Promise.all(
      uniqueIds.map(async (id) => {
        const price = await this.getStartingPrice(id);
        return [id, price] as const;
      })
    );

    return Object.fromEntries(results);
  },

  async create(
    eventId: number | string,
    payload: CreateEventTicketPayload
  ): Promise<{ message: string; data?: EventTicket }> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/events/${eventId}/tickets`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Failed to add event ticket");
    }

    this.clearCache(eventId);
    return data;
  },

  async update(
    ticketId: number | string,
    payload: UpdateEventTicketPayload
  ): Promise<{ message: string; data?: EventTicket }> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/event-tickets/${ticketId}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Failed to update event ticket");
    }

    this.clearCache();
    return data;
  },

  async delete(ticketId: number | string): Promise<{ message: string }> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/event-tickets/${ticketId}`,
      {
        method: "DELETE",
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Failed to delete event ticket");
    }

    this.clearCache();
    return data;
  },
};
