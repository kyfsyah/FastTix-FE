import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Define route classifications
const authRoutes = ["/login", "/register", "/forgot-password", "/verify-otp"];
const protectedRoutes = [
  "/profile",
  "/transactions",
  "/my-tickets",
  "/change-password",
  "/orders",
];
const dashboardAllowedRoles = new Set(["admin", "superadmin", "organizer"]);
const globalAdminRoles = new Set(["admin", "superadmin"]);
const adminOnlyDashboardRoutes = [
  "/dashboard/categories",
  "/dashboard/ticket-categories",
  "/dashboard/singers",
  "/dashboard/bands",
  "/dashboard/venues",
  "/dashboard/organizers",
  "/dashboard/users",
  "/dashboard/manage-user",
];

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

interface JwtPayload {
  role?: string;
  token_type?: string;
  exp?: number;
}

function decodeJwtPayload(token: string): JwtPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "="
    );
    const json = atob(padded);
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

const ROLE_CACHE_TTL_MS = 15_000;
const verifiedRoleCache = new Map<string, { role: string; expiresAt: number }>();
const inflightRoleChecks = new Map<string, Promise<string | null>>();

async function resolveVerifiedRole(accessToken: string): Promise<string | null> {
  const payload = decodeJwtPayload(accessToken);
  if (!payload || payload.token_type !== "access") {
    return null;
  }

  const claimRole = (payload.role || "").trim().toLowerCase();
  if (!dashboardAllowedRoles.has(claimRole)) {
    return null;
  }

  if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
    verifiedRoleCache.delete(accessToken);
    return null;
  }

  const cached = verifiedRoleCache.get(accessToken);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.role;
  }

  const existing = inflightRoleChecks.get(accessToken);
  if (existing) {
    return existing;
  }

  const checkPromise = (async () => {
    // Verify token signature & latest role from database via backend /profile
    try {
      const res = await fetch(`${API_BASE_URL}/profile`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      });

      if (!res.ok) {
        verifiedRoleCache.delete(accessToken);
        return null;
      }

      const data = (await res.json()) as { user?: { role?: string } };
      const freshRole = (data?.user?.role || "").trim().toLowerCase();
      if (!freshRole) {
        verifiedRoleCache.delete(accessToken);
        return null;
      }

      const tokenExpMs =
        typeof payload.exp === "number"
          ? payload.exp * 1000
          : Date.now() + ROLE_CACHE_TTL_MS;
      const expiresAt = Math.min(Date.now() + ROLE_CACHE_TTL_MS, tokenExpMs);

      if (verifiedRoleCache.size >= 200) {
        const oldestKey = verifiedRoleCache.keys().next().value;
        if (oldestKey) {
          verifiedRoleCache.delete(oldestKey);
        }
      }
      verifiedRoleCache.set(accessToken, { role: freshRole, expiresAt });

      return freshRole;
    } catch {
      // If backend is momentarily unreachable, enforce JWT expiration + claim check
      if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
        return null;
      }
      return claimRole;
    } finally {
      inflightRoleChecks.delete(accessToken);
    }
  })();

  inflightRoleChecks.set(accessToken, checkPromise);
  return checkPromise;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Read authentication tokens from cookies
  const accessToken = request.cookies.get("access_token")?.value;
  const refreshToken = request.cookies.get("refresh_token")?.value;
  const isAuthenticated = Boolean(accessToken || refreshToken);

  // Allow public organizer invitation onboarding route regardless of existing session
  if (pathname === "/organizer/register" || pathname.startsWith("/organizer/register/")) {
    return NextResponse.next();
  }

  // 1. Dashboard routes: allow ONLY admin, superadmin, or organizer; otherwise redirect to home (/)
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    if (!accessToken) {
      return NextResponse.redirect(new URL("/", request.url));
    }

    const role = await resolveVerifiedRole(accessToken);
    if (!role || !dashboardAllowedRoles.has(role)) {
      return NextResponse.redirect(new URL("/", request.url));
    }

    // Restrict AdminOnly dashboard sections from organizer role
    const isAdminOnlyRoute = adminOnlyDashboardRoutes.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`)
    );
    if (isAdminOnlyRoute && !globalAdminRoles.has(role)) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    return NextResponse.next();
  }

  // 2. Non-dashboard routes: redirect admin, superadmin, or organizer straight to /dashboard
  if (accessToken) {
    const role = await resolveVerifiedRole(accessToken);
    if (role && dashboardAllowedRoles.has(role)) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  // 3. If regular customer is already authenticated and visits login/register, redirect to home
  if (isAuthenticated && authRoutes.some((route) => pathname.startsWith(route))) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // 4. If user is NOT authenticated and visits a protected customer route, redirect to login
  if (!isAuthenticated && protectedRoutes.some((route) => pathname.startsWith(route))) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - api routes
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, images, svg icons
     */
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
