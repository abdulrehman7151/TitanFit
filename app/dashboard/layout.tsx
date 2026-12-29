import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import type { ReactNode } from "react";
import { getAuthenticatedUser } from "@/lib/auth";
import { sessionCookieName, verifySessionToken } from "@/lib/session";
import { LogoutButton } from "./logout-button";
import { DashboardNavigation } from "./navigation";
import { MobileSidebar } from "./mobile-sidebar";
import { SessionExpiryRedirect } from "./session-expiry-redirect";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={null}>
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}

async function DashboardShell({ children }: { children: ReactNode }) {
  // Server-side role guard for every /dashboard path: owners only.
  // Admin accounts belong on /admin; anonymous users go to login.
  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) redirect("/login");
  if (user.role === "admin") redirect("/admin");

  return (
    <div className="min-h-dvh bg-[#F7F7F2] text-[#181D25] md:flex">
      <Suspense fallback={null}>
        <SessionExpiryBoundary />
      </Suspense>
      <aside className="hidden md:fixed md:inset-y-0 md:flex md:w-64 md:flex-col md:border-r md:border-[#E5E6E1] md:bg-white">
        <div className="flex items-center gap-3 px-7 py-7">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#343D4C] text-sm font-bold text-white">
            TF
          </div>
          <span className="text-lg font-semibold tracking-tight">TitanFit</span>
        </div>
        <p className="px-7 pb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9AA1AA]">
          Gym workspace
        </p>
        <DashboardNavigation />
      </aside>

      <div className="min-w-0 flex-1 md:pl-64">
        <header className="sticky top-0 z-40 flex min-h-16 items-center justify-between gap-3 border-b border-[#E5E6E1] bg-white px-4 py-2 sm:px-8 md:min-h-[72px]">
          <div className="flex min-w-0 items-center gap-2 md:hidden">
            <MobileSidebar />
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#343D4C] text-xs font-bold text-white">
              TF
            </div>
            <span className="truncate font-semibold tracking-tight">
              TitanFit
            </span>
          </div>
          <p className="hidden text-sm font-medium text-[#68717D] md:block">
            Gym management
          </p>
          <LogoutButton />
        </header>

        <div className="px-4 py-6 sm:px-8 sm:py-9">{children}</div>
      </div>
    </div>
  );
}

async function SessionExpiryBoundary() {
  const token = (await cookies()).get(sessionCookieName)?.value;
  const session = await verifySessionToken(token);

  return session ? (
    <SessionExpiryRedirect expiresAt={session.expiresAt} />
  ) : null;
}
