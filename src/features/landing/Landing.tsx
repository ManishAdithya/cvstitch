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

const STEPS = [
  ["Write it down once", "Add your jobs, projects, skills and education. They are saved in your library, so you never type them again."],
  ["Pick what fits the job", "Make a resume for each company. Tick what to show, and drag the sections into the order you want."],
  ["Save it as a PDF", "What you see is what you get. Then send it off, and start the next one in minutes."],
] as const;

const DETAILS = [
  ["PDF", "A normal A4 file. The text can be selected and your links can be clicked. You can also download a Word or LaTeX file."],
  ["Job match", "Paste a job post to see which of its keywords are on your resume, and which are missing."],
  ["Your style", "Rename the headings, move the sections and change the space between them."],
  ["Private", "Nothing is uploaded. Everything you type is saved in this browser, on this device."],
  ["Backup", "Download everything as one file, to keep it safe or move it to another computer."],
  ["For everyone", "You can do everything with a keyboard, and every control is labelled for screen readers."],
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
        <HowItWorks />
        <SharedDemo sample={sample} />
        <CutLine />
        <FitDemo sample={sample} />
        <section aria-labelledby="details" className="on-light">
          <div className="mx-auto max-w-[1440px] px-5 py-20 split:px-10 split:py-28">
            <Reveal>
              <h2 id="details" className="display text-[clamp(42px,6vw,84px)]">
                Good to know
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

function HowItWorks() {
  return (
    <section aria-labelledby="how" className="on-light">
      <div className="mx-auto max-w-[1440px] px-5 py-16 split:px-10 split:py-24">
        <Reveal>
          <h2 id="how" className="display text-[clamp(42px,6vw,84px)]">
            How it works
          </h2>
        </Reveal>
        <ol className="mt-10 grid gap-x-10 gap-y-9 split:grid-cols-3">
          {STEPS.map(([title, text], i) => {
            const cloth = fabricFor(i);
            return (
              <li key={title}>
                <Reveal from="drop" delay={i * 140}>
                  <div aria-hidden="true" className={`swatch display grid h-28 w-24 place-items-center pb-3 text-[64px] ${cloth.dark ? "text-onthread" : "text-paper"}`} style={{ backgroundColor: cloth.color, backgroundImage: cloth.image }}>
                    {i + 1}
                  </div>
                  <h3 className="heading mt-5 text-[26px]">{title}</h3>
                  <p className="mt-2 max-w-[38ch] text-[18px]">{text}</p>
                </Reveal>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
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
          Ready to make yours?
        </h2>
      </Reveal>
      <Reveal delay={120} className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="big-button">
          <ButtonLink href="/resumes?new">Start a resume</ButtonLink>
        </span>
        <span className="big-button">
          <Button tone="line" onClick={trySample}>
            See an example first
          </Button>
        </span>
      </Reveal>
      <p className="mt-16 border-t border-edge pt-5 text-[15px] text-mist">
        Company names are used only as examples. CVStitch is not connected to or endorsed by Google, Microsoft or VISA. The person and work history shown are made up.{" "}
        <a className="link text-paper" href="https://github.com/ManishAdithya/cvstitch">
          Read the source on GitHub
        </a>
      </p>
    </section>
  );
}
