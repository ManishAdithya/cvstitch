import type { Action } from "./actions";
import { itemTitle } from "./queries";
import { libraryTitle } from "./sections";
import type { AppState, Id } from "./types";

export interface Step {
  /** The data before the change. Unchanged records are shared, so a step costs very little memory. */
  before: AppState;
  label: string;
  /** Quick changes with the same key are one step, so undo removes a phrase and not a letter. */
  key: string;
  /** When it began and when it last grew. */
  began: number;
  at: number;
  /** The item this step created, if any. */
  added?: Id;
}
export interface History {
  past: Step[];
  future: { after: AppState; step: Step }[];
}
export const NO_HISTORY: History = { past: [], future: [] };

const LIMIT = 100;
const SAME_TYPING = 1000;
/** Someone who types without a pause still gets steps of a sensible size. */
const LONGEST = 5000;

const short = (text: string) => (text.length > 40 ? `${text.slice(0, 39).trimEnd()}…` : text);

/** Says what a change did, for the undo button and for screen readers. */
export function describeAction(state: AppState, action: Action): string {
  const item = (id: Id) => {
    const found = state.items[id];
    return found ? `“${short(itemTitle(found))}”` : "an item";
  };
  const resume = (id: Id) => state.versions[id]?.name || "a resume";
  switch (action.type) {
    case "item/add":
      return action.item.kind === "bullet" ? "added a bullet" : "added an item";
    case "item/update":
      return state.items[action.id]?.kind === "profile" ? "edited your details" : `edited ${item(action.id)}`;
    case "item/delete":
      return `deleted ${item(action.id)}`;
    case "item/restore":
      return `restored ${item(action.id)}`;
    case "version/create":
      return `created ${action.name}`;
    case "version/rename":
      return `renamed ${resume(action.id)}`;
    case "version/duplicate":
      return `duplicated ${resume(action.id)}`;
    case "version/delete":
      return `deleted ${resume(action.id)}`;
    case "version/toggleSummary":
      return `${action.on ? "showed" : "hid"} the profile text`;
    case "version/toggleItem":
      return `${action.on ? "added" : "removed"} ${item(action.itemId)}`;
    case "version/toggleBullet":
      return `${action.on ? "added" : "removed"} ${item(action.bulletId)}`;
    case "version/include":
      return `added ${item(action.itemId)}`;
    case "version/removeReference":
      return `removed ${item(action.itemId)}`;
    case "version/moveSection":
    case "version/placeSection":
      return `moved ${libraryTitle(state.items, action.section)}`;
    case "version/renameSection":
      return `renamed the ${libraryTitle(state.items, action.section)} heading`;
    case "version/setGap":
      return "changed the space between sections";
    case "version/setJob":
      return "changed the job post";
    case "version/moveItem":
    case "version/placeItem":
      return `moved ${item(action.itemId)}`;
    case "version/moveBullet":
    case "version/placeBullet":
      return `moved ${item(action.bulletId)}`;
    case "version/override":
      return `reworded ${item(action.bulletId)}`;
    case "version/resetOverride":
      return `reset ${item(action.bulletId)}`;
    case "state/replace":
      return action.did ?? "replaced everything";
    case "library/sections":
      return action.did;
    case "state/add":
      return "imported data";
  }
}

export function keyOf(action: Action): string {
  switch (action.type) {
    case "item/update":
      return `${action.type}:${action.id}:${Object.keys(action.patch).join()}`;
    case "version/override":
      return `${action.type}:${action.id}:${action.bulletId}`;
    case "version/renameSection":
      return `${action.type}:${action.id}:${action.section}`;
    case "version/setGap":
    case "version/setJob":
      return `${action.type}:${action.id}`;
    case "library/sections":
      return action.did.startsWith("renamed") ? action.type : "";
    default:
      return "";
  }
}

/** `together` marks a change made by the same click as the one before it. */
export function record(history: History, before: AppState, action: Action, now: number, together: boolean): History {
  const last = history.past.at(-1);
  const key = keyOf(action);
  if (last && (together || (key && key === last.key && now - last.at < SAME_TYPING && now - last.began < LONGEST))) return { past: [...history.past.slice(0, -1), { ...last, at: now }], future: [] };
  const step: Step = { before, label: describeAction(before, action), key, began: now, at: now, added: action.type === "item/add" ? action.item.id : undefined };
  return { past: [...history.past, step].slice(-LIMIT), future: [] };
}

export function undo(history: History, state: AppState): { state: AppState; history: History; label: string } | undefined {
  const step = history.past.at(-1);
  if (!step) return undefined;
  return { state: step.before, label: step.label, history: { past: history.past.slice(0, -1), future: [...history.future, { after: state, step }] } };
}

export function redo(history: History): { state: AppState; history: History; label: string } | undefined {
  const next = history.future.at(-1);
  if (!next) return undefined;
  // Without a key, so typing after a redo starts a step of its own.
  return { state: next.after, label: next.step.label, history: { past: [...history.past, { ...next.step, key: "" }], future: history.future.slice(0, -1) } };
}
