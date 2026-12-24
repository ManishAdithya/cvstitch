import { hasBullets, kindOf } from "./sections";
import { GAP, LIST_KINDS, PROFILE_ID, SECTION_KINDS, SETTINGS_ID } from "./types";
import type { AppState, Id, LibraryItem, ListKind, OwnKind, SectionKind, SectionSetting, Version } from "./types";

export const BACKUP_APP = "cvstitch";
export const BACKUP_SCHEMA = 2;
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
export const MAX_TEXT = 20_000;
const MAX_RECORDS = 20_000;

export interface BackupFile {
  app: typeof BACKUP_APP;
  schema: number;
  exportedAt: string;
  items: LibraryItem[];
  versions: Version[];
}

export type ImportResult = { ok: true; state: AppState; warnings: string[] } | { ok: false; errors: string[] };

export function toBackup(state: AppState, now = new Date()): BackupFile {
  return { app: BACKUP_APP, schema: BACKUP_SCHEMA, exportedAt: now.toISOString(), items: Object.values(state.items), versions: Object.values(state.versions) };
}

const TEXT_FIELDS: Record<LibraryItem["kind"], string[]> = {
  profile: ["name", "headline", "email", "phone", "location", "summary"],
  experience: ["organisation", "role", "start", "end"],
  project: ["name", "tech", "url"],
  skill: ["name", "group"],
  education: ["qualification", "institution", "start", "end", "detail"],
  certification: ["name", "issuer", "year", "url"],
  own: ["title", "detail", "date", "url"],
  settings: [],
  bullet: ["text"],
};

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
// Names such as "constructor" or "__proto__" would collide with built-in object properties.
const isId = (value: unknown): value is Id => typeof value === "string" && /^[\w-]{1,64}$/.test(value) && !(value in Object.prototype);
const isOwnKind = (value: unknown): value is OwnKind => typeof value === "string" && /^own-[\w-]{1,60}$/.test(value);
const isSection = (value: unknown): value is SectionKind => isOwnKind(value) || (SECTION_KINDS as readonly unknown[]).includes(value);
const isTime = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

/**
 * Builds clean records field by field, so unknown properties in a file never reach the app.
 * Structural problems are errors. References to missing items are dropped with a warning.
 */
