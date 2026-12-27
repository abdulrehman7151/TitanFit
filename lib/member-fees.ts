import { MemberFeeStatus } from "@/app/generated/prisma/client";
import prisma from "@/lib/prisma";

export async function expirePaidMembers(gymOwnerId?: string) {
  if (new Date().getUTCDate() !== 1) {
    return { count: 0 };
  }

  return prisma.gymMember.updateMany({
    where: {
      feeStatus: MemberFeeStatus.PAID,
      ...(gymOwnerId ? { gymOwnerId } : {}),
    },
    data: { feeStatus: MemberFeeStatus.UNPAID },
  });
}
