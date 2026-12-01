import { NextResponse, type NextRequest } from "next/server";

/** Debe coincidir con AUTH_PRESENCE_COOKIE en session-storage.ts */
const AUTH_PRESENCE_COOKIE = "arreo-auth";

const PUBLIC_EXACT = new Set([
  "/",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/~offline",
]);

const PUBLIC_PREFIXES = ["/onboarding"];

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/animals",
  "/activities",
  "/corrales",
  "/novedades",
  "/users",
  "/finanzas",
  "/reports",
  "/chat",
  "/achievements",
  "/subscription",
  "/settings",
  "/sync-status",
];

function isPublic(pathname: string) {
  if (PUBLIC_EXACT.has(pathname)) return true;
  return PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isProtected(pathname: string) {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!isProtected(pathname) || isPublic(pathname)) {
    return NextResponse.next();
  }

  const hasSession = request.cookies.get(AUTH_PRESENCE_COOKIE)?.value === "1";
  if (hasSession) return NextResponse.next();

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/animals/:path*",
    "/activities/:path*",
    "/corrales/:path*",
    "/novedades/:path*",
    "/users/:path*",
    "/finanzas/:path*",
    "/reports/:path*",
    "/chat/:path*",
    "/achievements/:path*",
    "/subscription/:path*",
    "/settings/:path*",
    "/sync-status/:path*",
    "/dashboard",
    "/animals",
    "/activities",
    "/corrales",
    "/novedades",
    "/users",
    "/finanzas",
    "/reports",
    "/chat",
    "/achievements",
    "/subscription",
    "/settings",
    "/sync-status",
  ],
};
