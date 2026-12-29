import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  MemberFeeStatus,
  Prisma,
} from "@/app/generated/prisma/client";
import { getAuthenticatedUser } from "@/lib/auth";
import { getInactiveThreshold } from "@/lib/member-activity";
import prisma from "@/lib/prisma";
import { isSuperAdminEmail } from "@/lib/super-admin";
import { DashboardSkeleton } from "./dashboard-skeleton";

function monthStartUtc(year: number, month: number) {
  return new Date(Date.UTC(year, month, 1));
}

function amountToMinorUnits(amount: Prisma.Decimal | null | undefined) {
  return amount ? Math.round(amount.mul(100).toNumber()) : 0;
}

function formatCurrency(minorUnits: number) {
  return `Rs. ${(minorUnits / 100).toLocaleString("en-PK", {
    maximumFractionDigits: 2,
  })}`;
}

function formatRelativeTime(date: Date, now: Date) {
  const minutes = Math.floor(
    Math.max(0, now.getTime() - date.getTime()) / 60_000
  );

  if (minutes < 1) {
    return "Just now";
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} hr ago`;
  }

  const days = Math.floor(hours / 24);
  if (days === 1) {
    return "Yesterday";
  }
  if (days < 7) {
    return `${days} days ago`;
  }

  return date.toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export default function DashboardPage() {
  return (
    <main className="mx-auto max-w-7xl">
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </main>
  );
}

async function DashboardContent() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  // SuperAdmins land on the platform panel, even with an existing session.
  let isSuperAdmin = false;
  try {
    isSuperAdmin = await isSuperAdminEmail(user.email);
  } catch (adminError) {
    console.error("SuperAdmin check failed:", adminError);
  }
  if (isSuperAdmin) {
    redirect("/admin");
  }

  const now = new Date();
  const year = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth();
  const currentMonthStart = monthStartUtc(year, currentMonth);
  const nextMonthStart = monthStartUtc(year, currentMonth + 1);
  const sixMonthsStart = monthStartUtc(year, currentMonth - 5);
  const yearStart = monthStartUtc(year, 0);

  const inactiveThreshold = getInactiveThreshold(now);
  const inactiveWhere = {
    gymOwnerId: user.id,
    feeStatus: MemberFeeStatus.UNPAID,
    OR: [
      { lastPaidAt: { lte: inactiveThreshold } },
      { lastPaidAt: null, createdAt: { lte: inactiveThreshold } },
    ],
  };

  const [
    newJoiningCount,
    totalMemberCount,
    paidMemberCount,
    unpaidMemberCount,
    inactiveMemberCount,
    inactiveMembers,
    yearRevenueAggregate,
    paymentsForChart,
    recentPayments,
    recentMembers,
  ] = await Promise.all([
    prisma.gymMember.count({
      where: {
        gymOwnerId: user.id,
        createdAt: { gte: currentMonthStart, lt: nextMonthStart },
      },
    }),
    prisma.gymMember.count({ where: { gymOwnerId: user.id } }),
    prisma.gymMember.count({
      where: { gymOwnerId: user.id, feeStatus: MemberFeeStatus.PAID },
    }),
    prisma.gymMember.count({
      where: {
        gymOwnerId: user.id,
        feeStatus: MemberFeeStatus.UNPAID,
        OR: [
          { lastPaidAt: { gt: inactiveThreshold } },
          { lastPaidAt: null, createdAt: { gt: inactiveThreshold } },
        ],
      },
    }),
    prisma.gymMember.count({ where: inactiveWhere }),
    prisma.gymMember.findMany({
      where: inactiveWhere,
      orderBy: { createdAt: "asc" },
      take: 5,
      select: { id: true, name: true, lastPaidAt: true, createdAt: true },
    }),
    prisma.gymPayment.aggregate({
      where: {
        paidAt: { gte: yearStart, lt: nextMonthStart },
        gymMember: { is: { gymOwnerId: user.id } },
      },
      _sum: { amount: true },
    }),
    prisma.gymPayment.findMany({
      where: {
        paidAt: { gte: sixMonthsStart, lt: nextMonthStart },
        gymMember: { is: { gymOwnerId: user.id } },
      },
      select: { amount: true, paidAt: true },
    }),
    prisma.gymPayment.findMany({
      where: { gymMember: { is: { gymOwnerId: user.id } } },
      orderBy: { paidAt: "desc" },
      take: 5,
      select: {
        id: true,
        amount: true,
        paidAt: true,
        gymMember: { select: { name: true } },
      },
    }),
    prisma.gymMember.findMany({
      where: { gymOwnerId: user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, createdAt: true },
    }),
  ]);

  const paymentsByMonth = new Map<number, number>();
  for (const payment of paymentsForChart) {
    const monthKey =
      payment.paidAt.getUTCFullYear() * 12 + payment.paidAt.getUTCMonth();
    paymentsByMonth.set(
      monthKey,
      (paymentsByMonth.get(monthKey) ?? 0) +
        amountToMinorUnits(payment.amount)
    );
  }

  const currentMonthKey = year * 12 + currentMonth;
  const currentMonthRevenue = paymentsByMonth.get(currentMonthKey) ?? 0;
  const lastMonthRevenue = paymentsByMonth.get(currentMonthKey - 1) ?? 0;
  const monthlyRevenueData = Array.from({ length: 6 }, (_, index) => {
    const date = monthStartUtc(year, currentMonth - 5 + index);
    const monthKey = date.getUTCFullYear() * 12 + date.getUTCMonth();
    return {
      date,
      amount: paymentsByMonth.get(monthKey) ?? 0,
    };
  });
  const lastSixMonthsRevenue = monthlyRevenueData.reduce(
    (total, month) => total + month.amount,
    0
  );
  const maxMonthlyRevenue = Math.max(
    0,
    ...monthlyRevenueData.map((month) => month.amount)
  );
  const monthlyRevenue = monthlyRevenueData.map((month) => ({
    month: month.date.toLocaleDateString("en-PK", {
      month: "short",
      timeZone: "UTC",
    }),
    amount: formatCurrency(month.amount),
    height:
      month.amount === 0 || maxMonthlyRevenue === 0
        ? 0
        : Math.max(8, (month.amount / maxMonthlyRevenue) * 100),
  }));
  const yearRevenue = amountToMinorUnits(yearRevenueAggregate._sum.amount);
  const monthlyChange =
    lastMonthRevenue === 0
      ? currentMonthRevenue === 0
        ? "No payments last month"
        : "New revenue this month"
      : `${currentMonthRevenue >= lastMonthRevenue ? "+" : ""}${(
          ((currentMonthRevenue - lastMonthRevenue) / lastMonthRevenue) *
          100
        ).toFixed(1)}% vs last month`;

  const metrics = [
    {
      label: "New joinings this month",
      value: newJoiningCount.toLocaleString("en-PK"),
      note: "Registrations this calendar month",
      symbol: "+",
      color: "bg-[#EAF4EF] text-[#37795A]",
    },
    {
      label: "Total members",
      value: totalMemberCount.toLocaleString("en-PK"),
      note: "All registered members",
      symbol: "#",
      color: "bg-[#EEF1F7] text-[#485C7B]",
    },
    {
      label: "Paid members",
      value: paidMemberCount.toLocaleString("en-PK"),
      note: "Currently marked paid",
      symbol: "$",
      color: "bg-[#F2EFFA] text-[#7158A6]",
    },
    {
      label: "Unpaid members",
      value: unpaidMemberCount.toLocaleString("en-PK"),
      note: "Active members awaiting payment",
      symbol: "!",
      color: "bg-[#FBF1E8] text-[#B16C36]",
    },
    {
      label: "Inactive members",
      value: inactiveMemberCount.toLocaleString("en-PK"),
      note: "No fee paid for 2+ months",
      symbol: "◌",
      color: "bg-[#EEF0F2] text-[#68717D]",
    },
  ];

  const revenue = [
    {
      label: "This month",
      value: formatCurrency(currentMonthRevenue),
      change: monthlyChange,
    },
    {
      label: "Last month",
      value: formatCurrency(lastMonthRevenue),
      change: "Previous calendar month",
    },
    {
      label: "Last 6 months",
      value: formatCurrency(lastSixMonthsRevenue),
      change: "Current month + previous 5",
    },
    {
      label: "This year",
      value: formatCurrency(yearRevenue),
      change: `${year} year to date`,
    },
  ];

  const activity = [
    ...recentPayments.map((payment) => ({
      id: `payment-${payment.id}`,
      title: "Fee payment received",
      detail: `${payment.gymMember.name} · ${formatCurrency(
        amountToMinorUnits(payment.amount)
      )}`,
      time: formatRelativeTime(payment.paidAt, now),
      timestamp: payment.paidAt.getTime(),
      color: "bg-[#7789A8]",
    })),
    ...recentMembers.map((member) => ({
      id: `member-${member.id}`,
      title: "New member joined",
      detail: member.name,
      time: formatRelativeTime(member.createdAt, now),
      timestamp: member.createdAt.getTime(),
      color: "bg-[#6C9A7D]",
    })),
  ]
    .sort((first, second) => second.timestamp - first.timestamp)
    .slice(0, 5);

  return (
    <div className="pt-10">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7B8491]">
            Gym overview
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
            Welcome, {user.fullName}
          </h1>
          <p className="mt-2 text-sm text-[#737B87]">{user.gymName}</p>
        </div>
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#E6D9B9] bg-[#FFF9E9] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#8D7138]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#C19B4C]" />
          Live data
        </div>
      </div>

      <section
        aria-label="Membership and fee summary"
        className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
      >
        {metrics.map((metric) => (
          <article
            key={metric.label}
            className="rounded-2xl border border-[#E7E8E3] bg-white p-5 shadow-[0_10px_30px_rgba(24,29,37,0.035)]"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-[#68717D]">
                {metric.label}
              </p>
              <span
                aria-hidden="true"
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${metric.color}`}
              >
                {metric.symbol}
              </span>
            </div>
            <p className="mt-5 text-3xl font-semibold tracking-[-0.045em]">
              {metric.value}
            </p>
            <p className="mt-2 text-xs text-[#8B929B]">{metric.note}</p>
          </article>
        ))}
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.8fr)]">
        <section className="rounded-2xl border border-[#E7E8E3] bg-white p-5 shadow-[0_10px_30px_rgba(24,29,37,0.035)] sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">
                Revenue overview
              </h2>
              <p className="mt-1 text-sm text-[#8B929B]">
                Recorded payment amounts · historical paid statuses are not backfilled
              </p>
            </div>
            <span className="rounded-lg bg-[#F3F4F1] px-3 py-1.5 text-xs font-medium text-[#68717D]">
              PKR
            </span>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {revenue.map((period, index) => (
              <div
                key={period.label}
                className={`rounded-xl p-4 ${index === 0 ? "bg-[#343D4C] text-white" : "bg-[#F7F7F4] text-[#181D25]"}`}
              >
                <p
                  className={`text-xs ${index === 0 ? "text-white/70" : "text-[#818994]"}`}
                >
                  {period.label}
                </p>
                <p className="mt-2 text-xl font-semibold tracking-tight">
                  {period.value}
                </p>
                <p
                  className={`mt-1 text-[11px] ${index === 0 ? "text-[#C5D8CD]" : "text-[#8B929B]"}`}
                >
                  {period.change}
                </p>
              </div>
            ))}
          </div>

          <div
            role="img"
            aria-label="Recorded revenue for the last six calendar months"
            className="mt-8"
          >
            <div className="flex h-52 items-end gap-3 border-b border-[#ECEDE9] px-1 sm:gap-5">
              {monthlyRevenue.map((month) => (
                <div
                  key={`${month.month}-${month.amount}`}
                  className="flex h-full flex-1 flex-col items-center gap-2"
                >
                  <span className="text-[10px] text-[#8B929B] sm:text-xs">
                    {month.amount}
                  </span>
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className={`chart-bar w-full rounded-t-md ${month.month === "Dec" ? "bg-[#657487]" : "bg-[#DCE2E6]"}`}
                      style={{ height: `${month.height}%` }}
                    />
                  </div>
                  <span className="text-xs text-[#8B929B]">
                    {month.month}
                  </span>
                </div>
              ))}
            </div>
            {monthlyRevenueData.every((month) => month.amount === 0) && (
              <p className="mt-4 text-center text-xs text-[#8B929B]">
                No payments have been recorded in the last six months.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-[#E7E8E3] bg-white p-5 shadow-[0_10px_30px_rgba(24,29,37,0.035)] sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">
                Recent activity
              </h2>
              <p className="mt-1 text-sm text-[#8B929B]">
                Latest registrations and payments
              </p>
            </div>
            <span className="rounded-lg bg-[#F3F4F1] px-2.5 py-1.5 text-xs text-[#68717D]">
              Latest
            </span>
          </div>

          {activity.length === 0 ? (
            <p className="mt-5 py-8 text-sm text-[#8B929B]">
              No registrations or payments yet.
            </p>
          ) : (
            <ul className="mt-5 divide-y divide-[#F0F0ED]">
              {activity.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-3 py-4 first:pt-1 last:pb-1"
                >
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${item.color}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#343D4C]">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs text-[#8B929B]">{item.detail}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-[#A0A6AD]">
                    {item.time}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 rounded-xl bg-[#F7F7F4] p-4">
            <p className="text-xs font-medium text-[#818994]">
              Unpaid members
            </p>
            <p className="mt-1 text-xl font-semibold tracking-tight">
              {unpaidMemberCount.toLocaleString("en-PK")}
            </p>
            <p className="mt-1 text-xs text-[#8B929B]">
              Active members currently marked unpaid
            </p>
          </div>

          <div className="mt-4 rounded-xl bg-[#EEF0F2] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#68717D]">
                  Inactive members
                </p>
                <p className="mt-1 text-xl font-semibold tracking-tight">
                  {inactiveMemberCount.toLocaleString("en-PK")}
                </p>
                <p className="mt-1 text-xs text-[#8B929B]">
                  No fee paid for 2+ months · not counted as unpaid
                </p>
              </div>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-sm font-bold text-[#68717D]"
              >
                ◌
              </span>
            </div>
            {inactiveMembers.length === 0 ? (
              <p className="mt-3 text-xs text-[#8B929B]">
                No inactive members.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {inactiveMembers.map((member) => (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="min-w-0 truncate font-medium text-[#343D4C]">
                      {member.name}
                    </span>
                    <span className="shrink-0 text-[11px] text-[#8B929B]">
                      {member.lastPaidAt
                        ? `Last paid ${member.lastPaidAt.toLocaleDateString(
                            "en-PK",
                            { day: "numeric", month: "short", timeZone: "UTC" }
                          )}`
                        : "Never paid"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {inactiveMemberCount > 0 && (
              <Link
                href="/dashboard/members?filter=INACTIVE"
                className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#343D4C] px-4 py-2.5 text-sm font-medium text-white"
              >
                View inactive members
              </Link>
            )}
          </div>
        </section>
      </div>

      <p className="mt-6 text-center text-xs text-[#A0A6AD]">
        Member counts are live. Revenue includes payments recorded when a
        member is marked paid.
      </p>
    </div>
  );
}
