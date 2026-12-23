import { newId, newVersion, stamp } from "./factory";
import { liveBullets, liveItems } from "./queries";
import { allSections, chosenIds, hasBullets, idsOf, kindOf, kindsIn, listSections, sectionOrder } from "./sections";
import { GAP, SETTINGS_ID } from "./types";
import type { AppState, Id, LibraryItem, ListKind, SectionKind, SectionSetting, Version } from "./types";

export type Direction = "up" | "down";

/**
 * Every change to user data is one of these. They are plain values applied by a pure
 * function, which is also what makes undo and redo simple.
 */
export type Action =
  | { type: "item/add"; item: LibraryItem }
  | { type: "item/update"; id: Id; patch: Record<string, unknown> }
  | { type: "item/delete"; id: Id }
  | { type: "item/restore"; id: Id }
  | { type: "version/create"; id: Id; name: string; role: string; include: "everything" | "nothing" }
  | { type: "version/rename"; id: Id; name: string; role: string }
  | { type: "version/duplicate"; id: Id; newId: Id; name: string }
  | { type: "version/delete"; id: Id }
  | { type: "version/toggleSummary"; id: Id; on: boolean }
  | { type: "version/toggleItem"; id: Id; itemId: Id; on: boolean }
  | { type: "version/toggleBullet"; id: Id; bulletId: Id; on: boolean }
  /** Adds one item or bullet. A bullet brings its job or project along, but not that job's other bullets. */
  | { type: "version/include"; id: Id; itemId: Id }
  | { type: "version/removeReference"; id: Id; itemId: Id }
  | { type: "version/moveSection"; id: Id; section: SectionKind; direction: Direction }
  /** Drag and drop: puts a section in front of another one, or last. */
  | { type: "version/placeSection"; id: Id; section: SectionKind; before?: SectionKind }
  /** An empty title goes back to the usual heading. */
  | { type: "version/renameSection"; id: Id; section: SectionKind; title: string }
  | { type: "version/setGap"; id: Id; gap: number }
  | { type: "version/setJob"; id: Id; text: string }
  | { type: "version/placeItem"; id: Id; itemId: Id; before?: Id }
  | { type: "version/placeBullet"; id: Id; parentId: Id; bulletId: Id; before?: Id }
  | { type: "version/moveItem"; id: Id; itemId: Id; direction: Direction }
  | { type: "version/moveBullet"; id: Id; parentId: Id; bulletId: Id; direction: Direction }
  | { type: "version/override"; id: Id; bulletId: Id; text: string }
  | { type: "version/resetOverride"; id: Id; bulletId: Id }
  /** Adds, renames, reorders or removes library sections. `did` says which, for the undo button. */
  | { type: "library/sections"; sections: SectionSetting[]; did: string }
  | { type: "state/replace"; state: AppState; did?: string }
  | { type: "state/add"; state: AppState };

export function move<T>(list: T[], value: T, direction: Direction): T[] {
  const from = list.indexOf(value);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= list.length) return list;
  const next = [...list];
  next.splice(from, 1);
  next.splice(to, 0, value);
  return next;
}

/** Puts a value in front of another one, or last. */
export function place<T>(list: T[], value: T, before?: T): T[] {
  if (value === before || !list.includes(value)) return list;
  const next = list.filter((other) => other !== value);
  const at = before === undefined ? next.length : next.indexOf(before);
  if (at < 0) return list;
  next.splice(at, 0, value);
  return next.every((other, i) => other === list[i]) ? list : next;
}

function without<V>(record: Record<Id, V>, ids: Iterable<Id>): Record<Id, V> {
  const next = { ...record };
  for (const id of ids) delete next[id];
  return next;
}

function editVersion(state: AppState, id: Id, edit: (version: Version) => Version): AppState {
  const version = state.versions[id];
  if (!version) return state;
  const next = edit(version);
  if (next === version) return state;
  return { ...state, versions: { ...state.versions, [id]: { ...next, updatedAt: stamp() } } };
}

