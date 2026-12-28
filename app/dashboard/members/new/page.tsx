import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { NewMemberForm } from "./new-member-form";

function NewMemberSkeleton() {
  return (
    <main className="mx-auto max-w-3xl" aria-busy="true">
      <span className="sr-only">Loading registration form...</span>
      <div aria-hidden="true" className="animate-pulse">
        <div className="mb-8 space-y-3">
          <div className="h-3 w-24 rounded bg-[#E5E7E2]" />
          <div className="h-9 w-64 rounded bg-[#E5E7E2]" />
          <div className="h-4 w-48 rounded bg-[#E5E7E2]" />
        </div>
        <section className="rounded-2xl border border-[#E5E6E1] bg-white p-6 sm:p-8">
          <div className="grid gap-5 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index}>
                <div className="mb-2 h-4 w-28 rounded bg-[#E5E7E2]" />
                <div className="h-[50px] rounded-xl bg-[#E5E7E2]" />
              </div>
            ))}
          </div>
          <div className="mt-7 h-12 w-44 rounded-xl bg-[#E5E7E2]" />
        </section>
      </div>
    </main>
  );
}

export default function NewMemberPage() {
  return (
    <Suspense fallback={<NewMemberSkeleton />}>
      <NewMemberContent />
    </Suspense>
  );
}

async function NewMemberContent() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <main className="mx-auto max-w-3xl">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7B8491]">
          Gym members
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
          New registration
        </h1>
        <p className="mt-2 text-sm text-[#737B87]">
          Add a member to {user.gymName}.
        </p>
      </div>

      <NewMemberForm />
    </main>
  );
}
