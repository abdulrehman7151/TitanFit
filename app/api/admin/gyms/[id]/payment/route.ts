import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getGym, getSuperAdmin, logAdminActivity, newId } from "@/lib/super-admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getSuperAdmin();
  if (!auth) return NextResponse.json({ message: "Super Admin only." }, { status: 403 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const amount = Number(body.amount); const status = String(body.status ?? "");
  const paidAt = new Date(body.paidAt);
  if (!(amount >= 0) || !["SUCCESS", "PENDING", "FAILED"].includes(status) || isNaN(paidAt.getTime()))
    return NextResponse.json({ message: "Check amount, status and date." }, { status: 400 });
  const gym = await getGym(id);
  if (!gym) return NextResponse.json({ message: "Gym not found." }, { status: 404 });
  await prisma.$executeRawUnsafe(
    `INSERT INTO PlatformPayment (id, gymId, amount, status, reference, paidAt) VALUES (?, ?, ?, ?, ?, ?)`,
    newId(), id, amount, status, body.reference ? String(body.reference).slice(0, 120) : null, paidAt);
  await logAdminActivity(auth.user.email, "PAYMENT", id, `${gym.gymName} payment Rs ${amount} (${status}) recorded`);
  return NextResponse.json({ ok: true });
}
