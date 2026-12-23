"use client";

import { Component, createRef } from "react";
import type { ReactNode } from "react";

interface Props {
  /** Changes when, and only when, items are added, removed or moved. */
  order: string;
  className?: string;
  children: ReactNode;
}
interface Place {
  node: HTMLElement;
  top: number;
  left: number;
  width: number;
}

const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

/** A dragged item starts sliding from where it was let go. */
const dropped = (node: HTMLElement) => (node.style.transform ? new DOMMatrix(node.style.transform).m42 : 0);

/**
 * A list whose items slide to their new places, ease in when added and fade out when removed.
 * It is a class because only getSnapshotBeforeUpdate can read the old positions at the right
 * moment. Reading them earlier would go stale whenever text wraps differently.
 */
export class Reorder extends Component<Props> {
  private list = createRef<HTMLUListElement>();

  private places(): Map<string, Place> {
    const places = new Map<string, Place>();
    for (const node of Array.from(this.list.current?.children ?? []))
      if (node instanceof HTMLElement && node.dataset.flip) places.set(node.dataset.flip, { node, top: node.offsetTop + dropped(node), left: node.offsetLeft, width: node.offsetWidth });
    return places;
  }

  getSnapshotBeforeUpdate(before: Props) {
    return before.order === this.props.order || matchMedia("(prefers-reduced-motion: reduce)").matches ? null : this.places();
  }

  componentDidUpdate(_props: Props, _state: unknown, before: Map<string, Place> | null) {
    if (!before) return;
    const after = this.places();
    for (const [id, { node, top, left }] of after) {
      const old = before.get(id);
      if (!old) node.animate([{ opacity: 0, transform: "translateY(10px)" }, {}], { duration: 260, easing: EASE });
      else if (old.top !== top || old.left !== left) node.animate([{ transform: `translate(${old.left - left}px, ${old.top - top}px)` }, { transform: "none" }], { duration: 260, easing: EASE });
    }
    for (const [id, old] of before) if (!after.has(id)) this.fadeOut(old);
  }

  /** React has already removed the item, so a copy that nobody can reach fades in its place. */
  private fadeOut({ node, top, left, width }: Place) {
    const ghost = node.cloneNode(true) as HTMLElement;
    ghost.removeAttribute("data-flip");
    for (const element of [ghost, ...Array.from(ghost.querySelectorAll("[id]"))]) element.removeAttribute("id");
    ghost.inert = true;
    ghost.setAttribute("aria-hidden", "true");
    Object.assign(ghost.style, { position: "absolute", top: `${top}px`, left: `${left}px`, width: `${width}px`, margin: "0", pointerEvents: "none" });
    this.list.current?.append(ghost);
    const remove = () => ghost.remove();
    ghost.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(0.98)" }], { duration: 160, easing: "ease-out" }).finished.then(remove, remove);
  }

  render() {
    return (
      <ul ref={this.list} className={`relative ${this.props.className ?? ""}`}>
        {this.props.children}
      </ul>
    );
  }
}
