import { randomUUID } from "crypto";
import { connection } from "next/server";
import prisma from "@/lib/prisma";
import { ensureRoleColumn, getAuthenticatedUser } from "@/lib/auth";

export type GymStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";
export type PaymentStatus = "SUCCESS" | "PENDING" | "FAILED";

let ensured: Promise<void> | null = null;

/**
 * Creates the platform tables if missing. Safe to call on every request.
 * Access is controlled by GymSignup.role ('owner' | 'admin') only —
 * there is no separate SuperAdmin table; it is dropped if it still exists.
 */
export async function ensureAdminTables() {
  await connection();
  if (!ensured) {
    ensured = (async () => {
      await ensureRoleColumn();
      const ddl = [
        `DROP TABLE IF EXISTS SuperAdmin`,
        `CREATE TABLE IF NOT EXISTS GymPlatformStatus (
          gymId VARCHAR(64) PRIMARY KEY,
          status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
          updatedBy VARCHAR(254) NULL,
          updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
        )`,
        `CREATE TABLE IF NOT EXISTS GymSubscription (
          id VARCHAR(64) PRIMARY KEY,
          gymId VARCHAR(64) NOT NULL,
          plan VARCHAR(60) NOT NULL,
          amount DECIMAL(12,2) NOT NULL DEFAULT 0,
          startsAt DATETIME(3) NOT NULL,
          expiresAt DATETIME(3) NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
          createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          INDEX idx_sub_gym (gymId, expiresAt)
        )`,
        `CREATE TABLE IF NOT EXISTS PlatformPayment (
          id VARCHAR(64) PRIMARY KEY,
          gymId VARCHAR(64) NOT NULL,
          subscriptionId VARCHAR(64) NULL,
          amount DECIMAL(12,2) NOT NULL DEFAULT 0,
          status VARCHAR(20) NOT NULL DEFAULT 'SUCCESS',
          reference VARCHAR(120) NULL,
          paidAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          INDEX idx_pay_gym (gymId, paidAt),
          INDEX idx_pay_status (status, paidAt)
        )`,
        `CREATE TABLE IF NOT EXISTS AdminActivity (
          id VARCHAR(64) PRIMARY KEY,
          adminEmail VARCHAR(254) NOT NULL,
          action VARCHAR(80) NOT NULL,
          gymId VARCHAR(64) NULL,
          detail VARCHAR(500) NULL,
          createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          INDEX idx_act_created (createdAt)
        )`,
      ];
      for (const sql of ddl) await prisma.$executeRawUnsafe(sql);
    })().catch((e) => { ensured = null; throw e; });
  }
  return ensured;
}

/** True when this (already password-verified) account has GymSignup.role = 'admin'. */
export async function isSuperAdminEmail(email: string) {
  await ensureRoleColumn();
  const rows = await prisma.$queryRawUnsafe<{ role: string | null }[]>(
    `SELECT role FROM GymSignup WHERE LOWER(email) = LOWER(?) LIMIT 1`,
    email
  );
  return rows[0]?.role === "admin";
}

/**
 * Server-side authorization for every /admin page and /api/admin route:
 * the logged-in account's GymSignup.role must be 'admin', read fresh
 * from the database on each request. Owners and anonymous users get null.
 */
export async function getSuperAdmin() {
  const user = await getAuthenticatedUser();
  if (!user || user.role !== "admin") return null;
  await ensureAdminTables();
  return { user, admin: { email: user.email, name: user.fullName } };
}

export async function logAdminActivity(adminEmail: string, action: string, gymId: string | null, detail: string) {
  await prisma.$executeRawUnsafe(
    `INSERT INTO AdminActivity (id, adminEmail, action, gymId, detail) VALUES (?, ?, ?, ?, ?)`,
    randomUUID(), adminEmail, action, gymId, detail.slice(0, 500)
  );
}

export const newId = () => randomUUID();
export const num = (v: unknown) => Number(v ?? 0) || 0;
export const money = (v: unknown) => `Rs ${num(v).toLocaleString("en-PK", { maximumFractionDigits: 0 })}`;
export const fmtDate = (v: unknown) =>
  v ? new Date(v as string).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";

/** Inactive member = no fee paid for 2+ months (same rule as gym dashboard). */
export const INACTIVE_MEMBER_SQL = `COALESCE(m.lastPaidAt, m.createdAt) < DATE_SUB(NOW(), INTERVAL 2 MONTH)`;

export interface GymRow {
  id: string; gymName: string; fullName: string; email: string; phone: string;
  createdAt: string; status: GymStatus; members: number;
  plan: string | null; expiresAt: string | null; subStatus: string | null;
}

