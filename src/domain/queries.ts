import { LIST_KINDS, PROFILE_ID } from "./types";
import type { AppState, Bullet, Id, LibraryItem, ListItem, ListKind, Profile, Version } from "./types";

/** Caches a derived value for as long as its (immutable) source object is alive. */
function cached<S extends object, R>(compute: (source: S) => R): (source: S) => R {
  const cache = new WeakMap<S, R>();
  return (source) => {
    let result = cache.get(source);
    if (result === undefined) {
      result = compute(source);
      cache.set(source, result);
    }
    return result;
  };
}

const NO_BULLETS: Bullet[] = [];

const index = cached((items: AppState["items"]) => {
  const lists: Record<ListKind, ListItem[]> = { experience: [], project: [], skill: [], education: [], certification: [] };
  const bullets = new Map<Id, Bullet[]>();
  const ordered = Object.values(items).sort((a, b) => a.createdAt - b.createdAt);
  for (const item of ordered) {
    if (item.deletedAt || item.kind === "profile") continue;
    if (item.kind === "bullet") {
      const siblings = bullets.get(item.parentId);
      if (siblings) siblings.push(item);
      else bullets.set(item.parentId, [item]);
    } else lists[item.kind].push(item);
  }
  return { lists, bullets };
});

export const liveItems = (items: AppState["items"], kind: ListKind) => index(items).lists[kind];
export const liveBullets = (items: AppState["items"], parentId: Id) => index(items).bullets.get(parentId) ?? NO_BULLETS;
export const bulletCount = (items: AppState["items"]) => {
  let total = 0;
  for (const list of index(items).bullets.values()) total += list.length;
  return total;
};

export const getProfile = (items: AppState["items"]): Profile | undefined => {
  const item = items[PROFILE_ID];
  return item?.kind === "profile" ? item : undefined;
};

export const sortedVersions = cached((versions: AppState["versions"]) => Object.values(versions).sort((a, b) => a.createdAt - b.createdAt));

const usage = cached((versions: AppState["versions"]) => {
  const map = new Map<Id, Version[]>();
  const add = (id: Id, version: Version) => {
    const list = map.get(id);
    if (list) list.push(version);
    else map.set(id, [version]);
  };
  for (const version of sortedVersions(versions)) {
    for (const kind of LIST_KINDS) {
      for (const id of version.lists[kind]) {
        add(id, version);
        for (const bulletId of version.bullets[id] ?? []) add(bulletId, version);
      }
    }
  }
  return map;
});

const NO_VERSIONS: Version[] = [];
/** Versions that currently show this item. */
export const usedIn = (versions: AppState["versions"], id: Id) => usage(versions).get(id) ?? NO_VERSIONS;

/** A short, readable name for any item, used in lists, dialogs and labels. */
export function itemTitle(item: LibraryItem): string {
  switch (item.kind) {
    case "profile":
      return item.name || "Your profile";
    case "experience":
      return item.organisation || item.role || "Untitled experience";
    case "project":
      return item.name || "Untitled project";
    case "skill":
      return item.name || "Untitled skill";
    case "education":
      return item.qualification || item.institution || "Untitled education";
    case "certification":
      return item.name || "Untitled certification";
    case "bullet":
      return item.text || "Empty bullet";
  }
}

/** Bullets chosen on a resume, not counting switched-off items. */
export const chosenBullets = (version: Version) => LIST_KINDS.flatMap((kind) => version.lists[kind]).reduce((sum, id) => sum + (version.bullets[id]?.length ?? 0), 0);

export const joinText = (parts: string[], separator: string) => parts.filter((p) => p.trim()).join(separator);
export const dateRange = (item: { start: string; end: string }) => joinText([item.start, item.end], " – ");

export function itemDetail(item: LibraryItem): string {
  switch (item.kind) {
    case "experience":
      return joinText([item.organisation ? item.role : "", dateRange(item)], ", ");
    case "project":
      return item.tech;
    case "skill":
      return item.group;
    case "education":
      return joinText([item.qualification ? item.institution : "", dateRange(item)], ", ");
    case "certification":
      return joinText([item.issuer, item.year], ", ");
    default:
      return "";
  }
}

/** True when nothing has been typed, so an abandoned new item can be discarded. */
export function isBlank(item: LibraryItem): boolean {
  const ignored = new Set(["id", "kind", "createdAt", "deletedAt", "parentId", "group"]);
  return Object.entries(item).every(([key, value]) => ignored.has(key) || (Array.isArray(value) ? value.length === 0 : !String(value).trim()));
}
