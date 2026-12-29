import prisma from "@/lib/prisma";
import { ensureAdminTables, getSuperAdmin, listGyms } from "@/lib/super-admin";

export const dynamic = "force-dynamic";

const esc = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;

export async function GET(req: Request) {
  const auth = await getSuperAdmin();
  if (!auth) return new Response("Super Admin only.", { status: 403 });
  await ensureAdminTables();
  const type = new URL(req.url).searchParams.get("type");
  let csv = "";
  if (type === "revenue") {
    const rows = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(`
      SELECT p.paidAt, g.gymName, g.email, s.plan, p.amount, p.status, p.reference
      FROM PlatformPayment p JOIN GymSignup g ON g.id = p.gymId
      LEFT JOIN GymSubscription s ON s.id = p.subscriptionId ORDER BY p.paidAt DESC`);
    csv = ["paidAt,gym,email,plan,amount,status,reference",
      ...rows.map((r) => [r.paidAt, r.gymName, r.email, r.plan, r.amount, r.status, r.reference].map(esc).join(","))].join("\n");
  } else {
    const { rows } = await listGyms({ perPage: 100, page: 1 });
    const all = [...rows];
    // page through remaining gyms
    for (let p = 2; all.length < 10000; p++) {
      const next = await listGyms({ perPage: 100, page: p });
      if (!next.rows.length) break;
      all.push(...next.rows);
      if (all.length >= next.total) break;
    }
    csv = ["gym,owner,email,phone,registered,members,plan,expiry,status",
      ...all.map((g) => [g.gymName, g.fullName, g.email, g.phone, g.createdAt, g.members, g.plan, g.expiresAt, g.status].map(esc).join(","))].join("\n");
  }
  return new Response(csv, { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="titanfit-${type === "revenue" ? "revenue" : "gyms"}.csv"`,
  }});
}
