import { cookies } from "next/headers";
import { Suspense } from "react";
import type { ReactNode } from "react";
import { sessionCookieName, verifySessionToken } from "@/lib/session";
import { LogoutButton } from "./logout-button";
import { DashboardNavigation } from "./navigation";
import { SessionExpiryRedirect } from "./session-expiry-redirect";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#181D25] md:flex">
      <Suspense fallback={null}>
        <SessionExpiryBoundary />
      </Suspense>
      <aside className="hidden md:fixed md:inset-y-0 md:flex md:w-64 md:flex-col md:border-r md:border-[#E5E6E1] md:bg-white">
        <div className="flex items-center gap-3 px-7 py-7">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#343D4C] text-sm font-bold text-white">
            F
          </div>
          <span className="text-lg font-semibold tracking-tight">Forme</span>
        </div>
        <p className="px-7 pb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9AA1AA]">
          Gym workspace
        </p>
        <DashboardNavigation />
      </aside>

      <div className="min-w-0 flex-1 md:pl-64">
        <header className="flex h-[72px] items-center justify-between border-b border-[#E5E6E1] bg-white px-6 sm:px-8">
          <div className="flex items-center gap-3 md:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#343D4C] text-xs font-bold text-white">
              F
            </div>
            <span className="font-semibold tracking-tight">Forme</span>
          </div>
          <p className="hidden text-sm font-medium text-[#68717D] md:block">
            Gym management
          </p>
          <LogoutButton />
        </header>

        <div className="border-b border-[#E5E6E1] bg-white px-4 py-3 md:hidden">
          <DashboardNavigation />
        </div>

        <div className="px-5 py-7 sm:px-8 sm:py-9">{children}</div>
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
