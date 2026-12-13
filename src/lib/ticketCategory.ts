import { authService } from "./auth";

export interface TicketCategory {
  id: number;
  nama_kategori: string;
  deskripsi?: string;
  created_at?: string;
  updated_at?: string;
}

export interface TicketCategoryPayload {
  nama_kategori: string;
  deskripsi?: string;
}

export interface TicketCategoryResponse {
  message: string;
  data?: TicketCategory;
}

export interface TicketCategoryListResponse {
  message: string;
  total: number;
  data: TicketCategory[];
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

const CACHE_TTL_MS = 60_000;
const SESSION_CACHE_KEY = "fasttix_ticket_categories_cache";

let categoryCache: { data: TicketCategory[]; timestamp: number } | null = null;
let inflightCategoryPromise: Promise<TicketCategory[]> | null = null;

function readCategoryCache(): { data: TicketCategory[]; timestamp: number } | null {
  if (categoryCache) return categoryCache;
  if (typeof window !== "undefined") {
    try {
      const raw = sessionStorage.getItem(SESSION_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          data: TicketCategory[];
          timestamp: number;
        };
        if (Array.isArray(parsed?.data) && typeof parsed.timestamp === "number") {
          categoryCache = parsed;
          return parsed;
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }
  return null;
}

function writeCategoryCache(data: TicketCategory[]): void {
  const entry = { data, timestamp: Date.now() };
  categoryCache = entry;
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(entry));
    } catch {
      // Ignore storage quota errors
    }
  }
}

export const ticketCategoryService = {
  getCached(): TicketCategory[] | null {
    return readCategoryCache()?.data || null;
  },

  clearCache(): void {
    categoryCache = null;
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
  }): Promise<TicketCategory[]> {
    if (!options?.forceRefresh) {
      const cached = readCategoryCache();
      if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        return cached.data;
      }
      if (inflightCategoryPromise) {
        return inflightCategoryPromise;
      }
    }

    const fetchPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/ticket-categories`, {
          cache: "no-store",
        });

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(
            errBody.message || "Gagal mengambil data kategori tiket dari server"
          );
        }

        const json: TicketCategoryListResponse = await res.json();
        const result = Array.isArray(json.data) ? json.data : [];
        writeCategoryCache(result);
        return result;
      } catch (err) {
        if (options?.throwOnError) {
          throw err;
        }
        console.warn("Ticket category API fetch failed:", err);
        return readCategoryCache()?.data || [];
      } finally {
        inflightCategoryPromise = null;
      }
    })();

    inflightCategoryPromise = fetchPromise;
    return fetchPromise;
  },

  async getById(id: number | string): Promise<TicketCategory | null> {
    try {
      const res = await fetch(`${API_BASE_URL}/ticket-categories/${id}`, {
        cache: "no-store",
      });

      if (!res.ok) {
        return null;
      }

      const json: TicketCategoryResponse = await res.json();
      return json.data || null;
    } catch (err) {
      console.warn(`Ticket category ${id} fetch error:`, err);
      return null;
    }
  },

  async create(payload: TicketCategoryPayload): Promise<TicketCategoryResponse> {
    const res = await authService.authFetch(`${API_BASE_URL}/ticket-categories`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal menambahkan kategori tiket");
    }

    this.clearCache();
    return data as TicketCategoryResponse;
  },

  async update(
    id: number | string,
    payload: Partial<TicketCategoryPayload>
  ): Promise<TicketCategoryResponse> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/ticket-categories/${id}`,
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
      throw new Error(data.message || "Gagal memperbarui kategori tiket");
    }

    this.clearCache();
    return data as TicketCategoryResponse;
  },

  async delete(id: number | string): Promise<{ message: string }> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/ticket-categories/${id}`,
      {
        method: "DELETE",
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal menghapus kategori tiket");
    }

    this.clearCache();
    return data;
  },
};
