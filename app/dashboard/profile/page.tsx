import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { ProfileForms } from "./profile-forms";

export default async function ProfilePage() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <main className="mx-auto max-w-5xl">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7B8491]">
          Gym workspace
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
          Profile
        </h1>
        <p className="mt-2 text-sm text-[#737B87]">
          View and update your account information and password.
        </p>
      </div>

      <ProfileForms
        initialProfile={{
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          gymName: user.gymName,
          createdAt: user.createdAt.toISOString(),
        }}
      />
    </main>
  );
}
