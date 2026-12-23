"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useSaveStatus } from "@/state/store";
import { UndoButtons } from "./Undo";
import { Crosshair } from "./motion";
import { DrawnTick, Home, Warning } from "./icons";

const PAGES = [
  { href: "/", label: "Home" },
  { href: "/resumes", label: "My resumes" },
  { href: "/library", label: "Library" },
  { href: "/backup", label: "Backup" },
];

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`flex min-h-11 items-center text-[22px] font-extrabold tracking-[-0.045em] ${className}`}>
      CVStitch
    </Link>
  );
}

const STATUS: Record<Exclude<ReturnType<typeof useSaveStatus>, "saved">, string> = { loading: "Opening", saving: "Saving", failed: "Not saved", unavailable: "Not saved" };

export function SaveNote() {
  const status = useSaveStatus();
  const failed = status === "failed" || status === "unavailable";
  return (
    <span className={`flex items-center gap-1.5 whitespace-nowrap text-[14px] ${failed ? "font-semibold" : "opacity-85"}`}>
      {failed ? <Warning size={16} /> : status === "saved" && <DrawnTick />}
      {status === "saved" ? (
        <span>
          Saved<span className="max-split:sr-only"> in this browser</span>
        </span>
      ) : (
        STATUS[status]
      )}
    </span>
  );
}

/** Every screen except the editor: a dark bar above the mat. */
export function Page({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  const path = usePathname();
  return (
    <div className="mat relative flex flex-1 flex-col">
      <Crosshair />
      <header className="on-dark relative z-[1] flex min-h-16 flex-wrap items-center gap-x-3 px-5 md:gap-x-8 split:px-10">
        <Logo />
        <nav aria-label="Main" className="flex gap-x-4 whitespace-nowrap text-[15px] max-md:order-last max-md:w-full md:gap-7">
          {PAGES.map(({ href, label }) => {
            const current = href !== "/" && path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? "page" : undefined}
                className={`relative flex min-h-11 items-center gap-1.5 font-semibold transition-colors after:absolute after:inset-x-0 after:bottom-1 after:h-[3px] after:origin-left after:bg-thread after:transition-transform after:duration-200 md:min-h-16 md:after:bottom-0 ${
                  current ? "text-paper" : "text-mist after:scale-x-0 hover:text-paper hover:after:scale-x-100"
                }`}
              >
                {href === "/" && (
                  <span className="max-[359px]:hidden">
                    <Home size={17} />
                  </span>
                )}
                {label}
              </Link>
            );
          })}
        </nav>
        {!bare && (
          <span className="ml-auto flex items-center gap-3">
            <UndoButtons />
            <SaveNote />
          </span>
        )}
      </header>
      <main id="main" tabIndex={-1} className="relative z-[1] flex-1 outline-none">
        {children}
      </main>
    </div>
  );
}
