import { authService } from "./auth";

export interface Singer {
  id: number;
  nama_penyanyi: string;
  nama_panggung?: string | null;
  genre?: string | null;
  tanggal_lahir?: string | null;
  asal?: string | null;
  deskripsi?: string | null;
  foto?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface SingerPayload {
  nama_penyanyi: string;
  nama_panggung?: string | null;
  genre?: string | null;
  tanggal_lahir?: string | null;
  asal?: string | null;
  deskripsi?: string | null;
  foto?: string | null;
}

export interface SingerResponse {
  message: string;
  data?: Singer;
}

export interface SingerListResponse {
  message: string;
  total: number;
  data: Singer[];
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

export const singerService = {
  async getAll(options?: { throwOnError?: boolean }): Promise<Singer[]> {
    try {
      const res = await fetch(`${API_BASE_URL}/singers`, {
        cache: "no-store",
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.message || "Gagal mengambil data penyanyi");
      }

      const json: SingerListResponse = await res.json();
      return Array.isArray(json.data) ? json.data : [];
    } catch (err) {
      if (options?.throwOnError) {
        throw err;
      }
      console.warn("Singer API fetch failed:", err);
      return [];
    }
  },

  async getById(id: number | string): Promise<Singer | null> {
    try {
      const res = await fetch(`${API_BASE_URL}/singers/${id}`, {
        cache: "no-store",
      });

      if (!res.ok) {
        return null;
      }

      const json: SingerResponse = await res.json();
      return json.data || null;
    } catch (err) {
      console.warn(`Singer ${id} fetch error:`, err);
      return null;
    }
  },

  async create(payload: SingerPayload): Promise<SingerResponse> {
    const res = await authService.authFetch(`${API_BASE_URL}/singers`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal menambahkan penyanyi");
    }

    return data as SingerResponse;
  },

  async update(
    id: number | string,
    payload: SingerPayload
  ): Promise<SingerResponse> {
    const res = await authService.authFetch(`${API_BASE_URL}/singers/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal memperbarui data penyanyi");
    }

    return data as SingerResponse;
  },

  async delete(id: number | string): Promise<{ message: string }> {
    const res = await authService.authFetch(`${API_BASE_URL}/singers/${id}`, {
      method: "DELETE",
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal menghapus penyanyi");
    }

    return data;
  },
};
