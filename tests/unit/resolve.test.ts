import { describe, expect, it } from "vitest";
import { applyAction } from "@/domain/actions";
import { newItem } from "@/domain/factory";
import { safeHref } from "@/domain/links";
import { resolveResume } from "@/domain/resolveResume";
import { EMPTY_STATE } from "@/domain/types";
import type { LibraryItem } from "@/domain/types";
import { diffRecords } from "@/storage/database";

describe("links", () => {
  it.each([
    ["example.com/me", "https://example.com/me"],
    ["http://example.com", "http://example.com/"],
    ["javascript:alert(1)", undefined],
    ["data:text/html,x", undefined],
    ["not a link", undefined],
    ["word", undefined],
    ["", undefined],
  ])("%s", (input, expected) => expect(safeHref(input)).toBe(expected));
});

describe("resolved resume", () => {
  it("is empty but valid with no data", () => {
    const state = applyAction(EMPTY_STATE, { type: "version/create", id: "v", name: "Blank", role: "", include: "everything" });
    expect(resolveResume(state, state.versions.v!)).toEqual({ name: "", contact: [], links: [], sections: [], gap: 12 });
  });

  it("groups skills by label in the order they first appear, and skips blank items", () => {
    let state = EMPTY_STATE;
    for (const [name, group] of [["CSS", "Languages"], ["Vitest", "Testing"], ["SQL", "Languages"], ["  ", "Testing"]]) {
      state = applyAction(state, { type: "item/add", item: { ...newItem("skill"), name, group } as LibraryItem });
    }
    state = applyAction(state, { type: "version/create", id: "v", name: "", role: "", include: "everything" });
    expect(resolveResume(state, state.versions.v!).sections[0]!.groups).toEqual([
      { label: "Languages", items: ["CSS", "SQL"] },
      { label: "Testing", items: ["Vitest"] },
    ]);
  });
});

it("saves only records that changed", () => {
  const a = { id: "a" };
  const b = { id: "b" };
  const changed = { id: "a" };
  expect(diffRecords({ a, b }, { a: changed, c: b })).toEqual({ put: [changed, b], remove: ["b"] });
  expect(diffRecords({ a, b }, { a, b })).toEqual({ put: [], remove: [] });
});
