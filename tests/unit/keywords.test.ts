import { describe, expect, it } from "vitest";
import { applyAction } from "@/domain/actions";
import { findKeywords, matchJob } from "@/domain/keywords";
import { liveBullets, liveItems, sortedVersions } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import { sampleState } from "@/domain/sample";
import type { AppState } from "@/domain/types";

const names = (job: string) => findKeywords(job, {}).map((term) => term.name).sort();

describe("keywords in a job post", () => {
  it.each([
    ["Strong ReactJS and node.js skills, plus CI / CD", ["CI/CD", "Node.js", "React"]],
    ["You know Go, Python and C++.", ["C++", "Go", "Python"]],
    ["Go above and beyond. We react quickly and excel at rest.", ["REST"]],
    ["Java, not JavaScript", ["Java", "JavaScript"]],
    ["React Native apps", ["React Native"]],
    ["Languages: C, C#, R", ["C", "C#", "R"]],
    ["problem-solving with PostgreSQL", ["PostgreSQL", "Problem solving"]],
    ["Experience with SOC2 and HIPAA. US only, 401K, HR will call.", ["HIPAA", "SOC2"]],
    ["ABOUT THE ROLE\nWHAT YOU WILL DO", []],
    ["Apply at https://jobs.example.com/ABC123 or HIRE@example.com", []],
    ["", []],
  ])("%s", (job, expected) => expect(names(job)).toEqual(expected));

  it("puts the most repeated first, and knows the person's own skills", () => {
    const state = applyAction({ items: {}, versions: {} }, { type: "item/add", item: { id: "a", kind: "skill", createdAt: 1, name: "Beekeeping", group: "" } });
    expect(findKeywords("Docker. SQL, SQL and beekeeping", state.items).map((term) => term.name)).toEqual(["SQL", "Docker", "Beekeeping"]);
  });
  it("copes with a very long post", () => {
    const start = performance.now();
    findKeywords("Senior engineer, React/Node.js (5+ years) — ".repeat(450), {});
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe("matching a resume", () => {
  const withJob = (job: string): AppState => {
    const state = sampleState();
    return applyAction(state, { type: "version/setJob", id: sortedVersions(state.versions)[0]!.id, text: job });
  };
  const run = (state: AppState) => {
    const version = sortedVersions(state.versions)[0]!;
    return { version, matches: matchJob(state, version, resolveResume(state, version)) };
  };

  it("tells what is on the page, what is in the library and what is missing", () => {
    const { matches } = run(withJob("TypeScript, Svelte, Kubernetes"));
    expect(matches.map(({ name, found }) => [name, found])).toEqual([["TypeScript", true], ["Svelte", false], ["Kubernetes", false]]);
    expect(matches[1]!.suggestions.map((s) => s.text)).toEqual(["Gridnotes"]);
    expect(matches[2]!.suggestions).toEqual([]);
  });

  it("adding a suggested bullet brings its job along, but none of its other bullets", () => {
    const state = withJob("");
    const { version } = run(state);
    const project = liveItems(state.items, "project").find((item) => item.kind === "project" && item.name === "Gridnotes")!;
    const [first] = liveBullets(state.items, project.id);
    const next = applyAction(state, { type: "version/include", id: version.id, itemId: first!.id });
    expect(next.versions[version.id]!.lists.project.at(-1)).toBe(project.id);
    expect(next.versions[version.id]!.bullets[project.id]).toEqual([first!.id]);
    expect(applyAction(next, { type: "version/include", id: version.id, itemId: first!.id })).toBe(next);
  });
});
