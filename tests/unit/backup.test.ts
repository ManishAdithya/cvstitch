import { describe, expect, it } from "vitest";
import { applyAction } from "@/domain/actions";
import { parseBackup, toBackup } from "@/domain/backup";
import { resolveResume } from "@/domain/resolveResume";
import { sampleState } from "@/domain/sample";
import type { AppState } from "@/domain/types";

type Loose = { [key: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const edited = (edit: (file: Loose) => void) => {
  const file = JSON.parse(JSON.stringify(toBackup(sampleState()))) as Loose;
  edit(file);
  return parseBackup(JSON.stringify(file));
};
const errorsOf = (result: ReturnType<typeof parseBackup>) => (result.ok ? [] : result.errors).join(" ");

describe("backup files", () => {
  it("round-trips everything", () => {
    const state = sampleState();
    expect(parseBackup(JSON.stringify(toBackup(state)))).toEqual({ ok: true, state, warnings: [] });
  });

  it.each([
    ["broken JSON", "{", "not valid JSON"],
    ["another app's file", '{"app":"other"}', "not a CVStitch backup"],
    ["null", "null", "not a CVStitch backup"],
    ["a newer format", '{"app":"cvstitch","schema":3,"items":[],"versions":[]}', "newer version"],
    ["missing lists", '{"app":"cvstitch","schema":1}', "missing its library"],
  ])("rejects %s", (_name, json, message) => {
    expect(errorsOf(parseBackup(json))).toContain(message);
  });

  it("rejects wrong types, repeated IDs, unknown kinds and orphan bullets", () => {
    expect(errorsOf(edited((f) => (f.items[1].organisation = 5)))).toContain('"organisation" should be text');
    expect(errorsOf(edited((f) => f.items.push(f.items[1])))).toContain("repeats an ID");
    expect(errorsOf(edited((f) => (f.items[1].kind = "toString")))).toContain("unknown type");
    expect(errorsOf(edited((f) => (f.items.find((i: Loose) => i.kind === "bullet").parentId = "gone")))).toContain("not in the file");
    expect(errorsOf(edited((f) => (f.versions[0].sectionOrder = ["skill"])))).toContain("section order");
    expect(errorsOf(edited((f) => (f.items[1].role = "x".repeat(20_001))))).toContain("too long");
  });

  it("rejects IDs that collide with built-in properties", () => {
    for (const id of ["__proto__", "constructor", "a b", ""]) expect(errorsOf(edited((f) => (f.items[1].id = id)))).toContain("no valid ID");
  });

  it("drops references to missing items with a warning, and strips unknown fields", () => {
    const result = edited((f) => {
      f.versions[0].lists.project.push("gone");
      f.items[1].script = "<script>";
    });
    expect(result.ok && result.warnings[0]).toContain("1 reference points");
    expect(result.ok && Object.values(result.state.items).some((i) => "script" in i)).toBe(false);
  });
});

describe("adding a backup to existing data", () => {
  it("never overwrites and keeps every link intact", () => {
    const state = sampleState();
    const next = applyAction(state, { type: "state/add", state });
    for (const id of Object.keys(state.items)) expect(next.items[id]).toBe(state.items[id]);
    expect(Object.keys(next.versions)).toHaveLength(8);
    const strip = (s: AppState) => Object.values(s.versions).map((v) => JSON.stringify(resolveResume(s, v)).replace(/"id":"[^"]+",/g, ""));
    expect(strip(next)).toEqual([...strip(state), ...strip(state)]);
  });
});
