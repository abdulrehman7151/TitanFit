import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { sessionCookieName, verifySessionToken } from "@/lib/session";

export async function getAuthenticatedUser() {
  const token = (await cookies()).get(sessionCookieName)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    return null;
  }

  return prisma.gymSignup.findUnique({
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
}
