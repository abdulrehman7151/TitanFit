import { NextResponse, connection } from "next/server";
import { ensureRoleColumn } from "@/lib/role-migration";

/**
 * Public health check. Triggers the GymSignup.role migration (idempotent)
 * and reports only ok/not-ok — no database names, table names, user
 * counts, or error details are exposed.
 */
export async function GET() {
  await connection();
  try {
    await ensureRoleColumn();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Role health check failed:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
