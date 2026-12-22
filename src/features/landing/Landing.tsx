"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CSSProperties } from "react";
import { sampleState } from "@/domain/sample";
import type { AppState } from "@/domain/types";
import { fabricFor } from "@/features/resumes/fabrics";
import { dispatch, store } from "@/state/store";
import { Button, ButtonLink } from "@/ui/controls";
import { Crosshair, Reveal } from "@/ui/motion";
import { Logo } from "@/ui/Shell";
import { FitDemo } from "./FitDemo";
import { Hero } from "./Hero";
import { SharedDemo } from "./SharedDemo";

const DETAILS = [
  ["PDF", "A4, with text you can select and links that work. Lines break exactly where the preview shows them."],
  ["Order", "Move sections, jobs and bullets up or down for each resume. The page rearranges as you do it."],
  ["Storage", "Everything is saved in this browser as you type. There is no server, so nothing is uploaded."],
  ["Backup", "Download your library and resumes as one file. Imports are checked first and never overwrite without asking."],
  ["Access", "Every action works from the keyboard, has a visible focus ring and is described to screen readers."],
] as const;

export function Landing({ sample }: { sample: AppState }) {
  return (
    <div className="mat relative flex-1 overflow-clip">
      <Crosshair />
      <header className="on-dark relative z-20 flex min-h-16 items-center justify-between px-5 split:px-10">
        <Logo href="/" />
        <Link href="/resumes" className="flex min-h-11 items-center text-[15px] font-semibold text-mist transition-colors hover:text-paper">
          My resumes
        </Link>
      </header>
      <main id="main" tabIndex={-1} className="relative z-[1] outline-none">
        <Hero sample={sample} />
        <CutLine />
        <SharedDemo sample={sample} />
        <CutLine />
        <FitDemo sample={sample} />
        <section aria-labelledby="details" className="on-light">
          <div className="mx-auto max-w-[1440px] px-5 py-20 split:px-10 split:py-28">
            <Reveal>
              <h2 id="details" className="display text-[clamp(42px,6vw,84px)]">
                The details
              </h2>
            </Reveal>
            <dl className="mt-10 border-t-2 border-ink">
              {DETAILS.map(([term, text], i) => {
                const cloth = fabricFor(i);
                return (
                  <Reveal key={term} from="left" delay={i * 50} className="spec grid gap-x-10 gap-y-1 border-b-2 border-ink py-6 sm:grid-cols-[minmax(150px,1fr)_2.4fr] sm:items-baseline" style={{ "--cloth": cloth.color, "--on-cloth": cloth.dark ? "#1d0a05" : "#ffffff" } as CSSProperties}>
                    <dt className="display text-[clamp(28px,3.4vw,46px)]">{term}</dt>
                    <dd className="max-w-[58ch] text-[18px]">{text}</dd>
                  </Reveal>
                );
              })}
            </dl>
          </div>
        </section>
        <Start />
      </main>
    </div>
  );
}

/** A dashed line across the mat. The scissors move along it as the page scrolls. */
function CutLine() {
  return (
    <div aria-hidden="true" className="cut-line relative mx-5 h-10 split:mx-10">
      <div className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-mist/70" />
      <svg className="scissors absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-paper" width="52" height="40" viewBox="0 0 52 40" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
        <circle cx="9" cy="9" r="6" />
        <circle cx="9" cy="31" r="6" />
        <path d="M14 12.5L48 27M14 27.5L48 13" />
        <circle cx="26" cy="20" r="1.4" fill="currentColor" stroke="none" />
      </svg>
    </div>
  );
}

function Start() {
  const router = useRouter();
  const trySample = () => {
    // Never replaces real work: the sample is only loaded into an empty browser.
    if (store.status !== "loading" && !Object.keys(store.state.items).length && !Object.keys(store.state.versions).length) dispatch({ type: "state/replace", state: sampleState() });
    router.push("/resumes");
  };
  return (
    <section aria-labelledby="start" className="mx-auto max-w-[1440px] px-5 py-24 split:px-10 split:py-36">
      <Reveal>
        <h2 id="start" className="display text-[clamp(50px,9vw,132px)] tracking-[-0.055em]">
          Start with one job. Reuse it for the next.
        </h2>
      </Reveal>
      <Reveal delay={120} className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="big-button">
          <ButtonLink href="/resumes?new">Start a resume</ButtonLink>
        </span>
        <span className="big-button">
          <Button tone="line" onClick={trySample}>
            Look around with sample data
          </Button>
        </span>
      </Reveal>
      <p className="mt-16 border-t border-edge pt-5 text-[15px] text-mist">
        CVStitch is a portfolio project. The people, companies and results in its examples are made up.{" "}
        <a className="link text-paper" href="https://github.com/ManishAdithya/cvstitch">
          Read the source on GitHub
        </a>
      </p>
    </section>
  );
}
