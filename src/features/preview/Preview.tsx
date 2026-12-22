"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ResumeDocument } from "@/domain/resolveResume";
import { measureOverflow } from "@/resume/measureOverflow";
import type { Overflow } from "@/resume/measureOverflow";
import { Resume } from "@/resume/Resume";

const PAGE_WIDTH = (210 / 25.4) * 96;
const PAGE_HEIGHT = (297 / 25.4) * 96;

/** Shows the real page, scaled to fit, and marks everything that falls after page one. */
export function Preview({ doc, onOverflow, fit = "page" }: { doc: ResumeDocument; onOverflow?: (overflow: Overflow) => void; fit?: "page" | "width" }) {
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [overflow, setOverflow] = useState<Overflow>({ lines: 0, cutAt: 0, height: PAGE_HEIGHT });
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
    if (node) setSize({ width: node.clientWidth, height: node.clientHeight });
  }, []);

  useLayoutEffect(() => {
    const page = sheet.current?.firstElementChild;
    const next = page instanceof HTMLElement ? measureOverflow(page) : null;
    if (!next) return;
    // The layout can only be read after React has rendered it, so this second pass is intended.
    setOverflow((old) => (old.lines === next.lines && Math.abs(old.cutAt - next.cutAt) < 0.5 && old.height === next.height ? old : next));
  }, [doc, fontsReady, size.width]);

  useEffect(() => {
    if (fontsReady) onOverflow?.(overflow);
  }, [overflow, fontsReady, onOverflow]);

  // Fits the whole page. A slightly long resume shrinks a little more; a much longer one scrolls.
  const target = Math.min(Math.max(overflow.height, PAGE_HEIGHT), PAGE_HEIGHT * 1.12);
  const byWidth = size.width / PAGE_WIDTH;
  const scale = Math.max(0.1, fit === "page" && size.height ? Math.min(byWidth, size.height / target) : byWidth);

  return (
    <div ref={frame} className="h-full w-full overflow-y-auto overflow-x-hidden" tabIndex={-1}>
      <div className="relative mx-auto" style={{ width: PAGE_WIDTH * scale, height: Math.max(overflow.height, PAGE_HEIGHT) * scale }}>
        <div ref={sheet} className="absolute left-0 top-0 origin-top-left" style={{ width: PAGE_WIDTH, transform: `scale(${scale})` }}>
          <Resume doc={doc} />
          {overflow.lines > 0 && (
            <div aria-hidden="true" data-testid="overflow-zone" className="pointer-events-none absolute inset-x-0 bottom-0 border-t-[3px] border-alert bg-[#f6dedb] mix-blend-multiply" style={{ top: overflow.cutAt }} />
          )}
        </div>
      </div>
    </div>
  );
}
