import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import prisma from "@/lib/prisma";

function formatCurrency(amount: number) {
  return `Rs. ${amount.toLocaleString("en-PK", {
    maximumFractionDigits: 2,
  })}`;
}

function formatActivityDate(date: Date) {
  return date.toLocaleString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

export default async function ActivityPage() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const [payments, members] = await Promise.all([
    prisma.gymPayment.findMany({
      where: { gymMember: { is: { gymOwnerId: user.id } } },
      orderBy: { paidAt: "desc" },
      take: 50,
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
      take: 50,
      select: { id: true, name: true, createdAt: true },
    }),
  ]);

  const activities = [
    ...payments.map((payment) => ({
      id: `payment-${payment.id}`,
      title: "Payment received",
      detail: `${payment.gymMember.name} paid ${formatCurrency(
        payment.amount.toNumber()
      )}`,
      occurredAt: payment.paidAt,
      type: "Payment",
      color: "bg-[#EEF1F7] text-[#485C7B]",
    })),
    ...members.map((member) => ({
      id: `member-${member.id}`,
      title: "New member registered",
      detail: member.name,
      occurredAt: member.createdAt,
      type: "Registration",
      color: "bg-[#EAF4EF] text-[#37795A]",
    })),
  ]
    .sort(
      (first, second) =>
        second.occurredAt.getTime() - first.occurredAt.getTime()
    )
    .slice(0, 50);

  return (
    <main className="mx-auto max-w-5xl">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7B8491]">
          Gym workspace
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
          Activity
        </h1>
        <p className="mt-2 text-sm text-[#737B87]">
          Recent member registrations and recorded payments.
        </p>
      </div>

      <section
        aria-label="Recent gym activity"
        className="overflow-hidden rounded-2xl border border-[#E5E6E1] bg-white shadow-[0_12px_36px_rgba(24,29,37,0.04)]"
      >
        {activities.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-medium text-[#343D4C]">No activity yet.</p>
            <p className="mt-2 text-sm text-[#8B929B]">
              New registrations and recorded payments will appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#F0F0ED]">
            {activities.map((activity) => (
              <li
                key={activity.id}
                className="flex items-start gap-4 px-5 py-5 sm:px-6"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${activity.color}`}
                >
                  {activity.type}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#343D4C]">
                    {activity.title}
                  </p>
                  <p className="mt-1 break-words text-sm text-[#737B87]">
                    {activity.detail}
                  </p>
                </div>
                <time
                  dateTime={activity.occurredAt.toISOString()}
                  className="shrink-0 text-right text-xs text-[#8B929B]"
                >
                  {formatActivityDate(activity.occurredAt)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
