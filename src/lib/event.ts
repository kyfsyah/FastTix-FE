import { authService } from "./auth";
import { EventCategory } from "./category";

export interface EventVenue {
  id: number;
  nama: string;
  alamat?: string;
  kota?: string;
  provinsi?: string;
  kapasitas_total?: number;
  kapasitas?: number;
  layout_image_url?: string | null;
}

export interface EventOrganizer {
  id: number;
  nama_organizer: string;
  email?: string;
  status?: string;
}

export interface EventPerformer {
  id: number;
  event_id?: number;
  singer_id?: number;
  band_id?: number;
  singer?: {
    id?: number;
    nama_penyanyi: string;
  };
  band?: {
    id?: number;
    nama_band: string;
  };
}

export interface BackendEvent {
  id: number;
  nama_konser: string;
  deskripsi?: string;
  tanggal_mulai: string;
  tanggal_selesai?: string;
  foto?: string;
  status: string;
  penjualan_dibuka?: boolean;
  organizer_id?: number;
  venue_id?: number;
  category_id?: number;
  created_at?: string;
  updated_at?: string;
  venue?: EventVenue;
  organizer?: EventOrganizer;
  category?: EventCategory;
  performers?: EventPerformer[];
}

export interface EventListResponse {
  message: string;
  total: number;
  data: BackendEvent[];
}

export interface EventDetailResponse {
  message: string;
  data: BackendEvent;
}

