import { useSyncExternalStore } from "react";
import { applyAction } from "@/domain/actions";
import type { Action } from "@/domain/actions";
import { EMPTY_STATE } from "@/domain/types";
import type { AppState } from "@/domain/types";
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
const TYPING = new Set<Action["type"]>(["item/update", "version/override", "version/renameSection", "version/setGap"]);
const isTyping = (action: Action) => TYPING.has(action.type);

/**
 * Holds the data in memory and mirrors it to IndexedDB.
 * Components read slices with `useApp`, so a keystroke only re-renders what it changed.
 */
class AppStore {
  state: AppState = EMPTY_STATE;
  status: SaveStatus = "loading";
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
    this.emit();
    if (this.db && "BroadcastChannel" in window) {
      this.channel = new BroadcastChannel("cvstitch");
      this.channel.onmessage = () => void this.reload();
    }
  }

  dispatch = (action: Action) => {
    const next = applyAction(this.state, action);
    if (next === this.state) return;
    this.state = next;
    if (this.db) {
      if (this.status === "saved") this.status = "saving";
      clearTimeout(this.timer);
      // Waiting would leave a moment in which closing the tab relies on the browser's closing events.
      if (isTyping(action)) this.timer = setTimeout(() => void this.save(), SAVE_DELAY);
      else void this.save();
    }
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

export function useSaveStatus(): SaveStatus {
  return useSyncExternalStore(
    store.subscribe,
    () => store.status,
    () => "loading",
  );
}
