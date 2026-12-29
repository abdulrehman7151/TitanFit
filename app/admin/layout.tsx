import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { getSuperAdmin } from "@/lib/super-admin";
import { getAuthenticatedUser } from "@/lib/auth";

const nav = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/gyms", label: "Gyms" },
  { href: "/admin/revenue", label: "Revenue" },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={null}><AdminShell>{children}</AdminShell></Suspense>;
}

async function AdminShell({ children }: { children: ReactNode }) {
  // Server-side role guard for every /admin path: only GymSignup.role = 'admin'.
  // Owners typing /admin manually are sent to their own dashboard;
  // anonymous users are sent to login. Nothing admin renders before this.
  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/dashboard");

  let auth: Awaited<ReturnType<typeof getSuperAdmin>> = null;
  try {
    auth = await getSuperAdmin();
  } catch (error) {
    console.error("Admin authorization check failed:", error);
  }
  if (!auth) redirect("/dashboard");

  return (
    <div className="min-h-dvh bg-[#F7F7F2] text-[#181D25] md:flex">
      <aside className="hidden md:fixed md:inset-y-0 md:flex md:w-64 md:flex-col md:border-r md:border-[#E5E6E1] md:bg-[#181D25] md:text-white">
        <div className="flex items-center gap-3 px-7 py-7">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C6F135] text-sm font-bold text-[#181D25]">TF</div>
          <span className="text-lg font-semibold tracking-tight">TitanFit</span>
        </div>
        <p className="px-7 pb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/50">Admin</p>
        <nav className="flex flex-col gap-1 px-3">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-xl px-4 py-3 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white">{n.label}</Link>
          ))}
        </nav>
        <p className="mt-auto truncate px-7 py-6 text-xs text-white/50">{auth.user.email}</p>
      </aside>
      <div className="min-w-0 flex-1 md:pl-64">
        <header className="sticky top-0 z-40 border-b border-[#E5E6E1] bg-white px-4 py-3 sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold tracking-tight md:hidden">TF · Admin</span>
            <span className="hidden text-sm font-medium text-[#68717D] md:block">Platform control panel</span>
            <span className="max-w-[45%] truncate text-xs text-[#68717D]">{auth.user.email}</span>
          </div>
          <nav className="mt-3 flex gap-2 md:hidden">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="rounded-full bg-[#EEF1F4] px-4 py-2 text-sm font-medium">{n.label}</Link>
            ))}
          </nav>
        </header>
        <div className="px-4 py-6 sm:px-8 sm:py-9">{children}</div>
      </div>
    </div>
  );
}
