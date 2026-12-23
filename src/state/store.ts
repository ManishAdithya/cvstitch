import { useSyncExternalStore } from "react";
import { applyAction } from "@/domain/actions";
import type { Action } from "@/domain/actions";
import { NO_HISTORY, record, redo, undo } from "@/domain/history";
import { EMPTY_STATE } from "@/domain/types";
import type { AppState, Id } from "@/domain/types";
import { noteExisting, noteSave } from "./safety";
import { openDatabase, readAll, writeChanges } from "@/storage/database";

export type SaveStatus =
  | "loading"
  | "saved"
  | "saving"
  /** The browser would not store the change. Work continues in memory. */
  | "failed"
  /** Storage could not be opened at all, so nothing is saved in this session. */
  | "unavailable";

/** Groups keystrokes into one write. Every other change is written at once. */
const SAVE_DELAY = 250;
const TYPING = new Set<Action["type"]>(["item/update", "version/override", "version/renameSection", "version/setGap", "version/setJob"]);
/** Offers an undo right where the change happened, for changes that take something away. */
const NOTED = new Set<Action["type"]>(["item/delete", "version/delete", "version/removeReference", "state/replace"]);
const CLEARED = "cvstitch-examples-cleared";
const isTyping = (action: Action) => TYPING.has(action.type);

export interface Note {
  text: string;
  button: "Undo" | "Redo";
}
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Holds the data in memory and mirrors it to IndexedDB.
 * Components read slices with `useApp`, so a keystroke only re-renders what it changed.
 */
class AppStore {
  state: AppState = EMPTY_STATE;
  status: SaveStatus = "loading";
  history = NO_HISTORY;
  note?: Note;
  /** True until the current click or key press has been handled. */
  private together = false;
  private saved: AppState = EMPTY_STATE;
  private db?: IDBDatabase;
  private timer?: ReturnType<typeof setTimeout>;
  private writing = false;
  private channel?: BroadcastChannel;
  private listeners = new Set<() => void>();
  private started = false;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private emit() {
    this.listeners.forEach((listener) => listener());
  }

  private setStatus(status: SaveStatus) {
    if (this.status === status) return;
    this.status = status;
    this.emit();
  }

  async start() {
    if (this.started) return;
    this.started = true;
    window.addEventListener("pagehide", () => void this.save());
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") void this.save();
    });
    window.addEventListener("beforeunload", (event) => {
      void this.save();
      if ((this.status === "failed" || this.status === "unavailable") && this.state !== this.saved) event.preventDefault();
    });
    try {
      this.db = await openDatabase();
      this.state = this.saved = await readAll(this.db);
      this.status = "saved";
      noteExisting(this.state);
    } catch {
      // Never write after a failed read: existing data we could not see might be overwritten.
      this.db = undefined;
      this.status = "unavailable";
    }
    await this.clearExamples();
    this.emit();
    if (this.db && "BroadcastChannel" in window) {
      this.channel = new BroadcastChannel("cvstitch");
      this.channel.onmessage = () => void this.reload();
    }
  }

  /** Earlier versions could load a made-up person. This takes them out, once, and offers an undo. */
  private async clearExamples() {
    if (!this.db) return;
    try {
      if (localStorage.getItem(CLEARED)) return;
      if (Object.keys(this.state.items).length) {
        const { withoutExamples } = await import("@/domain/example");
        this.dispatch({ type: "state/replace", state: withoutExamples(this.state), did: "removed the examples" });
      }
      localStorage.setItem(CLEARED, "yes");
    } catch {
      // Without a way to remember it, an undo would not last. Everything stays as it is.
    }
  }

  dispatch = (action: Action) => {
    const next = applyAction(this.state, action);
    if (next === this.state) return;
    // Loading the example into an empty browser is a start, not a loss.
    const noted = NOTED.has(action.type) && (action.type !== "state/replace" || Object.keys(this.state.items).length > 0);
    this.history = record(this.history, this.state, action, Date.now(), this.together);
    this.note = noted ? { text: capital(this.history.past.at(-1)?.label ?? ""), button: "Undo" } : undefined;
    if (!this.together) {
      this.together = true;
      queueMicrotask(() => (this.together = false));
    }
    // Waiting would leave a moment in which closing the tab relies on the browser's closing events.
    this.change(next, isTyping(action));
  };

  private change(next: AppState, wait = false) {
    this.state = next;
    if (this.db) {
      if (this.status === "saved") this.status = "saving";
      clearTimeout(this.timer);
      if (wait) this.timer = setTimeout(() => void this.save(), SAVE_DELAY);
      else void this.save();
    }
    this.emit();
  }

  private travel(result: ReturnType<typeof redo>, button: Note["button"]) {
    if (!result) return;
    this.history = result.history;
    this.note = { text: `${button === "Redo" ? "Undone" : "Redone"}: ${result.label}`, button };
    this.change(result.state);
  }
  undo = () => this.travel(undo(this.history, this.state), "Redo");
  redo = () => this.travel(redo(this.history), "Undo");

  /** Forgets a new item that was left empty, as if it had never been added. False if anything happened since. */
  takeBack = (id: Id): boolean => {
    const last = this.history.past.at(-1);
    if (last?.added !== id) return false;
    this.history = { past: this.history.past.slice(0, -1), future: [] };
    this.change(last.before);
    return true;
  };

  clearNote = () => {
    if (!this.note) return;
    this.note = undefined;
    this.emit();
  };

  /** Reaches `store.put` without awaiting first, so it still runs while the page is closing. */
  save = async () => {
    clearTimeout(this.timer);
    if (!this.db || this.writing || this.state === this.saved) return;
    const target = this.state;
    this.writing = true;
    try {
      await writeChanges(this.db, this.saved, target);
      this.saved = target;
      noteSave(target);
      this.setStatus(this.state === target ? "saved" : "saving");
      this.channel?.postMessage("saved");
    } catch {
      this.setStatus("failed");
    } finally {
      this.writing = false;
    }
    if (this.status !== "failed" && this.state !== this.saved) this.timer = setTimeout(() => void this.save(), SAVE_DELAY);
  };

  /** Another tab saved. Write our own pending records first, then pick up theirs. */
  private async reload() {
    if (!this.db || this.status === "failed") return;
    await this.save();
    if (this.writing || this.state !== this.saved) return;
    const before = this.state;
    const latest = await readAll(this.db).catch(() => undefined);
    if (!latest || this.state !== before) return;
    // Going back to an older state would also remove what the other tab has just done.
    this.history = NO_HISTORY;
    this.note = undefined;
    this.state = this.saved = latest;
    this.emit();
  }
}

export const store = new AppStore();
export const dispatch = store.dispatch;

/** The selector must return an existing object or a primitive, not build a new one. */
export function useApp<T>(selector: (state: AppState) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.state),
    () => selector(EMPTY_STATE),
  );
}

/** What undo and redo would do now, or an empty string. */
export const useHistory = () => ({
  undo: useSyncExternalStore(store.subscribe, () => store.history.past.at(-1)?.label ?? "", () => ""),
  redo: useSyncExternalStore(store.subscribe, () => store.history.future.at(-1)?.step.label ?? "", () => ""),
});
export const useNote = () => useSyncExternalStore(store.subscribe, () => store.note, () => undefined);

export function useSaveStatus(): SaveStatus {
  return useSyncExternalStore(
    store.subscribe,
    () => store.status,
    () => "loading",
  );
}