const setList = (version: Version, kind: ListKind, ids: Id[]): Version =>
  ids === version.lists[kind] ? version : { ...version, lists: { ...version.lists, [kind]: ids } };

/** Sections removed from the library keep a place at the end, for when they come back. */
const withHidden = (version: Version, shown: SectionKind[]) => [...shown, ...version.sectionOrder.filter((kind) => !shown.includes(kind))];

/** Every ID a version remembers, including bullets of items that are switched off. */
function referencedIds(state: AppState): Set<Id> {
  const ids = new Set<Id>();
  for (const version of Object.values(state.versions)) {
    for (const id of chosenIds(version)) ids.add(id);
    for (const [parentId, bulletIds] of Object.entries(version.bullets)) {
      if (bulletIds.length) ids.add(parentId);
      bulletIds.forEach((id) => ids.add(id));
    }
  }
  return ids;
}

/** Drops deleted items once no version refers to them any more. */
function prune(state: AppState): AppState {
  const deleted = Object.values(state.items).filter((item) => item.deletedAt);
  if (!deleted.length) return state;
  const used = referencedIds(state);
  const gone = deleted.filter((item) => !used.has(item.id)).map((item) => item.id);
  return gone.length ? { ...state, items: without(state.items, gone) } : state;
}

function deleteItem(state: AppState, id: Id): AppState {
  const item = state.items[id];
  if (!item || item.deletedAt || item.kind === "profile" || item.kind === "settings") return state;
  const deletedAt = stamp();
  const items = { ...state.items, [id]: { ...item, deletedAt } };
  for (const bullet of liveBullets(state.items, id)) items[bullet.id] = { ...bullet, deletedAt };
  return prune({ ...state, items });
}

function restoreItem(state: AppState, id: Id): AppState {
  const item = state.items[id];
  if (!item?.deletedAt) return state;
  const items = { ...state.items };
  const revive = (target: LibraryItem) => {
    const { deletedAt: _deletedAt, ...rest } = target;
    items[target.id] = rest as LibraryItem;
  };
  revive(item);
  if (item.kind === "bullet") {
    const parent = items[item.parentId];
    if (parent?.deletedAt) revive(parent);
  } else {
    // Bring back only the bullets that were deleted together with this item.
    for (const other of Object.values(state.items)) {
      if (other.kind === "bullet" && other.parentId === id && other.deletedAt === item.deletedAt) revive(other);
    }
  }
  return { ...state, items };
}

function createVersion(state: AppState, action: Extract<Action, { type: "version/create" }>): AppState {
  const version = { ...newVersion(action.name, action.role), id: action.id, sectionOrder: allSections(state.items).map((section) => section.kind) };
  if (action.include === "everything") {
    for (const kind of listSections(state.items)) {
      const live = liveItems(state.items, kind);
      version.lists[kind] = live.map((item) => item.id);
      for (const item of live) if (hasBullets(item)) version.bullets[item.id] = liveBullets(state.items, item.id).map((bullet) => bullet.id);
    }
  }
  return { ...state, versions: { ...state.versions, [version.id]: version } };
}

function toggleItem(state: AppState, versionId: Id, itemId: Id, on: boolean): AppState {
  const item = state.items[itemId];
  const kind = item && kindOf(item);
  if (!item || !kind) return state;
  return editVersion(state, versionId, (version) => {
    const list = idsOf(version, kind);
    if (on === list.includes(itemId)) return version;
    if (!on) return setList(version, kind, list.filter((id) => id !== itemId));
    const next = setList(version, kind, [...list, itemId]);
    // The first time an item is switched on it brings its bullets. After that, the version's own choice is kept.
    if (!hasBullets(item) || version.bullets[itemId]) return next;
    return { ...next, bullets: { ...version.bullets, [itemId]: liveBullets(state.items, itemId).map((b) => b.id) } };
  });
}

function toggleBullet(state: AppState, versionId: Id, bulletId: Id, on: boolean): AppState {
  const bullet = state.items[bulletId];
  if (bullet?.kind !== "bullet") return state;
  return editVersion(state, versionId, (version) => {
    const list = version.bullets[bullet.parentId] ?? [];
    if (on === list.includes(bulletId)) return version;
    const next = on ? [...list, bulletId] : list.filter((id) => id !== bulletId);
    return { ...version, bullets: { ...version.bullets, [bullet.parentId]: next } };
  });
}

