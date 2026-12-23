import { LIST_KINDS, SECTION_KINDS, SETTINGS_ID } from "./types";
import type { AppState, Id, LibraryItem, ListItem, ListKind, OwnKind, SectionKind, SectionSetting, Version } from "./types";

type Items = AppState["items"];

const USUAL: Record<(typeof SECTION_KINDS)[number], string> = {
  summary: "Profile",
  experience: "Experience",
  project: "Projects",
  skill: "Skills",
  education: "Education",
  certification: "Certifications",
};

export const isOwn = (kind: string): kind is OwnKind => kind.startsWith("own-");
/** The name a section has before anyone renames it. */
export const usualTitle = (kind: SectionKind) => (isOwn(kind) ? "Untitled section" : USUAL[kind]);

const cache = new WeakMap<Items, SectionSetting[]>();
/** Every section in library order, removed ones included. Without any changes these are the built-in ones. */
export function allSections(items: Items): SectionSetting[] {
  let result = cache.get(items);
  if (!result) {
    const saved = items[SETTINGS_ID];
    const known = saved?.kind === "settings" ? saved.sections : [];
    result = [...known, ...SECTION_KINDS.filter((kind) => !known.some((section) => section.kind === kind)).map((kind) => ({ kind, title: "" }))];
    cache.set(items, result);
  }
  return result;
}

export const libraryTitle = (items: Items, kind: SectionKind) => allSections(items).find((section) => section.kind === kind)?.title.trim() || usualTitle(kind);
export const sectionTitle = (items: Items, version: Version, kind: SectionKind) => version.titles?.[kind]?.trim() || libraryTitle(items, kind);

/** The sections in use that hold a list of items: everything except the profile. */
export const listSections = (items: Items): ListKind[] => allSections(items).flatMap(({ kind, hidden }) => (hidden || kind === "summary" ? [] : [kind]));

/** A resume's own order. Sections added to the library later come last. */
export function sectionOrder(items: Items, version: Version): SectionKind[] {
  const shown = allSections(items).filter((section) => !section.hidden).map((section) => section.kind);
  return [...version.sectionOrder.filter((kind) => shown.includes(kind)), ...shown.filter((kind) => !version.sectionOrder.includes(kind))];
}

/** The list an item belongs to. */
export function kindOf(item: LibraryItem): ListKind | undefined {
  if (item.kind === "own") return item.section;
  return LIST_KINDS.find((kind) => kind === item.kind);
}
export const hasBullets = (item: LibraryItem): item is Extract<ListItem, { kind: "experience" | "project" | "own" }> => item.kind === "experience" || item.kind === "project" || item.kind === "own";

export const idsOf = (version: Version, kind: ListKind): Id[] => version.lists[kind] ?? [];
export const chosenIds = (version: Version): Id[] => Object.values(version.lists).flat();
export const kindsIn = (version: Version) => Object.keys(version.lists) as ListKind[];
