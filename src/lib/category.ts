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

export const categoryService = {
  async getAll(options?: { throwOnError?: boolean }): Promise<EventCategory[]> {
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
      return Array.isArray(json.data) ? json.data : [];
    } catch (err) {
      if (options?.throwOnError) {
        throw err;
      }
      console.warn("Category API fetch skipped, using fallback categories:", err);
      return [];
    }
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

    return data;
  },
};