export interface EventPayload {
  nama_konser: string;
  deskripsi?: string;
  tanggal_mulai: string;
  tanggal_selesai?: string;
  foto?: string;
  status?: string;
  penjualan_dibuka?: boolean;
  organizer_id?: number;
  venue_id?: number;
  category_id?: number;
  performers?: Array<{
    singer_id?: number;
    band_id?: number;
  }>;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

const CACHE_TTL_MS = 60_000; // 60 seconds
const SESSION_CACHE_PREFIX = "fasttix_events_cache_";
const SESSION_DETAIL_PREFIX = "fasttix_event_detail_";

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const memoryCache = new Map<string, CacheEntry<BackendEvent[]>>();
const inflightRequests = new Map<string, Promise<BackendEvent[]>>();
const detailMemoryCache = new Map<string, CacheEntry<BackendEvent>>();
const inflightDetailRequests = new Map<string, Promise<BackendEvent | null>>();

function getCacheKey(status?: string): string {
  return status ? `status:${status.toLowerCase()}` : "all";
}

function getOrganizerCacheKey(status?: string): string {
  const scope = authService.getCacheScope();
  return `auth:${scope}:org:${status ? status.toLowerCase() : "all"}`;
}

function getDetailCacheKey(
  id: number | string,
  authenticated?: boolean
): string {
  const rawId = String(id).trim();
  if (!rawId) return "";
  return authenticated ? `auth:${authService.getCacheScope()}:${rawId}` : rawId;
}

function isEventList(val: unknown): val is BackendEvent[] {
  return Array.isArray(val);
}

function isBackendEvent(val: unknown): val is BackendEvent {
  return (
    typeof val === "object" &&
    val !== null &&
    typeof (val as BackendEvent).id === "number"
  );
}

function readCachedEntry<T>(
  cache: Map<string, CacheEntry<T>>,
  storagePrefix: string,
  key: string,
  validate: (val: unknown) => val is T
): CacheEntry<T> | null {
  const mem = cache.get(key);
  if (mem) return mem;

  if (typeof window !== "undefined") {
    try {
      const raw = sessionStorage.getItem(`${storagePrefix}${key}`);
      if (raw) {
        const parsed = JSON.parse(raw) as CacheEntry<unknown>;
        if (validate(parsed?.data) && typeof parsed.timestamp === "number") {
          const entry: CacheEntry<T> = {
            data: parsed.data,
            timestamp: parsed.timestamp,
          };
          cache.set(key, entry);
          return entry;
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }
  return null;
}

function writeCachedEntry<T>(
  cache: Map<string, CacheEntry<T>>,
  storagePrefix: string,
  key: string,
  data: T
): void {
  const entry: CacheEntry<T> = {
    data,
    timestamp: Date.now(),
  };
  cache.set(key, entry);

  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(`${storagePrefix}${key}`, JSON.stringify(entry));
    } catch {
      // Ignore storage quota errors
    }
  }
}

function readCacheEntry(key: string): CacheEntry<BackendEvent[]> | null {
  return readCachedEntry(memoryCache, SESSION_CACHE_PREFIX, key, isEventList);
}

function writeCacheEntry(key: string, data: BackendEvent[]): void {
  writeCachedEntry(memoryCache, SESSION_CACHE_PREFIX, key, data);
}

function readDetailCacheEntry(key: string): CacheEntry<BackendEvent> | null {
  return readCachedEntry(
    detailMemoryCache,
    SESSION_DETAIL_PREFIX,
    key,
    isBackendEvent
  );
}

function writeDetailCacheEntry(key: string, data: BackendEvent): void {
  writeCachedEntry(detailMemoryCache, SESSION_DETAIL_PREFIX, key, data);
}

export const eventService = {
  /**
   * Computes a lightweight fingerprint to detect whether the event list changed.
   */
  getSignature(events: BackendEvent[]): string {
    return events
      .map(
        (e) =>
          `${e.id}:${e.updated_at || ""}:${e.status}:${e.nama_konser}:${e.tanggal_mulai}:${e.foto || ""}:${e.category_id || ""}`
      )
      .join("|");
  },

  /**
   * Returns cached public events immediately (even if stale) for instant SWR rendering.
   */
  getCached(status?: string): BackendEvent[] | null {
    const entry = readCacheEntry(getCacheKey(status));
    return entry ? entry.data : null;
  },

  /**
   * Returns true if cached public events exist and are still fresh within TTL.
   */
  isCacheFresh(status?: string): boolean {
    const entry = readCacheEntry(getCacheKey(status));
    return Boolean(entry && Date.now() - entry.timestamp < CACHE_TTL_MS);
  },

  /**
   * Returns cached organizer events immediately (even if stale) for instant dashboard navigation.
   */
  getCachedOrganizerEvents(status?: string): BackendEvent[] | null {
    const entry = readCacheEntry(getOrganizerCacheKey(status));
    return entry ? entry.data : null;
  },

  /**
   * Returns a cached single event immediately (even if stale) from detail cache or cached event lists.
   */
  getCachedById(
    id: number | string,
    options?: { authenticated?: boolean }
  ): BackendEvent | null {
    const rawId = String(id).trim();
    if (!rawId) return null;

    const numericId = Number(id);
    const detailEntry = options?.authenticated
      ? readDetailCacheEntry(getDetailCacheKey(rawId, true)) ||
        readDetailCacheEntry(rawId)
      : readDetailCacheEntry(rawId);

    const findInList = (
      entry: CacheEntry<BackendEvent[]> | null | undefined
    ): { event: BackendEvent; timestamp: number } | null => {
      if (!entry) return null;
      const found = entry.data.find(
        (ev) =>
          String(ev.id) === rawId ||
          (!Number.isNaN(numericId) && ev.id === numericId)
      );
      return found ? { event: found, timestamp: entry.timestamp } : null;
    };

    const currentAuthPrefix = `auth:${authService.getCacheScope()}:`;
    const listEntries: Array<CacheEntry<BackendEvent[]> | null | undefined> = [
      ...(options?.authenticated
        ? [readCacheEntry(getOrganizerCacheKey())]
        : []),
      readCacheEntry("all"),
      readCacheEntry("status:published"),
      ...Array.from(memoryCache.entries())
        .filter(
          ([k]) =>
            !k.startsWith("auth:") ||
            (Boolean(options?.authenticated) && k.startsWith(currentAuthPrefix))
        )
        .map(([, entry]) => entry),
    ];

    const listCandidates = listEntries
      .map((entry) => findInList(entry))
      .filter(
        (c): c is { event: BackendEvent; timestamp: number } => c !== null
      );

    const newestListMatch = listCandidates.reduce<{
      event: BackendEvent;
      timestamp: number;
    } | null>(
      (best, cur) => (!best || cur.timestamp > best.timestamp ? cur : best),
      null
    );

    if (detailEntry) {
      if (newestListMatch && newestListMatch.timestamp > detailEntry.timestamp) {
        return newestListMatch.event;
      }
      return detailEntry.data;
    }

    return newestListMatch ? newestListMatch.event : null;
  },

  /**
   * Returns true if a cached single event detail entry exists and is fresh within TTL.
   */
  isDetailCacheFresh(
    id: number | string,
    options?: { authenticated?: boolean }
  ): boolean {
    const key = getDetailCacheKey(id, options?.authenticated);
    if (!key) return false;
    const entry = readDetailCacheEntry(key);
    return Boolean(entry && Date.now() - entry.timestamp < CACHE_TTL_MS);
  },

  /**
   * Clears all cached public event entries (called automatically after mutations).
   */
  clearCache(): void {
    memoryCache.clear();
    detailMemoryCache.clear();
    if (typeof window !== "undefined") {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (
            k &&
            (k.startsWith(SESSION_CACHE_PREFIX) ||
              k.startsWith(SESSION_DETAIL_PREFIX))
          ) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach((k) => sessionStorage.removeItem(k));
      } catch {
        // Ignore storage errors
      }
    }
  },

  /**
   * GET /api/events — Fetch events (optional status query filter).
   * Public requests use 60s SWR cache + request deduplication unless forceRefresh is set.
   * Pass { authenticated: true } in dashboard views so admin/organizer can also see draft events.
   */
  async getAll(
    status?: string,
    options?: {
      authenticated?: boolean;
      throwOnError?: boolean;
      forceRefresh?: boolean;
    }
  ): Promise<BackendEvent[]> {
    const usePublicCache = !options?.authenticated;
    const cacheKey = getCacheKey(status);

    if (usePublicCache && !options?.forceRefresh) {
      const cached = readCacheEntry(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        return cached.data;
      }

      const existing = inflightRequests.get(cacheKey);
      if (existing) {
        return existing;
      }
    }

    const fetchPromise = (async () => {
      try {
        const query = status ? `?status=${encodeURIComponent(status)}` : "";
        const url = `${API_BASE_URL}/events${query}`;
        const res = options?.authenticated
          ? await authService.authFetch(url, { cache: "no-store" })
          : await fetch(url, { cache: "no-store" });

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(
            errBody.message || "Gagal mengambil daftar event dari server"
          );
        }

        const json: EventListResponse = await res.json();
        const result = Array.isArray(json.data) ? json.data : [];

        if (usePublicCache) {
          writeCacheEntry(cacheKey, result);
        }

        return result;
      } catch (err) {
        if (options?.throwOnError) {
          throw err;
        }
        console.warn("Event API getAll skipped, using fallback data:", err);
        return readCacheEntry(cacheKey)?.data || [];
      } finally {
        if (usePublicCache) {
          inflightRequests.delete(cacheKey);
        }
      }
    })();

    if (usePublicCache) {
      inflightRequests.set(cacheKey, fetchPromise);
    }

    return fetchPromise;
  },

