"use client";

import { type FormEvent, useMemo, useState } from "react";

type GymPlan = "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY";
type FeeStatus = "PAID" | "UNPAID";
type MemberFilter = "ALL" | FeeStatus;

export type MemberListItem = {
  id: string;
  name: string;
  fatherName: string;
  phoneNumber: string;
  gymPlan: GymPlan;
  feeStatus: FeeStatus;
  lastPaidAt: string | null;
  createdAt: string;
};

const planLabels: Record<GymPlan, string> = {
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  HALF_YEARLY: "6 months",
  YEARLY: "Yearly",
};

const filters: { value: MemberFilter; label: string }[] = [
  { value: "ALL", label: "All members" },
  { value: "PAID", label: "Paid" },
  { value: "UNPAID", label: "Unpaid" },
];

export function MembersList({
  initialMembers,
}: {
  initialMembers: MemberListItem[];
}) {
  const [members, setMembers] = useState(initialMembers);
  const [filter, setFilter] = useState<MemberFilter>("ALL");
  const [search, setSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [hasError, setHasError] = useState(false);
  const [paymentMember, setPaymentMember] = useState<MemberListItem | null>(
    null
  );
  const [paymentAmount, setPaymentAmount] = useState("");

  const counts = useMemo(
    () => ({
      ALL: members.length,
      PAID: members.filter((member) => member.feeStatus === "PAID").length,
      UNPAID: members.filter((member) => member.feeStatus === "UNPAID").length,
    }),
    [members]
  );

  const visibleMembers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();

    return members.filter((member) => {
      const matchesFilter =
        filter === "ALL" || member.feeStatus === filter;
      const matchesName = member.name.toLocaleLowerCase().includes(query);
      return matchesFilter && matchesName;
    });
  }, [filter, members, search]);

  function openPaymentDialog(member: MemberListItem) {
    setPaymentMember(member);
    setPaymentAmount("");
    setFeedback("");
    setHasError(false);
  }

  async function changeFeeStatus(
    member: MemberListItem,
    feeStatus: FeeStatus,
    amount?: string
  ): Promise<boolean> {
    setUpdatingId(member.id);
    setFeedback("");

    try {
      const response = await fetch("/api/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: member.id,
          feeStatus,
          ...(amount ? { amount } : {}),
        }),
      });
      const result: { message?: string; lastPaidAt?: string } =
        await response.json();

      if (!response.ok) {
        throw new Error(result.message ?? "Unable to update fee status.");
      }

      setMembers((current) =>
        current.map((item) =>
          item.id === member.id
            ? {
                ...item,
                feeStatus,
                lastPaidAt: result.lastPaidAt ?? item.lastPaidAt,
              }
            : item
        )
      );
      setHasError(false);
      setFeedback(result.message ?? "Fee status updated.");
      return true;
    } catch (error) {
      setHasError(true);
      setFeedback(
        error instanceof Error ? error.message : "Unable to update fee status."
      );
      return false;
    } finally {
      setUpdatingId(null);
    }
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentMember) {
      return;
    }

    const saved = await changeFeeStatus(
      paymentMember,
      "PAID",
      paymentAmount.trim()
    );
    if (saved) {
      setPaymentMember(null);
      setPaymentAmount("");
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-[#E5E6E1] bg-white shadow-[0_12px_36px_rgba(24,29,37,0.04)]">
      <div className="flex flex-col gap-4 border-b border-[#ECEDE9] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-2" aria-label="Filter members">
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={filter === item.value}
                onClick={() => setFilter(item.value)}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                  filter === item.value
                    ? "bg-[#343D4C] text-white"
                    : "bg-[#F4F5F2] text-[#68717D] hover:bg-[#ECEEEA]"
                }`}
              >
                {item.label}
                <span className="ml-2 text-xs opacity-70">
                  {counts[item.value]}
                </span>
              </button>
            ))}
          </div>

          <label className="relative block w-full lg:max-w-sm">
            <span className="sr-only">Search members by name</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder="Search by member name"
              className="h-11 w-full rounded-xl border border-[#E2E5E1] bg-[#FCFCFA] pl-4 pr-4 text-sm outline-none transition focus:border-[#657487] focus:bg-white focus:ring-4 focus:ring-[#657487]/10"
            />
          </label>
        </div>

        {feedback && !paymentMember && (
          <p
            role={hasError ? "alert" : "status"}
            className={`text-sm ${hasError ? "text-red-600" : "text-green-700"}`}
          >
            {feedback}
          </p>
        )}
      </div>

      {visibleMembers.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="font-medium text-[#343D4C]">
            {members.length === 0
              ? "No members registered yet."
              : "No members match this search."}
          </p>
          {members.length === 0 && (
            <p className="mt-2 text-sm text-[#8B929B]">
              New registrations will appear here.
            </p>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] text-left text-sm">
            <thead className="bg-[#FAFAF8] text-xs uppercase tracking-[0.08em] text-[#858D97]">
              <tr>
                <th scope="col" className="px-5 py-4 font-semibold">
                  Member name
                </th>
                <th scope="col" className="px-5 py-4 font-semibold">
                  Father name
                </th>
                <th scope="col" className="px-5 py-4 font-semibold">
                  WhatsApp / mobile
                </th>
                <th scope="col" className="px-5 py-4 font-semibold">
                  Gym plan
                </th>
                <th scope="col" className="px-5 py-4 font-semibold">
                  Fee status
                </th>
                <th scope="col" className="px-5 py-4 font-semibold">
                  Registered
                </th>
                <th scope="col" className="px-5 py-4 font-semibold">
                  Last payment
                </th>
                <th scope="col" className="px-5 py-4 font-semibold">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0ED]">
              {visibleMembers.map((member) => (
                <tr key={member.id} className="hover:bg-[#FCFCFA]">
                  <td className="px-5 py-4 font-semibold text-[#343D4C]">
                    {member.name}
                  </td>
                  <td className="px-5 py-4 text-[#596371]">
                    {member.fatherName}
                  </td>
                  <td className="px-5 py-4 text-[#596371]">
                    {member.phoneNumber}
                  </td>
                  <td className="px-5 py-4 text-[#596371]">
                    {planLabels[member.gymPlan]}
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                        member.feeStatus === "PAID"
                          ? "bg-green-100 text-green-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {member.feeStatus === "PAID" ? "Paid" : "Unpaid"}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-[#737B87]">
                    {new Date(member.createdAt).toLocaleDateString("en-PK", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td className="px-5 py-4 text-[#737B87]">
                    {member.lastPaidAt
                      ? new Date(member.lastPaidAt).toLocaleDateString(
                          "en-PK",
                          {
                            weekday: "long",
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          }
                        )
                      : "Not recorded"}
                  </td>
                  <td className="px-5 py-4">
                    <button
                      type="button"
                      disabled={updatingId === member.id}
                      onClick={() =>
                        member.feeStatus === "PAID"
                          ? changeFeeStatus(member, "UNPAID")
                          : openPaymentDialog(member)
                      }
                      className="whitespace-nowrap text-xs font-semibold text-[#52637A] underline-offset-4 hover:underline disabled:opacity-50"
                    >
                      {updatingId === member.id
                        ? "Updating..."
                        : member.feeStatus === "PAID"
                          ? "Mark unpaid"
                          : "Mark paid"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {paymentMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="record-payment-title"
            onSubmit={submitPayment}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2
              id="record-payment-title"
              className="text-xl font-semibold text-[#181D25]"
            >
              Record payment
            </h2>
            <p className="mt-2 text-sm text-[#737B87]">
              Enter the amount received from {paymentMember.name}.
            </p>
            <label
              htmlFor="payment-amount"
              className="mt-5 block text-sm font-medium text-[#343D4C]"
            >
              Amount received (PKR)
            </label>
            <input
              id="payment-amount"
              name="amount"
              type="number"
              min="0.01"
              max="9999999999.99"
              step="0.01"
              inputMode="decimal"
              required
              value={paymentAmount}
              onChange={(event) => setPaymentAmount(event.currentTarget.value)}
              className="mt-2 h-12 w-full rounded-xl border border-[#E2E5E1] px-4 text-sm outline-none focus:border-[#657487] focus:ring-4 focus:ring-[#657487]/10"
            />
            <p className="mt-2 text-xs text-[#8B929B]">
              This payment will be included in revenue summaries.
            </p>
            {feedback && (
              <p
                role={hasError ? "alert" : "status"}
                className={`mt-4 text-sm ${hasError ? "text-red-600" : "text-green-700"}`}
              >
                {feedback}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={updatingId === paymentMember.id}
                onClick={() => setPaymentMember(null)}
                className="rounded-xl border border-[#E2E5E1] px-4 py-2.5 text-sm font-medium text-[#596371] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updatingId === paymentMember.id}
                className="rounded-xl bg-[#343D4C] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {updatingId === paymentMember.id
                  ? "Saving..."
                  : "Record payment"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