function include(state: AppState, versionId: Id, itemId: Id): AppState {
  const item = state.items[itemId];
  if (!item || item.deletedAt) return state;
  if (item.kind !== "bullet") return toggleItem(state, versionId, itemId, true);
  const parent = state.items[item.parentId];
  const kind = parent && kindOf(parent);
  if (!parent || parent.deletedAt || !kind) return state;
  const next = toggleBullet(state, versionId, itemId, true);
  return editVersion(next, versionId, (version) => (idsOf(version, kind).includes(parent.id) ? version : setList(version, kind, [...idsOf(version, kind), parent.id])));
}

function removeReference(state: AppState, versionId: Id, itemId: Id): AppState {
  return prune(
    editVersion(state, versionId, (version) => {
      const lists = { ...version.lists };
      for (const kind of kindsIn(version)) lists[kind] = idsOf(version, kind).filter((id) => id !== itemId);
      const bullets: Record<Id, Id[]> = {};
      for (const [parentId, ids] of Object.entries(version.bullets)) {
        if (parentId !== itemId) bullets[parentId] = ids.filter((id) => id !== itemId);
      }
      return { ...version, lists, bullets, overrides: without(version.overrides, [itemId, ...(version.bullets[itemId] ?? [])]) };
    }),
  );
}

function override(state: AppState, versionId: Id, bulletId: Id, text: string | undefined): AppState {
  const bullet = state.items[bulletId];
  return editVersion(state, versionId, (version) => {
    // Typing the library wording back in is the same as resetting, so the bullet follows the library again.
    if (text === undefined || (bullet?.kind === "bullet" && bullet.text === text)) {
      return bulletId in version.overrides ? { ...version, overrides: without(version.overrides, [bulletId]) } : version;
    }
    return { ...version, overrides: { ...version.overrides, [bulletId]: text } };
  });
}

/** Adds imported data next to the existing data under fresh IDs, so nothing can be overwritten. */
function addState(state: AppState, incoming: AppState): AppState {
  const ids = new Map<Id, Id>();
  const mapped = (id: Id) => {
    let next = ids.get(id);
    if (!next) ids.set(id, (next = newId()));
    return next;
  };
  const items = { ...state.items };
  for (const item of Object.values(incoming.items).sort((a, b) => a.createdAt - b.createdAt)) {
    if (item.kind === "profile") {
      if (!items[item.id]) items[item.id] = item;
      continue;
    }
    if (item.kind === "settings") {
      const mine = allSections(state.items);
      const added = item.sections.filter((section) => !mine.some((other) => other.kind === section.kind));
      if (added.length || !items[item.id]) items[item.id] = { ...item, sections: items[item.id] ? [...mine, ...added] : item.sections };
      continue;
    }
    const copy = { ...item, id: mapped(item.id), createdAt: stamp() };
    if (copy.kind === "bullet") copy.parentId = mapped(copy.parentId);
    items[copy.id] = copy;
  }
  const versions = { ...state.versions };
  for (const version of Object.values(incoming.versions).sort((a, b) => a.createdAt - b.createdAt)) {
    const lists = { ...version.lists };
    for (const kind of kindsIn(version)) lists[kind] = idsOf(version, kind).map(mapped);
    const id = newId();
    versions[id] = {
      ...version,
      id,
      createdAt: stamp(),
      lists,
      bullets: Object.fromEntries(Object.entries(version.bullets).map(([parent, list]) => [mapped(parent), list.map(mapped)])),
      overrides: Object.fromEntries(Object.entries(version.overrides).map(([bullet, text]) => [mapped(bullet), text])),
    };
  }
  return { items, versions };
}

