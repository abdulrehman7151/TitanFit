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

type SignupInput = {
  fullName: string;
  email: string;
  phone: string;
  gymName: string;
  password: string;
};

function isSignupInput(value: unknown): value is SignupInput {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const input = value as Record<string, unknown>;
  return (
    typeof input.fullName === "string" &&
    input.fullName.trim().length > 0 &&
    input.fullName.trim().length <= 120 &&
    typeof input.email === "string" &&
    input.email.trim().length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim()) &&
    typeof input.phone === "string" &&
    input.phone.trim().length > 0 &&
    input.phone.trim().length <= 40 &&
    typeof input.gymName === "string" &&
    input.gymName.trim().length > 0 &&
    input.gymName.trim().length <= 160 &&
    typeof input.password === "string" &&
    input.password.length >= 8 &&
    input.password.length <= 128
  );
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
    return NextResponse.json(
      { message: "Please complete all fields with valid information." },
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
    const response = NextResponse.json(
      { message: "Your account has been created." },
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
        { message: "An account with this email already exists." },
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
