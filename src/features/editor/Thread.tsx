"use client";

import { useLayoutEffect, useRef } from "react";
import type { Id } from "@/domain/types";

/** Long enough to cover any sliding list or opening editor. */
const SETTLE = 700;

/**
 * Draws the thread from the selected library bullet to its line on the page.
 * Both ends carry the bullet's ID, so their real positions are read from the browser and never
 * calculated. It redraws only when something moves: a scroll, a resize or an edit (`revision`).
 */
export function Thread({ bulletId, revision, settle = SETTLE, className = "" }: { bulletId: Id; revision?: unknown; settle?: number; className?: string }) {
  const svg = useRef<SVGSVGElement>(null);

  useLayoutEffect(() => {
    const overlay = svg.current;
    if (!overlay) return;
    let frame = 0;
    let until = 0;

    const draw = () => {
      const id = CSS.escape(bulletId);
      const from = document.querySelector(`[data-thread-from="${id}"]`);
      const to = document.querySelector(`[data-thread-clip] [data-bullet="${id}"]`);
      const ends = from && to && findEnds(from, to);
      overlay.style.visibility = ends ? "visible" : "hidden";
      if (!ends) return;
      const { x1, y1, x2, y2 } = ends;
      const bend = Math.max(40, (x2 - x1) * 0.55);
      overlay.style.setProperty("--from", `${x1 - 8}px`);
      overlay.style.setProperty("--to", `${x2 + 8}px`);
      overlay.querySelector("path")?.setAttribute("d", `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`);
      overlay.querySelectorAll("circle").forEach((dot, i) => {
        dot.setAttribute("cx", String(i ? x2 : x1));
        dot.setAttribute("cy", String(i ? y2 : y1));
      });
    };
    const tick = (now: number) => {
      frame = 0;
      draw();
      if (now < until) frame = requestAnimationFrame(tick);
    };
    const redraw = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    draw();
    until = performance.now() + settle;
    redraw();
    const observer = new ResizeObserver(redraw);
    document.querySelectorAll("[data-thread-clip], [data-thread-clip] .resume, [data-thread-from]").forEach((node) => observer.observe(node));
    // Scroll events do not bubble, but they can be captured from any scrolling panel.
    document.addEventListener("scroll", redraw, { capture: true, passive: true });
    window.addEventListener("resize", redraw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("scroll", redraw, { capture: true });
      window.removeEventListener("resize", redraw);
    };
  }, [bulletId, revision, settle]);

  return (
    <svg ref={svg} aria-hidden="true" data-testid="thread" className={`sew pointer-events-none fixed inset-0 z-10 h-full w-full max-desk:hidden ${className}`} style={{ visibility: "hidden" }}>
      <path fill="none" stroke="var(--color-thread)" strokeWidth="3" strokeDasharray="9 5" />
      <circle r="5" fill="var(--color-thread)" />
      <circle r="5" fill="var(--color-thread)" />
    </svg>
  );
}

const within = (y: number, element: Element | null) => {
  const box = element?.getBoundingClientRect();
  return !!box && y > box.top && y < box.bottom;
};

/** Returns nothing when either end is scrolled out of its panel or not displayed. */
function findEnds(from: Element, to: Element) {
  const start = from.getBoundingClientRect();
  const end = to.getBoundingClientRect();
  if (!start.width || !end.width) return undefined;
  const scale = end.width / (to as HTMLElement).offsetWidth;
  const y1 = start.top + Math.min(start.height / 2, 34);
  const y2 = end.top + Math.min(end.height, parseFloat(getComputedStyle(to).lineHeight) * scale) / 2;
  if (!within(y1, from.closest("[data-thread-scroll]")) || !within(y2, to.closest("[data-thread-clip]"))) return undefined;
  return { x1: start.right, y1, x2: end.left - 26 * scale, y2 };
}
