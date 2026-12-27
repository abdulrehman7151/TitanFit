import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { expirePaidMembers } from "@/lib/member-fees";
import prisma from "@/lib/prisma";
import { MembersList, type MemberListItem } from "./members-list";

export default function MembersPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl">
          <p className="text-sm text-[#737B87]">Loading members...</p>
        </main>
      }
    >
      <MembersContent />
    </Suspense>
  );
}

async function MembersContent() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  await expirePaidMembers(user.id);

  const members = await prisma.gymMember.findMany({
    where: { gymOwnerId: user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      fatherName: true,
      phoneNumber: true,
      gymPlan: true,
      feeStatus: true,
      lastPaidAt: true,
      createdAt: true,
    },
  });

  const items: MemberListItem[] = members.map((member) => ({
    ...member,
    lastPaidAt: member.lastPaidAt?.toISOString() ?? null,
    createdAt: member.createdAt.toISOString(),
  }));

  return (
    <main className="mx-auto max-w-7xl">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7B8491]">
            Gym members
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
            Members
          </h1>
          <p className="mt-2 text-sm text-[#737B87]">
            Search registrations and manage fee status.
          </p>
        </div>
        <Link
          href="/dashboard/members/new"
          className="inline-flex h-11 items-center justify-center rounded-xl bg-[#343D4C] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#252D3A]"
        >
          + New registration
        </Link>
      </div>

      <MembersList initialMembers={items} />
    </main>
  );
}
