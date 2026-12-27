"use client";

import { useRouter } from "next/navigation";

export function LogoutButton() {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="rounded-xl border border-[#D9DDE1] px-4 py-2 text-sm font-semibold text-[#343D4C] hover:bg-[#F7F7F2]"
    >
      Sign out
    </button>
  );
}
