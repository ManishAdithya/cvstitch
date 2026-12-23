"use client";

import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { chosenBullets, sortedVersions } from "@/domain/queries";
import type { AppState } from "@/domain/types";
import { Backdrop } from "@/ui/Backdrop";
import { ButtonLink } from "@/ui/controls";
import { Reveal } from "@/ui/motion";
import { Planes } from "./Planes";

const LINES = ["Send", "the right", "resume."];
/** Pictures of the example resumes, in the order they are listed. Made by scripts/prints.mjs. */
const PRINTS = ["/prints/google.png", "/prints/microsoft.png", "/prints/visa.png"];
const at = (i: number) => ({ "--i": i }) as CSSProperties;
const COLUMN = "relative mx-auto max-w-[1520px] px-5 split:px-10";
const STEP = "flex min-h-[46svh] flex-col justify-center py-9 split:min-h-[72svh]";

/** The opening and the three steps. The paper beside them stays in view and folds as the page scrolls. */
export function Story({ sample }: { sample: AppState }) {
  const examples = useMemo(() => sortedVersions(sample.versions).slice(0, PRINTS.length), [sample]);
  const [index, setIndex] = useState(0);

  return (
    <div data-story="" className="under on-blue relative isolate isolate -mt-[72px] pt-[72px]">
      <Backdrop art="sky" />
      <div data-step="" className={`${COLUMN} z-20 flex flex-col justify-center pb-8 pt-10 split:min-h-[calc(100svh-72px)] split:pb-14 split:pt-0`}>
        <h1 className="display text-[clamp(64px,19vw,120px)] !leading-[0.88] tracking-[-0.06em] split:text-[clamp(96px,min(11.2vw,19svh),196px)]">
          {LINES.map((line, i) => (
            <span key={line} className="line-mask" style={at(i)}>
              <span>{line}</span>{" "}
            </span>
          ))}
        </h1>
        <p className="rise mt-7 max-w-[40ch] text-[18px] leading-[1.5] split:text-[21px]" style={at(6)}>
          Write your work down once. Pick what fits the job. Save the PDF and send it off.
        </p>
        <div className="rise mt-8" style={at(8)}>
          <span className="big-button flex flex-wrap gap-3">
            <ButtonLink tone="light" href="/resumes?new">Start a resume</ButtonLink>
            <ButtonLink tone="line" href="#demo">Watch the demo</ButtonLink>
          </span>
          <p className="mt-6 text-[15px] text-mist">Free, with no sign-up. Your details stay on your device.</p>
        </div>
      </div>

      {/* On a phone the paper is pinned above the text. On a wide screen it is behind everything, so planes can cross the page. */}
      <div className="sticky top-0 z-10 h-[54svh] overflow-clip bg-blue split:bg-transparent split:absolute split:inset-0 split:z-0 split:h-auto split:overflow-visible">
        <div className="absolute inset-0 split:sticky split:top-0 split:h-svh split:overflow-clip">
          <Planes prints={PRINTS} chosen={index} />
        </div>
      </div>

      <section aria-labelledby="how" className={COLUMN}>
        <h2 id="how" className="sr-only">
          How it works
        </h2>
        <ol>
          <Step title="Write it down once" text="Add your jobs, projects, skills and education. They are saved in your library, so you never type them again." />
          <Step title="Pick what fits the job" text="Make a resume for each company, and tick what to show. Try it: choose a company and watch the page turn.">
            <div className="mt-7 grid max-w-[480px] grid-cols-3 gap-2.5" role="group" aria-label="Example resumes">
              {examples.map((version, i) => (
                <button
                  key={version.id}
                  type="button"
                  aria-pressed={i === index}
                  onClick={() => setIndex(i)}
                  className={`min-h-[74px] rounded-[14px] px-3.5 py-2.5 text-left transition-colors duration-300 ${i === index ? "bg-paper text-ink" : "bg-white/10 hover:bg-white/20"}`}
                >
                  <span className="heading block text-[15px] sm:text-[18px]">{version.name}</span>
                  <span className="block text-[14px]">{chosenBullets(version)} bullets</span>
                </button>
              ))}
            </div>
          </Step>
          <Step title="Fold it up and send it" text="Save it as a PDF. What you see is what you get. Then start the next one in minutes." />
        </ol>
      </section>
    </div>
  );
}

function Step({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <li data-step="" className={STEP}>
      <Reveal className="split:max-w-[46%]">
        <h3 className="display max-w-[11ch] text-[clamp(38px,10vw,60px)] split:text-[clamp(48px,5vw,80px)]">{title}</h3>
        <p className="mt-5 max-w-[38ch] text-[18px] leading-[1.5] split:text-[21px]">{text}</p>
        {children}
      </Reveal>
    </li>
  );
}