const plainGym = (r: GymRow): GymRow => ({
  ...r,
  gymName: r.gymName ?? "",
  fullName: r.fullName ?? "",
  email: r.email ?? "",
  phone: r.phone ?? "",
  status: r.status ?? "ACTIVE",
  plan: r.plan ?? null,
  subStatus: r.subStatus ?? null,
  members: num(r.members),
  createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : r.createdAt,
  expiresAt: r.expiresAt ? new Date(r.expiresAt).toISOString() : null,
});

// Gyms are owner accounts only; the admin account itself is not a gym.
const OWNER_ONLY = `COALESCE(g.role, 'owner') <> 'admin'`;

// Keep this query simple: no correlated subquery in a JOIN ON clause and no
// correlated COUNT in the SELECT list — that shape errored on TiDB and crashed
// /admin/gyms (and silently emptied the overview's recent-gyms list, which
// guards listGyms). Member counts come from a derived-table join; the latest
// subscription per gym is attached afterwards in attachSubscriptions().
const GYM_SELECT = `
  SELECT g.id, g.gymName, g.fullName, g.email, g.phone, g.createdAt,
    COALESCE(s.status, 'ACTIVE') AS status,
    COALESCE(mc.c, 0) AS members,
    NULL AS plan, NULL AS expiresAt, NULL AS subStatus
  FROM GymSignup g
  LEFT JOIN GymPlatformStatus s ON s.gymId = g.id
  LEFT JOIN (SELECT gymOwnerId, COUNT(*) AS c FROM GymMember GROUP BY gymOwnerId) mc
    ON mc.gymOwnerId = g.id`;

/** Attach each gym's latest subscription (plan/expiry/status), if any.
 *  Guarded: a subscription lookup failure must not crash the gyms list. */
async function attachSubscriptions(rows: GymRow[]): Promise<GymRow[]> {
  if (rows.length === 0) return rows;
  try {
    const ids = rows.map((r) => r.id);
    const subs = await prisma.$queryRawUnsafe<{ gymId: string; plan: string; expiresAt: string; status: string }[]>(
      `SELECT gymId, plan, expiresAt, status FROM GymSubscription
       WHERE gymId IN (${ids.map(() => "?").join(",")}) ORDER BY expiresAt DESC`,
      ...ids
    );
    const latest = new Map<string, { plan: string; expiresAt: string; status: string }>();
    for (const sub of subs) if (!latest.has(sub.gymId)) latest.set(sub.gymId, sub);
    return rows.map((r) => {
      const sub = latest.get(r.id);
      return sub ? { ...r, plan: sub.plan, expiresAt: sub.expiresAt, subStatus: sub.status } : r;
    });
  } catch (error) {
    console.error("Admin attachSubscriptions failed:", error);
    return rows;
  }
}

export async function listGyms(opts: { q?: string; status?: string; sort?: string; page?: number; perPage?: number }) {
  await ensureAdminTables();
  const perPage = Math.min(opts.perPage ?? 20, 100);
  const page = Math.max(opts.page ?? 1, 1);
  const where: string[] = [OWNER_ONLY]; const args: unknown[] = [];
  if (opts.q) { where.push(`(g.gymName LIKE ? OR g.fullName LIKE ? OR g.email LIKE ? OR g.phone LIKE ?)`); const like = `%${opts.q}%`; args.push(like, like, like, like); }
  if (opts.status && ["ACTIVE", "INACTIVE", "SUSPENDED"].includes(opts.status)) { where.push(`COALESCE(s.status,'ACTIVE') = ?`); args.push(opts.status); }
  const whereSql = `WHERE ${where.join(" AND ")}`;
  const orders: Record<string, string> = { newest: "g.createdAt DESC", oldest: "g.createdAt ASC", members: "members DESC", name: "g.gymName ASC" };
  const order = orders[opts.sort ?? "newest"] ?? "g.createdAt DESC";
  const totalRows = await prisma.$queryRawUnsafe<{ c: number }[]>(
    `SELECT COUNT(*) AS c FROM GymSignup g LEFT JOIN GymPlatformStatus s ON s.gymId = g.id ${whereSql}`, ...args);
  const rows = await prisma.$queryRawUnsafe<GymRow[]>(
    `${GYM_SELECT} ${whereSql} ORDER BY ${order} LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`, ...args);
  const withSubs = await attachSubscriptions(rows);
  return { rows: withSubs.map(plainGym), total: num(totalRows[0]?.c), page, perPage };
}

export async function getGym(id: string) {
  await ensureAdminTables();
  const rows = await prisma.$queryRawUnsafe<GymRow[]>(`${GYM_SELECT} WHERE g.id = ? AND ${OWNER_ONLY} LIMIT 1`, id);
  if (!rows[0]) return null;
  const [withSub] = await attachSubscriptions(rows);
  return plainGym(withSub);
}

