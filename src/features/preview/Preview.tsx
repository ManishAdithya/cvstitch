"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ResumeDocument } from "@/domain/resolveResume";
import { measureOverflow } from "@/resume/measureOverflow";
import type { Overflow } from "@/resume/measureOverflow";
import { settle } from "@/resume/Morph";
import { Resume } from "@/resume/Resume";
import type { Id } from "@/domain/types";
import { useDragOrder } from "@/ui/useDragOrder";
import type { DragType } from "@/ui/useDragOrder";
import { Tape } from "./Tape";

const MM = 96 / 25.4;
/** The bottom margin starts here, in millimetres. */
const CONTENT_END = 297 - 14;
const PAGE_WIDTH = (210 / 25.4) * 96;
const PAGE_HEIGHT = (297 / 25.4) * 96;

/** Room for the tape and its gap. Narrow screens leave the tape out so the page can be larger. */
const TAPE_SPACE = 46;
const TAPE_FROM = 480;

interface Props {
  doc: ResumeDocument;
  /** The selected bullet, highlighted and scrolled into view. */
  active?: Id;
  onOverflow?: (overflow: Overflow) => void;
  /** When set, sections, jobs, projects and bullets can be dragged on the page itself. */
  onPlace?: (type: DragType, id: string, before: string | undefined) => void;
}

/** Shows the real page, scaled to fit, and marks everything that falls after page one. */
export function Preview({ doc, active, onOverflow, onPlace }: Props) {
  const { drag, handlers } = useDragOrder((type, id, before) => onPlace?.(type, id, before));
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [overflow, setOverflow] = useState<Overflow>({ lines: 0, cutAt: 0, height: PAGE_HEIGHT, spare: 0 });
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    let active = true;
    // Measuring before the resume font arrives would count the wrong lines.
    const family = sheet.current?.firstElementChild ? getComputedStyle(sheet.current.firstElementChild).fontFamily : "sans-serif";
    void Promise.allSettled([document.fonts.load(`400 16px ${family}`), document.fonts.load(`700 16px ${family}`)]).then(() => active && setFontsReady(true));
    const node = frame.current;
    const observer = new ResizeObserver(([entry]) => entry && setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    if (node) observer.observe(node);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, []);

  // Sizes the page before the first paint. The observer above only reports later changes.
  useLayoutEffect(() => {
    const node = frame.current;
    if (!node) return;
    const style = getComputedStyle(node);
    setSize({ width: node.clientWidth - parseFloat(style.paddingLeft) * 2, height: node.clientHeight - parseFloat(style.paddingTop) * 2 });
  }, []);

  useEffect(() => {
    if (active) sheet.current?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest" });
  }, [active]);

  useLayoutEffect(() => {
    const page = sheet.current?.firstElementChild;
    if (page instanceof HTMLElement) settle(page);
    const next = page instanceof HTMLElement ? measureOverflow(page) : null;
    if (!next) return;
    // The layout can only be read after React has rendered it, so this second pass is intended.
    setOverflow((old) => (old.lines === next.lines && Math.abs(old.cutAt - next.cutAt) < 0.5 && old.height === next.height && old.spare === next.spare ? old : next));
  }, [doc, fontsReady, size.width]);

  useEffect(() => {
    if (fontsReady) onOverflow?.(overflow);
  }, [overflow, fontsReady, onOverflow]);

  const hasTape = size.width >= TAPE_FROM;
  const byWidth = (size.width - (hasTape ? TAPE_SPACE : 0)) / PAGE_WIDTH;
  // Wide screens show the whole page. A slightly long resume shrinks a little more; a much longer one scrolls.
  const target = Math.min(Math.max(overflow.height, PAGE_HEIGHT), PAGE_HEIGHT * 1.12);
  const scale = Math.max(0.1, hasTape ? Math.min(byWidth, Math.max(0.6, size.height / target), 1.15) : byWidth);
  const height = Math.max(overflow.height, PAGE_HEIGHT);

  return (
    <div ref={frame} data-thread-clip="" className="scroll h-full w-full overflow-y-auto overflow-x-hidden px-3 py-3 desk:px-6 desk:py-7" tabIndex={-1}>
      <div className="mx-auto flex w-fit gap-3">
        <div className={`relative z-[1] flex-none ${onPlace ? "arrange" : ""} ${drag ? "arranging" : ""}`} {...(onPlace ? handlers : {})} style={{ width: PAGE_WIDTH * scale, height: height * scale }}>
          <div ref={sheet} className="absolute left-0 top-0 origin-top-left" style={{ width: PAGE_WIDTH, transform: `scale(${scale})` }}>
            <Resume doc={doc} active={active} />
            {overflow.lines > 0 && <div aria-hidden="true" data-testid="overflow-zone" className="pointer-events-none absolute inset-x-0 bottom-0 bg-white/60" style={{ top: overflow.cutAt }} />}
          </div>
          {drag && (
            <>
              {/* Lifts the line itself, without rendering the resume again on every move. */}
              <style>{`.arranging [data-drag-id="${CSS.escape(drag.id)}"] { position: relative; z-index: 2; transform: translateY(${drag.by / scale}px); background: rgb(255 255 255 / 0.94); outline: 1.5pt solid var(--color-thread) !important; }`}</style>
              <div aria-hidden="true" className="pointer-events-none absolute -inset-x-2 z-[3] h-0.5 bg-thread transition-[top] duration-150" style={{ top: drag.line - 1 }} />
            </>
          )}
          {overflow.lines > 0 && (
            <div aria-hidden="true" className="pointer-events-none absolute -inset-x-2 z-[1] border-t-[3px] border-ink" style={{ top: overflow.cutAt * scale - 1 }}>
              {/* Beside the page, across the tape, so it never covers any text. */}
              {hasTape && <span className="absolute left-full top-[-3px] ml-px whitespace-nowrap bg-ink px-2 py-1 text-[13px] font-semibold text-paper">Page end</span>}
            </div>
          )}
        </div>
        {hasTape && (
          <div className="relative flex-none">
            <div className="unroll">
              <Tape mm={height / MM} pixelsPerMm={MM * scale} />
            </div>
            {/* Slides along the tape to where the content ends. */}
            <div aria-hidden="true" className={`absolute left-0 top-0 h-[3px] w-[34px] bg-ink transition-[transform,opacity] duration-500 ease-settle ${overflow.lines || !fontsReady ? "opacity-0" : ""}`} style={{ transform: `translateY(${(CONTENT_END - overflow.spare) * MM * scale}px)` }}>
              <span className="absolute left-full top-1/2 -translate-y-1/2 whitespace-nowrap bg-ink px-1.5 py-0.5 text-[12px] font-semibold tabular-nums text-paper">{CONTENT_END - overflow.spare}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
