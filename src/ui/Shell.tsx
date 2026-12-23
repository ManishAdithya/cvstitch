"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useSaveStatus } from "@/state/store";
import { Backdrop } from "./Backdrop";
import { Roll } from "./controls";
import { Glide } from "./Glide";
import { Logo } from "./Logo";
import { UndoButtons } from "./Undo";
import { DrawnTick, Home, Warning } from "./icons";

const PAGES = [
  { href: "/", label: "Home" },
  { href: "/resumes", label: "My resumes" },
  { href: "/library", label: "Library" },
  { href: "/backup", label: "Backup" },
];

const STATUS: Record<Exclude<ReturnType<typeof useSaveStatus>, "saved">, string> = { loading: "Opening", saving: "Saving", failed: "Not saved", unavailable: "Not saved" };

export function SaveNote() {
  const status = useSaveStatus();
  const failed = status === "failed" || status === "unavailable";
  return (
    <span className={`flex items-center gap-1.5 whitespace-nowrap text-[14px] ${failed ? "font-semibold" : "opacity-85"}`}>
      {failed ? <Warning size={16} /> : status === "saved" && <DrawnTick />}
      {status === "saved" ? (
        <span>
          <span className="max-[360px]:sr-only">Saved</span>
          <span className="max-split:sr-only"> in this browser</span>
        </span>
      ) : (
        STATUS[status]
      )}
    </span>
  );
}

/** The label slides to whatever is pointed at. A phone shows it as a second strip, with the links spread out. */
function Pages({ path }: { path: string }) {
  return (
    <nav aria-label="Main">
      <Glide watch={path} className="flex justify-between whitespace-nowrap text-[14.5px] font-semibold md:gap-1 md:text-[15px]">
        {PAGES.map(({ href, label }) => (
          <Link key={href} href={href} data-glide="" aria-current={href !== "/" && path.startsWith(href) ? "page" : undefined} className="flex min-h-11 items-center gap-1.5 rounded-full px-2 min-[360px]:px-3 md:px-4">
            {href === "/" && (
              <span className="max-[400px]:hidden">
                <Home size={17} />
              </span>
            )}
            <Roll>{label}</Roll>
          </Link>
        ))}
      </Glide>
    </nav>
  );
}

/** Every screen except the editor: a floating bar above the page. */
export function Page({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  const path = usePathname();
  return (
    <div className="bg-ground relative isolate flex flex-1 flex-col">
      <Backdrop art="fold" />
      <header className="z-20 px-3 pt-3 md:sticky md:top-0 split:px-8">
        <div className="bar on-blue mx-auto flex min-h-[60px] max-w-[1440px] items-center gap-3 pl-5 pr-4 md:pl-6">
          <Logo />
          <div className="max-md:hidden md:ml-3 split:ml-6">
            <Pages path={path} />
          </div>
          {!bare && (
            <span className="ml-auto flex items-center gap-3">
              <UndoButtons />
              <SaveNote />
            </span>
          )}
        </div>
        <div className="bar on-blue mt-2 p-1 md:hidden">
          <Pages path={path} />
        </div>
      </header>
      <main id="main" tabIndex={-1} className="relative z-[1] flex-1 outline-none">
        {children}
      </main>
    </div>
  );
}
