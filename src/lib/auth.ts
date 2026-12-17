import { validatePhotoFile } from "./photoValidation";

export const USER_PROFILE_UPDATED_EVENT = "fasttix:user-updated";
export const PROFILE_UPDATED_EVENT = USER_PROFILE_UPDATED_EVENT;

export interface User {
  id: number;
  nama: string;
  email: string;
  no_hp?: string;
  avatar_url?: string | null;
  role_id: number;
  role?: string;
  created_at?: string;
  updated_at?: string;
}

export interface LoginResponse {
  message: string;
  token: string;
  refresh_token?: string;
  user: User;
}

export interface RefreshResponse {
  message: string;
  token: string;
  refresh_token: string;
}

export interface RegisterResponse {
  message: string;
}

export interface ProfileResponse {
  message: string;
  user: User;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  nama: string;
  email: string;
  password: string;
  no_hp?: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

export interface ChangePasswordResponse {
  message: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ForgotPasswordResponse {
  message: string;
}

export interface ResetPasswordPayload {
  email: string;
  otp: string;
  new_password: string;
  confirm_password: string;
}

export interface ResetPasswordResponse {
  message: string;
}

export interface UpdateProfilePayload {
  nama: string;
}

export function isValidEmailFormat(email: string): boolean {
  const clean = email.trim();
  if (!clean || clean.length > 150) return false;
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(clean);
}

export interface ApiError {
  message: string;
  error?: string;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

export function getSafeRedirectPath(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return null;
  }
  return trimmed;
}

// Helper to manage cookies for Next.js middleware and SSR
function setCookie(name: string, value: string, days = 7) {
  if (typeof document === "undefined") return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

function deleteCookie(name: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
}

// Mutex to prevent multiple parallel refresh token calls
let refreshPromise: Promise<string | null> | null = null;

// Short-lived cache & deduplication for GET /api/profile
const PROFILE_CACHE_TTL_MS = 60_000;
let cachedProfileResponse: { data: ProfileResponse; timestamp: number } | null =
  null;
let inflightProfilePromise: Promise<ProfileResponse> | null = null;

export const authService = {
  async login(payload: LoginPayload): Promise<LoginResponse> {
    const res = await fetch(`${API_BASE_URL}/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const errorMsg =
        res.status === 429
          ? data.message || "Terlalu banyak percobaan login. Silakan coba lagi beberapa saat."
          : data.message || "Terjadi kesalahan saat login";
      throw new Error(errorMsg);
    }

    // Save tokens and user profile in localStorage and cookies
    if (typeof window !== "undefined") {
      if (data.token) {
        localStorage.setItem("access_token", data.token);
        setCookie("access_token", data.token, 1); // 1 day
      }
      if (data.refresh_token) {
        localStorage.setItem("refresh_token", data.refresh_token);
        setCookie("refresh_token", data.refresh_token, 7); // 7 days
      }
      if (data.user) {
        localStorage.setItem("user_profile", JSON.stringify(data.user));
        // Login query does not select avatar_url; force getProfile() to fetch full profile.
        cachedProfileResponse = null;
      }
    }

    return data as LoginResponse;
  },

  async register(payload: RegisterPayload): Promise<RegisterResponse> {
    const res = await fetch(`${API_BASE_URL}/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const errorMsg =
        res.status === 429
          ? data.message || "Terlalu banyak permintaan registrasi. Silakan coba lagi nanti."
          : data.message || "Terjadi kesalahan saat registrasi";
      throw new Error(errorMsg);
    }

    return data as RegisterResponse;
  },

  /**
   * Refreshes the access token using the stored refresh_token.
   * Handles token rotation and updates both localStorage and cookies.
   */
  async refreshToken(): Promise<string | null> {
    const currentRefreshToken = this.getRefreshToken();
    if (!currentRefreshToken) {
      this.clearSession();
      return null;
    }

    // If a refresh is already in progress, reuse the existing promise
    if (refreshPromise) {
      return refreshPromise;
    }

    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/refresh`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ refresh_token: currentRefreshToken }),
        });

        if (!res.ok) {
          // Hanya hapus sesi jika backend secara eksplisit menolak refresh token (400/401/403).
          // Jangan logout paksa user jika terkena rate-limit sementara (429) atau error server (5xx).
          if (res.status === 400 || res.status === 401 || res.status === 403) {
            this.clearSession();
          }
          return null;
        }

        const data: RefreshResponse = await res.json();

        if (data.token) {
          if (typeof window !== "undefined") {
            localStorage.setItem("access_token", data.token);
            setCookie("access_token", data.token, 1);

            if (data.refresh_token) {
              localStorage.setItem("refresh_token", data.refresh_token);
              setCookie("refresh_token", data.refresh_token, 7);
            }
          }
          return data.token;
        }

        this.clearSession();
        return null;
      } catch (err) {
        console.warn("Refresh token request failed:", err);
        return null;
      } finally {
        refreshPromise = null;
      }
    })();

    return refreshPromise;
  },

  /**
   * Wrapper for fetch that automatically attaches the Bearer token
   * and handles transparent silent refresh on 401 Unauthorized responses.
   */
  async authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
    const token = this.getToken();

    const headers = new Headers(init.headers || {});
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    let response = await fetch(input, { ...init, headers });

    // If 401 Unauthorized, attempt token refresh and retry request
    if (response.status === 401) {
      const newToken = await this.refreshToken();
      if (newToken) {
        headers.set("Authorization", `Bearer ${newToken}`);
        response = await fetch(input, { ...init, headers });
      }
    }

    return response;
  },

  async getProfile(options?: {
    forceRefresh?: boolean;
  }): Promise<ProfileResponse> {
    if (
      !options?.forceRefresh &&
      cachedProfileResponse &&
      Date.now() - cachedProfileResponse.timestamp < PROFILE_CACHE_TTL_MS
    ) {
      return cachedProfileResponse.data;
    }

    if (!options?.forceRefresh && inflightProfilePromise) {
      return inflightProfilePromise;
    }

    inflightProfilePromise = (async () => {
      try {
        const res = await this.authFetch(`${API_BASE_URL}/profile`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          const errorMsg = data.message || "Gagal mengambil profil";
          throw new Error(errorMsg);
        }

        const profileResp = data as ProfileResponse;
        if (profileResp.user) {
          profileResp.user = this.syncStoredUser(
            profileResp.user,
            profileResp.message || "OK"
          );
        } else {
          cachedProfileResponse = {
            data: profileResp,
            timestamp: Date.now(),
          };
        }
        return profileResp;
      } finally {
        inflightProfilePromise = null;
      }
    })();

    return inflightProfilePromise;
  },

  clearSession(): void {
    cachedProfileResponse = null;
    inflightProfilePromise = null;
    if (typeof window !== "undefined") {
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      localStorage.removeItem("user_profile");
      deleteCookie("access_token");
      deleteCookie("refresh_token");
      window.dispatchEvent(
        new CustomEvent(USER_PROFILE_UPDATED_EVENT, { detail: null })
      );
      try {
        const prefixes = [
          "fasttix_events_cache_",
          "fasttix_event_detail_",
          "fasttix_event_tickets_cache_",
          "fasttix_ticket_categories_cache",
          "fasttix_venue_areas_cache_",
        ];
        const keysToRemove: string[] = [];
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (k && prefixes.some((p) => k.startsWith(p))) {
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
   * Revokes the active refresh_token on the backend (POST /api/logout)
   * and always clears local session data (localStorage & cookies).
   */
  async logout(): Promise<void> {
    const currentRefreshToken = this.getRefreshToken();

    try {
      if (currentRefreshToken) {
        await fetch(`${API_BASE_URL}/logout`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ refresh_token: currentRefreshToken }),
        });
      }
    } catch (err) {
      console.warn("Logout API request failed, clearing local session:", err);
    } finally {
      this.clearSession();
    }
  },

  async changePassword(
    payload: ChangePasswordPayload
  ): Promise<ChangePasswordResponse> {
    if (!this.getToken()) {
      this.clearSession();
      throw new Error(
        "Your login session is invalid or has expired. Please sign in again."
      );
    }

    const res = await this.authFetch(`${API_BASE_URL}/change-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (res.status === 401) {
        this.clearSession();
        throw new Error(
          data.message ||
            "Your login session is invalid or has expired. Please sign in again."
        );
      }
      if (res.status === 429) {
        throw new Error(
          data.message ||
            "Too many password change attempts. Please try again later."
        );
      }
      throw new Error(
        data.message || "Failed to update password. Please try again."
      );
    }

    return data as ChangePasswordResponse;
  },

  async forgotPassword(
    payload: ForgotPasswordPayload
  ): Promise<ForgotPasswordResponse> {
    const cleanEmail = payload.email.trim().toLowerCase();
    const res = await fetch(`${API_BASE_URL}/forgot-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: cleanEmail }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (res.status === 429) {
        throw new Error(
          data.message ||
            "Too many OTP requests. Please wait a few minutes and try again."
        );
      }
      throw new Error(
        data.message || "Failed to send OTP request. Please try again."
      );
    }

    return data as ForgotPasswordResponse;
  },

  async resetPassword(
    payload: ResetPasswordPayload
  ): Promise<ResetPasswordResponse> {
    const res = await fetch(`${API_BASE_URL}/reset-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: payload.email.trim().toLowerCase(),
        otp: payload.otp.trim(),
        new_password: payload.new_password,
        confirm_password: payload.confirm_password,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (res.status === 429) {
        throw new Error(
          data.message ||
            "Maximum OTP attempts reached or rate limited. Please request a new OTP."
        );
      }
      throw new Error(
        data.message ||
          "Failed to reset password. Please check your OTP and try again."
      );
    }

    return data as ResetPasswordResponse;
  },

  syncStoredUser(user: User, message = "OK"): User {
    const normalized: User = {
      ...user,
      avatar_url: user.avatar_url ? user.avatar_url : null,
    };
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("user_profile", JSON.stringify(normalized));
        localStorage.removeItem(`fasttix_avatar_${normalized.id}`);
      } catch {
        // Ignore storage errors
      }
      cachedProfileResponse = {
        data: { message, user: normalized },
        timestamp: Date.now(),
      };
      window.dispatchEvent(
        new CustomEvent<User | null>(USER_PROFILE_UPDATED_EVENT, {
          detail: normalized,
        })
      );
    }
    return normalized;
  },

