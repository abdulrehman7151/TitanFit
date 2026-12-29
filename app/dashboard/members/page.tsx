import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { expirePaidMembers } from "@/lib/member-fees";
import { getMemberActivityStatus } from "@/lib/member-activity";
import prisma from "@/lib/prisma";
import { MembersList, type MemberListItem } from "./members-list";

function MembersSkeleton() {
  return (
    <main className="mx-auto max-w-7xl" aria-busy="true">
      <span className="sr-only">Loading members...</span>
      <div aria-hidden="true" className="animate-pulse">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-3">
            <div className="h-3 w-24 rounded bg-[#E5E7E2]" />
            <div className="h-9 w-40 rounded bg-[#E5E7E2]" />
            <div className="h-4 w-64 rounded bg-[#E5E7E2]" />
          </div>
          <div className="h-11 w-40 rounded-xl bg-[#E5E7E2]" />
        </div>
        <section className="overflow-hidden rounded-2xl border border-[#E5E6E1] bg-white">
          <div className="flex flex-col gap-4 border-b border-[#ECEDE9] p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row">
              <div className="flex gap-2">
                {[24, 16, 20].map((width) => (
                  <div
                    key={width}
                    className="h-10 rounded-xl bg-[#E5E7E2]"
                    style={{ width: `${width * 4}px` }}
                  />
                ))}
              </div>
              <div className="h-11 w-full rounded-xl bg-[#E5E7E2] lg:max-w-sm" />
            </div>
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[1200px]">
              <div className="grid grid-cols-9 gap-4 bg-[#FAFAF8] px-5 py-4">
                {Array.from({ length: 9 }, (_, index) => (
                  <div
                    key={index}
                    className="h-3 rounded bg-[#E5E7E2]"
                  />
                ))}
              </div>
              {Array.from({ length: 6 }, (_, row) => (
                <div
                  key={row}
                  className="grid grid-cols-9 gap-4 border-t border-[#F0F0ED] px-5 py-5"
                >
                  {Array.from({ length: 9 }, (_, column) => (
                    <div
                      key={column}
                      className="h-4 rounded bg-[#E5E7E2]"
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { filter } = await searchParams;
  const initialFilter =
    filter === "PAID" ||
    filter === "UNPAID" ||
    filter === "ACTIVE" ||
    filter === "INACTIVE"
      ? filter
      : "ALL";

  return (
    <Suspense fallback={<MembersSkeleton />}>
      <MembersContent initialFilter={initialFilter} />
    </Suspense>
  );
}

async function MembersContent({
  initialFilter,
}: {
  initialFilter: "ALL" | "PAID" | "UNPAID" | "ACTIVE" | "INACTIVE";
}) {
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
    activityStatus: getMemberActivityStatus(
      member.feeStatus,
      member.lastPaidAt,
      member.createdAt
    ),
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

      <MembersList initialMembers={items} initialFilter={initialFilter} />
    </main>
  );
}
