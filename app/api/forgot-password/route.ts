import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { sendMail } from "@/lib/mail";
import { createResetToken, passwordFingerprint } from "@/lib/reset-token";

const generic = {
  message: "If an account exists for that email, a reset link has been sent. It expires in 30 minutes.",
};

export async function POST(request: Request) {
  let email = "";
  try {
    const body = (await request.json()) as { email?: unknown };
    if (typeof body.email === "string") email = body.email.trim().toLowerCase();
  } catch { /* fall through to generic reply */ }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(generic);
  }
  try {
    const user = await prisma.gymSignup.findUnique({
      where: { email },
      select: { id: true, email: true, passwordHash: true },
    });
    if (user) {
      const token = await createResetToken(
        user.id, user.email, passwordFingerprint(user.passwordHash)
      );
      const base = process.env.APP_URL ?? new URL(request.url).origin;
      const link = `${base}/reset-password?token=${encodeURIComponent(token)}`;
      await sendMail(
        user.email,
        "Reset your TitanFit password",
        `Assalam o Alaikum,\n\nUse this link to set a new TitanFit password (valid 30 minutes):\n\n${link}\n\nIf you did not ask for this, ignore this email — your password stays unchanged.\n\n— TitanFit`
      );
    }
  } catch (error) {
    console.error("Forgot password failed:", error);
  }
  return NextResponse.json(generic);
}