  async parseProfileMutationResponse(
    res: Response,
    fallbackError: string
  ): Promise<ProfileResponse> {
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.user) {
      if (res.status === 401) {
        this.clearSession();
      }
      throw new Error(data.message || fallbackError);
    }

    const profileResp = data as ProfileResponse;
    profileResp.user = this.syncStoredUser(
      profileResp.user,
      profileResp.message || "OK"
    );
    return profileResp;
  },

  async updateProfileName(
    payload: UpdateProfilePayload
  ): Promise<ProfileResponse> {
    if (!this.getToken()) {
      this.clearSession();
      throw new Error(
        "Your login session is invalid or has expired. Please sign in again."
      );
    }

    const cleanName = payload.nama.trim();
    if (!cleanName) {
      throw new Error("Full name is required.");
    }

    const res = await this.authFetch(`${API_BASE_URL}/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ nama: cleanName }),
    });

    return this.parseProfileMutationResponse(
      res,
      "Failed to update profile name."
    );
  },

  async uploadMyAvatar(
    file: File,
    replace = false
  ): Promise<ProfileResponse> {
    if (!this.getToken()) {
      this.clearSession();
      throw new Error(
        "Your login session is invalid or has expired. Please sign in again."
      );
    }

    const validationError = validatePhotoFile(file);
    if (validationError) {
      throw new Error(validationError);
    }

    const formData = new FormData();
    formData.append("file", file);

    const res = await this.authFetch(`${API_BASE_URL}/profile/avatar`, {
      method: replace ? "PUT" : "POST",
      body: formData,
    });

    return this.parseProfileMutationResponse(
      res,
      "Failed to upload profile photo."
    );
  },

  async deleteMyAvatar(): Promise<ProfileResponse> {
    if (!this.getToken()) {
      this.clearSession();
      throw new Error(
        "Your login session is invalid or has expired. Please sign in again."
      );
    }

    const res = await this.authFetch(`${API_BASE_URL}/profile/avatar`, {
      method: "DELETE",
    });

    return this.parseProfileMutationResponse(
      res,
      "Failed to remove profile photo."
    );
  },

  getToken(): string | null {
    if (typeof window !== "undefined") {
      return localStorage.getItem("access_token");
    }
    return null;
  },

  getRefreshToken(): string | null {
    if (typeof window !== "undefined") {
      return localStorage.getItem("refresh_token");
    }
    return null;
  },

  getUser(): User | null {
    if (typeof window !== "undefined") {
      const user = localStorage.getItem("user_profile");
      if (user) {
        try {
          return JSON.parse(user) as User;
        } catch {
          return null;
        }
      }
    }
    return null;
  },

  isAuthenticated(): boolean {
    return !!this.getToken();
  },

  isGlobalAdmin(user?: User | null): boolean {
    const target = user === undefined ? this.getUser() : user;
    const role = target?.role?.trim().toLowerCase() || "";
    return role === "admin" || role === "superadmin";
  },

  isAdminOrOrganizer(user?: User | null): boolean {
    const target = user === undefined ? this.getUser() : user;
    const role = target?.role?.trim().toLowerCase() || "";
    return role === "admin" || role === "superadmin" || role === "organizer";
  },

  getCacheScope(): string {
    const user = this.getUser();
    return user?.id ? `user:${user.id}` : "anon";
  },
};
