import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getGym, getSuperAdmin, logAdminActivity } from "@/lib/super-admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getSuperAdmin();
  if (!auth) return NextResponse.json({ message: "Super Admin only." }, { status: 403 });
  const { id } = await params;
  const { status } = await req.json().catch(() => ({}));
  if (!["ACTIVE", "INACTIVE", "SUSPENDED"].includes(status))
    return NextResponse.json({ message: "Invalid status." }, { status: 400 });
  const gym = await getGym(id);
  if (!gym) return NextResponse.json({ message: "Gym not found." }, { status: 404 });
  // Administrative status only: does not block gym owner/member access.
  await prisma.$executeRawUnsafe(
    `INSERT INTO GymPlatformStatus (gymId, status, updatedBy) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE status = VALUES(status), updatedBy = VALUES(updatedBy)`,
    id, status, auth.user.email);
  await logAdminActivity(auth.user.email, "GYM_STATUS", id, `${gym.gymName} status changed ${gym.status} → ${status}`);
  return NextResponse.json({ ok: true, status });
}
