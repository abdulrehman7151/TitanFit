import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { INACTIVE_MEMBER_SQL, fmtDate, getGym, money, num } from "@/lib/super-admin";
import { Card, StatusBadge, inputCls } from "../../ui";
import { PaymentForm, StatusActions, SubscriptionForm } from "./actions";


const TABS = ["overview", "members", "payments", "subscription", "activity"] as const;

async function GymDetailContent({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; q?: string }>;
}) {
  const { id } = await params; const sp = await searchParams;
  const tab = TABS.includes(sp.tab as typeof TABS[number]) ? sp.tab! : "overview";
  const gym = await getGym(id);
  if (!gym) notFound();

  const [memberStats, members, payments, subs, activity] = await Promise.all([
    prisma.$queryRawUnsafe<{ total: number; inactive: number; unpaid: number; paid: number }[]>(`
      SELECT COUNT(*) total, SUM(${INACTIVE_MEMBER_SQL}) inactive,
        SUM(m.feeStatus='UNPAID' AND NOT (${INACTIVE_MEMBER_SQL})) unpaid,
        SUM(m.feeStatus='PAID') paid FROM GymMember m WHERE m.gymOwnerId = ?`, id),
    prisma.$queryRawUnsafe<{ id: string; name: string; fatherName: string; phoneNumber: string; gymPlan: string; feeStatus: string; lastPaidAt: string | null; createdAt: string; inactive: number }[]>(`
      SELECT m.id, m.name, m.fatherName, m.phoneNumber, m.gymPlan, m.feeStatus, m.lastPaidAt, m.createdAt,
        (${INACTIVE_MEMBER_SQL}) inactive
      FROM GymMember m WHERE m.gymOwnerId = ?
        ${sp.q ? "AND (m.name LIKE ? OR m.phoneNumber LIKE ?)" : ""}
      ORDER BY m.createdAt DESC LIMIT 100`, ...(sp.q ? [id, `%${sp.q}%`, `%${sp.q}%`] : [id])),
    prisma.$queryRawUnsafe<{ id: string; amount: number; status: string; reference: string | null; paidAt: string }[]>(
      `SELECT id, amount, status, reference, paidAt FROM PlatformPayment WHERE gymId = ? ORDER BY paidAt DESC LIMIT 100`, id),
    prisma.$queryRawUnsafe<{ id: string; plan: string; amount: number; startsAt: string; expiresAt: string; status: string }[]>(
      `SELECT id, plan, amount, startsAt, expiresAt, status FROM GymSubscription WHERE gymId = ? ORDER BY expiresAt DESC`, id),
    prisma.$queryRawUnsafe<{ action: string; detail: string | null; createdAt: string }[]>(
      `SELECT action, detail, createdAt FROM AdminActivity WHERE gymId = ? ORDER BY createdAt DESC LIMIT 30`, id),
  ]);
  const ms = memberStats[0];
  const collected = payments.filter((p) => p.status === "SUCCESS").reduce((a, p) => a + num(p.amount), 0);
  const currentSub = subs[0];

  return (
    <main className="mx-auto max-w-7xl">
      <Link href="/admin/gyms" className="text-sm font-medium text-[#68717D] hover:underline">← All gyms</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#343D4C] text-lg font-bold text-white">{gym.gymName.slice(0, 2).toUpperCase()}</span>
          <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{gym.gymName}</h1>
            <p className="text-sm text-[#68717D]">{gym.fullName} · {gym.email} · {gym.phone}</p></div>
        </div>
        <StatusBadge status={gym.status} />
      </div>

      <nav className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <Link key={t} href={`/admin/gyms/${id}?tab=${t}`} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium capitalize ${tab === t ? "bg-[#343D4C] text-white" : "border border-[#E5E6E1] bg-white"}`}>{t}</Link>
        ))}
      </nav>

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card label="Members" value={String(num(ms?.total))} sub={`${num(ms?.paid)} paid · ${num(ms?.unpaid)} unpaid`} />
        <Card label="Inactive members" value={String(num(ms?.inactive))} sub="No fee for 2+ months" />
        <Card label="Collected from gym" value={money(collected)} sub="Successful TitanFit payments" />
        <Card label="Subscription" value={currentSub?.plan ?? "None"} sub={currentSub ? `Expires ${fmtDate(currentSub.expiresAt)}` : "No subscription recorded"} />
      </div>

      {tab === "overview" && (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#E5E6E1] bg-white p-6">
            <h2 className="font-semibold">Gym & owner</h2>
            <dl className="mt-4 space-y-3 text-sm">
              {[["Gym name", gym.gymName], ["Owner", gym.fullName], ["Email", gym.email], ["Phone", gym.phone],
                ["Registered", fmtDate(gym.createdAt)], ["Status", gym.status],
                ["Current plan", currentSub?.plan ?? "—"], ["Subscription expiry", currentSub ? fmtDate(currentSub.expiresAt) : "—"]]
                .map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-[#9AA1AA]">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
            </dl>
          </section>
          <section className="rounded-2xl border border-[#E5E6E1] bg-white p-6">
            <h2 className="font-semibold">Gym status control</h2>
            <p className="mt-2 text-sm text-[#68717D]">Active = operational · Inactive = not currently active · Suspended = restricted by you. Status is administrative only for now; owner access is not blocked.</p>
            <div className="mt-5"><StatusActions gymId={id} gymName={gym.gymName} status={gym.status} /></div>
          </section>
        </div>
      )}

      {tab === "members" && (
        <section className="mt-6 rounded-2xl border border-[#E5E6E1] bg-white p-5">
          <form method="get" className="flex gap-3">
            <input type="hidden" name="tab" value="members" />
            <input name="q" defaultValue={sp.q ?? ""} placeholder="Search member name or phone…" className={inputCls} />
            <button className="min-h-11 shrink-0 rounded-xl bg-[#343D4C] px-5 text-sm font-medium text-white">Search</button>
          </form>
          {members.length === 0 ? <p className="py-12 text-center text-sm text-[#9AA1AA]">No members found.</p> : (
            <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-[#E5E6E1] text-xs uppercase tracking-wide text-[#9AA1AA]"><tr>
                {["Member", "Phone", "Plan", "Fee", "Last paid", "Joined"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-[#EEF1F4]">{members.map((m) => (
                <tr key={m.id}><td className="px-4 py-3 font-medium">{m.name}<span className="block text-xs font-normal text-[#9AA1AA]">Father: {m.fatherName}</span></td>
                  <td className="px-4 py-3">{m.phoneNumber}</td><td className="px-4 py-3">{m.gymPlan}</td>
                  <td className="px-4 py-3">{num(m.inactive) ? <StatusBadge status="INACTIVE" /> : <StatusBadge status={m.feeStatus === "PAID" ? "SUCCESS" : "PENDING"} />}</td>
                  <td className="px-4 py-3">{m.lastPaidAt ? fmtDate(m.lastPaidAt) : "Never"}</td><td className="px-4 py-3">{fmtDate(m.createdAt)}</td></tr>
              ))}</tbody></table></div>
          )}
        </section>
      )}

      {tab === "payments" && (
        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_380px]">
          <section className="overflow-x-auto rounded-2xl border border-[#E5E6E1] bg-white p-5">
            <h2 className="font-semibold">TitanFit payment history</h2>
            {payments.length === 0 ? <p className="py-12 text-center text-sm text-[#9AA1AA]">No payments recorded yet.</p> : (
              <table className="mt-4 w-full min-w-[560px] text-left text-sm">
                <thead className="border-b border-[#E5E6E1] text-xs uppercase tracking-wide text-[#9AA1AA]"><tr>
                  {["Date", "Amount", "Reference", "Status"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-[#EEF1F4]">{payments.map((p) => (
                  <tr key={p.id}><td className="px-4 py-3">{fmtDate(p.paidAt)}</td><td className="px-4 py-3 font-medium">{money(p.amount)}</td>
                    <td className="px-4 py-3 text-[#68717D]">{p.reference ?? "—"}</td><td className="px-4 py-3"><StatusBadge status={p.status} /></td></tr>
                ))}</tbody></table>
            )}
          </section>
          <section className="h-fit rounded-2xl border border-[#E5E6E1] bg-white p-5"><h2 className="mb-4 font-semibold">Record payment</h2><PaymentForm gymId={id} /></section>
        </div>
      )}

      {tab === "subscription" && (
        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_420px]">
          <section className="rounded-2xl border border-[#E5E6E1] bg-white p-5">
            <h2 className="font-semibold">Subscription history</h2>
            {subs.length === 0 ? <p className="py-12 text-center text-sm text-[#9AA1AA]">No subscription yet. Add the gym&apos;s TitanFit plan.</p> : (
              <ul className="mt-4 divide-y divide-[#EEF1F4] text-sm">{subs.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div><p className="font-semibold">{s.plan} · {money(s.amount)}</p>
                    <p className="text-xs text-[#68717D]">{fmtDate(s.startsAt)} → {fmtDate(s.expiresAt)}{new Date(s.expiresAt) < new Date() ? " · Expired" : ""}</p></div>
                  <StatusBadge status={s.status} /></li>
              ))}</ul>
            )}
          </section>
          <section className="h-fit rounded-2xl border border-[#E5E6E1] bg-white p-5"><h2 className="mb-4 font-semibold">Add / renew subscription</h2><SubscriptionForm gymId={id} /></section>
        </div>
      )}

      {tab === "activity" && (
        <section className="mt-6 rounded-2xl border border-[#E5E6E1] bg-white p-5">
          <h2 className="font-semibold">Activity</h2>
          <ul className="mt-4 divide-y divide-[#EEF1F4] text-sm">
            <li className="py-3">Gym registered · {fmtDate(gym.createdAt)}</li>
            {members.slice(0, 5).map((m) => <li key={m.id} className="py-3">Member registered: {m.name} · {fmtDate(m.createdAt)}</li>)}
            {activity.map((a, i) => <li key={i} className="py-3 text-[#68717D]">{a.detail || a.action} · {fmtDate(a.createdAt)}</li>)}
          </ul>
        </section>
      )}
    </main>
  );
}

export default function GymDetail(props: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; q?: string }> }) {
  return <Suspense fallback={<p className="p-8 text-sm text-[#68717D]">Loading…</p>}><GymDetailContent {...props} /></Suspense>;
}
