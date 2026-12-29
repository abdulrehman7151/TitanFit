import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getGym, getSuperAdmin, logAdminActivity, newId } from "@/lib/super-admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getSuperAdmin();
  if (!auth) return NextResponse.json({ message: "Super Admin only." }, { status: 403 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const plan = String(body.plan ?? "");
  const amount = Number(body.amount);
  const startsAt = new Date(body.startsAt); const expiresAt = new Date(body.expiresAt);
  if (!["MONTHLY", "QUARTERLY", "HALF_YEARLY", "YEARLY"].includes(plan) || !(amount >= 0) ||
      isNaN(startsAt.getTime()) || isNaN(expiresAt.getTime()) || expiresAt <= startsAt)
    return NextResponse.json({ message: "Check plan, amount and dates (expiry must be after start)." }, { status: 400 });
  const gym = await getGym(id);
  if (!gym) return NextResponse.json({ message: "Gym not found." }, { status: 404 });
  const subId = newId();
  await prisma.$executeRawUnsafe(
    `INSERT INTO GymSubscription (id, gymId, plan, amount, startsAt, expiresAt, status) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE')`,
    subId, id, plan, amount, startsAt, expiresAt);
  if (body.recordPayment) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO PlatformPayment (id, gymId, subscriptionId, amount, status, reference, paidAt) VALUES (?, ?, ?, ?, 'SUCCESS', ?, ?)`,
      newId(), id, subId, amount, body.reference ? String(body.reference).slice(0, 120) : null, startsAt);
  }
  await logAdminActivity(auth.user.email, "SUBSCRIPTION", id, `${gym.gymName} ${plan} subscription added (Rs ${amount})`);
  return NextResponse.json({ ok: true, id: subId });
}
