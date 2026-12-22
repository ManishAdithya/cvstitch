import { beforeEach, describe, expect, it } from "vitest";
import { applyAction, move } from "@/domain/actions";
import type { Action } from "@/domain/actions";
import { newBullet, newItem } from "@/domain/factory";
import { liveBullets, liveItems, usedIn } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import { EMPTY_STATE } from "@/domain/types";
import type { AppState, Id } from "@/domain/types";

let state: AppState;
const run = (...actions: Action[]) => (state = actions.reduce(applyAction, state));
const lines = (versionId: Id) => resolveResume(state, state.versions[versionId]!).sections.flatMap((s) => s.entries.flatMap((e) => [e.title, ...e.bullets.map((b) => b.text)]));

const project = { ...newItem("project"), id: "p1", name: "Harbor" } as AppState["items"][string];
const other = { ...newItem("project"), id: "p2", name: "Opsboard" } as AppState["items"][string];
beforeEach(() => {
  state = EMPTY_STATE;
  run(
    { type: "item/add", item: project },
    { type: "item/add", item: other },
    { type: "item/add", item: { ...newBullet("p1", "First"), id: "b1" } },
    { type: "item/add", item: { ...newBullet("p1", "Second"), id: "b2" } },
    { type: "version/create", id: "v1", name: "One", role: "", include: "everything" },
    { type: "version/create", id: "v2", name: "Two", role: "", include: "everything" },
  );
});

describe("shared edits and overrides", () => {
  it("shows a library edit in every version", () => {
    run({ type: "item/update", id: "b1", patch: { text: "Edited" } });
    expect(lines("v1")).toEqual(["Harbor", "Edited", "Second", "Opsboard"]);
    expect(lines("v2")).toEqual(["Harbor", "Edited", "Second", "Opsboard"]);
  });

  it("overrides one version without touching the library or other versions", () => {
    run({ type: "version/override", id: "v1", bulletId: "b1", text: "Only here" });
    expect(lines("v1")).toContain("Only here");
    expect(lines("v2")).toContain("First");
    expect(state.items.b1).toMatchObject({ text: "First" });
  });

  it("keeps an override when the library changes, and follows the library after a reset", () => {
    run({ type: "version/override", id: "v1", bulletId: "b1", text: "Only here" }, { type: "item/update", id: "b1", patch: { text: "Edited" } });
    expect(lines("v1")).toContain("Only here");
    run({ type: "version/resetOverride", id: "v1", bulletId: "b1" });
    expect(lines("v1")).toContain("Edited");
    expect(state.versions.v1!.overrides).toEqual({});
  });

  it("drops an override that matches the library wording again", () => {
    run({ type: "version/override", id: "v1", bulletId: "b1", text: "x" }, { type: "version/override", id: "v1", bulletId: "b1", text: "First" });
    expect(state.versions.v1!.overrides).toEqual({});
  });
});

describe("versions", () => {
  it("duplicates independently", () => {
    run({ type: "version/override", id: "v1", bulletId: "b1", text: "Mine" }, { type: "version/duplicate", id: "v1", newId: "v3", name: "Copy" });
    run({ type: "version/override", id: "v3", bulletId: "b1", text: "Copy only" }, { type: "version/toggleItem", id: "v3", itemId: "p2", on: false });
    expect(lines("v1")).toEqual(["Harbor", "Mine", "Second", "Opsboard"]);
    expect(lines("v3")).toEqual(["Harbor", "Copy only", "Second"]);
  });

  it("orders items, bullets and sections per version", () => {
    run({ type: "version/moveItem", id: "v1", itemId: "p2", direction: "up" }, { type: "version/moveBullet", id: "v1", parentId: "p1", bulletId: "b2", direction: "up" }, { type: "version/moveSection", id: "v1", section: "skill", direction: "up" });
    expect(lines("v1")).toEqual(["Opsboard", "Harbor", "Second", "First"]);
    expect(state.versions.v1!.sectionOrder.indexOf("skill")).toBe(2);
    expect(lines("v2")).toEqual(["Harbor", "First", "Second", "Opsboard"]);
  });

  it("does not move past either end", () => {
    const list = ["a", "b"];
    expect(move(list, "a", "up")).toBe(list);
    expect(move(list, "b", "down")).toBe(list);
  });

  it("remembers the bullet choice when an item is switched off and on", () => {
    run({ type: "version/toggleBullet", id: "v1", bulletId: "b1", on: false }, { type: "version/toggleItem", id: "v1", itemId: "p1", on: false });
    expect(lines("v1")).toEqual(["Opsboard"]);
    run({ type: "version/toggleItem", id: "v1", itemId: "p1", on: true });
    expect(lines("v1")).toEqual(["Opsboard", "Harbor", "Second"]);
  });

  it("returns the same state when nothing changes, so nothing is saved", () => {
    expect(applyAction(state, { type: "version/toggleItem", id: "v1", itemId: "p1", on: true })).toBe(state);
    expect(applyAction(state, { type: "version/moveItem", id: "v1", itemId: "p1", direction: "up" })).toBe(state);
    expect(applyAction(state, { type: "version/rename", id: "nope", name: "x", role: "" })).toBe(state);
  });
});

describe("deleting", () => {
  it("keeps a used item restorable but hides it from resumes", () => {
    run({ type: "item/delete", id: "p1" });
    expect(liveItems(state.items, "project").map((p) => p.id)).toEqual(["p2"]);
    expect(lines("v1")).toEqual(["Opsboard"]);
    run({ type: "item/restore", id: "p1" });
    expect(lines("v1")).toEqual(["Harbor", "First", "Second", "Opsboard"]);
  });

  it("does not bring back a bullet that was deleted earlier on its own", () => {
    run({ type: "item/delete", id: "b1" }, { type: "item/delete", id: "p1" }, { type: "item/restore", id: "p1" });
    expect(liveBullets(state.items, "p1").map((b) => b.id)).toEqual(["b2"]);
  });

  it("removes a deleted item for good once no version uses it", () => {
    run({ type: "item/delete", id: "p1" }, { type: "version/removeReference", id: "v1", itemId: "p1" });
    expect(state.items.p1).toBeDefined();
    run({ type: "version/delete", id: "v2" });
    expect(Object.keys(state.items)).toEqual(["p2"]);
    expect(usedIn(state.versions, "p2").map((v) => v.id)).toEqual(["v1"]);
  });

  it("deletes an unused item straight away", () => {
    run({ type: "item/add", item: { ...newItem("skill"), id: "s1" } }, { type: "item/delete", id: "s1" });
    expect(state.items.s1).toBeUndefined();
  });
});
