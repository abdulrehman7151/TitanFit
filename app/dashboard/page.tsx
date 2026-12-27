import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";

export default function DashboardPage() {
  return (
    <main className="mx-auto max-w-7xl">
      <Suspense
        fallback={
          <section className="rounded-2xl border border-[#E5E6E1] bg-white p-8 sm:p-12">
            <p className="text-sm text-[#737B87]">Loading your dashboard...</p>
          </section>
        }
      >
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

  const metrics = [
    {
      label: "New joinings this month",
      value: "86",
      note: "12.5% more than last month",
      symbol: "+",
      color: "bg-[#EAF4EF] text-[#37795A]",
    },
    {
      label: "Total members",
      value: "1,248",
      note: "986 currently active",
      symbol: "#",
      color: "bg-[#EEF1F7] text-[#485C7B]",
    },
    {
      label: "Paid members",
      value: "986",
      note: "Fees recorded this month",
      symbol: "$",
      color: "bg-[#F2EFFA] text-[#7158A6]",
    },
    {
      label: "Unpaid members",
      value: "32",
      note: "Members with outstanding fees",
      symbol: "!",
      color: "bg-[#FBF1E8] text-[#B16C36]",
    },
  ];

  const revenue = [
    { label: "This month", value: "Rs. 4.8L", change: "+9.2%" },
    { label: "Last month", value: "Rs. 4.4L", change: "Previous month" },
    { label: "Last 6 months", value: "Rs. 25.7L", change: "Jul – Dec" },
    { label: "This year", value: "Rs. 49.2L", change: "Jan – Dec" },
  ];

  const monthlyRevenue = [
    { month: "Jul", amount: "4.0L", height: 58 },
    { month: "Aug", amount: "4.2L", height: 66 },
    { month: "Sep", amount: "4.3L", height: 70 },
    { month: "Oct", amount: "4.0L", height: 58 },
    { month: "Nov", amount: "4.4L", height: 76 },
    { month: "Dec", amount: "4.8L", height: 94 },
  ];

  const activity = [
    {
      title: "New member joined",
      detail: "Membership started",
      time: "12 min ago",
      color: "bg-[#6C9A7D]",
    },
    {
      title: "Fee payment received",
      detail: "Rs. 5,000",
      time: "1 hour ago",
      color: "bg-[#7789A8]",
    },
    {
      title: "Payment follow-up",
      detail: "Monthly membership fee",
      time: "Yesterday",
      color: "bg-[#D39B68]",
    },
  ];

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
          Sample data
        </div>
      </div>

      <section
        aria-label="Membership and fee summary"
        className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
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
                Membership fees collected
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
            aria-label="Sample monthly revenue from July through December, increasing to 4.8 lakh rupees in December"
            className="mt-8"
          >
            <div className="flex h-52 items-end gap-3 border-b border-[#ECEDE9] px-1 sm:gap-5">
              {monthlyRevenue.map((month) => (
                <div
                  key={month.month}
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
          </div>
        </section>

        <section className="rounded-2xl border border-[#E7E8E3] bg-white p-5 shadow-[0_10px_30px_rgba(24,29,37,0.035)] sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">
                Recent activity
              </h2>
              <p className="mt-1 text-sm text-[#8B929B]">
                Latest gym updates
              </p>
            </div>
            <span className="rounded-lg bg-[#F3F4F1] px-2.5 py-1.5 text-xs text-[#68717D]">
              This month
            </span>
          </div>

          <ul className="mt-5 divide-y divide-[#F0F0ED]">
            {activity.map((item) => (
              <li
                key={item.title}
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

          <div className="mt-6 rounded-xl bg-[#F7F7F4] p-4">
            <p className="text-xs font-medium text-[#818994]">
              Outstanding fees
            </p>
            <p className="mt-1 text-xl font-semibold tracking-tight">
              Rs. 38,450
            </p>
            <p className="mt-1 text-xs text-[#8B929B]">
              Across 32 member accounts
            </p>
          </div>
        </section>
      </div>

      <p className="mt-6 text-center text-xs text-[#A0A6AD]">
        Dashboard figures are hardcoded sample data and are not live account
        totals.
      </p>
    </div>
  );
}
