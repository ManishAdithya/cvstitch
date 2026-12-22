"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useSaveStatus } from "@/state/store";

const PAGES = [
  { href: "/", label: "Versions" },
  { href: "/library", label: "Library" },
  { href: "/backup", label: "Backup" },
];

function Header() {
  const path = usePathname();
  return (
    <header className="flex min-h-[76px] flex-wrap items-center justify-between gap-x-8 px-5 split:px-12">
      <Link href="/" className="display-small text-[25px]">
        CVStitch
      </Link>
      <nav aria-label="Main" className="flex gap-5 text-[15.5px] sm:gap-7">
        {PAGES.map(({ href, label }) => {
          const current = href === "/" ? path === "/" || path.startsWith("/edit") : path.startsWith(href);
          return (
            <Link key={href} href={href} aria-current={current ? "page" : undefined} className={`flex min-h-11 items-center ${current ? "font-semibold shadow-[inset_0_-2px_#111]" : "font-medium text-mute hover:text-ink"}`}>
              {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

const STATUS = { loading: "Opening", saved: "Saved in this browser", saving: "Saving", failed: "Not saved", unavailable: "Not saved" };

export function SaveNote() {
  const status = useSaveStatus();
  return <span className="text-[15px] text-fog">{STATUS[status]}</span>;
}

/** On small screens the hidden preview keeps its layout, so overflow can still be measured while editing. */
const HIDDEN_BUT_MEASURED = "max-split:invisible max-split:fixed max-split:inset-0 max-split:-z-10 max-split:overflow-hidden";

/**
 * White working side, black result side. Below the split breakpoint they stack,
 * unless the screen chooses to show one at a time (`show`).
 */
export function Shell({ children, aside, asideLabel, show }: { children: ReactNode; aside: ReactNode; asideLabel: string; show?: "main" | "aside" }) {
  return (
    <div className="split:grid split:grid-cols-[minmax(0,58fr)_minmax(0,42fr)]">
      <div className={show === "aside" ? "max-split:hidden" : ""}>
        <Header />
        <main id="main" tabIndex={-1} className="@container px-5 pb-24 pt-2 outline-none split:px-12">
          {children}
        </main>
      </div>
      <aside aria-label={asideLabel} className={`bg-night text-paper split:sticky split:top-0 split:h-dvh ${show === "main" ? HIDDEN_BUT_MEASURED : ""} ${show === "aside" ? "max-split:min-h-dvh" : ""}`}>
        {aside}
      </aside>
    </div>
  );
}
