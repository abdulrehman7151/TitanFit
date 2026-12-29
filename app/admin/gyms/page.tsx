import { Suspense } from "react";
import Link from "next/link";
import { fmtDate, listGyms } from "@/lib/super-admin";
import { StatusBadge, inputCls } from "../ui";


async function AdminGymsContent({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = Number(sp.page ?? 1) || 1;
  const { rows, total, perPage } = await listGyms({ q: sp.q, status: sp.status, sort: sp.sort, page });
  const pages = Math.max(Math.ceil(total / perPage), 1);
  const qs = (p: number) => `/admin/gyms?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.status ? { status: sp.status } : {}), ...(sp.sort ? { sort: sp.sort } : {}), page: String(p) })}`;

  return (
    <main className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Gyms</h1>
          <p className="mt-1 text-sm text-[#68717D]">{total} gym(s) registered on TitanFit.</p></div>
        <a href="/api/admin/export?type=gyms" className="rounded-xl bg-[#343D4C] px-4 py-2.5 text-sm font-medium text-white">Export CSV</a>
      </div>

      <form className="mt-6 grid gap-3 rounded-2xl border border-[#E5E6E1] bg-white p-4 sm:grid-cols-[1fr_180px_180px_auto]" method="get">
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Search gym, owner, email or phone…" className={inputCls} />
        <select name="status" defaultValue={sp.status ?? ""} className={inputCls}>
          <option value="">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option><option value="SUSPENDED">Suspended</option>
        </select>
        <select name="sort" defaultValue={sp.sort ?? "newest"} className={inputCls}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="members">Most members</option><option value="name">Name A–Z</option>
        </select>
        <button className="min-h-11 rounded-xl bg-[#343D4C] px-5 text-sm font-medium text-white">Search</button>
      </form>

      <section className="mt-4 overflow-x-auto rounded-2xl border border-[#E5E6E1] bg-white">
        {rows.length === 0 ? <p className="py-14 text-center text-sm text-[#9AA1AA]">No gyms match.</p> : (
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-[#E5E6E1] text-xs uppercase tracking-wide text-[#9AA1AA]">
              <tr>{["Gym", "Owner", "Contact", "Registered", "Members", "Plan", "Expiry", "Status"].map((h) => <th key={h} className="px-5 py-4 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F4]">
              {rows.map((g) => (
                <tr key={g.id} className="hover:bg-[#F7F7F4]">
                  <td className="px-5 py-4"><div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#343D4C] text-xs font-bold text-white">{g.gymName.slice(0, 2).toUpperCase()}</span>
                    <Link href={`/admin/gyms/${g.id}`} className="font-semibold hover:underline">{g.gymName}</Link></div></td>
                  <td className="px-5 py-4">{g.fullName}</td>
                  <td className="px-5 py-4 text-[#68717D]">{g.email}<br />{g.phone}</td>
                  <td className="px-5 py-4">{fmtDate(g.createdAt)}</td>
                  <td className="px-5 py-4 font-medium">{g.members}</td>
                  <td className="px-5 py-4">{g.plan ?? "—"}</td>
                  <td className="px-5 py-4">{g.expiresAt ? fmtDate(g.expiresAt) : "—"}</td>
                  <td className="px-5 py-4"><StatusBadge status={g.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <div className="mt-4 flex items-center justify-between text-sm">
        <span className="text-[#68717D]">Page {page} of {pages}</span>
        <div className="flex gap-2">
          {page > 1 && <Link href={qs(page - 1)} className="rounded-lg border border-[#E5E6E1] bg-white px-4 py-2 font-medium">Previous</Link>}
          {page < pages && <Link href={qs(page + 1)} className="rounded-lg border border-[#E5E6E1] bg-white px-4 py-2 font-medium">Next</Link>}
        </div>
      </div>
    </main>
  );
}

export default function AdminGyms(props: { searchParams: Promise<any> }) {
  return <Suspense fallback={<p className="p-8 text-sm text-[#68717D]">Loading…</p>}><AdminGymsContent {...props} /></Suspense>;
}
