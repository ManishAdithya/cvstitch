"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

/**
 * A paper label that slides under the link being pointed at, then back to the current one.
 * Everything inside marked data-glide can hold it. It is decoration: links look right without it.
 */
export function Glide({ children, className = "", watch }: { children: ReactNode; className?: string; watch?: unknown }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = root.current;
    if (!box) return;
    const home = () => box.querySelector<HTMLElement>("[data-glide][aria-current]");
    const settle = (target: HTMLElement | null) => {
      box.querySelectorAll("[data-lit]").forEach((node) => node !== target && node.removeAttribute("data-lit"));
      if (!target) return void box.removeAttribute("data-gliding");
      target.dataset.lit = "";
      const from = box.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      box.style.setProperty("--x", `${to.left - from.left + box.scrollLeft}px`);
      box.style.setProperty("--y", `${to.top - from.top}px`);
      box.style.setProperty("--w", `${to.width}px`);
      box.style.setProperty("--h", `${to.height}px`);
      // Appears in place the first time, and slides after that.
      requestAnimationFrame(() => (box.dataset.gliding = ""));
    };
    const over = (event: PointerEvent) => {
      const target = (event.target as Element).closest<HTMLElement>("[data-glide]");
      if (event.pointerType === "mouse" && target) settle(target);
    };
    const back = () => settle(home());
    back();
    const resized = new ResizeObserver(back);
    resized.observe(box);
    box.addEventListener("pointerover", over);
    box.addEventListener("pointerleave", back);
    return () => {
      resized.disconnect();
      box.removeEventListener("pointerover", over);
      box.removeEventListener("pointerleave", back);
    };
  }, [watch]);
  return (
    <div ref={root} className={`glide ${className}`}>
      {children}
    </div>
  );
}