  /**
   * GET /api/organizer/events — Fetch dashboard events scoped to caller role
   * (Admin/Superadmin gets all events; Organizer gets only their active organization's events).
   * Uses user-scoped 60s SWR cache + request deduplication unless forceRefresh is set.
   */
  async getOrganizerEvents(
    status?: string,
    options?: {
      throwOnError?: boolean;
      forceRefresh?: boolean;
    }
  ): Promise<BackendEvent[]> {
    const cacheKey = getOrganizerCacheKey(status);

    if (!options?.forceRefresh) {
      const cached = readCacheEntry(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        return cached.data;
      }

      const existing = inflightRequests.get(cacheKey);
      if (existing) {
        return existing;
      }
    }

    const fetchPromise = (async () => {
      try {
        const query = status ? `?status=${encodeURIComponent(status)}` : "";
        const res = await authService.authFetch(
          `${API_BASE_URL}/organizer/events${query}`,
          { cache: "no-store" }
        );

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(
            errBody.message ||
              "Gagal mengambil daftar event organizer dari server"
          );
        }

        const json: EventListResponse = await res.json();
        const result = Array.isArray(json.data) ? json.data : [];
        writeCacheEntry(cacheKey, result);
        return result;
      } catch (err) {
        if (options?.throwOnError) {
          throw err;
        }
        console.warn("Organizer events API fetch skipped:", err);
        return readCacheEntry(cacheKey)?.data || [];
      } finally {
        inflightRequests.delete(cacheKey);
      }
    })();

