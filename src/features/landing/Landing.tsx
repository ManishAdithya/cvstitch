"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { sortedVersions } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import type { AppState } from "@/domain/types";
import { ScaledPage } from "@/resume/ScaledPage";
import { Backdrop } from "@/ui/Backdrop";
import { ButtonLink, Roll } from "@/ui/controls";
import { Glide } from "@/ui/Glide";
import { Logo } from "@/ui/Logo";
import { Reveal } from "@/ui/motion";
import "./landing.css";
import { DemoVideo } from "./DemoVideo";
import { FitDemo } from "./FitDemo";
import { SharedDemo } from "./SharedDemo";
import { Story } from "./Story";

const DETAILS = [
  ["PDF", "A normal A4 file. The text can be selected and your links can be clicked. You can also download a Word or LaTeX file."],
  ["Import", "Already have a resume? Bring it in as a PDF or .tex file, or paste the text."],
  ["Job match", "Paste a job post to see which of its keywords are on your resume, and which are missing."],
  ["Your style", "Rename the headings, move the sections and change the space between them."],
  ["Private", "Nothing is uploaded. Everything you type is saved in this browser, on this device."],
  ["Backup", "Download everything as one file, to keep it safe or move it to another computer."],
  ["For everyone", "You can do everything with a keyboard, and every control is labelled for screen readers."],
] as const;

export function Landing({ sample }: { sample: AppState }) {
  return (
    <div className="relative flex-1 overflow-clip bg-ink [--focus:#fff]">
      <header className="sticky top-3 z-40 mx-3 mt-3 split:mx-6">
        <div className="bar on-blue relative mx-auto flex min-h-[60px] max-w-[1480px] items-center justify-between pl-5 pr-2 split:pl-6">
          <Logo />
          <nav aria-label="Main" className="flex items-center gap-2">
            <Glide className="flex items-center whitespace-nowrap text-[15px] font-semibold">
              <a href="#how" data-glide="" className="flex min-h-11 items-center rounded-full px-4 max-md:hidden">
                <Roll>How it works</Roll>
              </a>
              <a href="#demo" data-glide="" className="flex min-h-11 items-center rounded-full px-4 max-md:hidden">
                <Roll>Demo</Roll>
              </a>
              <Link href="/library" data-glide="" className="flex min-h-11 items-center rounded-full px-4 max-sm:hidden">
                <Roll>Library</Roll>
              </Link>
              <Link href="/resumes" data-glide="" className="flex min-h-11 items-center rounded-full px-4">
                <Roll>My resumes</Roll>
              </Link>
            </Glide>
            <span className="max-sm:hidden">
              <ButtonLink tone="light" href="/import">
                Import a resume
              </ButtonLink>
            </span>
          </nav>
          <span aria-hidden="true" className="bar-progress" />
        </div>
      </header>
      <main id="main" tabIndex={-1} className="relative z-[1] outline-none">
        <Story sample={sample} />
        <DemoVideo />
        <SharedDemo sample={sample} />
        <FitDemo sample={sample} />
        <section aria-labelledby="details" className="sheet sheet-flip under on-light">
      <Backdrop art="fold" />
          <div className="mx-auto max-w-[1440px] px-5 py-14 split:px-10 split:py-20">
            <Reveal>
              <h2 id="details" className="display text-[clamp(42px,6vw,88px)]">
                Good to know
              </h2>
            </Reveal>
            <dl className="mt-8 border-t border-ink">
              {DETAILS.map(([term, text], i) => (
                <Reveal key={term} from="left" delay={i * 50} className="spec grid gap-x-10 gap-y-1 border-b border-ink py-6 sm:grid-cols-[minmax(150px,1fr)_1.7fr] sm:items-baseline">
                  <dt className="display text-[clamp(26px,3vw,42px)]">{term}</dt>
                  <dd className="max-w-[58ch] text-[18px]">{text}</dd>
                </Reveal>
              ))}
            </dl>
          </div>
        </section>
        <Start sample={sample} />
      </main>
    </div>
  );
}

function Start({ sample }: { sample: AppState }) {
  return (
    <section aria-labelledby="start" className="sheet sheet-open on-blue">
      <Backdrop art="drift" />
      <div className="mx-auto grid max-w-[1440px] items-center gap-x-8 gap-y-6 px-5 pt-14 split:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] split:px-10 split:pt-4">
        <div className="relative z-[1]">
          <Reveal>
            <h2 id="start" className="display text-[clamp(46px,7.4vw,112px)] tracking-[-0.055em]">
              Ready to make yours?
            </h2>
          </Reveal>
          <Reveal delay={120} className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-4">
            <span className="big-button">
              <ButtonLink tone="light" href="/resumes?new">
                Start a resume
              </ButtonLink>
            </span>
            <span className="big-button">
              <ButtonLink tone="line" href="/import">
                Import a resume
              </ButtonLink>
            </span>
          </Reveal>
        </div>
        <div className="fan" aria-hidden="true">
          <div className="fan-tilt">
            {sortedVersions(sample.versions)
              .slice(0, 3)
              .map((version, i) => (
                <div key={version.id} className="fan-page" style={{ "--n": i - 1 } as CSSProperties}>
                  <ScaledPage doc={resolveResume(sample, version)} start={0.36} className="shadow-[0_0_44px_rgb(4_10_80/0.4)]" />
                </div>
              ))}
          </div>
        </div>
      </div>
      <p className="relative z-[1] mx-auto max-w-[1440px] px-5 pb-8 pt-16 text-[15px] split:px-10 split:pt-8">
        Company names are used only as examples. CVStitch is not connected to or endorsed by Google, Microsoft or VISA. The person and work history shown are made up.{" "}
        <a className="link" href="https://github.com/ManishAdithya/cvstitch">
          Read the source on GitHub
        </a>
      </p>
    </section>
  );
}
