import { describe, expect, it } from "vitest";
import { applyAction, place } from "@/domain/actions";
import type { Action } from "@/domain/actions";
import { NO_HISTORY, record, redo, undo } from "@/domain/history";
import { parseBackup, toBackup } from "@/domain/backup";
import { liveItems, sortedVersions } from "@/domain/queries";
import { sampleState } from "@/domain/sample";

describe("undo and redo", () => {
  const start = () => {
    let state = sampleState();
    let history = NO_HISTORY;
    return {
      do(action: Action, now: number, together = false) {
        const next = applyAction(state, action);
        history = record(history, state, action, now, together);
        state = next;
      },
      undo() {
        const result = undo(history, state);
        if (result) ({ state, history } = result);
        return result?.label;
      },
      redo() {
        const result = redo(history);
        if (result) ({ state, history } = result);
        return result?.label;
      },
      get state() {
        return state;
      },
      get history() {
        return history;
      },
    };
  };

  it("brings back a deleted resume and its library items exactly", () => {
    const app = start();
    const before = app.state;
    const google = sortedVersions(before.versions)[0]!;
    const job = liveItems(before.items, "experience")[0]!;
    app.do({ type: "item/delete", id: job.id }, 0);
    for (const version of sortedVersions(before.versions)) app.do({ type: "version/delete", id: version.id }, 0);
    expect(app.state.items[job.id]).toBeUndefined();
    expect(app.undo()).toBe("deleted General");
    app.undo();
    app.undo();
    expect(app.undo()).toBe(`deleted ${google.name}`);
    expect(app.undo()).toBe("deleted “Nalampur Health”");
    expect(app.state).toBe(before);
    expect(app.undo()).toBeUndefined();
    app.redo();
    expect(app.state.items[job.id]?.deletedAt).toBeDefined();
  });

  it("joins quick typing in one field, and separates pauses and other fields", () => {
    const app = start();
    const [a, b] = liveItems(app.state.items, "skill");
    const type = (id: string, name: string, now: number) => app.do({ type: "item/update", id, patch: { name } }, now);
    type(a!.id, "x", 0);
    type(a!.id, "xy", 300);
    type(a!.id, "xyz", 1200);
    type(b!.id, "q", 1300);
    type(b!.id, "qr", 5000);
    expect(app.history.past).toHaveLength(3);
    app.undo();
    app.undo();
    expect(app.state.items[a!.id]).toMatchObject({ name: "xyz" });
    app.undo();
    expect(app.state.items[a!.id]).toBe(a);
  });

  it("joins changes made by one click, and a new change clears redo", () => {
    const app = start();
    const id = sortedVersions(app.state.versions)[0]!.id;
    app.do({ type: "version/setGap", id, gap: 5 }, 0);
    app.do({ type: "version/toggleSummary", id, on: false }, 0, true);
    expect(app.history.past).toHaveLength(1);
    app.undo();
    expect(app.redo()).toBe("changed the space between sections");
    app.undo();
    app.do({ type: "version/toggleSummary", id, on: false }, 10);
    expect(app.redo()).toBeUndefined();
  });

  it("keeps the last 100 steps", () => {
    const app = start();
    const id = sortedVersions(app.state.versions)[0]!.id;
    for (let i = 0; i < 130; i++) app.do({ type: "version/toggleSummary", id, on: !!(i % 2) }, i);
    expect(app.history.past).toHaveLength(100);
  });
});

describe("dropping something in a new place", () => {
  it("goes in front of another, or last, and returns the same list when nothing moves", () => {
    const list = ["a", "b", "c"];
    expect(place(list, "c", "a")).toEqual(["c", "a", "b"]);
    expect(place(list, "a")).toEqual(["b", "c", "a"]);
    for (const same of [place(list, "a", "b"), place(list, "c"), place(list, "a", "a"), place(list, "x", "a"), place(list, "a", "x")]) expect(same).toBe(list);
  });
  it("moves jobs and bullets on one resume only", () => {
    const state = sampleState();
    const [one, two] = sortedVersions(state.versions);
    const [first, second] = one!.lists.experience;
    let next = applyAction(state, { type: "version/placeItem", id: one!.id, itemId: second!, before: first });
    const bullets = one!.bullets[first!]!;
    next = applyAction(next, { type: "version/placeBullet", id: one!.id, parentId: first!, bulletId: bullets[0]!, before: undefined });
    expect(next.versions[one!.id]!.lists.experience.slice(0, 2)).toEqual([second, first]);
    expect(next.versions[one!.id]!.bullets[first!]!.at(-1)).toBe(bullets[0]);
    expect(next.versions[two!.id]).toBe(two);
  });
});

it("a backup keeps the job post", () => {
  const state = sampleState();
  const { id } = sortedVersions(state.versions)[0]!;
  const next = applyAction(state, { type: "version/setJob", id, text: "We need SQL" });
  const result = parseBackup(JSON.stringify(toBackup(next)));
  expect(result.ok && result.state.versions[id]!.job).toBe("We need SQL");
  expect(parseBackup(JSON.stringify(toBackup(next)).replace('"We need SQL"', "5")).ok).toBe(false);
});
