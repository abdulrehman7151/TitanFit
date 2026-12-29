import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { getMemberActivityStatus } from "@/lib/member-activity";
import prisma from "@/lib/prisma";
import {
  money, parseRevenueParams, planLabel, revenueBounds, revenuePlans, revenueRanges,
  type RevenuePlan, type RevenueRange,
} from "@/lib/revenue";

const chip = (active: boolean) =>
  `min-h-11 shrink-0 rounded-full border px-4 py-2.5 text-sm font-medium transition ${active ? "border-[#343D4C] bg-[#343D4C] text-white" : "border-[#E1E3DE] bg-white text-[#5F6875] hover:border-[#B9C0C8]"}`;
const card = "rounded-2xl border border-[#E5E6E1] bg-white p-5 shadow-[0_12px_36px_rgba(24,29,37,0.04)]";
const fmtDay = (d: Date) =>
  d.toLocaleDateString("en-PK", { day: "numeric", month: "short", timeZone: "Asia/Karachi" });
const fmtFull = (d: Date) =>
  d.toLocaleString("en-PK", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" });

export default async function RevenuePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const { range, plan, from, to } = parseRevenueParams(await searchParams);
  const date = revenueBounds(range, from, to);
  const prev = date
    ? { gte: new Date(date.gte.getTime() - (date.lt.getTime() - date.gte.getTime())), lt: date.gte }
    : undefined;

  const memberWhere = {
    gymOwnerId: user.id,
    ...(plan !== "all" ? { gymPlan: plan } : {}),
  };
  const payWhere = (d?: { gte: Date; lt: Date }) => ({
    gymMember: { is: memberWhere },
    ...(d ? { paidAt: d } : {}),
  });

  const [payments, prevAgg, members, newMembers] = await Promise.all([
    prisma.gymPayment.findMany({
      where: payWhere(date),
      orderBy: { paidAt: "desc" },
      take: 5000,
      select: {
        id: true, amount: true, paidAt: true,
        gymMember: { select: { name: true, gymPlan: true } },
      },
    }),
    prev
      ? prisma.gymPayment.aggregate({ where: payWhere(prev), _sum: { amount: true }, _count: true })
      : Promise.resolve(null),
    prisma.gymMember.findMany({
      where: { gymOwnerId: user.id },
      select: { feeStatus: true, gymPlan: true, lastPaidAt: true, createdAt: true },
    }),
    prisma.gymMember.count({
      where: { ...memberWhere, ...(date ? { createdAt: date } : {}) },
    }),
  ]);

  const total = payments.reduce((s, p) => s + p.amount.toNumber(), 0);
  const avg = payments.length ? total / payments.length : 0;
  const prevTotal = prevAgg?._sum.amount?.toNumber() ?? 0;
  const growth = !prev ? null
    : prevTotal === 0 ? (total > 0 ? Infinity : 0)
    : ((total - prevTotal) / prevTotal) * 100;

  const activeMembers = members.filter(
    (m) => getMemberActivityStatus(m.feeStatus, m.lastPaidAt, m.createdAt) === "ACTIVE"
  );
  const inactiveCount = members.length - activeMembers.length;
  const paidCount = activeMembers.filter((m) => m.feeStatus === "PAID").length;
  const pendingCount = activeMembers.length - paidCount;
  const collectionRate = activeMembers.length ? (paidCount / activeMembers.length) * 100 : 0;
  const pendingEstimate = pendingCount * avg;

  // Revenue by plan
  const byPlan = new Map<string, { total: number; count: number }>();
  for (const p of payments) {
    const cur = byPlan.get(p.gymMember.gymPlan) ?? { total: 0, count: 0 };
    cur.total += p.amount.toNumber(); cur.count += 1;
    byPlan.set(p.gymMember.gymPlan, cur);
  }
  const planRows = [...byPlan.entries()]
    .map(([p, v]) => ({ plan: p, ...v, share: total ? (v.total / total) * 100 : 0 }))
    .sort((a, b) => b.total - a.total);
  const topPlan = planRows[0];

  // Chart buckets: daily for spans up to 62 days, monthly beyond that
  const spanDays = date ? (date.lt.getTime() - date.gte.getTime()) / 86400_000 : Infinity;
  const monthly = spanDays > 62;
  const buckets = new Map<string, { label: string; total: number; count: number }>();
  const keyOf = (d: Date) => {
    const pkt = new Date(d.getTime() + 5 * 3600_000);
    return monthly
      ? `${pkt.getUTCFullYear()}-${pkt.getUTCMonth()}`
      : `${pkt.getUTCFullYear()}-${pkt.getUTCMonth()}-${pkt.getUTCDate()}`;
  };
  if (date && !monthly) {
    for (let t = date.gte.getTime(); t < date.lt.getTime(); t += 86400_000) {
      const d = new Date(t);
      buckets.set(keyOf(d), { label: fmtDay(d), total: 0, count: 0 });
    }
  }
  for (const p of payments) {
    const k = keyOf(p.paidAt);
    const cur = buckets.get(k) ?? {
      label: monthly
        ? p.paidAt.toLocaleDateString("en-PK", { month: "short", year: "2-digit", timeZone: "Asia/Karachi" })
        : fmtDay(p.paidAt),
      total: 0, count: 0,
    };
    cur.total += p.amount.toNumber(); cur.count += 1;
    buckets.set(k, cur);
  }
  const chart = [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([, v]) => v)
    .slice(-24);
  const chartMax = Math.max(0, ...chart.map((c) => c.total));
  const bestBucket = chart.reduce<(typeof chart)[number] | null>(
    (best, c) => (c.total > (best?.total ?? 0) ? c : best), null);

  const href = (r: RevenueRange, p: RevenuePlan) => {
    const q = new URLSearchParams({ range: r, plan: p });
    if (r === "custom") { if (from) q.set("from", from); if (to) q.set("to", to); }
    return `/dashboard/revenue?${q}`;
  };
  const exportHref = `/api/revenue/export?${new URLSearchParams({
    range, plan, ...(range === "custom" ? { from, to } : {}),
  })}`;

  const growthText = growth === null ? "All-time total"
    : growth === Infinity ? "New revenue vs previous period"
    : `${growth >= 0 ? "+" : ""}${growth.toFixed(1)}% vs previous period`;

  const kpis = [
    { label: "Collections", value: money(total), note: growthText, dark: true },
    { label: "Payments", value: payments.length.toLocaleString("en-PK"), note: `Avg ${money(avg)} per payment` },
    { label: "Collection rate", value: `${collectionRate.toLocaleString("en-PK", { maximumFractionDigits: 0 })}%`, note: `${paidCount} paid of ${activeMembers.length} active members` },
    { label: "Pending", value: pendingCount.toLocaleString("en-PK"), note: avg ? `Est. ${money(pendingEstimate)} still to collect` : "Active members awaiting payment" },
    { label: "New members", value: newMembers.toLocaleString("en-PK"), note: "Joined in this period" },
    { label: "Best " + (monthly ? "month" : "day"), value: bestBucket ? money(bestBucket.total) : money(0), note: bestBucket ? bestBucket.label : "No payments yet" },
  ];

  const insights: string[] = [];
  if (topPlan) insights.push(`${planLabel(topPlan.plan)} plan brings ${topPlan.share.toFixed(0)}% of collections (${money(topPlan.total)}).`);
  if (growth !== null && growth !== Infinity && prevTotal > 0)
    insights.push(growth >= 0
      ? `Collections are up ${growth.toFixed(1)}% versus the previous period (${money(prevTotal)}).`
      : `Collections are down ${Math.abs(growth).toFixed(1)}% versus the previous period (${money(prevTotal)}) — check pending members.`);
  if (pendingCount > 0)
    insights.push(`${pendingCount} member${pendingCount === 1 ? "" : "s"} still pending${avg ? ` — about ${money(pendingEstimate)} at the current average fee` : ""}. A fee reminder can recover this.`);
  if (inactiveCount > 0)
    insights.push(`${inactiveCount} inactive member${inactiveCount === 1 ? "" : "s"} (no fee paid for 2+ months) excluded from pending and collection rate.`);
  if (activeMembers.length && collectionRate < 70)
    insights.push(`Collection rate is ${collectionRate.toFixed(0)}% — below 70%. Collecting from pending members is the fastest revenue gain.`);
  if (!payments.length) insights.push("No payments in this filter yet. Mark a member paid with the amount received and it will appear here.");

  return (
    <main className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7B8491]">Gym workspace</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">Revenue</h1>
          <p className="mt-2 text-sm text-[#737B87]">Collections, pending fees, growth and top plans — filter by date and plan.</p>
        </div>
        <a href={exportHref} className="min-h-11 rounded-xl bg-[#343D4C] px-5 py-3 text-sm font-medium text-white">
          Export CSV
        </a>
      </div>

      <section aria-label="Revenue filters" className={`${card} mb-5`}>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#8B929B]">Date</p>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {revenueRanges.map((r) => (
            <Link key={r.value} href={href(r.value, plan)} aria-current={range === r.value ? "page" : undefined} className={chip(range === r.value)}>{r.label}</Link>
          ))}
        </div>
        {range === "custom" && (
          <form method="get" className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <input type="hidden" name="range" value="custom" />
            <input type="hidden" name="plan" value={plan} />
            <label className="text-sm font-medium text-[#5F6875]">From
              <input type="date" name="from" defaultValue={from} max={to || undefined} className="mt-1 min-h-11 w-full rounded-xl border border-[#E1E3DE] px-3 text-base" /></label>
            <label className="text-sm font-medium text-[#5F6875]">To
              <input type="date" name="to" defaultValue={to} min={from || undefined} className="mt-1 min-h-11 w-full rounded-xl border border-[#E1E3DE] px-3 text-base" /></label>
            <button className="min-h-11 rounded-xl bg-[#343D4C] px-5 font-medium text-white">Apply</button>
          </form>
        )}
        <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-[#8B929B]">Plan</p>
        <div className="flex flex-wrap gap-2">
          {revenuePlans.map((p) => (
            <Link key={p.value} href={href(range, p.value)} aria-current={plan === p.value ? "page" : undefined} className={chip(plan === p.value)}>{p.label}</Link>
          ))}
        </div>
        {(range !== "month" || plan !== "all") && (
          <Link href="/dashboard/revenue" className="mt-4 inline-block text-sm font-medium text-[#485C7B] underline">Clear filters</Link>
        )}
      </section>

      <section aria-label="Revenue summary" className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((k) => (
          <div key={k.label} className={`${card} ${k.dark ? "!border-[#343D4C] !bg-[#343D4C] text-white" : ""}`}>
            <p className={`text-xs ${k.dark ? "text-white/70" : "text-[#8B929B]"}`}>{k.label}</p>
            <p className="mt-2 break-words text-xl font-semibold tracking-tight">{k.value}</p>
            <p className={`mt-1 text-[11px] ${k.dark ? "text-[#C5D8CD]" : "text-[#8B929B]"}`}>{k.note}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.8fr)]">
        <section aria-label="Collections chart" className={card}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Collections</h2>
              <p className="mt-1 text-sm text-[#8B929B]">{monthly ? "Per month" : "Per day"} · Asia/Karachi</p>
            </div>
            <span className="rounded-lg bg-[#F3F4F1] px-3 py-1.5 text-xs font-medium text-[#68717D]">PKR</span>
          </div>
          {chart.length === 0 || chartMax === 0 ? (
            <p className="py-14 text-center text-sm text-[#8B929B]">No payments in this filter.</p>
          ) : (
            <div role="img" aria-label={`Collections chart, total ${money(total)}`} className="mt-6">
              <div className="flex h-52 items-end gap-1.5 border-b border-[#ECEDE9] sm:gap-2.5">
                {chart.map((c, i) => (
                  <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center gap-2" title={`${c.label}: ${money(c.total)} (${c.count} payments)`}>
                    <div className="flex w-full flex-1 items-end">
                      <div
                        className={`w-full rounded-t-md ${c.total === chartMax ? "bg-[#37795A]" : "bg-[#DCE2E6]"}`}
                        style={{ height: `${c.total === 0 ? 0 : Math.max(4, (c.total / chartMax) * 100)}%` }}
                      />
                    </div>
                    <span className="w-full truncate text-center text-[10px] text-[#8B929B]">
                      {chart.length <= 14 || i % Math.ceil(chart.length / 10) === 0 ? c.label : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <h3 className="mt-8 text-sm font-semibold text-[#343D4C]">Recent payments in filter</h3>
          {payments.length === 0 ? (
            <p className="mt-3 text-sm text-[#8B929B]">Nothing to show.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[#F0F0ED]">
              {payments.slice(0, 15).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#343D4C]">{p.gymMember.name}</p>
                    <p className="text-xs text-[#8B929B]">{planLabel(p.gymMember.gymPlan)} · {fmtFull(p.paidAt)}</p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-[#37795A]">{money(p.amount.toNumber())}</span>
                </li>
              ))}
            </ul>
          )}
          {payments.length > 15 && (
            <p className="mt-3 text-xs text-[#8B929B]">Showing 15 of {payments.length} — export CSV for the full list.</p>
          )}
        </section>

        <div className="flex flex-col gap-5">
          <section aria-label="Revenue by plan" className={card}>
            <h2 className="text-lg font-semibold tracking-tight">Top plans</h2>
            {planRows.length === 0 ? (
              <p className="mt-3 text-sm text-[#8B929B]">No plan revenue in this filter.</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {planRows.map((r, i) => (
                  <li key={r.plan}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium text-[#343D4C]">
                        {i === 0 ? "★ " : ""}{planLabel(r.plan)}
                        <span className="ml-2 text-xs text-[#8B929B]">{r.count} payments</span>
                      </span>
                      <span className="font-semibold">{money(r.total)} · {r.share.toFixed(0)}%</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F0F0ED]">
                      <div className={`h-full rounded-full ${i === 0 ? "bg-[#37795A]" : "bg-[#B9C0C8]"}`} style={{ width: `${r.share}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Payment methods" className={card}>
            <h2 className="text-lg font-semibold tracking-tight">Payment methods</h2>
            <p className="mt-3 text-sm text-[#737B87]">
              Cash / bank / JazzCash / Easypaisa is not recorded with payments yet, so a method
              breakdown cannot be shown honestly. Collections above include every recorded payment.
            </p>
          </section>

          <section aria-label="Revenue insights" className={card}>
            <h2 className="text-lg font-semibold tracking-tight">Insights</h2>
            <ul className="mt-3 space-y-3">
              {insights.map((text, i) => (
                <li key={i} className="flex gap-2.5 text-sm text-[#5F6875]">
                  <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#37795A]" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
            {pendingCount > 0 && (
              <Link href="/dashboard/members?filter=UNPAID" className="mt-4 inline-block min-h-11 rounded-xl bg-[#343D4C] px-5 py-3 text-sm font-medium text-white">
                View pending members
              </Link>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
