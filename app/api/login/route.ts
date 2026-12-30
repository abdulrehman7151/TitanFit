import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import {
  assertSessionSecret,
  createSessionToken,
  sessionCookieName,
  sessionDurationSeconds,
} from "@/lib/session";
import { isSuperAdminEmail } from "@/lib/super-admin";
import {
  clearRateLimit,
  clientIp,
  isRateLimited,
  recordRateLimitEvent,
} from "@/lib/rate-limit";

// Brute-force speed bump: 10 failed logins per IP+email in 15 minutes.
const LOGIN_FAIL_LIMIT = 10;
const LOGIN_FAIL_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Please submit valid form data." },
      { status: 400 }
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("email" in body) ||
    !("password" in body) ||
    typeof body.email !== "string" ||
    typeof body.password !== "string" ||
    body.email.trim().length > 254 ||
    body.password.length === 0 ||
    body.password.length > 128
  ) {
    return NextResponse.json(
      { message: "Enter a valid email address and password." },
      { status: 400 }
    );
  }

  const email = body.email.trim().toLowerCase();
  const rateKey = `login:${clientIp(request)}:${email}`;

  if (isRateLimited(rateKey, LOGIN_FAIL_LIMIT, LOGIN_FAIL_WINDOW_MS)) {
    return NextResponse.json(
      { message: "Too many failed attempts. Please wait 15 minutes and try again." },
      { status: 429 }
    );
  }

  try {
    assertSessionSecret();

    const user = await prisma.gymSignup.findUnique({
      where: { email },
      select: { id: true, email: true, passwordHash: true },
    });

    if (
      !user?.passwordHash ||
      !(await verifyPassword(body.password, user.passwordHash))
    ) {
      recordRateLimitEvent(rateKey, LOGIN_FAIL_WINDOW_MS);
      return NextResponse.json(
        { message: "Invalid email or password." },
        { status: 401 }
      );
    }

    clearRateLimit(rateKey);

    const token = await createSessionToken(user.id, user.email);
    // Admins land on the platform panel; gym owners on their dashboard.
    // An admin-check failure must never block a valid gym login.
    let redirectTo = "/dashboard";
    try {
      if (await isSuperAdminEmail(user.email)) redirectTo = "/admin";
    } catch (adminError) {
      console.error("Admin check failed:", adminError);
    }
    const response = NextResponse.json({
      message: "Signed in successfully.",
      redirectTo,
    });
    response.cookies.set(sessionCookieName, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: sessionDurationSeconds,
    });

    return response;
  } catch (error) {
    console.error("Unable to sign in:", error);
    return NextResponse.json(
      { message: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
