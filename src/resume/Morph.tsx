"use client";

import { Component, createRef } from "react";
import type { ReactNode } from "react";
import type { ResumeDocument } from "@/domain/resolveResume";
import { EASE, prefersStill } from "@/ui/motion";

interface Props {
  doc: ResumeDocument;
  className?: string;
  children: ReactNode;
}
interface Place {
  node: HTMLElement;
  top: number;
  left: number;
  width: number;
}

/** Which blocks are on the page and in what order. Typing changes words, not this, so typing never animates. */
const structure = (doc: ResumeDocument) => doc.sections.map((section) => `${section.kind}:${section.text ? 1 : 0}:${section.groups.map((g) => g.items.length).join("+")}:${section.entries.map((e) => `${e.id}(${e.bullets.map((b) => b.id).join()})`).join()}`).join("|");

/**
 * Moves the lines of a resume to their new places when something is added, removed or reordered.
 * It must wrap the component that measures overflow: React runs a parent's update after its
 * children's, so the measuring always sees the settled page and never a moving one.
 */
export class Morph extends Component<Props> {
  private root = createRef<HTMLDivElement>();

  private sheet() {
    return this.root.current?.querySelector<HTMLElement>(".resume") ?? null;
  }

  private places() {
    const places = new Map<string, Place>();
    const sheet = this.sheet();
    if (!sheet?.offsetWidth) return places;
    const box = sheet.getBoundingClientRect();
    const scale = box.width / sheet.offsetWidth || 1;
    for (const node of Array.from(sheet.querySelectorAll<HTMLElement>("[data-block]:not([data-ghost])"))) {
      const rect = node.getBoundingClientRect();
      places.set(node.dataset.bullet ?? node.textContent ?? "", { node, top: (rect.top - box.top) / scale, left: (rect.left - box.left) / scale, width: rect.width / scale });
    }
    return places;
  }

  getSnapshotBeforeUpdate(before: Props) {
    return before.doc === this.props.doc || prefersStill() || structure(before.doc) === structure(this.props.doc) ? null : this.places();
  }

  componentDidUpdate(_props: Props, _state: unknown, before: Map<string, Place> | null) {
    const sheet = this.sheet();
    if (!before || !sheet) return;
    settle(sheet);
    const after = this.places();
    let added = 0;
    for (const [key, { node, top }] of after) {
      const old = before.get(key);
      if (!old) node.animate([{ opacity: 0, transform: "translateX(-28px)", backgroundColor: "#ffd2c6" }, { opacity: 1, transform: "none", backgroundColor: "#ffd2c6", offset: 0.45 }, {}], { duration: 900, delay: 120 + Math.min(added++, 10) * 45, easing: EASE, fill: "backwards" });
      else if (Math.abs(old.top - top) > 0.5) node.animate([{ transform: `translateY(${old.top - top}px)` }, { transform: "none" }], { duration: 480, easing: EASE });
    }
    for (const [key, old] of before) if (!after.has(key)) this.drop(sheet, old);
  }

  /** React has already removed the line, so a copy that nobody can reach leaves in its place. */
  private drop(sheet: HTMLElement, { node, top, left, width }: Place) {
    const ghost = node.cloneNode(true) as HTMLElement;
    ghost.dataset.ghost = "";
    delete ghost.dataset.bullet;
    ghost.inert = true;
    ghost.setAttribute("aria-hidden", "true");
    Object.assign(ghost.style, { position: "absolute", top: `${top}px`, left: `${left}px`, width: `${width}px`, margin: "0" });
    sheet.append(ghost);
    const remove = () => ghost.remove();
    ghost.animate([{ opacity: 1 }, { opacity: 0, transform: "translate(60px, 18px) rotate(2deg)" }], { duration: 340, easing: "ease-in" }).finished.then(remove, remove);
  }

  render() {
    return (
      <div ref={this.root} className={this.props.className}>
        {this.props.children}
      </div>
    );
  }
}

/** Ends any movement at once, so positions can be measured. */
export function settle(sheet: HTMLElement) {
  sheet.querySelectorAll("[data-ghost]").forEach((ghost) => ghost.remove());
  sheet.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
}
