import { describe, expect, it } from "vitest";
import { applyAction } from "@/domain/actions";
import { parseBackup, toBackup } from "@/domain/backup";
import { linkIcon } from "@/domain/links";
import { sortedVersions } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import { sampleState } from "@/domain/sample";
import type { AppState } from "@/domain/types";

const first = (state: AppState) => sortedVersions(state.versions)[0]!;
const page = (state: AppState) => resolveResume(state, first(state));

describe("customising a resume", () => {
  it("renames a heading on one resume only, and an empty name restores it", () => {
    let state = sampleState();
    const { id } = first(state);
    expect(page(state).sections[0]!.title).toBe("Profile");
    state = applyAction(state, { type: "version/renameSection", id, section: "summary", title: " About me " });
    expect(page(state).sections[0]!.title).toBe("About me");
    expect(resolveResume(state, sortedVersions(state.versions)[1]!).sections[0]!.title).toBe("Profile");
    state = applyAction(state, { type: "version/renameSection", id, section: "summary", title: "  " });
    expect(page(state).sections[0]!.title).toBe("Profile");
  });

  it("places a section in front of another, or last, and ignores a drop in the same place", () => {
    const state = sampleState();
    const { id, sectionOrder } = first(state);
    const place = (section: "skill" | "summary", before?: "summary" | "experience") => applyAction(state, { type: "version/placeSection", id, section, before });
    expect(first(place("skill", "summary")).sectionOrder.slice(0, 3)).toEqual(["skill", "summary", "experience"]);
    expect(first(place("summary")).sectionOrder.at(-1)).toBe("summary");
    expect(first(place("summary")).sectionOrder).toHaveLength(sectionOrder.length);
    expect(place("summary", "experience")).toBe(state);
    expect(place("summary", "summary")).toBe(state);
  });

  it("limits the space between sections", () => {
    const state = sampleState();
    const { id } = first(state);
    expect(page(state).gap).toBe(12);
    expect(page(applyAction(state, { type: "version/setGap", id, gap: -5 })).gap).toBe(2);
    expect(page(applyAction(state, { type: "version/setGap", id, gap: 99 })).gap).toBe(20);
  });

  it("shows both project links and puts personal links on their own line", () => {
    const doc = page(sampleState());
    const project = doc.sections.find((section) => section.kind === "project")!.entries[0]!;
    expect(project.links.map((link) => link.text)).toEqual(["code.example.com/rail", "rail.example.com"]);
    expect(doc.contact.map((link) => link.text)).toEqual(["+91 55501 42142", "ananya@example.com"]);
    expect(doc.links.map((link) => link.icon)).toEqual(["linkedin", "github", "website"]);
    expect(linkIcon("https://notgithub.com/x")).toBe("website");
  });

  it("keeps the new settings in a backup and still reads older ones", () => {
    let state = sampleState();
    const { id } = first(state);
    state = applyAction(state, { type: "version/renameSection", id, section: "skill", title: "Tools" });
    state = applyAction(state, { type: "version/setGap", id, gap: 6 });
    const file = JSON.parse(JSON.stringify(toBackup(state)));
    const result = parseBackup(JSON.stringify(file));
    expect(result.ok && result.state.versions[id]).toMatchObject({ titles: { skill: "Tools" }, gap: 6 });

    for (const version of file.versions) {
      delete version.titles;
      delete version.gap;
    }
    for (const item of file.items) delete item.website;
    const old = parseBackup(JSON.stringify(file));
    expect(old.ok && page(old.state).gap).toBe(12);

    file.versions[0].gap = "wide";
    expect(parseBackup(JSON.stringify(file)).ok).toBe(false);
  });
});
