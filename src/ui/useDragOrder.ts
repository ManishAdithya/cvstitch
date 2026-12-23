"use client";

import { useEffect, useRef, useState } from "react";
import type { DragEvent, MouseEvent, PointerEvent } from "react";

export type DragType = "section" | "item" | "bullet";
export interface Drag {
  type: DragType;
  id: string;
  /** The section, job or project it belongs to, when that can be dragged too. */
  parent?: string;
  /** How far it has moved, in pixels. */
  by: number;
  /** Where it would land, in pixels from the top of the container. */
  line: number;
}

interface Start {
  node: HTMLElement;
  y: number;
  scroll: number;
}

const THRESHOLD = 5;
/** Dragging this close to an edge scrolls the panel, faster the closer it gets. */
const EDGE = 56;

const parentOf = (node: HTMLElement) => node.parentElement?.closest<HTMLElement>("[data-drag]") ?? undefined;
const idOf = (node?: HTMLElement) => node?.dataset.dragId;

/** Things that can trade places: the same type, inside the same parent. */
const siblings = (container: HTMLElement, node: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>(`[data-drag="${node.dataset.drag}"]`)).filter((other) => parentOf(other) === parentOf(node));

/** The innermost thing under the pointer that has somewhere to go. A lone bullet moves its whole job instead. */
function findMovable(container: HTMLElement, target: HTMLElement) {
  let node = target.closest<HTMLElement>("[data-drag]") ?? undefined;
  while (node && container.contains(node) && siblings(container, node).length < 2) node = parentOf(node);
  return node && container.contains(node) ? node : undefined;
}

function scrollerOf(container: HTMLElement) {
  let node: HTMLElement | null = container;
  while (node && !/auto|scroll/.test(getComputedStyle(node).overflowY)) node = node.parentElement;
  return node;
}

/**
 * Lets things marked with data-drag (their type) and data-drag-id be dragged up and down inside a
 * container. Used by the library, the section list and the resume page. Nothing is reordered until
 * the drop, so the page keeps its layout while it is being measured.
 */
export function useDragOrder(onDrop: (type: DragType, id: string, before: string | undefined) => void) {
  const from = useRef<Start>(undefined);
  const scroller = useRef<HTMLElement>(null);
  /** The pointer's height on screen, for scrolling while it is held still. */
  const pointer = useRef(0);
  const dropped = useRef(false);
  const [drag, setDrag] = useState<Drag>();
  const container = useRef<HTMLDivElement>(null);
  const dragging = !!drag;

  const following = (y: number) => {
    const start = from.current;
    if (!start || !container.current) return undefined;
    return siblings(container.current, start.node).find((node) => {
      const box = node.getBoundingClientRect();
      return node !== start.node && y < box.top + box.height / 2;
    });
  };
  const track = () => {
    const start = from.current;
    const root = container.current;
    if (!start || !root) return;
    const origin = root.getBoundingClientRect().top;
    const others = siblings(root, start.node).filter((node) => node !== start.node);
    const next = following(pointer.current);
    // The dragged thing moves with the pointer, but its own place is not one of the edges, so nothing jumps.
    const edge = next ? next.getBoundingClientRect().top : (others.at(-1)?.getBoundingClientRect().bottom ?? origin);
    setDrag({
      type: start.node.dataset.drag as DragType,
      id: idOf(start.node) ?? "",
      parent: idOf(parentOf(start.node)),
      by: pointer.current - start.y + (scroller.current?.scrollTop ?? 0) - start.scroll,
      line: edge - origin,
    });
  };
  const stop = () => {
    from.current = undefined;
    setDrag(undefined);
  };

  useEffect(() => {
    if (!dragging) return;
    const cancel = (event: KeyboardEvent) => {
      if (event.key === "Escape") stop();
    };
    let frame = 0;
    const scroll = () => {
      frame = requestAnimationFrame(scroll);
      const panel = scroller.current;
      if (!panel || !from.current) return;
      const box = panel.getBoundingClientRect();
      const above = box.top + EDGE - pointer.current;
      const below = pointer.current - (box.bottom - EDGE);
      const by = above > 0 ? -above : below > 0 ? below : 0;
      const old = panel.scrollTop;
      if (by) panel.scrollTop += Math.sign(by) * Math.min(14, Math.ceil(Math.abs(by) / 4));
      if (panel.scrollTop !== old) track();
    };
    frame = requestAnimationFrame(scroll);
    window.addEventListener("keydown", cancel);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", cancel);
    };
    // The functions above only use refs, so the first ones stay correct for the whole drag.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging]);

  const handlers = {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      dropped.current = false;
      const target = event.target as HTMLElement;
      // On a touch screen only the handle drags, so the rest of the list still scrolls.
      if (event.button !== 0 || target.closest("input, textarea, select") || (event.pointerType === "touch" && !target.closest("[data-handle]"))) return;
      const root = event.currentTarget;
      const node = findMovable(root, target);
      if (!node) return;
      container.current = root;
      scroller.current = scrollerOf(root);
      from.current = { node, y: event.clientY, scroll: scroller.current?.scrollTop ?? 0 };
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      const start = from.current;
      if (!start) return;
      if (!drag && Math.abs(event.clientY - start.y) < THRESHOLD) return;
      if (!event.buttons) return stop();
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId);
      pointer.current = event.clientY;
      track();
    },
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      const start = from.current;
      if (!start || !drag) return stop();
      const all = siblings(event.currentTarget, start.node);
      const next = all[all.indexOf(start.node) + 1];
      const before = following(event.clientY);
      stop();
      dropped.current = true;
      if (before !== next) onDrop(drag.type, drag.id, idOf(before));
    },
    onPointerCancel: stop,
    /** Letting go is not a click, so it must not tick or open what was dragged. */
    onClickCapture(event: MouseEvent) {
      if (!dropped.current) return;
      dropped.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
    // Browsers would otherwise start dragging a link instead.
    onDragStart: (event: DragEvent) => event.preventDefault(),
  };
  return { drag, handlers };
}
