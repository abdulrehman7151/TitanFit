"use client";

import { FormEvent, useState } from "react";

type GymPlan = "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY";

type MemberForm = {
  name: string;
  fatherName: string;
  phoneNumber: string;
  gymPlan: GymPlan;
};

const initialForm: MemberForm = {
  name: "",
  fatherName: "",
  phoneNumber: "",
  gymPlan: "MONTHLY",
};

const plans: { value: GymPlan; label: string }[] = [
  { value: "MONTHLY", label: "Monthly" },
  { value: "QUARTERLY", label: "Quarterly" },
  { value: "HALF_YEARLY", label: "6 months" },
  { value: "YEARLY", label: "Yearly" },
];

const inputClassName =
  "h-[50px] w-full rounded-xl border border-[#E2E5E1] bg-[#FCFCFA] px-4 text-sm text-[#181D25] outline-none transition focus:border-[#657487] focus:bg-white focus:ring-4 focus:ring-[#657487]/10";

export function NewMemberForm() {
  const [form, setForm] = useState<MemberForm>(initialForm);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [hasError, setHasError] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setFeedback("");

    try {
      const response = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result: { message?: string } = await response.json();

      if (!response.ok) {
        throw new Error(result.message ?? "Unable to register this member.");
      }

      setForm(initialForm);
      setHasError(false);
      setFeedback(result.message ?? "Member registered successfully.");
    } catch (error) {
      setHasError(true);
      setFeedback(
        error instanceof Error
          ? error.message
          : "Unable to register this member. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#E5E6E1] bg-white p-6 shadow-[0_12px_36px_rgba(24,29,37,0.045)] sm:p-8"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="member-name"
            className="mb-2 block text-sm font-medium text-[#343D4C]"
          >
            Member name
          </label>
          <input
            id="member-name"
            name="name"
            autoComplete="name"
            maxLength={120}
            value={form.name}
            onChange={(event) =>
              setForm({ ...form, name: event.currentTarget.value })
            }
            required
            className={inputClassName}
            placeholder="Enter member's name"
          />
        </div>

        <div>
          <label
            htmlFor="father-name"
            className="mb-2 block text-sm font-medium text-[#343D4C]"
          >
            Father name
          </label>
          <input
            id="father-name"
            name="fatherName"
            autoComplete="off"
            maxLength={120}
            value={form.fatherName}
            onChange={(event) =>
              setForm({ ...form, fatherName: event.currentTarget.value })
            }
            required
            className={inputClassName}
            placeholder="Enter father's name"
          />
        </div>

        <div>
          <label
            htmlFor="phone-number"
            className="mb-2 block text-sm font-medium text-[#343D4C]"
          >
            WhatsApp / mobile number
          </label>
          <input
            id="phone-number"
            name="phoneNumber"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={32}
            value={form.phoneNumber}
            onChange={(event) =>
              setForm({ ...form, phoneNumber: event.currentTarget.value })
            }
            required
            className={inputClassName}
            placeholder="+92 300 1234567"
          />
          <p className="mt-2 text-xs text-[#8B929B]">
            Include the country code if available.
          </p>
        </div>

        <div>
          <label
            htmlFor="gym-plan"
            className="mb-2 block text-sm font-medium text-[#343D4C]"
          >
            Gym plan
          </label>
          <select
            id="gym-plan"
            name="gymPlan"
            value={form.gymPlan}
            onChange={(event) => {
              const selectedPlan = plans.find(
                (plan) => plan.value === event.currentTarget.value
              );
              if (selectedPlan) {
                setForm({ ...form, gymPlan: selectedPlan.value });
              }
            }}
            className={inputClassName}
          >
            {plans.map((plan) => (
              <option key={plan.value} value={plan.value}>
                {plan.label}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-[#8B929B]">
            New memberships default to monthly.
          </p>
        </div>
      </div>

      <p className="mt-5 text-xs leading-5 text-[#8B929B]">
        New members start as unpaid. Update their fee status from the Members
        page when payment is received.
      </p>

      {feedback && (
        <p
          role={hasError ? "alert" : "status"}
          className={`mt-5 text-sm ${hasError ? "text-red-600" : "text-green-700"}`}
        >
          {feedback}
        </p>
      )}

      <div className="mt-7 flex flex-col-reverse gap-3 border-t border-[#F0F0ED] pt-6 sm:flex-row sm:justify-end">
        <a
          href="/dashboard"
          className="inline-flex h-11 items-center justify-center rounded-xl border border-[#DDE1E3] px-5 text-sm font-semibold text-[#596371] hover:bg-[#F7F7F4]"
        >
          Cancel
        </a>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-[#343D4C] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#252D3A] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Saving member..." : "Save registration"}
        </button>
      </div>
    </form>
  );
}
