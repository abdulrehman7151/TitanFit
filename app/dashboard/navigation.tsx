"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigationItems = [
  { href: "/dashboard", label: "Overview", symbol: "O" },
  { href: "/dashboard/members", label: "Members", symbol: "M" },
  {
    href: "/dashboard/members/new",
    label: "New registration",
    symbol: "+",
  },
  { href: "/dashboard/revenue", label: "Revenue", symbol: "R" },
  { href: "/dashboard/activity", label: "Activity", symbol: "A" },
  { href: "/dashboard/profile", label: "Profile", symbol: "P" },
];

export function DashboardNavigation({
  onNavigate,
}: {
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Gym dashboard"
      className="flex flex-col gap-1 px-3 pb-4"
    >
      {navigationItems.map((item) => {
        const active =
          item.href === "/dashboard"
            ? pathname === item.href
            : pathname.startsWith(item.href) &&
              !(
                item.href === "/dashboard/members" &&
                pathname.startsWith("/dashboard/members/new")
              );

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              active
                ? "bg-[#EEF1F4] text-[#263241]"
                : "text-[#737B87] hover:bg-[#F7F7F4] hover:text-[#343D4C]"
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                active
                  ? "bg-white text-[#343D4C]"
                  : "bg-[#F3F4F1] text-[#737B87]"
              }`}
            >
              {item.symbol}
            </span>
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
