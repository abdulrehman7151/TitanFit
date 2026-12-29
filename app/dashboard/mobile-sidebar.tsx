"use client";

import { useEffect, useState } from "react";
import { DashboardNavigation } from "./navigation";

export function MobileSidebar() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open ]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        aria-controls="mobile-sidebar"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#343D4C] transition-colors hover:bg-[#F2F3F0] focus:outline-none focus:ring-2 focus:ring-[#343D4C]/30"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 6h16" />
          <path d="M4 12h16" />
          <path d="M4 18h16" />
        </svg>
      </button>

      {open && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-black/40"
          />
          <aside
            id="mobile-sidebar"
            aria-label="Gym workspace menu"
            className="absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col overflow-y-auto bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between px-5 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#343D4C] text-sm font-bold text-white">
                  TF
                </div>
                <span className="text-lg font-semibold tracking-tight">
                  TitanFit
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[#343D4C] transition-colors hover:bg-[#F2F3F0] focus:outline-none focus:ring-2 focus:ring-[#343D4C]/30"
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>
            <p className="px-5 pb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9AA1AA]">
              Gym workspace
            </p>
            <DashboardNavigation onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
    </div>
  );
}
