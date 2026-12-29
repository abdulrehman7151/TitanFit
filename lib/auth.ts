import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { sessionCookieName, verifySessionToken } from "@/lib/session";

export type UserRole = "owner" | "admin";

let roleColumnEnsured: Promise<void> | null = null;

/**
 * GymSignup.role is the single source of truth for access:
 * 'owner' (default for every existing and new signup) or 'admin'
 * (set manually in the database by the platform owner only).
 * Adds the column if missing and backfills existing rows to 'owner'.
 */
export async function ensureRoleColumn() {
  if (!roleColumnEnsured) {
    roleColumnEnsured = (async () => {
      const rows = await prisma.$queryRawUnsafe<{ c: number }[]>(
        `SELECT COUNT(*) AS c FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GymSignup' AND COLUMN_NAME = 'role'`
      );
      if (Number(rows[0]?.c ?? 0) === 0) {
        try {
          await prisma.$executeRawUnsafe(
            `ALTER TABLE GymSignup ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'owner'`
          );
        } catch (error) {
          // Another instance may have added it concurrently; re-check.
          const again = await prisma.$queryRawUnsafe<{ c: number }[]>(
            `SELECT COUNT(*) AS c FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GymSignup' AND COLUMN_NAME = 'role'`
          );
          if (Number(again[0]?.c ?? 0) === 0) throw error;
        }
      }
      await prisma.$executeRawUnsafe(
        `UPDATE GymSignup SET role = 'owner' WHERE role IS NULL OR role = ''`
      );
      // Role in GymSignup replaces the old separate SuperAdmin table.
      await prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS SuperAdmin`);
    })().catch((error) => {
      roleColumnEnsured = null;
      throw error;
    });
  }
  return roleColumnEnsured;
}

/** Role for an account id, read fresh from the database. Fails closed to 'owner'. */
export async function getUserRole(userId: string): Promise<UserRole> {
  try {
    await ensureRoleColumn();
    const rows = await prisma.$queryRawUnsafe<{ role: string | null }[]>(
      `SELECT role FROM GymSignup WHERE id = ? LIMIT 1`,
      userId
    );
    return rows[0]?.role === "admin" ? "admin" : "owner";
  } catch (error) {
    console.error("Role check failed:", error);
    return "owner";
  }
}

export async function getAuthenticatedUser() {
  const token = (await cookies()).get(sessionCookieName)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    return null;
  }

  const user = await prisma.gymSignup.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      gymName: true,
      createdAt: true,
    },
  });

  if (!user) {
    return null;
  }

  const role = await getUserRole(user.id);
  return { ...user, role };
}
