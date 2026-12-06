import { authService } from "./auth";

export interface Band {
  id: number;
  nama_band: string;
  genre?: string | null;
  tahun_berdiri?: number | null;
  asal?: string | null;
  deskripsi?: string | null;
  foto?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface BandPayload {
  nama_band: string;
  genre?: string | null;
  tahun_berdiri?: number | null;
  asal?: string | null;
  deskripsi?: string | null;
  foto?: string | null;
}

export interface BandResponse {
  message: string;
  data?: Band;
}

export interface BandListResponse {
  message: string;
  total: number;
  data: Band[];
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

export const bandService = {
  async getAll(options?: { throwOnError?: boolean }): Promise<Band[]> {
    try {
      const res = await fetch(`${API_BASE_URL}/bands`, {
        cache: "no-store",
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.message || "Gagal mengambil data band");
      }

      const json: BandListResponse = await res.json();
      return Array.isArray(json.data) ? json.data : [];
    } catch (err) {
      if (options?.throwOnError) {
        throw err;
      }
      console.warn("Band API fetch failed:", err);
      return [];
    }
  },

  async getById(id: number | string): Promise<Band | null> {
    try {
      const res = await fetch(`${API_BASE_URL}/bands/${id}`, {
        cache: "no-store",
      });

      if (!res.ok) {
        return null;
      }

      const json: BandResponse = await res.json();
      return json.data || null;
    } catch (err) {
      console.warn(`Band ${id} fetch error:`, err);
      return null;
    }
  },

  async create(payload: BandPayload): Promise<BandResponse> {
    const res = await authService.authFetch(`${API_BASE_URL}/bands`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal menambahkan band");
    }

    return data as BandResponse;
  },

  async update(
    id: number | string,
    payload: BandPayload
  ): Promise<BandResponse> {
    const res = await authService.authFetch(`${API_BASE_URL}/bands/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal memperbarui data band");
    }

    return data as BandResponse;
  },

  async delete(id: number | string): Promise<{ message: string }> {
    const res = await authService.authFetch(`${API_BASE_URL}/bands/${id}`, {
      method: "DELETE",
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal menghapus band");
    }

    return data;
  },
};
