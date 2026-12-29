import { NextResponse, type NextRequest } from "next/server";
import { sessionCookieName, verifySessionToken } from "@/lib/session";

const publicPages = new Set(["/login", "/signup", "/forgot-password", "/reset-password"]);
const publicAssets = new Set([
  "/icon.svg",
  "/favicon.ico",
  "/apple-icon",
  "/apple-icon.png",
  "/opengraph-image",
  "/twitter-image",
  "/manifest.webmanifest",
  "/robots.txt",
]);
const publicApiRoutes = new Set([
  "/api/signup",
  "/api/login",
  "/api/logout",
  "/api/forgot-password",
  "/api/reset-password",
  "/api/cron/expire-member-fees",
  "/api/health/role",
]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (publicAssets.has(pathname)) {
    return NextResponse.next();
  }

  const session = await verifySessionToken(
    request.cookies.get(sessionCookieName)?.value
  );

  if (publicPages.has(pathname)) {
    return session
      ? NextResponse.redirect(new URL("/dashboard", request.url))
      : NextResponse.next();
  }

  if (publicApiRoutes.has(pathname)) {
    return NextResponse.next();
  }

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ message: "Authentication required." }, { status: 401 });
    }

    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (pathname === "/") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/|favicon\\.ico|icon\\.svg|apple-icon|opengraph-image|twitter-image|manifest\\.webmanifest|robots\\.txt).*)",
  ],
};
