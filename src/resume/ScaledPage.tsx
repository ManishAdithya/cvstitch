"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Id } from "@/domain/types";
import type { ResumeDocument } from "@/domain/resolveResume";
import { Resume } from "./Resume";

export const PAGE_WIDTH = (210 / 25.4) * 96;
export const PAGE_HEIGHT = (297 / 25.4) * 96;

/** A whole first page, always complete, scaled to the width it is given. A picture of a resume, not a control. */
export function ScaledPage({ doc, active, className = "", start = 0.4, onScale }: { doc: ResumeDocument; active?: Id; className?: string; start?: number; onScale?: (scale: number) => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(start);
  useLayoutEffect(() => {
    const node = frame.current;
    if (!node) return;
    const measure = () => {
      const next = node.offsetWidth / PAGE_WIDTH;
      if (!next) return;
      setScale(next);
      onScale?.(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [onScale]);
  return (
    <div ref={frame} inert aria-hidden="true" className={`relative aspect-[210/297] overflow-hidden bg-paper ${className}`}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: PAGE_WIDTH, transform: `scale(${scale})` }}>
        <Resume doc={doc} active={active} />
      </div>
    </div>
  );
}
