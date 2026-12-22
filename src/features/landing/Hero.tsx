"use client";

import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { chosenBullets, sortedVersions } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import type { AppState } from "@/domain/types";
import { Thread } from "@/features/editor/Thread";
import { Tape } from "@/features/preview/Tape";
import { fabricFor } from "@/features/resumes/fabrics";
import { Morph } from "@/resume/Morph";
import { ScaledPage } from "@/resume/ScaledPage";
import { ButtonLink } from "@/ui/controls";

const PX_PER_MM = 96 / 25.4;
const LINES = ["One library.", "A resume cut", "for every job."];
const step = (i: number) => ({ "--i": i }) as CSSProperties;

export function Hero({ sample }: { sample: AppState }) {
  const examples = useMemo(() => sortedVersions(sample.versions).slice(0, 3).map((version) => ({ version, doc: resolveResume(sample, version) })), [sample]);
  const [index, setIndex] = useState(0);
  const [scale, setScale] = useState(0.6);
  const doc = examples[index]?.doc;
  if (!doc) return null;
  // The second bullet of the first job is on all three example resumes.
  const linked = doc.sections.find((section) => section.kind === "experience")?.entries[0]?.bullets[1]?.id;

  return (
    <div data-thread-scroll="" className="mx-auto grid w-full max-w-[1440px] items-center gap-x-12 px-5 split:px-10 desk:min-h-[calc(100dvh-64px)] desk:grid-cols-[minmax(0,1fr)_auto]">
      <div className="relative z-10 pb-6 pt-12 desk:py-10">
        <h1 className="display text-[clamp(46px,11vw,108px)] tracking-[-0.055em] desk:text-[clamp(78px,calc(11.7vw-60px),108px)]">
          {LINES.map((line, i) => (
            <span key={line} className="line-mask" style={step(i)}>
              <span>{line}</span>{" "}
              {i === 2 && linked && <i data-thread-from={linked} className="!hidden h-4 w-1 align-middle desk:!inline-block" />}
            </span>
          ))}
        </h1>
        <p className="rise mt-7 max-w-[46ch] text-[19px] text-[#e3eeeb]" style={step(6)}>
          Keep your jobs, projects and bullets in one place, then choose what each resume shows. Correct a bullet once and every resume that uses it is corrected too.
        </p>
        <div className="rise mt-8 flex flex-wrap items-center gap-x-6 gap-y-3" style={step(8)}>
          <span className="big-button">
            <ButtonLink href="/resumes?new">Start a resume</ButtonLink>
          </span>
          <p className="text-[15px] text-mist">No account. Your data stays in this browser.</p>
        </div>
      </div>

      <div className="w-full pb-14 pt-4 desk:w-[calc(min((100dvh-196px)*0.7071,540px)+46px)] desk:py-6">
        <div className="mx-auto max-w-[640px]">
          <div className="grid grid-cols-3 gap-2.5 pr-[46px]" role="group" aria-label="Example resumes">
            {examples.map(({ version: option }, i) => {
              const fabric = fabricFor(i);
              const on = i === index;
              return (
                <div key={option.id} className="rise" style={step(5 + i)}>
                  <div className={`swatch-edge transition-transform duration-300 ease-settle ${on ? "translate-y-2" : "hover:-translate-y-1"}`}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setIndex(i)}
                      className={`swatch block min-h-[74px] w-full px-2.5 pb-4 pt-2.5 sm:px-3 text-left outline-offset-[-6px] ${fabric.dark ? "text-onthread" : "text-paper"}`}
                      style={{ backgroundColor: fabric.color, backgroundImage: fabric.image, "--focus": fabric.dark ? "#1d0a05" : "#ffffff" } as CSSProperties}
                    >
                      <span className={`block text-[15px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[17px] ${on ? "underline decoration-2 underline-offset-4" : ""}`}>{option.name}</span>
                      <span className="mt-1 block text-[14px]">{chosenBullets(option)} bullets</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex gap-3">
            <div className="enter-page min-w-0 flex-1" data-thread-clip="">
              <Morph doc={doc} className="deal">
                <ScaledPage doc={doc} active={linked} start={0.6} onScale={setScale} className="shadow-[12px_12px_0_rgb(5_27_25/0.55)]" />
              </Morph>
            </div>
            <div className="unroll" style={step(12)}>
              <Tape mm={297} pixelsPerMm={PX_PER_MM * scale} />
            </div>
          </div>
        </div>
      </div>
      {linked && <Thread bulletId={linked} revision={doc} settle={2200} className="[--i:22]" />}
    </div>
  );
}
