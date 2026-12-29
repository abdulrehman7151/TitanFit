import { randomUUID } from "crypto";
import { connection } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";

export type GymStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";
export type PaymentStatus = "SUCCESS" | "PENDING" | "FAILED";

let ensured: Promise<void> | null = null;

/** Creates the platform-admin tables if missing. Safe to call on every request. */
export async function ensureAdminTables() {
  await connection();
  if (!ensured) {
    ensured = (async () => {
      const ddl = [
        `CREATE TABLE IF NOT EXISTS SuperAdmin (
          id VARCHAR(64) PRIMARY KEY,
          email VARCHAR(254) NOT NULL UNIQUE,
          name VARCHAR(120) NULL,
          isActive TINYINT(1) NOT NULL DEFAULT 1,
          createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        )`,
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
      // Platform owner: always seeded as an active SuperAdmin. Login still
      // requires this email's normal TitanFit (GymSignup) password.
      await prisma.$executeRawUnsafe(
        `INSERT INTO SuperAdmin (id, email, name, isActive)
         VALUES (UUID(), 'maniii7151@gmail.com', 'Mani', 1)
         ON DUPLICATE KEY UPDATE name = 'Mani', isActive = 1`
      );
    })().catch((e) => { ensured = null; throw e; });
  }
  return ensured;
}

/** True when this (already password-verified) email is an active SuperAdmin. */
export async function isSuperAdminEmail(email: string) {
  await ensureAdminTables();
  const rows = await prisma.$queryRawUnsafe<{ email: string }[]>(
    `SELECT email FROM SuperAdmin WHERE LOWER(email) = LOWER(?) AND isActive = 1 LIMIT 1`,
    email
  );
  return rows.length > 0;
}

/** Server-side authorization: logged-in user whose email is in SuperAdmin (active). */
export async function getSuperAdmin() {
  const user = await getAuthenticatedUser();
  if (!user) return null;
  await ensureAdminTables();
  const rows = await prisma.$queryRawUnsafe<{ email: string; name: string | null }[]>(
    `SELECT email, name FROM SuperAdmin WHERE LOWER(email) = LOWER(?) AND isActive = 1 LIMIT 1`,
    user.email
  );
  return rows.length ? { user, admin: rows[0] } : null;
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
  members: num(r.members),
  createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : r.createdAt,
  expiresAt: r.expiresAt ? new Date(r.expiresAt).toISOString() : null,
});

const GYM_SELECT = `
  SELECT g.id, g.gymName, g.fullName, g.email, g.phone, g.createdAt,
    COALESCE(s.status, 'ACTIVE') AS status,
    (SELECT COUNT(*) FROM GymMember m WHERE m.gymOwnerId = g.id) AS members,
    sub.plan AS plan, sub.expiresAt AS expiresAt, sub.status AS subStatus
  FROM GymSignup g
  LEFT JOIN GymPlatformStatus s ON s.gymId = g.id
  LEFT JOIN GymSubscription sub ON sub.id = (
    SELECT id FROM GymSubscription WHERE gymId = g.id ORDER BY expiresAt DESC LIMIT 1)`;

export async function listGyms(opts: { q?: string; status?: string; sort?: string; page?: number; perPage?: number }) {
  await ensureAdminTables();
  const perPage = Math.min(opts.perPage ?? 20, 100);
  const page = Math.max(opts.page ?? 1, 1);
  const where: string[] = []; const args: unknown[] = [];
  if (opts.q) { where.push(`(g.gymName LIKE ? OR g.fullName LIKE ? OR g.email LIKE ? OR g.phone LIKE ?)`); const like = `%${opts.q}%`; args.push(like, like, like, like); }
  if (opts.status && ["ACTIVE", "INACTIVE", "SUSPENDED"].includes(opts.status)) { where.push(`COALESCE(s.status,'ACTIVE') = ?`); args.push(opts.status); }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const orders: Record<string, string> = { newest: "g.createdAt DESC", oldest: "g.createdAt ASC", members: "members DESC", name: "g.gymName ASC" };
  const order = orders[opts.sort ?? "newest"] ?? "g.createdAt DESC";
  const totalRows = await prisma.$queryRawUnsafe<{ c: number }[]>(
    `SELECT COUNT(*) AS c FROM GymSignup g LEFT JOIN GymPlatformStatus s ON s.gymId = g.id ${whereSql}`, ...args);
  const rows = await prisma.$queryRawUnsafe<GymRow[]>(
    `${GYM_SELECT} ${whereSql} ORDER BY ${order} LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`, ...args);
  return { rows: rows.map(plainGym), total: num(totalRows[0]?.c), page, perPage };
}

export async function getGym(id: string) {
  await ensureAdminTables();
  const rows = await prisma.$queryRawUnsafe<GymRow[]>(`${GYM_SELECT} WHERE g.id = ? LIMIT 1`, id);
  return rows[0] ? plainGym(rows[0]) : null;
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
      FROM GymSignup g LEFT JOIN GymPlatformStatus s ON s.gymId = g.id`);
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
      WHERE createdAt >= DATE_SUB(DATE_FORMAT(NOW(),'%Y-%m-01'), INTERVAL ${months - 1} MONTH)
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