    inflightRequests.set(cacheKey, fetchPromise);
    return fetchPromise;
  },

  /**
   * GET /api/events/:id — Fetch a single event with preloaded Venue, Organizer, Category, and Performers.
   * Uses 60s SWR cache + request deduplication (user-scoped when authenticated) unless forceRefresh is set.
   */
  async getById(
    id: number | string,
    options?: { authenticated?: boolean; forceRefresh?: boolean }
  ): Promise<BackendEvent | null> {
    const cacheKey = getDetailCacheKey(id, options?.authenticated);

    if (cacheKey && !options?.forceRefresh) {
      const cached = readDetailCacheEntry(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        return cached.data;
      }

      const existing = inflightDetailRequests.get(cacheKey);
      if (existing) {
        return existing;
      }
    }

    const fetchPromise = (async () => {
      try {
        const url = `${API_BASE_URL}/events/${id}`;
        const res = options?.authenticated
          ? await authService.authFetch(url, { cache: "no-store" })
          : await fetch(url, { cache: "no-store" });

        if (!res.ok) {
          return null;
        }

        const json: EventDetailResponse = await res.json();
        const detail = json.data || null;

        if (cacheKey && detail) {
          writeDetailCacheEntry(cacheKey, detail);
        }

        return detail;
      } catch (err) {
        console.warn(`Event API getById(${id}) failed, using fallback data:`, err);
        return cacheKey ? readDetailCacheEntry(cacheKey)?.data || null : null;
      } finally {
        if (cacheKey) {
          inflightDetailRequests.delete(cacheKey);
        }
      }
    })();

    if (cacheKey) {
      inflightDetailRequests.set(cacheKey, fetchPromise);
    }

    return fetchPromise;
  },

  /**
   * POST /api/events — Create a new event (Admin or Organizer only).
   */
  async create(payload: EventPayload): Promise<EventDetailResponse> {
    const res = await authService.authFetch(`${API_BASE_URL}/events`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal membuat event");
    }

    this.clearCache();
    return data as EventDetailResponse;
  },

  /**
   * PUT /api/events/:id — Update an existing event (Admin or Organizer only).
   */
  async update(
    id: number | string,
    payload: Partial<EventPayload>
  ): Promise<EventDetailResponse> {
    const res = await authService.authFetch(`${API_BASE_URL}/events/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal memperbarui event");
    }

    this.clearCache();
    return data as EventDetailResponse;
  },

  /**
   * DELETE /api/events/:id — Delete an event (Admin or Organizer only).
   */
  async delete(id: number | string): Promise<{ message: string }> {
    const res = await authService.authFetch(`${API_BASE_URL}/events/${id}`, {
      method: "DELETE",
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal menghapus event");
    }

    this.clearCache();
    return data;
  },
};
