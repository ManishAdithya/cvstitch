"use client";

import { useId, useLayoutEffect, useMemo, useReducer, useRef } from "react";
import { applyAction } from "@/domain/actions";
import { liveBullets, liveItems, sortedVersions } from "@/domain/queries";
import { bulletText, resolveResume } from "@/domain/resolveResume";
import type { AppState, Id } from "@/domain/types";
import { ScaledPage } from "@/resume/ScaledPage";
import { Backdrop } from "@/ui/Backdrop";
import { Reveal } from "@/ui/motion";

const TURNS = ["sm:[transform:rotateY(16deg)]", "", "sm:[transform:rotateY(-16deg)]"];

/** Type in one place, watch three resumes. It runs the app's own code on sample data that is never saved. */
export function SharedDemo({ sample }: { sample: AppState }) {
  const [state, dispatch] = useReducer(applyAction, sample);
  const id = useId();
  const job = liveItems(state.items, "experience")[0];
  const bullet = job && liveBullets(state.items, job.id)[0];
  const versions = sortedVersions(state.versions).slice(0, 3);
  if (!bullet) return null;
  const own = versions.find((version) => bullet.id in version.overrides);

  return (
    <section aria-labelledby={`${id}-title`} className="sheet sheet-right under bg-ground [--focus:var(--color-blue)]">
      <Backdrop art="fold" />
      <div className="mx-auto max-w-[1440px] px-5 py-14 split:px-10 split:py-20">
      <Reveal>
        <h2 id={`${id}-title`} className="display max-w-[14ch] text-[clamp(42px,6.6vw,96px)]">
          Fix a mistake once
        </h2>
        <p className="mt-5 max-w-[58ch] text-[19px]">You don’t have to open every resume to correct one line. Try it: change the text below and watch the resumes update. {own && `The ${own.name} resume has its own wording, so it stays the same.`}</p>
      </Reveal>
      <div className="relative mt-10">
        <Links ids={versions.filter((version) => version !== own).map((version) => version.id)} revision={state} />
        <Reveal from="drop" className="relative z-[2] mx-auto max-w-[760px]">
          <div data-source="" className="on-light rounded-[6px] p-5 shadow-[0_24px_60px_-20px_rgb(16_23_42/0.35)] sm:p-7">
            <label htmlFor={id} className="text-[15px] font-bold">
              One line from your work experience
            </label>
            <textarea
              id={id}
              rows={2}
              maxLength={220}
              value={bullet.text}
              onChange={(event) => dispatch({ type: "item/update", id: bullet.id, patch: { text: event.target.value.replace(/\n/g, " ") } })}
              className="mt-2 block w-full rounded-[4px] border border-field bg-paper px-3 py-2.5 text-[18px] font-medium leading-snug"
            />
          </div>
        </Reveal>
        <div className="mt-8 grid gap-x-8 sm:mt-14 gap-y-8 sm:grid-cols-3">
          {versions.map((version, i) => (
            <Reveal key={version.id} delay={i * 120}>
              <Copy state={state} versionId={version.id} bulletId={bullet.id} index={i} reworded={version === own} />
            </Reveal>
          ))}
        </div>
      </div>
      </div>
    </section>
  );
}

function Copy({ state, versionId, bulletId, index, reworded }: { state: AppState; versionId: Id; bulletId: Id; index: number; reworded: boolean }) {
  const version = state.versions[versionId];
  const doc = useMemo(() => version && resolveResume(state, version), [state, version]);
  if (!version || !doc) return null;
  return (
    <div className="group [perspective:1400px]">
      {/* The outer pages turn in towards the middle one, and face the reader when pointed at. */}
      <div data-target={versionId} className={`mx-auto max-w-[340px] transition-transform duration-700 ease-settle group-hover:[transform:translateY(-10px)] ${TURNS[index]}`}>
        <ScaledPage doc={doc} active={bulletId} start={0.42} className="shadow-[0_30px_60px_-18px_rgb(16_23_42/0.4)]" />
      </div>
      <div className="mx-auto mt-8 max-w-[340px]">
        <h3 className="heading text-[24px]">{version.name}</h3>
        <p className="mt-1 text-[16px] [overflow-wrap:anywhere]">{bulletText(state, version, bulletId) || "Nothing written"}</p>
        <p className={`mt-2 text-[15px] font-bold ${reworded ? "text-quiet" : "text-blue"}`}>{reworded ? "Has its own wording" : "Updates by itself"}</p>
      </div>
    </div>
  );
}

/** Lines from the one bullet to each page that follows it. */
function Links({ ids, revision }: { ids: Id[]; revision: unknown }) {
  const svg = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const layer = svg.current;
    const root = layer?.parentElement;
    if (!layer || !root) return;
    let frame = 0;
    const draw = () => {
      const box = root.getBoundingClientRect();
      // The whole section shrinks a little as the next one covers it.
      const scale = box.width / root.offsetWidth || 1;
      const source = root.querySelector("[data-source]")?.getBoundingClientRect();
      if (!source) return;
      layer.querySelectorAll("g").forEach((group, i) => {
        const line = root.querySelector(`[data-target="${CSS.escape(ids[i] ?? "")}"] [data-active]`)?.getBoundingClientRect();
        if (!line) return;
        const x1 = (source.left - box.left + source.width * ((i + 1) / (ids.length + 1))) / scale;
        const y1 = (source.bottom - box.top) / scale;
        const x2 = (line.left - box.left + line.width / 2) / scale;
        const y2 = (line.top - box.top) / scale;
        const bend = Math.max(30, (y2 - y1) * 0.5);
        group.querySelectorAll("path").forEach((path) => path.setAttribute("d", `M${x1} ${y1}C${x1} ${y1 + bend} ${x2} ${y2 - bend} ${x2} ${y2}`));
        group.querySelectorAll("circle").forEach((dot, end) => {
          dot.setAttribute("cx", String(end ? x2 : x1));
          dot.setAttribute("cy", String(end ? y2 : y1));
        });
      });
    };
    // Entrances and hovers move the pages for a moment, so it follows them while they can be seen.
    const loop = () => {
      draw();
      frame = requestAnimationFrame(loop);
    };
    draw();
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting) loop();
    });
    observer.observe(root);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [ids, revision]);
  return (
    <svg ref={svg} aria-hidden="true" className="links pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-visible max-sm:hidden">
      {ids.map((id) => (
        <g key={id} fill="var(--color-accent)">
          <path fill="none" stroke="var(--color-accent)" strokeWidth="2.5" />
          <path fill="none" stroke="#fff" strokeWidth="2.5" pathLength={100} className="pulse" />
          <circle r="5" />
          <circle r="4" />
        </g>
      ))}
    </svg>
  );
}
