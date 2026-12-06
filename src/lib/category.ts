import { authService } from "./auth";

export interface EventCategory {
  id: number;
  nama_kategori: string;
  slug: string;
  deskripsi?: string;
  created_at?: string;
  updated_at?: string;
}

export interface EventCategoryPayload {
  nama_kategori: string;
  slug: string;
  deskripsi?: string;
}

export interface EventCategoryResponse {
  message: string;
  data?: EventCategory;
}

export interface EventCategoryListResponse {
  message: string;
  total: number;
  data: EventCategory[];
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

const CACHE_TTL_MS = 60_000; // 60 seconds
const SESSION_CACHE_KEY = "fasttix_event_categories_cache";

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

let memoryCache: CacheEntry<EventCategory[]> | null = null;
let inflightRequest: Promise<EventCategory[]> | null = null;

function readCacheEntry(): CacheEntry<EventCategory[]> | null {
  if (memoryCache) return memoryCache;

  if (typeof window !== "undefined") {
    try {
      const raw = sessionStorage.getItem(SESSION_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CacheEntry<EventCategory[]>;
        if (Array.isArray(parsed?.data) && typeof parsed.timestamp === "number") {
          memoryCache = parsed;
          return parsed;
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }
  return null;
}

function writeCacheEntry(data: EventCategory[]): void {
  const entry: CacheEntry<EventCategory[]> = {
    data,
    timestamp: Date.now(),
  };
  memoryCache = entry;

  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(entry));
    } catch {
      // Ignore storage quota errors
    }
  }
}

export const categoryService = {
  getSignature(categories: EventCategory[]): string {
    return categories
      .map((c) => `${c.id}:${c.updated_at || ""}:${c.nama_kategori}:${c.slug}`)
      .join("|");
  },

  getCached(): EventCategory[] | null {
    return readCacheEntry()?.data || null;
  },

  isCacheFresh(): boolean {
    const entry = readCacheEntry();
    return Boolean(entry && Date.now() - entry.timestamp < CACHE_TTL_MS);
  },

  clearCache(): void {
    memoryCache = null;
    if (typeof window !== "undefined") {
      try {
        sessionStorage.removeItem(SESSION_CACHE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  },

  async getAll(options?: {
    throwOnError?: boolean;
    forceRefresh?: boolean;
  }): Promise<EventCategory[]> {
    if (!options?.forceRefresh && !options?.throwOnError) {
      const cached = readCacheEntry();
      if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        return cached.data;
      }

      if (inflightRequest) {
        return inflightRequest;
      }
    }

    const fetchPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/event-categories`, {
          cache: "no-store",
        });

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(
            errBody.message || "Gagal mengambil data kategori event dari server"
          );
        }

        const json: EventCategoryListResponse = await res.json();
        const result = Array.isArray(json.data) ? json.data : [];
        writeCacheEntry(result);
        return result;
      } catch (err) {
        if (options?.throwOnError) {
          throw err;
        }
        console.warn("Category API fetch skipped, using fallback categories:", err);
        return readCacheEntry()?.data || [];
      } finally {
        inflightRequest = null;
      }
    })();

    if (!options?.throwOnError) {
      inflightRequest = fetchPromise;
    }

    return fetchPromise;
  },

  async getById(id: number | string): Promise<EventCategory | null> {
    try {
      const res = await fetch(`${API_BASE_URL}/event-categories/${id}`, {
        cache: "no-store",
      });

      if (!res.ok) {
        return null;
      }

      const json: EventCategoryResponse = await res.json();
      return json.data || null;
    } catch (err) {
      console.warn(`Category ${id} fetch error:`, err);
      return null;
    }
  },

  async create(payload: EventCategoryPayload): Promise<EventCategoryResponse> {
    const res = await authService.authFetch(`${API_BASE_URL}/event-categories`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal menambahkan kategori event");
    }

    this.clearCache();
    return data as EventCategoryResponse;
  },

  async update(
    id: number | string,
    payload: Partial<EventCategoryPayload>
  ): Promise<EventCategoryResponse> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/event-categories/${id}`,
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
      throw new Error(data.message || "Gagal memperbarui kategori event");
    }

    this.clearCache();
    return data as EventCategoryResponse;
  },

  async delete(id: number | string): Promise<{ message: string }> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/event-categories/${id}`,
      {
        method: "DELETE",
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal menghapus kategori event");
    }

    this.clearCache();
    return data;
  },
};
