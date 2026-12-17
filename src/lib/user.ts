import { authService } from "./auth";

export interface RoleItem {
  id: number;
  nama_role: string;
  created_at?: string;
  updated_at?: string;
}

export interface ManagedUser {
  id: number;
  nama: string;
  email: string;
  no_hp?: string | null;
  avatar_url?: string | null;
  role_id: number;
  role: string;
  created_at?: string;
  updated_at?: string;
}

export interface CreateUserPayload {
  nama: string;
  email: string;
  password: string;
  no_hp?: string | null;
  role_id: number;
}

export interface UpdateUserPayload {
  nama?: string;
  email?: string;
  password?: string;
  no_hp?: string | null;
  role_id?: number;
}

export interface UserResponse {
  message: string;
  data?: ManagedUser;
}

export interface UserListResponse {
  message: string;
  total: number;
  data: ManagedUser[];
}

export interface RoleListResponse {
  message: string;
  total: number;
  data: RoleItem[];
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

export const userService = {
  async getRoles(options?: { throwOnError?: boolean }): Promise<RoleItem[]> {
    try {
      const res = await authService.authFetch(`${API_BASE_URL}/roles`, {
        method: "GET",
        cache: "no-store",
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.message || "Failed to load roles");
      }

      const list = (json as RoleListResponse).data;
      return Array.isArray(list) ? list : [];
    } catch (err) {
      if (options?.throwOnError) {
        throw err;
      }
      console.warn("Roles API fetch failed:", err);
      return [];
    }
  },

  async getAll(
    params?: { role?: string; search?: string },
    options?: { throwOnError?: boolean }
  ): Promise<ManagedUser[]> {
    try {
      const query = new URLSearchParams();
      if (params?.role?.trim()) {
        query.set("role", params.role.trim());
      }
      if (params?.search?.trim()) {
        query.set("search", params.search.trim());
      }

      const qs = query.toString();
      const url = qs ? `${API_BASE_URL}/users?${qs}` : `${API_BASE_URL}/users`;

      const res = await authService.authFetch(url, {
        method: "GET",
        cache: "no-store",
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.message || "Failed to load users");
      }

      const list = (json as UserListResponse).data;
      return Array.isArray(list) ? list : [];
    } catch (err) {
      if (options?.throwOnError) {
        throw err;
      }
      console.warn("Users API fetch failed:", err);
      return [];
    }
  },

  async getById(id: number | string): Promise<ManagedUser> {
    const res = await authService.authFetch(`${API_BASE_URL}/users/${id}`, {
      method: "GET",
      cache: "no-store",
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.message || "Failed to load user details");
    }

    const user = (json as UserResponse).data;
    if (!user) {
      throw new Error("User not found");
    }

    return user;
  },

  async create(payload: CreateUserPayload): Promise<UserResponse> {
    const res = await authService.authFetch(`${API_BASE_URL}/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Failed to create user");
    }

    return data as UserResponse;
  },

  async update(
    id: number | string,
    payload: UpdateUserPayload
  ): Promise<UserResponse> {
    const res = await authService.authFetch(`${API_BASE_URL}/users/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Failed to update user");
    }

    return data as UserResponse;
  },

  async delete(id: number | string): Promise<{ message: string }> {
    const res = await authService.authFetch(`${API_BASE_URL}/users/${id}`, {
      method: "DELETE",
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Failed to delete user");
    }

    return data as { message: string };
  },
};
