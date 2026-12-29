export type RevenueRange =
  | "today" | "yesterday" | "7d" | "30d" | "month" | "last-month" | "custom" | "all";
export type RevenuePlan = "all" | "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY";

export const revenueRanges: { value: RevenueRange; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "custom", label: "Custom" },
  { value: "all", label: "All time" },
];

export const revenuePlans: { value: RevenuePlan; label: string }[] = [
  { value: "all", label: "All plans" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "QUARTERLY", label: "Quarterly" },
  { value: "HALF_YEARLY", label: "Half yearly" },
  { value: "YEARLY", label: "Yearly" },
];

export const planLabel = (plan: string) =>
  revenuePlans.find((p) => p.value === plan)?.label ?? plan;

function pktParts(d = new Date()) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(d);
  const g = (t: string) => Number(p.find((x) => x.type === t)?.value);
  return { y: g("year"), m: g("month") - 1, d: g("day") };
}
const pktStart = (y: number, m: number, d: number) =>
  new Date(Date.UTC(y, m, d) - 5 * 3600_000);

function parseDate(s?: string) {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const dt = pktStart(y, m - 1, d);
  return isNaN(dt.getTime()) ? null : dt;
}

export function revenueBounds(range: RevenueRange, from?: string, to?: string) {
  const { y, m, d } = pktParts();
  const today = pktStart(y, m, d), day = 86400_000;
  switch (range) {
    case "today": return { gte: today, lt: new Date(today.getTime() + day) };
    case "yesterday": return { gte: new Date(today.getTime() - day), lt: today };
    case "7d": return { gte: new Date(today.getTime() - 6 * day), lt: new Date(today.getTime() + day) };
    case "30d": return { gte: new Date(today.getTime() - 29 * day), lt: new Date(today.getTime() + day) };
    case "month": return { gte: pktStart(y, m, 1), lt: pktStart(y, m + 1, 1) };
    case "last-month": return { gte: pktStart(y, m - 1, 1), lt: pktStart(y, m, 1) };
    case "custom": {
      const a = parseDate(from), b = parseDate(to);
      if (a && b && a <= b) return { gte: a, lt: new Date(b.getTime() + day) };
      if (a) return { gte: a, lt: new Date(today.getTime() + day) };
      if (b) return { gte: new Date(0), lt: new Date(b.getTime() + day) };
      return undefined;
    }
    default: return undefined;
  }
}

export function parseRevenueParams(sp: Record<string, string | string[] | undefined>) {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k][0] : sp[k]);
  const range = (revenueRanges.some((r) => r.value === one("range"))
    ? one("range") : "month") as RevenueRange;
  const plan = (revenuePlans.some((p) => p.value === one("plan"))
    ? one("plan") : "all") as RevenuePlan;
  return { range, plan, from: one("from") || "", to: one("to") || "" };
}

export const money = (n: number) =>
  `Rs. ${n.toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;
