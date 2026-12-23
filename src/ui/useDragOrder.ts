"use client";

import { useEffect, useRef, useState } from "react";
import type { DragEvent, PointerEvent } from "react";
import type { SectionKind } from "@/domain/types";

interface Drag {
  kind: SectionKind;
  /** How far the pointer has moved, in pixels. */
  by: number;
  /** Where the section would land, in pixels from the top of the container. */
  line: number;
  /** The dragged section's own place. */
  top: number;
  height: number;
}

const THRESHOLD = 5;

/**
 * Lets sections be dragged up and down inside a container whose sections carry data-section.
 * Used by both the section list and the resume page. Nothing is reordered until the drop,
 * so the page keeps its layout while it is being measured.
 */
export function useDragOrder(onDrop: (kind: SectionKind, before: SectionKind | undefined) => void) {
  const from = useRef<{ kind: SectionKind; y: number; next: SectionKind | undefined }>(undefined);
  const [drag, setDrag] = useState<Drag>();
  const dragging = !!drag;

  useEffect(() => {
    if (!dragging) return;
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      from.current = undefined;
      setDrag(undefined);
    };
    window.addEventListener("keydown", cancel);
    return () => window.removeEventListener("keydown", cancel);
  }, [dragging]);

  const sections = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLElement>("[data-section]"));
  const kindOf = (node?: HTMLElement) => node?.dataset.section as SectionKind | undefined;
  /** The section the dragged one would be placed in front of. */
  const following = (container: HTMLElement, kind: SectionKind, y: number) =>
    sections(container).find((node) => {
      const box = node.getBoundingClientRect();
      return kindOf(node) !== kind && y < box.top + box.height / 2;
    });
  const stop = () => {
    from.current = undefined;
    setDrag(undefined);
  };

  const handlers = {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      const target = event.target as HTMLElement;
      const node = target.closest<HTMLElement>("[data-section]");
      const kind = kindOf(node ?? undefined);
      // On a touch screen only the handle drags, so the rest of the list still scrolls.
      if (!node || !kind || event.button !== 0 || target.closest("input") || (event.pointerType === "touch" && !target.closest("[data-handle]"))) return;
      const all = sections(event.currentTarget);
      from.current = { kind, y: event.clientY, next: kindOf(all[all.indexOf(node) + 1]) };
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      const start = from.current;
      if (!start) return;
      const container = event.currentTarget;
      if (!drag && Math.abs(event.clientY - start.y) < THRESHOLD) return;
      if (!event.buttons) return stop();
      if (!container.hasPointerCapture(event.pointerId)) container.setPointerCapture(event.pointerId);
      const origin = container.getBoundingClientRect().top;
      const others = sections(container).filter((node) => kindOf(node) !== start.kind);
      const own = sections(container).find((node) => kindOf(node) === start.kind)?.getBoundingClientRect();
      const next = following(container, start.kind, event.clientY);
      const edge = next ? next.getBoundingClientRect().top : (others.at(-1)?.getBoundingClientRect().bottom ?? origin);
      setDrag({ kind: start.kind, by: event.clientY - start.y, line: edge - origin, top: drag?.top ?? (own?.top ?? origin) - origin, height: own?.height ?? 0 });
    },
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      const start = from.current;
      stop();
      if (!start || !drag) return;
      const before = kindOf(following(event.currentTarget, start.kind, event.clientY));
      if (before !== start.next) onDrop(start.kind, before);
    },
    onPointerCancel: stop,
    // Browsers would otherwise start dragging a link instead.
    onDragStart: (event: DragEvent) => event.preventDefault(),
  };
  return { drag, handlers };
}
