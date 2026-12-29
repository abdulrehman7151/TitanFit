import { Suspense } from "react";
import Link from "next/link";
import prisma from "@/lib/prisma";
import { ensureAdminTables, fmtDate, listGyms, money, monthlySeries, num, platformStats } from "@/lib/super-admin";
import { BarChart, Card, StatusBadge } from "./ui";


const RANGES: Record<string, number | null> = { "7d": 7, "30d": 30, "3m": 90, "6m": 180, "1y": 365, all: null };

async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    console.error(`Admin overview ${label} failed:`, error);
    return fallback;
  }
}

async function AdminOverviewContent({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range = "30d" } = await searchParams;
  const days = range in RANGES ? RANGES[range] : 30;
  await safe("ensureAdminTables", () => ensureAdminTables(), undefined);
  // Sequential, individually-guarded queries: a parallel burst can exhaust the
  // small DB pool, and one failing query must not crash the whole panel.
  const stats = await safe("platformStats", () => platformStats(days), {
    gyms: {}, members: {}, revenue: {}, subs: {},
  } as Awaited<ReturnType<typeof platformStats>>);
  const series = await safe("monthlySeries", () => monthlySeries(12), []);
  const recent = await safe("listGyms", () => listGyms({ perPage: 5 }), { rows: [], total: 0, page: 1, perPage: 5 });
  const activity = await safe("activity", () => prisma.$queryRawUnsafe<{ action: string; detail: string | null; createdAt: string }[]>(
    `SELECT action, detail, createdAt FROM AdminActivity ORDER BY createdAt DESC LIMIT 8`), []);
  const expiring = await safe("expiring", () => prisma.$queryRawUnsafe<{ gymName: string; plan: string; expiresAt: string }[]>(`
    SELECT g.gymName, s.plan, s.expiresAt FROM GymSubscription s JOIN GymSignup g ON g.id = s.gymId
    WHERE s.status='ACTIVE' AND s.expiresAt BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 14 DAY)
    ORDER BY s.expiresAt ASC LIMIT 8`), []);
  const planDist = await safe("planDist", () => prisma.$queryRawUnsafe<{ plan: string; c: number }[]>(`
    SELECT plan, COUNT(*) c FROM GymSubscription WHERE status='ACTIVE' AND expiresAt >= NOW() GROUP BY plan`), []);
  const g = stats.gyms, m = stats.members, r = stats.revenue, s = stats.subs;

  return (
    <main className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Platform overview</h1>
          <p className="mt-1 text-sm text-[#68717D]">All gyms, members and TitanFit subscription revenue.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {Object.keys(RANGES).map((k) => (
            <Link key={k} href={`/admin?range=${k}`} className={`rounded-full px-3.5 py-2 text-sm font-medium ${range === k ? "bg-[#343D4C] text-white" : "bg-white border border-[#E5E6E1]"}`}>
              {k === "all" ? "All time" : k}
            </Link>
          ))}
        </div>
      </div>

      {(num(s?.expiringSoon) > 0 || num(g?.newThisMonth) > 0) && (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {num(g?.newThisMonth)} new gym(s) this month · {num(s?.expiringSoon)} subscription(s) expiring within 14 days.
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card label="Total gyms" value={String(num(g?.total))} sub={`${num(g?.inRange)} registered in selected range`} />
        <Card label="Active gyms" value={String(num(g?.active))} sub={`${num(g?.inactive)} inactive · ${num(g?.suspended)} suspended`} />
        <Card label="Total members" value={String(num(m?.total))} sub={`${num(m?.inactive)} inactive · ${num(m?.unpaid)} unpaid (active)`} />
        <Card label="New gyms this month" value={String(num(g?.newThisMonth))} />
        <Card label="Platform revenue" value={money(r?.lifetime)} sub="Successful payments only" />
        <Card label="MRR" value={money(s?.mrr)} sub={`${num(s?.activeSubs)} active subscription(s)`} />
        <Card label="Revenue this month" value={money(r?.thisMonth)} />
        <Card label="Pending payments" value={money(r?.pending)} sub={`${num(r?.pendingCount)} pending · ${num(r?.failedCount)} failed`} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <BarChart title="Monthly revenue (successful)" data={series.map((d) => ({ label: d.label, value: d.revenue }))} format={(n) => money(n)} />
        <BarChart title="Gym registrations by month" data={series.map((d) => ({ label: d.label, value: d.gyms }))} />
        <BarChart title="Active vs inactive vs suspended gyms" data={[
          { label: "Active", value: num(g?.active) }, { label: "Inactive", value: num(g?.inactive) }, { label: "Suspended", value: num(g?.suspended) },
        ]} />
        <BarChart title="Subscription distribution (active)" data={planDist.length ? planDist.map((p) => ({ label: p.plan, value: num(p.c) })) : [{ label: "None", value: 0 }]} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#E5E6E1] bg-white p-5">
          <div className="flex items-center justify-between"><h2 className="font-semibold">Recent gym registrations</h2><Link className="text-sm font-medium underline" href="/admin/gyms">View all</Link></div>
          {recent.rows.length === 0 ? <p className="py-8 text-center text-sm text-[#9AA1AA]">No gyms registered yet.</p> : (
            <ul className="mt-4 divide-y divide-[#EEF1F4]">
              {recent.rows.map((gym) => (
                <li key={gym.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0"><Link href={`/admin/gyms/${gym.id}`} className="truncate font-medium hover:underline">{gym.gymName}</Link>
                    <p className="truncate text-xs text-[#68717D]">{gym.fullName} · {gym.members} members · {fmtDate(gym.createdAt)}</p></div>
                  <StatusBadge status={gym.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-2xl border border-[#E5E6E1] bg-white p-5">
          <h2 className="font-semibold">Expiring subscriptions & recent activity</h2>
          {expiring.length === 0 && activity.length === 0 ? <p className="py-8 text-center text-sm text-[#9AA1AA]">Nothing expiring soon, no admin activity yet.</p> : (
            <ul className="mt-4 divide-y divide-[#EEF1F4] text-sm">
              {expiring.map((e, i) => <li key={`e${i}`} className="py-3">⏳ <b>{e.gymName}</b> ({e.plan}) expires {fmtDate(e.expiresAt)}</li>)}
              {activity.map((a, i) => <li key={`a${i}`} className="py-3 text-[#68717D]">{a.detail || a.action} · {fmtDate(a.createdAt)}</li>)}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}

export default function AdminOverview(props: { searchParams: Promise<any> }) {
  return <Suspense fallback={<p className="p-8 text-sm text-[#68717D]">Loading…</p>}><AdminOverviewContent {...props} /></Suspense>;
}