export async function platformStats(rangeDays: number | null) {
  await ensureAdminTables();
  const since = rangeDays ? `AND createdAt >= DATE_SUB(NOW(), INTERVAL ${Math.floor(rangeDays)} DAY)` : "";
  const gyms = await prisma.$queryRawUnsafe<{ total: number; active: number; inactive: number; suspended: number; newThisMonth: number; inRange: number }[]>(`
      SELECT COUNT(*) total,
        SUM(COALESCE(s.status,'ACTIVE')='ACTIVE') active,
        SUM(COALESCE(s.status,'ACTIVE')='INACTIVE') inactive,
        SUM(COALESCE(s.status,'ACTIVE')='SUSPENDED') suspended,
        SUM(g.createdAt >= DATE_FORMAT(NOW(),'%Y-%m-01')) newThisMonth,
        SUM(1=1 ${since.replaceAll("createdAt", "g.createdAt")}) inRange
      FROM GymSignup g LEFT JOIN GymPlatformStatus s ON s.gymId = g.id
      WHERE ${OWNER_ONLY}`);
  const members = await prisma.$queryRawUnsafe<{ total: number; inactive: number; unpaid: number }[]>(`
      SELECT COUNT(*) total,
        SUM(${INACTIVE_MEMBER_SQL}) inactive,
        SUM(m.feeStatus='UNPAID' AND NOT (${INACTIVE_MEMBER_SQL})) unpaid
      FROM GymMember m`);
  const revenue = await prisma.$queryRawUnsafe<{ lifetime: number; thisMonth: number; thisYear: number; pending: number; failed: number; successCount: number; pendingCount: number; failedCount: number }[]>(`
      SELECT
        COALESCE(SUM(CASE WHEN status='SUCCESS' THEN amount END),0) lifetime,
        COALESCE(SUM(CASE WHEN status='SUCCESS' AND paidAt >= DATE_FORMAT(NOW(),'%Y-%m-01') THEN amount END),0) thisMonth,
        COALESCE(SUM(CASE WHEN status='SUCCESS' AND paidAt >= DATE_FORMAT(NOW(),'%Y-01-01') THEN amount END),0) thisYear,
        COALESCE(SUM(CASE WHEN status='PENDING' THEN amount END),0) pending,
        COALESCE(SUM(CASE WHEN status='FAILED' THEN amount END),0) failed,
        SUM(status='SUCCESS') successCount, SUM(status='PENDING') pendingCount, SUM(status='FAILED') failedCount
      FROM PlatformPayment`);
  const subs = await prisma.$queryRawUnsafe<{ mrr: number; activeSubs: number; expiringSoon: number }[]>(`
      SELECT COALESCE(SUM(amount / CASE plan WHEN 'YEARLY' THEN 12 WHEN 'HALF_YEARLY' THEN 6 WHEN 'QUARTERLY' THEN 3 ELSE 1 END),0) mrr,
        COUNT(*) activeSubs,
        SUM(expiresAt BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 14 DAY)) expiringSoon
      FROM GymSubscription WHERE status='ACTIVE' AND expiresAt >= NOW()`);
  const plain = <T extends Record<string, unknown>>(row: T | undefined) =>
    Object.fromEntries(Object.entries(row ?? {}).map(([k, v]) => [k, num(v)])) as { [K in keyof T]: number };
  return { gyms: plain(gyms[0]), members: plain(members[0]), revenue: plain(revenue[0]), subs: plain(subs[0]) };
}

export async function monthlySeries(months = 12) {
  await ensureAdminTables();
  const rev = await prisma.$queryRawUnsafe<{ ym: string; total: number }[]>(`
      SELECT DATE_FORMAT(paidAt,'%Y-%m') ym, SUM(amount) total FROM PlatformPayment
      WHERE status='SUCCESS' AND paidAt >= DATE_SUB(DATE_FORMAT(NOW(),'%Y-%m-01'), INTERVAL ${months - 1} MONTH)
      GROUP BY ym ORDER BY ym`);
  const reg = await prisma.$queryRawUnsafe<{ ym: string; total: number }[]>(`
      SELECT DATE_FORMAT(createdAt,'%Y-%m') ym, COUNT(*) total FROM GymSignup
      WHERE COALESCE(role, 'owner') <> 'admin'
        AND createdAt >= DATE_SUB(DATE_FORMAT(NOW(),'%Y-%m-01'), INTERVAL ${months - 1} MONTH)
      GROUP BY ym ORDER BY ym`);
  const out: { label: string; revenue: number; gyms: number }[] = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    out.push({
      label: d.toLocaleDateString("en-GB", { month: "short" }),
      revenue: num(rev.find((r) => r.ym === ym)?.total),
      gyms: num(reg.find((r) => r.ym === ym)?.total),
    });
  }
  return out;
}
