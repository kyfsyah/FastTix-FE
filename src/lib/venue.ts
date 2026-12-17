import { authService } from "./auth";
import { validatePhotoFile } from "./photoValidation";

export interface VenueSeat {
  id: number;
  venue_area_id: number;
  nomor_kursi: string;
  baris?: string | null;
  created_at?: string;
}

export interface SeatPaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface VenueArea {
  id: number;
  venue_id: number;
  nama_area: string;
  tipe: "standing" | "seating" | string;
  kapasitas: number;
  created_at?: string;
  seats?: VenueSeat[];
}

export interface Venue {
  id: number;
  nama: string;
  alamat: string;
  kota: string;
  provinsi?: string | null;
  negara?: string | null;
  deskripsi?: string | null;
  foto?: string | null;
  layout_image_url?: string | null;
  kapasitas_total: number;
  created_at?: string;
  updated_at?: string;
  areas?: VenueArea[];
}

export interface VenuePayload {
  nama: string;
  alamat: string;
  kota: string;
  provinsi?: string | null;
  negara?: string | null;
  deskripsi?: string | null;
  foto?: string | null;
  layout_image_url?: string | null;
  kapasitas_total: number;
}

export interface VenueAreaPayload {
  nama_area: string;
  tipe: "standing" | "seating";
  kapasitas: number;
}

export interface VenueSeatPayload {
  nomor_kursi: string;
  baris?: string | null;
}

export interface BulkVenueSeatPayload {
  rows: string[];
  start_number: number;
  end_number: number;
  prefix?: string;
  separator?: string;
}

export interface BulkVenueSeatResponse {
  message: string;
  data: {
    created_count: number;
    skipped_count: number;
    seats: VenueSeat[];
  };
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

const AREAS_CACHE_TTL_MS = 60_000;
const SESSION_AREAS_PREFIX = "fasttix_venue_areas_cache_";
const areasMemoryCache = new Map<
  string,
  { data: VenueArea[]; timestamp: number }
>();
const inflightAreasRequests = new Map<string, Promise<VenueArea[]>>();

function readAreasCache(
  key: string
): { data: VenueArea[]; timestamp: number } | null {
  const mem = areasMemoryCache.get(key);
  if (mem) return mem;
  if (typeof window !== "undefined") {
    try {
      const raw = sessionStorage.getItem(`${SESSION_AREAS_PREFIX}${key}`);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          data: VenueArea[];
          timestamp: number;
        };
        if (Array.isArray(parsed?.data) && typeof parsed.timestamp === "number") {
          areasMemoryCache.set(key, parsed);
          return parsed;
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }
  return null;
}

function writeAreasCache(key: string, data: VenueArea[]): void {
  const entry = { data, timestamp: Date.now() };
  areasMemoryCache.set(key, entry);
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(
        `${SESSION_AREAS_PREFIX}${key}`,
        JSON.stringify(entry)
      );
    } catch {
      // Ignore storage quota errors
    }
  }
}

