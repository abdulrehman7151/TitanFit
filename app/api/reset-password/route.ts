import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { passwordFingerprint, verifyResetToken } from "@/lib/reset-token";

export async function POST(request: Request) {
  let token = "", password = "";
  try {
    const body = (await request.json()) as { token?: unknown; password?: unknown };
    if (typeof body.token === "string") token = body.token;
    if (typeof body.password === "string") password = body.password;
  } catch { /* handled below */ }

  if (password.length < 8 || password.length > 128 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return NextResponse.json(
      { message: "Password must be at least 8 characters and include both letters and numbers." },
      { status: 400 }
    );
  }
  const claims = token ? await verifyResetToken(token) : null;
  if (!claims) {
    return NextResponse.json(
      { message: "This reset link is invalid or expired. Please request a new one." },
      { status: 400 }
    );
  }
  const user = await prisma.gymSignup.findUnique({
    where: { id: claims.userId },
    select: { id: true, email: true, passwordHash: true },
  });
  if (!user || user.email !== claims.email || passwordFingerprint(user.passwordHash) !== claims.fingerprint) {
    return NextResponse.json(
      { message: "This reset link has already been used. Please request a new one." },
      { status: 400 }
    );
  }
  await prisma.gymSignup.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(password) },
  });
  return NextResponse.json({ message: "Password updated. You can sign in now." });
}
