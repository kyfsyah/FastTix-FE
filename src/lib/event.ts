import { authService } from "./auth";
import { EventCategory } from "./category";

export interface EventVenue {
  id: number;
  nama: string;
  alamat?: string;
  kota?: string;
  provinsi?: string;
  kapasitas?: number;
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

export const eventService = {
  /**
   * GET /api/events — Fetch events (optional status query filter).
   * Pass { authenticated: true } in dashboard views so admin/organizer can also see draft events.
   */
  async getAll(
    status?: string,
    options?: { authenticated?: boolean; throwOnError?: boolean }
  ): Promise<BackendEvent[]> {
    try {
      const query = status ? `?status=${encodeURIComponent(status)}` : "";
      const url = `${API_BASE_URL}/events${query}`;
      const res = options?.authenticated
        ? await authService.authFetch(url, { cache: "no-store" })
        : await fetch(url, { cache: "no-store" });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.message || "Gagal mengambil daftar event dari server");
      }

      const json: EventListResponse = await res.json();
      return Array.isArray(json.data) ? json.data : [];
    } catch (err) {
      if (options?.throwOnError) {
        throw err;
      }
      console.warn("Event API getAll skipped, using fallback data:", err);
      return [];
    }
  },

  /**
   * GET /api/events/:id — Fetch a single event with preloaded Venue, Organizer, Category, and Performers.
   */
  async getById(
    id: number | string,
    options?: { authenticated?: boolean }
  ): Promise<BackendEvent | null> {
    try {
      const url = `${API_BASE_URL}/events/${id}`;
      const res = options?.authenticated
        ? await authService.authFetch(url, { cache: "no-store" })
        : await fetch(url, { cache: "no-store" });

      if (!res.ok) {
        return null;
      }

      const json: EventDetailResponse = await res.json();
      return json.data || null;
    } catch (err) {
      console.warn(`Event API getById(${id}) failed, using fallback data:`, err);
      return null;
    }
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

    return data as EventDetailResponse;
  },

  /**
   * PUT /api/events/:id — Update an existing event (Admin or Organizer only).
   */
  async update(id: number | string, payload: Partial<EventPayload>): Promise<EventDetailResponse> {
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

    return data;
  },
};