export const venueService = {
  getCachedAreas(venueId: number | string): VenueArea[] | null {
    const key = String(venueId).trim();
    if (!key) return null;
    return readAreasCache(key)?.data || null;
  },

  clearAreasCache(venueId?: number | string): void {
    if (venueId !== undefined) {
      const key = String(venueId).trim();
      if (key) {
        areasMemoryCache.delete(key);
        if (typeof window !== "undefined") {
          try {
            sessionStorage.removeItem(`${SESSION_AREAS_PREFIX}${key}`);
          } catch {
            // Ignore storage errors
          }
        }
      }
      return;
    }

    areasMemoryCache.clear();
    if (typeof window !== "undefined") {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (k && k.startsWith(SESSION_AREAS_PREFIX)) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach((k) => sessionStorage.removeItem(k));
      } catch {
        // Ignore storage errors
      }
    }
  },
  async getAll(options?: { throwOnError?: boolean }): Promise<Venue[]> {
    try {
      const res = await fetch(`${API_BASE_URL}/venues`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.message || "Failed to load venues");
      }
      return Array.isArray(json.data) ? json.data : [];
    } catch (err) {
      if (options?.throwOnError) {
        throw err;
      }
      console.warn("Venues API fetch failed:", err);
      return [];
    }
  },

  async getById(id: number | string): Promise<Venue> {
    const res = await fetch(`${API_BASE_URL}/venues/${id}`, {
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.data) {
      throw new Error(json.message || "Venue not found");
    }
    return json.data as Venue;
  },

  async create(payload: VenuePayload): Promise<{ message: string; data?: Venue }> {
    const res = await authService.authFetch(`${API_BASE_URL}/venues`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Failed to create venue");
    }
    return data;
  },

  async update(
    id: number | string,
    payload: VenuePayload
  ): Promise<{ message: string; data?: Venue }> {
    const res = await authService.authFetch(`${API_BASE_URL}/venues/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Failed to update venue");
    }
    return data;
  },

  async delete(id: number | string): Promise<{ message: string }> {
    const res = await authService.authFetch(`${API_BASE_URL}/venues/${id}`, {
      method: "DELETE",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Failed to delete venue");
    }
    return data;
  },

  async uploadLayout(
    venueId: number | string,
    file: File,
    replace = false
  ): Promise<{ message: string; data: Venue }> {
    const validationError = validatePhotoFile(file);
    if (validationError) {
      throw new Error(validationError);
    }

    const formData = new FormData();
    formData.append("file", file);

    const res = await authService.authFetch(
      `${API_BASE_URL}/venues/${venueId}/layout`,
      {
        method: replace ? "PUT" : "POST",
        body: formData,
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.data) {
      throw new Error(data.message || "Failed to upload venue layout");
    }
    return data as { message: string; data: Venue };
  },

  async deleteLayout(
    venueId: number | string
  ): Promise<{ message: string; data: Venue }> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/venues/${venueId}/layout`,
      {
        method: "DELETE",
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.data) {
      throw new Error(data.message || "Failed to delete venue layout");
    }
    return data as { message: string; data: Venue };
  },

  async getAreas(
    venueId: number | string,
    options?: { throwOnError?: boolean; forceRefresh?: boolean }
  ): Promise<VenueArea[]> {
    const key = String(venueId).trim();
    if (key && !options?.forceRefresh) {
      const cached = readAreasCache(key);
      if (cached && Date.now() - cached.timestamp < AREAS_CACHE_TTL_MS) {
        return cached.data;
      }
      const existing = inflightAreasRequests.get(key);
      if (existing) {
        return existing;
      }
    }

    const fetchPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/venues/${venueId}/areas`, {
          cache: "no-store",
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json.message || "Failed to load venue areas");
        }
        const areas = Array.isArray(json.data) ? json.data : [];
        if (key) {
          writeAreasCache(key, areas);
        }
        return areas;
      } catch (err) {
        if (options?.throwOnError) {
          throw err;
        }
        console.warn("Venue areas fetch failed:", err);
        return key ? readAreasCache(key)?.data || [] : [];
      } finally {
        if (key) {
          inflightAreasRequests.delete(key);
        }
      }
    })();

    if (key) {
      inflightAreasRequests.set(key, fetchPromise);
    }
    return fetchPromise;
  },

  async createArea(
    venueId: number | string,
    payload: VenueAreaPayload
  ): Promise<{ message: string; data?: VenueArea }> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/venues/${venueId}/areas`,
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
      throw new Error(data.message || "Failed to create venue area");
    }
    this.clearAreasCache(venueId);
    return data;
  },

  async updateArea(
    areaId: number | string,
    payload: VenueAreaPayload
  ): Promise<{ message: string; data?: VenueArea }> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/venue-areas/${areaId}`,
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
      throw new Error(data.message || "Failed to update venue area");
    }
    this.clearAreasCache();
    return data;
  },

  async deleteArea(areaId: number | string): Promise<{ message: string }> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/venue-areas/${areaId}`,
      {
        method: "DELETE",
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Failed to delete venue area");
    }
    this.clearAreasCache();
    return data;
  },

  async getSeats(
    areaId: number | string,
    page = 1,
    limit = 20
  ): Promise<{ data: VenueSeat[]; pagination: SeatPaginationMeta }> {
    const res = await fetch(
      `${API_BASE_URL}/venue-areas/${areaId}/seats?page=${page}&limit=${limit}`,
      {
        cache: "no-store",
      }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.message || "Failed to load venue seats");
    }
    return {
      data: Array.isArray(json.data) ? json.data : [],
      pagination: json.pagination || {
        page,
        limit,
        total: 0,
        total_pages: 0,
      },
    };
  },

  async createSeat(
    areaId: number | string,
    payload: VenueSeatPayload
  ): Promise<{ message: string; data?: VenueSeat }> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/venue-areas/${areaId}/seats`,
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
      throw new Error(data.message || "Failed to create venue seat");
    }
    return data;
  },

  async createBulkSeats(
    areaId: number | string,
    payload: BulkVenueSeatPayload
  ): Promise<BulkVenueSeatResponse> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/venue-areas/${areaId}/seats/bulk`,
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
      throw new Error(data.message || "Failed to bulk create venue seats");
    }
    return data as BulkVenueSeatResponse;
  },

  async updateSeat(
    seatId: number | string,
    payload: VenueSeatPayload
  ): Promise<{ message: string; data?: VenueSeat }> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/venue-seats/${seatId}`,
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
      throw new Error(data.message || "Failed to update venue seat");
    }
    return data;
  },

  async deleteSeat(seatId: number | string): Promise<{ message: string }> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/venue-seats/${seatId}`,
      {
        method: "DELETE",
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Failed to delete venue seat");
    }
    return data;
  },
};