export function parseBackup(json: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, errors: ["This file is not valid JSON."] };
  }
  if (!isObject(raw) || raw.app !== BACKUP_APP) return { ok: false, errors: ["This is not a CVStitch backup."] };
  if (typeof raw.schema !== "number" || !Number.isInteger(raw.schema) || raw.schema < 1) return { ok: false, errors: ["The backup has no valid format version."] };
  if (raw.schema > BACKUP_SCHEMA) return { ok: false, errors: ["This backup was made by a newer version of CVStitch."] };
  if (!Array.isArray(raw.items) || !Array.isArray(raw.versions)) return { ok: false, errors: ["The backup is missing its library or resumes."] };
  if (raw.items.length + raw.versions.length > MAX_RECORDS) return { ok: false, errors: ["The backup holds too many records."] };

  const errors: string[] = [];
  const text = (source: Json, field: string, where: string): string => {
    const value = source[field];
    if (typeof value !== "string") errors.push(`${where}: "${field}" should be text.`);
    else if (value.length > MAX_TEXT) errors.push(`${where}: "${field}" is too long.`);
    else return value;
    return "";
  };

  const items: AppState["items"] = {};
  raw.items.forEach((entry, i) => {
    const where = `Library item ${i + 1}`;
    if (!isObject(entry) || typeof entry.kind !== "string" || !Object.hasOwn(TEXT_FIELDS, entry.kind)) return void errors.push(`${where} has an unknown type.`);
    const kind = entry.kind as LibraryItem["kind"];
    if (!isId(entry.id)) return void errors.push(`${where} has no valid ID.`);
    if (items[entry.id]) return void errors.push(`${where} repeats an ID.`);
    if ((kind === "profile") !== (entry.id === PROFILE_ID)) return void errors.push(`${where} has the wrong ID for its type.`);
    if ((kind === "settings") !== (entry.id === SETTINGS_ID)) return void errors.push(`${where} has the wrong ID for its type.`);
    if (!isTime(entry.createdAt)) return void errors.push(`${where} has no valid date.`);
    const item: Json = { id: entry.id, kind, createdAt: entry.createdAt };
    if (entry.deletedAt !== undefined) {
      if (!isTime(entry.deletedAt)) return void errors.push(`${where} has no valid deletion date.`);
      item.deletedAt = entry.deletedAt;
    }
    for (const field of TEXT_FIELDS[kind]) item[field] = text(entry, field, where);
    // Added later, so older backups do not have it.
    if (kind === "project") item.website = entry.website === undefined ? "" : text(entry, "website", where);
    for (const [owner, field] of [["project", "date"], ["experience", "location"]] as const) if (kind === owner && entry[field] !== undefined) item[field] = text(entry, field, where);
    if (kind === "own") {
      if (!isOwnKind(entry.section)) return void errors.push(`${where} does not say which section it belongs to.`);
      item.section = entry.section;
    }
    if (kind === "settings") {
      if (!Array.isArray(entry.sections)) return void errors.push(`${where}: "sections" should be a list.`);
      const seen = new Set<string>();
      item.sections = entry.sections.flatMap((section: unknown): SectionSetting[] => {
        if (!isObject(section) || !isSection(section.kind) || seen.has(section.kind)) {
          errors.push(`${where} has an invalid section.`);
          return [];
        }
        seen.add(section.kind);
        return [{ kind: section.kind, title: text(section, "title", where), ...(section.hidden === true && section.kind !== "summary" ? { hidden: true } : {}) }];
      });
    }
    if (entry.extra !== undefined && kind !== "settings" && kind !== "skill" && kind !== "bullet") {
      if (!Array.isArray(entry.extra)) return void errors.push(`${where}: "extra" should be a list.`);
      item.extra = entry.extra.flatMap((field: unknown) => {
        if (!isObject(field) || !isId(field.id)) {
          errors.push(`${where} has an added field that is not valid.`);
          return [];
        }
        return [{ id: field.id, label: text(field, "label", where), value: text(field, "value", where) }];
      });
    }
    if (kind === "bullet") {
      if (!isId(entry.parentId)) return void errors.push(`${where} does not say which job, project or entry it belongs to.`);
      item.parentId = entry.parentId;
    }
    if (kind === "profile") {
      if (!Array.isArray(entry.links)) return void errors.push(`${where}: "links" should be a list.`);
      item.links = entry.links.flatMap((link: unknown, n) => {
        if (!isObject(link) || !isId(link.id)) {
          errors.push(`${where}: link ${n + 1} is not valid.`);
          return [];
        }
        return [{ id: link.id, label: text(link, "label", where), url: text(link, "url", where) }];
      });
    }
    items[entry.id] = item as unknown as LibraryItem;
  });
  for (const item of Object.values(items)) {
    if (item.kind === "own") {
      const settings = items[SETTINGS_ID];
      if (settings?.kind !== "settings" || !settings.sections.some((section) => section.kind === item.section)) errors.push(`"${item.title.slice(0, 40)}" belongs to a section that is not in the file.`);
    }
    if (item.kind !== "bullet") continue;
    const parent = items[item.parentId];
    if (!parent || !hasBullets(parent)) errors.push(`The bullet "${item.text.slice(0, 40)}" belongs to a job or project that is not in the file.`);
  }

  let dropped = 0;
  const keep = (ids: Id[], valid: (id: Id) => boolean) => {
    const result = [...new Set(ids)].filter(valid);
    dropped += ids.length - result.length;
    return result;
  };
  const versions: AppState["versions"] = {};
  raw.versions.forEach((entry, i) => {
    const where = `Resume ${i + 1}`;
    if (!isObject(entry) || !isId(entry.id)) return void errors.push(`${where} has no valid ID.`);
    if (versions[entry.id]) return void errors.push(`${where} repeats an ID.`);
    if (!isTime(entry.createdAt) || !isTime(entry.updatedAt)) return void errors.push(`${where} has no valid date.`);
    if (typeof entry.showSummary !== "boolean") return void errors.push(`${where}: "showSummary" should be true or false.`);
    const order = entry.sectionOrder;
    if (!Array.isArray(order) || !order.every(isSection) || new Set(order).size !== order.length || !SECTION_KINDS.every((kind) => order.includes(kind))) return void errors.push(`${where} has an invalid section order.`);
    const { gap, titles: rawTitles, job: rawJob } = entry;
    const job = rawJob === undefined ? "" : text(entry, "job", where);
    if (gap !== undefined && (typeof gap !== "number" || !(gap >= GAP.min && gap <= GAP.max))) return void errors.push(`${where} has an invalid section spacing.`);
    if (rawTitles !== undefined && !isObject(rawTitles)) return void errors.push(`${where} has invalid headings.`);
    const titles: Version["titles"] = {};
    for (const kind of Object.keys(rawTitles ?? {})) if (rawTitles && isSection(kind)) titles[kind] = text(rawTitles, kind, where);
    const { lists: rawLists, bullets: rawBullets, overrides: rawOverrides } = entry;
    if (!isObject(rawLists) || !isObject(rawBullets) || !isObject(rawOverrides)) return void errors.push(`${where} is missing its contents.`);

    const lists = {} as Record<ListKind, Id[]>;
    for (const kind of [...LIST_KINDS, ...Object.keys(rawLists).filter(isOwnKind)]) {
      const ids = rawLists[kind];
      if (!Array.isArray(ids) || !ids.every(isId)) return void errors.push(`${where} has an invalid "${kind}" list.`);
      lists[kind] = keep(ids, (id) => !!items[id] && kindOf(items[id]) === kind);
    }
    const bullets: Record<Id, Id[]> = {};
    for (const [parentId, ids] of Object.entries(rawBullets)) {
      if (!isId(parentId) || !Array.isArray(ids) || !ids.every(isId)) return void errors.push(`${where} has an invalid bullet list.`);
      const kept = keep(ids, (id) => {
        const bullet = items[id];
        return bullet?.kind === "bullet" && bullet.parentId === parentId;
      });
      if (items[parentId]) bullets[parentId] = kept;
    }
    const overrides: Record<Id, string> = {};
    for (const [bulletId, value] of Object.entries(rawOverrides)) {
      if (!isId(bulletId) || typeof value !== "string" || value.length > MAX_TEXT) return void errors.push(`${where} has an invalid custom wording.`);
      if (items[bulletId]?.kind === "bullet") overrides[bulletId] = value;
      else dropped += 1;
    }
    versions[entry.id] = {
      id: entry.id,
      name: text(entry, "name", where),
      role: text(entry, "role", where),
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
      showSummary: entry.showSummary,
      sectionOrder: [...order],
      ...(rawTitles === undefined ? {} : { titles }),
      ...(gap === undefined ? {} : { gap }),
      ...(job ? { job } : {}),
      lists,
      bullets,
      overrides,
    };
  });

  if (errors.length) return { ok: false, errors: errors.length > 5 ? [...errors.slice(0, 5), `And ${errors.length - 5} more problems.`] : errors };
  const warnings = dropped ? [`${dropped} ${dropped === 1 ? "reference points" : "references point"} to something that is not in the file and will be left out.`] : [];
  return { ok: true, state: { items, versions }, warnings };
}
