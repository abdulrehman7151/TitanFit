import { NextResponse } from "next/server";
import { Prisma } from "@/app/generated/prisma/client";
import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import {
  assertSessionSecret,
  createSessionToken,
  sessionCookieName,
  sessionDurationSeconds,
} from "@/lib/session";
import { isSuperAdminEmail } from "@/lib/super-admin";

type SignupInput = {
  fullName: string;
  email: string;
  phone: string;
  gymName: string;
  password: string;
};

function invalidField(value: unknown): string | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  const input = value as Record<string, unknown>;

  if (
    typeof input.fullName !== "string" ||
    input.fullName.trim().length === 0 ||
    input.fullName.trim().length > 120
  ) {
    return "fullName";
  }
  if (
    typeof input.email !== "string" ||
    input.email.trim().length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())
  ) {
    return "email";
  }
  if (
    typeof input.phone !== "string" ||
    input.phone.trim().length === 0 ||
    input.phone.trim().length > 40
  ) {
    return "phone";
  }
  if (
    typeof input.gymName !== "string" ||
    input.gymName.trim().length === 0 ||
    input.gymName.trim().length > 160
  ) {
    return "gymName";
  }
  if (
    typeof input.password !== "string" ||
    input.password.length < 8 ||
    input.password.length > 128 ||
    !/[A-Za-z]/.test(input.password) ||
    !/[0-9]/.test(input.password)
  ) {
    return "password";
  }

  return null;
}

function isSignupInput(value: unknown): value is SignupInput {
  return invalidField(value) === null && typeof value === "object" && value !== null;
}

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

  if (!isSignupInput(body)) {
    const field = invalidField(body);
    return NextResponse.json(
      {
        message:
          field === "password"
            ? "Password must be at least 8 characters and include both letters and numbers."
            : "Please complete all fields with valid information.",
        field,
      },
      { status: 400 }
    );
  }

  try {
    assertSessionSecret();
    const passwordHash = await hashPassword(body.password);
    const user = await prisma.gymSignup.create({
      data: {
        fullName: body.fullName.trim(),
        email: body.email.trim().toLowerCase(),
        phone: body.phone.trim(),
        gymName: body.gymName.trim(),
        passwordHash,
      },
      select: { id: true, email: true },
    });

    const token = await createSessionToken(user.id, user.email);
    // SuperAdmins land on the platform panel; gym owners on their dashboard.
    // A SuperAdmin-check failure must never block a valid signup.
    let redirectTo = "/dashboard";
    try {
      if (await isSuperAdminEmail(user.email)) redirectTo = "/admin";
    } catch (adminError) {
      console.error("SuperAdmin check failed:", adminError);
    }
    const response = NextResponse.json(
      { message: "Your account has been created.", redirectTo },
      { status: 201 }
    );
    response.cookies.set(sessionCookieName, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: sessionDurationSeconds,
    });

    return response;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { message: "An account with this email already exists.", field: "email" },
        { status: 409 }
      );
    }

    console.error("Unable to save signup:", error);
    return NextResponse.json(
      { message: "Unable to save your account details. Please try again." },
      { status: 500 }
    );
  }
}