export function applyAction(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "item/add":
      return { ...state, items: { ...state.items, [action.item.id]: action.item } };
    case "item/update": {
      const item = state.items[action.id];
      if (!item) return state;
      const next = { ...item, ...action.patch, id: item.id, kind: item.kind } as LibraryItem;
      return { ...state, items: { ...state.items, [item.id]: next } };
    }
    case "item/delete":
      return deleteItem(state, action.id);
    case "item/restore":
      return restoreItem(state, action.id);
    case "version/create":
      return createVersion(state, action);
    case "version/rename":
      return editVersion(state, action.id, (version) => ({ ...version, name: action.name, role: action.role }));
    case "version/duplicate": {
      const source = state.versions[action.id];
      if (!source) return state;
      const now = stamp();
      const copy: Version = { ...structuredClone(source), id: action.newId, name: action.name, createdAt: now, updatedAt: now };
      return { ...state, versions: { ...state.versions, [copy.id]: copy } };
    }
    case "version/delete":
      return prune({ ...state, versions: without(state.versions, [action.id]) });
    case "version/toggleSummary":
      return editVersion(state, action.id, (version) => ({ ...version, showSummary: action.on }));
    case "version/toggleItem":
      return toggleItem(state, action.id, action.itemId, action.on);
    case "version/toggleBullet":
      return toggleBullet(state, action.id, action.bulletId, action.on);
    case "version/include":
      return include(state, action.id, action.itemId);
    case "version/removeReference":
      return removeReference(state, action.id, action.itemId);
    case "version/moveSection":
      return editVersion(state, action.id, (version) => {
        const shown = sectionOrder(state.items, version);
        const next = move(shown, action.section, action.direction);
        return next === shown ? version : { ...version, sectionOrder: withHidden(version, next) };
      });
    case "version/placeSection":
      return editVersion(state, action.id, (version) => {
        const shown = sectionOrder(state.items, version);
        const next = place(shown, action.section, action.before);
        return next === shown ? version : { ...version, sectionOrder: withHidden(version, next) };
      });
    case "version/renameSection":
      return editVersion(state, action.id, (version) => {
        const { [action.section]: _old, ...titles } = version.titles ?? {};
        return { ...version, titles: action.title.trim() ? { ...titles, [action.section]: action.title } : titles };
      });
    case "version/setGap":
      return editVersion(state, action.id, (version) => ({ ...version, gap: Math.min(GAP.max, Math.max(GAP.min, action.gap)) }));
    case "version/setJob":
      return editVersion(state, action.id, (version) => ({ ...version, job: action.text }));
    case "version/placeItem":
      return editVersion(state, action.id, (version) => {
        const kind = kindsIn(version).find((k) => idsOf(version, k).includes(action.itemId));
        return kind ? setList(version, kind, place(idsOf(version, kind), action.itemId, action.before)) : version;
      });
    case "version/placeBullet":
      return editVersion(state, action.id, (version) => {
        const list = version.bullets[action.parentId] ?? [];
        const next = place(list, action.bulletId, action.before);
        return next === list ? version : { ...version, bullets: { ...version.bullets, [action.parentId]: next } };
      });
    case "version/moveItem":
      return editVersion(state, action.id, (version) => {
        const kind = kindsIn(version).find((k) => idsOf(version, k).includes(action.itemId));
        return kind ? setList(version, kind, move(idsOf(version, kind), action.itemId, action.direction)) : version;
      });
    case "version/moveBullet":
      return editVersion(state, action.id, (version) => {
        const list = version.bullets[action.parentId] ?? [];
        const next = move(list, action.bulletId, action.direction);
        return next === list ? version : { ...version, bullets: { ...version.bullets, [action.parentId]: next } };
      });
    case "version/override":
      return override(state, action.id, action.bulletId, action.text);
    case "version/resetOverride":
      return override(state, action.id, action.bulletId, undefined);
    case "library/sections": {
      const old = state.items[SETTINGS_ID];
      return { ...state, items: { ...state.items, [SETTINGS_ID]: { id: SETTINGS_ID, kind: "settings", createdAt: old?.createdAt ?? stamp(), sections: action.sections } } };
    }
    case "state/replace":
      return action.state;
    case "state/add":
      return addState(state, action.state);
  }
}
