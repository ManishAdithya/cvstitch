"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { CSSProperties, PointerEvent, ReactNode } from "react";

export const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
export const prefersStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const FROM = {
  up: { opacity: 0, transform: "translateY(48px)" },
  left: { opacity: 0, transform: "translateX(-64px)" },
  right: { opacity: 0, transform: "translateX(64px)" },
  drop: { opacity: 0, transform: "translateY(-40px) rotate(-3deg)" },
} satisfies Record<string, Keyframe>;

/**
 * Plays an entrance the first time something scrolls into view. The content is never hidden
 * beforehand, so it still shows without JavaScript, in print and with reduced motion.
 */
export function Reveal({ children, from = "up", delay = 0, className, style }: { children: ReactNode; from?: keyof typeof FROM; delay?: number; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || prefersStill()) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        node.animate([FROM[from], {}], { duration: 750, delay, easing: EASE, fill: "backwards" });
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [from, delay]);
  return (
    <div ref={ref} className={className} style={style}>
      {children}
    </div>
  );
}

/** Counts up to a number once. The final number is in the page from the start for assistive technology. */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const from = shown.current;
    shown.current = value;
    if (prefersStill() || from === value) {
      node.textContent = String(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, now - start) / 700);
      node.textContent = String(Math.round(from + (value - from) * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    step(start);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span ref={ref}>{value}</span>;
}

/** Tilts its content slightly towards a mouse. Touch and reduced motion leave it flat. */
export function Tilt({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (event: PointerEvent) => {
    const node = ref.current;
    if (!node || event.pointerType !== "mouse" || prefersStill()) return;
    const box = node.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    node.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg) translateY(-6px)`;
  };
  return (
    <div
      ref={ref}
      onPointerMove={move}
      onPointerLeave={() => {
        if (ref.current) ref.current.style.transform = "";
      }}
      className={`transition-transform duration-300 ease-settle ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Fine guide lines that follow a mouse, with its position in millimetres.
 * They invert what is under them, so they show on the dark mat and on white alike. The layer itself
 * has no opacity or z-index: either would stop the blending from reaching the page below.
 */
export function Crosshair() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const layer = ref.current;
    const mat = layer?.parentElement;
    if (!layer || !mat || !matchMedia("(pointer: fine)").matches || prefersStill()) return;
    const [across, down, label] = Array.from(layer.children) as HTMLElement[];
    const move = (event: globalThis.PointerEvent) => {
      const box = mat.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      layer.style.setProperty("--shown", "1");
      if (across) across.style.transform = `translateY(${y}px)`;
      if (down) down.style.transform = `translateX(${x}px)`;
      if (label) {
        label.style.transform = `translate(${x + 10}px, ${y + 14}px)`;
        label.textContent = `${Math.round((x * 25.4) / 96)} × ${Math.round((y * 25.4) / 96)} mm`;
      }
    };
    const leave = () => layer.style.setProperty("--shown", "0");
    mat.addEventListener("pointermove", move);
    mat.addEventListener("pointerleave", leave);
    return () => {
      mat.removeEventListener("pointermove", move);
      mat.removeEventListener("pointerleave", leave);
    };
  }, []);
  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-clip">
      <div className="guide absolute inset-x-0 top-0 h-px bg-white/35" />
      <div className="guide absolute inset-y-0 left-0 w-px bg-white/35" />
      <div className="guide absolute left-0 top-0 whitespace-nowrap text-[12px] font-semibold tabular-nums text-white" />
    </div>
  );
}
