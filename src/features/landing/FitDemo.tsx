"use client";

import { useId, useMemo, useReducer, useState } from "react";
import { applyAction } from "@/domain/actions";
import { itemDetail, itemTitle, liveItems, sortedVersions } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import type { AppState } from "@/domain/types";
import { Preview } from "@/features/preview/Preview";
import { linesText } from "@/resume/measureOverflow";
import type { Overflow } from "@/resume/measureOverflow";
import { Morph } from "@/resume/Morph";
import { Backdrop } from "@/ui/Backdrop";
import { Reveal } from "@/ui/motion";

/** The real preview and the real overflow check, with sample projects to switch on and off. */
export function FitDemo({ sample }: { sample: AppState }) {
  const [state, dispatch] = useReducer(applyAction, sample);
  const [overflow, setOverflow] = useState<Overflow>();
  const id = useId();
  const version = sortedVersions(state.versions).at(-1);
  const doc = useMemo(() => version && resolveResume(state, version), [state, version]);
  if (!version || !doc) return null;
  const over = overflow?.lines ?? 0;

  return (
    <section aria-labelledby={`${id}-title`} className="sheet sheet-left under on-dark">
      <Backdrop art="drift" />
      <div className="mx-auto grid max-w-[1440px] items-center gap-x-12 gap-y-10 px-5 py-14 split:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] split:px-10 split:py-20">
      <Reveal from="left">
        <h2 id={`${id}-title`} className="display text-[clamp(42px,6vw,88px)]">
          Keep it to one page
        </h2>
        <p className="mt-5 max-w-[48ch] text-[19px] text-mist">CVStitch tells you when your resume is too long, and shows where the page ends. Try it: untick a project to make it fit.</p>
        <div className="on-light mt-9 rounded-[6px] p-5 sm:p-6">
          <p role="status" className="display min-h-[1.1em] text-[clamp(40px,4.4vw,60px)]">
            <span key={over ? "over" : "fits"} className="pop inline-block">
              {over ? linesText(over) : "Fits"}
            </span>
          </p>
          <ul className="mt-4 border-t border-line">
            {liveItems(state.items, "project").map((item) => (
              <li key={item.id} className="border-b border-line">
                <label className="flex min-h-14 cursor-pointer items-center gap-3.5 transition-[padding] duration-200 hover:pl-2">
                  <input type="checkbox" className="check" checked={version.lists.project.includes(item.id)} onChange={(event) => dispatch({ type: "version/toggleItem", id: version.id, itemId: item.id, on: event.target.checked })} />
                  <span className="font-bold">{itemTitle(item)}</span>
                  <span className="ml-auto text-right text-[14px] text-quiet">{itemDetail(item)}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      </Reveal>
      <Reveal from="right">
        <div inert aria-hidden="true" className="on-light h-[min(146vw,800px)] overflow-hidden rounded-[6px] !bg-ground">
          <Morph doc={doc} className="h-full">
            <Preview doc={doc} onOverflow={setOverflow} />
          </Morph>
        </div>
      </Reveal>
      </div>
    </section>
  );
}
