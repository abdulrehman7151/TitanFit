export function Card({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-[#E5E6E1] bg-white p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#9AA1AA]">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
      {sub ? <p className="mt-1 text-xs text-[#68717D]">{sub}</p> : null}
    </div>
  );
}

export function BarChart({ title, data, format }: { title: string; data: { label: string; value: number }[]; format?: (n: number) => string }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <section className="rounded-2xl border border-[#E5E6E1] bg-white p-5">
      <h2 className="font-semibold">{title}</h2>
      {data.every((d) => d.value === 0) ? (
        <p className="py-10 text-center text-sm text-[#9AA1AA]">No data yet.</p>
      ) : (
        <div className="mt-5 flex h-40 items-end gap-2">
          {data.map((d, i) => (
            <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-2" title={`${d.label}: ${format ? format(d.value) : d.value}`}>
              <div className="flex w-full items-end justify-center" style={{ height: 120 }}>
                <div className="w-full max-w-10 rounded-t-md bg-[#343D4C] transition-all hover:bg-[#8FBE1F]" style={{ height: `${Math.max((d.value / max) * 100, d.value ? 4 : 0)}%` }} />
              </div>
              <span className="truncate text-[11px] text-[#9AA1AA]">{d.label}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const cls = status === "ACTIVE" || status === "SUCCESS" ? "bg-green-100 text-green-800"
    : status === "SUSPENDED" || status === "FAILED" ? "bg-red-100 text-red-800"
    : "bg-amber-100 text-amber-800";
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{status}</span>;
}

export const inputCls = "min-h-11 w-full rounded-xl border border-[#E5E6E1] bg-white px-3 text-sm outline-none focus:border-[#343D4C]";
