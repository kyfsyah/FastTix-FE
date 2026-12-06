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

export const ticketCategoryService = {
  async getAll(options?: { throwOnError?: boolean }): Promise<TicketCategory[]> {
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
      return Array.isArray(json.data) ? json.data : [];
    } catch (err) {
      if (options?.throwOnError) {
        throw err;
      }
      console.warn("Ticket category API fetch failed:", err);
      return [];
    }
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

    return data;
  },
};
