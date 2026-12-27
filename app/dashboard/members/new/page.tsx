import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { NewMemberForm } from "./new-member-form";

export default function NewMemberPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl">
          <p className="text-sm text-[#737B87]">Loading registration form...</p>
        </main>
      }
    >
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
