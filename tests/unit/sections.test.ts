import { describe, expect, it } from "vitest";
import { applyAction } from "@/domain/actions";
import { parseBackup, toBackup } from "@/domain/backup";
import { withoutExamples } from "@/domain/example";
import { newBullet, newItem } from "@/domain/factory";
import { liveItems } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import { sampleState } from "@/domain/sample";
import { allSections, libraryTitle, sectionOrder } from "@/domain/sections";
import type { AppState, OwnKind, SectionSetting, Version } from "@/domain/types";

const LANG: OwnKind = "own-languages";
const change = (state: AppState, sections: SectionSetting[]) => applyAction(state, { type: "library/sections", sections, did: "changed the sections" });
const google = (state: AppState): Version => Object.values(state.versions).find((version) => version.name === "Google")!;
const titles = (state: AppState) => resolveResume(state, google(state)).sections.map((section) => section.title);

/** The sample with a Languages section that holds one entry, used on the Google resume. */
function withLanguages() {
  let state = sampleState();
  state = change(state, [...allSections(state.items), { kind: LANG, title: "Languages" }]);
  const item = { ...newItem(LANG), title: "Hindi", detail: "Fluent", extra: [{ id: "x", label: "Certificate", value: "B2" }] } as ReturnType<typeof newItem>;
  state = applyAction(state, { type: "item/add", item });
  state = applyAction(state, { type: "version/toggleItem", id: google(state).id, itemId: item.id, on: true });
  return { state, item };
}

describe("library sections", () => {
  it("prints an added section, with its added fields and bullets", () => {
    const { state, item } = withLanguages();
    const bullet = newBullet(item.id, "Interpreted at two conferences");
    let next = applyAction(state, { type: "item/add", item: bullet });
    next = applyAction(next, { type: "version/toggleBullet", id: google(next).id, bulletId: bullet.id, on: true });
    const text = JSON.stringify(resolveResume(next, google(next)));
    for (const part of ["Languages", "Hindi, Fluent", "Certificate: B2", "Interpreted at two conferences"]) expect(text).toContain(part);
  });

  it("puts a new section last on resumes that existed before it, and moves it from there", () => {
    const { state } = withLanguages();
    expect(sectionOrder(state.items, google(state)).at(-1)).toBe(LANG);
    const moved = applyAction(state, { type: "version/moveSection", id: google(state).id, section: LANG, direction: "up" });
    expect(sectionOrder(moved.items, google(moved)).at(-2)).toBe(LANG);
  });

  it("removes a section everywhere and brings it back with its entries", () => {
    const { state } = withLanguages();
    const all = allSections(state.items);
    const hidden = change(state, all.map((section) => (section.kind === LANG ? { ...section, hidden: true } : section)));
    expect(titles(hidden)).not.toContain("Languages");
    expect(liveItems(hidden.items, LANG)).toHaveLength(1);
    expect(titles(change(hidden, all))).toContain("Languages");
  });

  it("renames a built-in section, and a resume's own heading still wins", () => {
    const start = sampleState();
    let state = change(start, allSections(start.items).map((section) => (section.kind === "experience" ? { ...section, title: "Work history" } : section)));
    expect(libraryTitle(state.items, "experience")).toBe("Work history");
    expect(titles(state)).toContain("Work history");
    state = applyAction(state, { type: "version/renameSection", id: google(state).id, section: "experience", title: "Jobs" });
    expect(titles(state)).toContain("Jobs");
  });

  it("survives a backup, and is added to a library that has other sections", () => {
    const { state } = withLanguages();
    const read = parseBackup(JSON.stringify(toBackup(state)));
    expect(read).toEqual({ ok: true, state, warnings: [] });
    const other = change(sampleState(), [...allSections({}), { kind: "own-awards", title: "Awards" }]);
    const both = applyAction(other, { type: "state/add", state });
    expect(allSections(both.items).map((section) => section.title)).toEqual(expect.arrayContaining(["Awards", "Languages"]));
    expect(liveItems(both.items, LANG)).toHaveLength(1);
  });

  it("rejects a backup whose entry belongs to an unknown section", () => {
    const file = JSON.parse(JSON.stringify(toBackup(withLanguages().state)));
    file.items = file.items.filter((item: { kind: string }) => item.kind !== "settings");
    expect(parseBackup(JSON.stringify(file)).ok).toBe(false);
  });
});

describe("example data", () => {
  const add = (state: AppState, kind: Parameters<typeof newItem>[0], fields: object) => {
    const item = { ...newItem(kind), ...fields } as ReturnType<typeof newItem>;
    return { state: applyAction(state, { type: "item/add", item }), id: item.id };
  };

  it("takes out the person, the library and the resumes completely", () => {
    expect(withoutExamples(sampleState())).toEqual({ items: {}, versions: {} });
  });

  it("takes out what the first version came with too", () => {
    let state: AppState = { items: {}, versions: {} };
    const job = add(state, "experience", { organisation: "Fernway Health", role: "Frontend Engineer" });
    state = add(job.state, "project", { name: "Harbor Timetable" }).state;
    state = applyAction(state, { type: "version/create", id: "old", name: "Northbeam", role: "Frontend Engineer", include: "everything" });
    expect(withoutExamples(state)).toEqual({ items: {}, versions: {} });
  });

  it("keeps what someone wrote, and what their own resume uses", () => {
    const mine = add(sampleState(), "skill", { name: "Beekeeping", group: "Other" });
    let state = mine.state;
    const [first, second] = liveItems(state.items, "experience");
    state = applyAction(state, { type: "item/add", item: newBullet(first!.id, "Something I really did") });
    state = applyAction(state, { type: "version/create", id: "own", name: "My resume", role: "", include: "nothing" });
    state = applyAction(state, { type: "version/toggleItem", id: "own", itemId: second!.id, on: true });
    const left = withoutExamples(state);
    expect(Object.keys(left.versions)).toEqual(["own"]);
    expect(liveItems(left.items, "skill").map((item) => item.id)).toEqual([mine.id]);
    expect(liveItems(left.items, "experience").map((item) => item.id).sort()).toEqual([first!.id, second!.id].sort());
    expect(liveItems(left.items, "project")).toEqual([]);
    expect(left.items.profile).toBeUndefined();
  });

  it("leaves a library without the made-up work alone", () => {
    const { state } = add({ items: {}, versions: {} }, "skill", { name: "React", group: "Frameworks" });
    expect(withoutExamples(state)).toBe(state);
  });
});
