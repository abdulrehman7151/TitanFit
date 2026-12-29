import { Suspense } from "react";
import prisma from "@/lib/prisma";
import { ensureAdminTables, fmtDate, money, monthlySeries, num, platformStats } from "@/lib/super-admin";
import { BarChart, Card, StatusBadge } from "../ui";


async function AdminRevenueContent() {
  await ensureAdminTables();
  const [stats, series, txns, byPlan] = await Promise.all([
    platformStats(null),
    monthlySeries(12),
    prisma.$queryRawUnsafe<{ id: string; gymName: string; amount: number; status: string; reference: string | null; paidAt: string; plan: string | null }[]>(`
      SELECT p.id, g.gymName, p.amount, p.status, p.reference, p.paidAt, s.plan
      FROM PlatformPayment p JOIN GymSignup g ON g.id = p.gymId
      LEFT JOIN GymSubscription s ON s.id = p.subscriptionId
      ORDER BY p.paidAt DESC LIMIT 200`),
    prisma.$queryRawUnsafe<{ plan: string; total: number }[]>(`
      SELECT COALESCE(s.plan,'No plan') plan, SUM(p.amount) total
      FROM PlatformPayment p LEFT JOIN GymSubscription s ON s.id = p.subscriptionId
      WHERE p.status='SUCCESS' GROUP BY plan ORDER BY total DESC`),
  ]);
  const r = stats.revenue, s = stats.subs;
  return (
    <main className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Platform revenue</h1>
          <p className="mt-1 text-sm text-[#68717D]">Only successful gym subscription payments count as collected revenue.</p></div>
        <a href="/api/admin/export?type=revenue" className="rounded-xl bg-[#343D4C] px-4 py-2.5 text-sm font-medium text-white">Export CSV</a>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card label="Lifetime revenue" value={money(r?.lifetime)} sub={`${num(r?.successCount)} successful payment(s)`} />
        <Card label="This month" value={money(r?.thisMonth)} />
        <Card label="This year" value={money(r?.thisYear)} />
        <Card label="MRR" value={money(s?.mrr)} sub={`${num(s?.activeSubs)} active subscription(s)`} />
        <Card label="Pending" value={money(r?.pending)} sub={`${num(r?.pendingCount)} payment(s)`} />
        <Card label="Failed" value={money(r?.failed)} sub={`${num(r?.failedCount)} payment(s)`} />
        <Card label="Expiring in 14 days" value={String(num(s?.expiringSoon))} />
        <Card label="Active gyms" value={String(num(stats.gyms?.active))} sub={`of ${num(stats.gyms?.total)} total`} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <BarChart title="Revenue by month" data={series.map((d) => ({ label: d.label, value: d.revenue }))} format={(n) => money(n)} />
        <BarChart title="Revenue by plan" data={byPlan.length ? byPlan.map((p) => ({ label: p.plan, value: num(p.total) })) : [{ label: "None", value: 0 }]} format={(n) => money(n)} />
      </div>
      <section className="mt-6 overflow-x-auto rounded-2xl border border-[#E5E6E1] bg-white p-5">
        <h2 className="font-semibold">Transactions</h2>
        {txns.length === 0 ? <p className="py-12 text-center text-sm text-[#9AA1AA]">No transactions yet. Record a gym subscription payment from its gym page.</p> : (
          <table className="mt-4 w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-[#E5E6E1] text-xs uppercase tracking-wide text-[#9AA1AA]"><tr>
              {["Date", "Gym", "Plan", "Amount", "Reference", "Status"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-[#EEF1F4]">{txns.map((t) => (
              <tr key={t.id}><td className="px-4 py-3">{fmtDate(t.paidAt)}</td><td className="px-4 py-3 font-medium">{t.gymName}</td>
                <td className="px-4 py-3">{t.plan ?? "—"}</td><td className="px-4 py-3 font-medium">{money(t.amount)}</td>
                <td className="px-4 py-3 text-[#68717D]">{t.reference ?? "—"}</td><td className="px-4 py-3"><StatusBadge status={t.status} /></td></tr>
            ))}</tbody></table>
        )}
      </section>
    </main>
  );
}

export default function AdminRevenue() {
  return <Suspense fallback={<p className="p-8 text-sm text-[#68717D]">Loading…</p>}><AdminRevenueContent /></Suspense>;
}
