import { displayUrl, linkIcon, mailHref, safeHref } from "./links";
import type { LinkIcon } from "./links";
import { dateRange, getProfile, joinText } from "./queries";
import { idsOf, kindOf, sectionOrder, sectionTitle } from "./sections";
import { GAP } from "./types";
import type { AppState, ExtraField, Id, ListItem, ListKind, SectionKind, Version } from "./types";

export interface TextLink {
  text: string;
  href?: string;
}
export interface ResumeEntry {
  id: Id;
  title: string;
  aside: string;
  links: TextLink[];
  detail?: string;
  bullets: { id: Id; text: string }[];
}
export interface ResumeSection {
  kind: SectionKind;
  title: string;
  text?: string;
  entries: ResumeEntry[];
  /** Skills, grouped by their label. */
  groups: { label: string; items: string[] }[];
}
/** Plain, fully resolved content. The template, and later a .tex export or keyword matching, reads only this. */
export interface ResumeDocument {
  name: string;
  /** Phone, email and similar, on the first line under the name. */
  contact: TextLink[];
  /** Profiles and websites, on the line below. */
  links: (TextLink & { icon: LinkIcon })[];
  sections: ResumeSection[];
  /** Space above each section, in points. */
  gap: number;
}

export function bulletText(state: AppState, version: Version, bulletId: Id): string {
  const bullet = state.items[bulletId];
  if (bullet?.kind !== "bullet") return "";
  return version.overrides[bulletId] ?? bullet.text;
}

function included(state: AppState, version: Version, kind: ListKind): ListItem[] {
  return idsOf(version, kind).flatMap((id) => {
    const item = state.items[id];
    return item && !item.deletedAt && kindOf(item) === kind ? [item as ListItem] : [];
  });
}

function resolveBullets(state: AppState, version: Version, parentId: Id) {
  return (version.bullets[parentId] ?? []).flatMap((id) => {
    const text = state.items[id]?.deletedAt ? "" : bulletText(state, version, id).trim();
    return text ? [{ id, text }] : [];
  });
}

/** "Grade: 9.1", or only the value when it has no label. */
const extraTexts = (extra: ExtraField[] = []) => extra.filter((field) => field.value.trim()).map((field) => joinText([field.label.trim(), field.value.trim()], ": "));

function toEntry(state: AppState, version: Version, item: ListItem): ResumeEntry | undefined {
  const links = (...urls: (string | undefined)[]): TextLink[] => urls.flatMap((url) => (url?.trim() ? [{ text: displayUrl(url), href: safeHref(url) }] : []));
  const make = (title: string, aside: string, extra: Partial<ResumeEntry> = {}): ResumeEntry => ({ id: item.id, title, aside, links: [], bullets: [], ...extra });
  let entry: ResumeEntry;
  switch (item.kind) {
    case "experience":
      entry = make(joinText([item.organisation, item.role], ", "), dateRange(item), { detail: item.location?.trim(), bullets: resolveBullets(state, version, item.id) });
      break;
    case "project":
      // With a date on the right, the technologies get a line of their own.
      entry = make(item.name, item.date?.trim() || item.tech, { detail: item.date?.trim() ? item.tech.trim() : "", links: links(item.url, item.website), bullets: resolveBullets(state, version, item.id) });
      break;
    case "education":
      entry = make(joinText([item.qualification, item.institution], ", "), dateRange(item), { detail: item.detail.trim() });
      break;
    case "certification":
      entry = make(joinText([item.name, item.issuer], ", "), item.year, { links: links(item.url) });
      break;
    case "own":
      // Without a title it is plain text, such as a line of languages.
      entry = make(item.title.trim() ? joinText([item.title, item.detail], ", ") : "", item.date, { detail: item.title.trim() ? "" : item.detail.trim(), links: links(item.url), bullets: resolveBullets(state, version, item.id) });
      break;
    case "skill":
      return undefined;
  }
  entry.detail = joinText([entry.detail ?? "", ...extraTexts(item.extra)], "  |  ") || undefined;
  return entry.title.trim() || entry.aside.trim() || entry.detail || entry.bullets.length ? entry : undefined;
}

export function resolveResume(state: AppState, version: Version): ResumeDocument {
  const profile = getProfile(state.items);
  const contact: TextLink[] = [];
  const links: ResumeDocument["links"] = [];
  if (profile) {
    for (const text of [profile.headline, profile.location, profile.phone]) if (text.trim()) contact.push({ text: text.trim() });
    if (profile.email.trim()) contact.push({ text: profile.email.trim(), href: mailHref(profile.email) });
    for (const text of extraTexts(profile.extra)) contact.push({ text });
    for (const link of profile.links) {
      const text = link.label.trim() || displayUrl(link.url);
      if (text) links.push({ text, href: safeHref(link.url), icon: linkIcon(link.url) });
    }
  }
  const sections: ResumeSection[] = [];
  for (const kind of sectionOrder(state.items, version)) {
    const section: ResumeSection = { kind, title: sectionTitle(state.items, version, kind), entries: [], groups: [] };
    if (kind === "summary") {
      section.text = version.showSummary ? profile?.summary.trim() : "";
      if (section.text) sections.push(section);
      continue;
    }
    const items = included(state, version, kind);
    if (kind === "skill") {
      const groups = new Map<string, string[]>();
      for (const item of items) {
        if (item.kind !== "skill" || !item.name.trim()) continue;
        const label = item.group.trim();
        groups.set(label, [...(groups.get(label) ?? []), item.name.trim()]);
      }
      section.groups = [...groups].map(([label, names]) => ({ label, items: names }));
      if (section.groups.length) sections.push(section);
      continue;
    }
    section.entries = items.flatMap((item) => toEntry(state, version, item) ?? []);
    if (section.entries.length) sections.push(section);
  }
  return { name: profile?.name.trim() ?? "", contact, links, sections, gap: version.gap ?? GAP.usual };
}
