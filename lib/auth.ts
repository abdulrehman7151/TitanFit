import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { sessionCookieName, verifySessionToken } from "@/lib/session";

export type UserRole = "owner" | "admin";

export { ensureRoleColumn } from "@/lib/role-migration";
import { ensureRoleColumn } from "@/lib/role-migration";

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
