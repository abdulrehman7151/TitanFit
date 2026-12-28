import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import prisma from "@/lib/prisma";

export async function POST(request: Request) {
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
      { message: "Please submit valid password data." },
      { status: 400 }
    );
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json(
      { message: "Enter your current and new passwords." },
      { status: 400 }
    );
  }

  const input = body as Record<string, unknown>;
  if (
    typeof input.currentPassword !== "string" ||
    input.currentPassword.length === 0 ||
    input.currentPassword.length > 128 ||
    typeof input.newPassword !== "string" ||
    input.newPassword.length < 8 ||
    input.newPassword.length > 128
  ) {
    return NextResponse.json(
      { message: "The current password and a valid new password are required." },
      { status: 400 }
    );
  }

  try {
    const account = await prisma.gymSignup.findUnique({
      where: { id: user.id },
      select: { passwordHash: true },
    });

    if (
      !account?.passwordHash ||
      !(await verifyPassword(input.currentPassword, account.passwordHash))
    ) {
      return NextResponse.json(
        { message: "Your current password is incorrect." },
        { status: 401 }
      );
    }

    if (input.currentPassword === input.newPassword) {
      return NextResponse.json(
        { message: "Choose a new password different from your current one." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(input.newPassword);
    await prisma.gymSignup.update({
      where: { id: user.id },
      data: { passwordHash },
      select: { id: true },
    });

    return NextResponse.json({ message: "Password changed successfully." });
  } catch (error) {
    console.error("Unable to change account password:", error);
    return NextResponse.json(
      { message: "Unable to change your password. Please try again." },
      { status: 500 }
    );
  }
}
