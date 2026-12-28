import { NextResponse } from "next/server";
import { Prisma } from "@/app/generated/prisma/client";
import { getAuthenticatedUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  createSessionToken,
  sessionCookieName,
  sessionDurationSeconds,
} from "@/lib/session";

export async function PATCH(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { message: "Authentication required." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Please submit valid profile data." },
      { status: 400 }
    );
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json(
      { message: "Please enter valid account information." },
      { status: 400 }
    );
  }

  const input = body as Record<string, unknown>;
  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  const email =
    typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const gymName =
    typeof input.gymName === "string" ? input.gymName.trim() : "";

  if (
    fullName.length === 0 ||
    fullName.length > 120 ||
    email.length === 0 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    phone.length === 0 ||
    phone.length > 40 ||
    gymName.length === 0 ||
    gymName.length > 160
  ) {
    return NextResponse.json(
      { message: "Check your name, email, phone number, and gym name." },
      { status: 400 }
    );
  }

  try {
    const updatedUser = await prisma.gymSignup.update({
      where: { id: user.id },
      data: { fullName, email, phone, gymName },
      select: { id: true, fullName: true, email: true, phone: true, gymName: true },
    });

    const response = NextResponse.json({
      message: "Profile updated successfully.",
      profile: {
        fullName: updatedUser.fullName,
        email: updatedUser.email,
        phone: updatedUser.phone,
        gymName: updatedUser.gymName,
      },
    });

    if (updatedUser.email !== user.email) {
      const token = await createSessionToken(updatedUser.id, updatedUser.email);
      response.cookies.set(sessionCookieName, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: sessionDurationSeconds,
      });
    }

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

    console.error("Unable to update account profile:", error);
    return NextResponse.json(
      { message: "Unable to update your profile. Please try again." },
      { status: 500 }
    );
  }
}
