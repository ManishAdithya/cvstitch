"use client";

import { useEffect } from "react";
import { store, useHistory, useNote } from "@/state/store";
import { announce } from "./focus";
import { RedoArrow, UndoArrow } from "./icons";

const SHOWN_FOR = 8000;

/**
 * Ctrl+Z, and Ctrl+Y or Ctrl+Shift+Z. This also covers text that is saved while it is typed, because
 * the browser's own undo goes back one letter at a time there. Fields marked data-own-undo hold text
 * that is not saved yet, so they keep the browser's.
 */
export function useUndoKeys(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const press = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const back = key === "z" && !event.shiftKey;
      if (!back && !(key === "z" && event.shiftKey) && !(key === "y" && event.ctrlKey)) return;
      if ((event.target as Element).closest?.("[data-own-undo]") || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      if (back) store.undo();
      else store.redo();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [on]);
}

/** Stay focusable when there is nothing to undo, so keyboard users never lose their place. */
export function UndoButtons() {
  const { undo, redo } = useHistory();
  return (
    <span className="flex flex-none" role="group" aria-label="History">
      {(
        [
          ["Undo", undo, store.undo, UndoArrow],
          ["Redo", redo, store.redo, RedoArrow],
        ] as const
      ).map(([name, label, run, Arrow]) => (
        <button
          key={name}
          type="button"
          aria-label={name}
          title={label ? `${name}: ${label}` : `Nothing to ${name.toLowerCase()}`}
          aria-disabled={!label}
          className={`grid size-11 place-items-center rounded-[4px] transition-colors ${label ? "hover:bg-current/12" : "cursor-default opacity-35"}`}
          onClick={run}
        >
          <Arrow />
        </button>
      ))}
    </span>
  );
}

/** Appears after something was removed or undone, with a way back. The same step stays available in the buttons above. */
export function UndoNote() {
  const note = useNote();
  useEffect(() => {
    if (!note) return;
    announce(note.text);
    const timer = setTimeout(store.clearNote, SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [note]);
  if (!note) return null;
  return (
    <div data-testid="undo-note" className="appear on-dark fixed bottom-5 left-5 z-40 flex max-w-[calc(100vw-40px)] items-center gap-5 rounded-[5px] border border-mist/60 bg-deep py-1 pl-4 pr-3 text-[15px] shadow-[0_8px_0_rgb(0_0_0/0.3)] max-desk:group-has-data-editor/app:bottom-32">
      <span className="min-w-0 [overflow-wrap:anywhere]">{note.text}</span>
      <button type="button" className="link min-h-11 flex-none font-bold" onClick={note.button === "Undo" ? store.undo : store.redo}>
        {note.button}
      </button>
    </div>
  );
}
