import { useSyncExternalStore } from "react";
import { ASK_AGAIN, browserKind, chooseNotice, NEW_MEMO, QUIET } from "@/domain/safety";
import type { Notice, SafetyMemo } from "@/domain/safety";
import type { AppState } from "@/domain/types";

const KEY = "cvstitch-safety";
let memo: SafetyMemo | undefined;
let notice: Notice | undefined;
let inAppSeen = false;
const listeners = new Set<() => void>();

function read(): SafetyMemo {
  try {
    memo = { ...NEW_MEMO, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<SafetyMemo>) };
  } catch {
    // Storage can be blocked. The reminder then works until the tab is closed.
    memo ??= NEW_MEMO;
  }
  return memo;
}

function write(patch: Partial<SafetyMemo>) {
  memo = { ...read(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(memo));
  } catch {
    /* Kept in memory above. */
  }
}

function show(next: Notice | undefined) {
  if (next === notice) return;
  notice = next;
  listeners.forEach((listener) => listener());
}

const hasResumes = (state: AppState) => Object.keys(state.versions).length > 0;

/** Browsers may delete saved data when a device runs low on space, unless they agree not to. They can refuse. */
async function askToKeep() {
  const { askedAt } = read();
  if (Date.now() - askedAt < ASK_AGAIN || !navigator.storage?.persist) return;
  write({ askedAt: Date.now() });
  try {
    if (!(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    /* Nothing is lost: the data is stored either way. */
  }
}

/** Runs after every successful save. Asking only once there is a resume means visitors who just look are not asked. */
export function noteSave(state: AppState) {
  if (!hasResumes(state)) return;
  const { changes, since } = read();
  write({ changes: changes + 1, since: since || Date.now() });
  void askToKeep();
}

/** People who made resumes before this existed have never been reminded, so their count starts now. */
export function noteExisting(state: AppState) {
  try {
    if (localStorage.getItem(KEY) === null) noteSave(state);
  } catch {
    /* Without this storage nothing can be remembered between visits. */
  }
}

export function noteBackup() {
  write({ changes: 0, since: 0, quietUntil: 0, safariSeen: true });
  if (notice !== "in-app") show(undefined);
}

/** Called when a page opens and after printing, never while someone is typing, so the page does not jump. */
export const refreshNotice = (state: AppState, landing: boolean) =>
  show(chooseNotice({ memo: read(), browser: browserKind(navigator.userAgent), landing, hasResumes: hasResumes(state), inAppSeen, now: Date.now() }));

export function dismissNotice() {
  if (notice === "in-app") inAppSeen = true;
  if (notice === "backup") write({ quietUntil: Date.now() + QUIET });
  if (notice === "safari") write({ safariSeen: true });
  show(undefined);
}

export const useNotice = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => notice,
    () => undefined,
  );
