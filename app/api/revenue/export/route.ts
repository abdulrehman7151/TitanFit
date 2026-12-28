import { getAuthenticatedUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { parseRevenueParams, planLabel, revenueBounds } from "@/lib/revenue";

const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const url = new URL(request.url);
  const sp: Record<string, string | undefined> = {};
  url.searchParams.forEach((v, k) => { sp[k] = v; });
  const { range, plan, from, to } = parseRevenueParams(sp);
  const date = revenueBounds(range, from, to);

  const payments = await prisma.gymPayment.findMany({
    where: {
      gymMember: {
        is: {
          gymOwnerId: user.id,
          ...(plan !== "all" ? { gymPlan: plan } : {}),
        },
      },
      ...(date ? { paidAt: date } : {}),
    },
    orderBy: { paidAt: "desc" },
    take: 5000,
    select: {
      amount: true, paidAt: true,
      gymMember: { select: { name: true, phoneNumber: true, gymPlan: true } },
    },
  });

  const rows = [
    "Date (PKT),Member,Phone,Plan,Amount (PKR)",
    ...payments.map((p) => [
      esc(p.paidAt.toLocaleString("en-PK", { timeZone: "Asia/Karachi" })),
      esc(p.gymMember.name),
      esc(p.gymMember.phoneNumber),
      esc(planLabel(p.gymMember.gymPlan)),
      p.amount.toNumber().toFixed(2),
    ].join(",")),
  ];
  const total = payments.reduce((s, p) => s + p.amount.toNumber(), 0);
  rows.push(`,,,Total,${total.toFixed(2)}`);

  return new Response(rows.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="titanfit-revenue-${range}.csv"`,
    },
  });
}
