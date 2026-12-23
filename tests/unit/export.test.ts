import { describe, expect, it } from "vitest";
import { sortedVersions } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import type { ResumeDocument } from "@/domain/resolveResume";
import { sampleState } from "@/domain/sample";
import { docxFiles, toDocx } from "@/domain/toDocx";
import { escapeLatex, toLatex } from "@/domain/toLatex";
import { crc32 } from "@/domain/zip";

const state = sampleState();
const doc = resolveResume(state, sortedVersions(state.versions)[0]!);
const odd: ResumeDocument = { ...doc, name: 'A & B <"c">', sections: [{ kind: "summary", title: "50% & more_", text: "x\u0000 \ud800 {y} \\ #1\nnext", entries: [], groups: [] }] };

describe("LaTeX", () => {
  it("escapes every special character once", () => {
    expect(escapeLatex("50% of $5 & #1 a_b {c} \\ ~ ^")).toBe("50\\% of \\$5 \\& \\#1 a\\_b \\{c\\} \\textbackslash{} \\textasciitilde{} \\textasciicircum{}");
    expect(escapeLatex("2019 – 2021 “hi”")).toBe("2019 -- 2021 ``hi''");
  });
  it("holds all the text, with balanced braces and environments", () => {
    const tex = toLatex(doc);
    for (const section of doc.sections) for (const entry of section.entries) for (const bullet of entry.bullets) expect(tex).toContain(escapeLatex(bullet.text));
    for (const text of [tex, toLatex(odd), toLatex({ ...doc, name: "", contact: [], links: [], sections: [] })]) {
      const bare = text.replace(/\\[{}\\]/g, "");
      expect(bare.split("{").length).toBe(bare.split("}").length);
      expect(text.split("\\begin{").length).toBe(text.split("\\end{").length);
    }
    expect(tex).toContain("\\href{https://code.example.com/rail}{code.example.com/rail}");
  });
});

describe("Word", () => {
  it("uses real headings, bullets and links", () => {
    const files = docxFiles(doc);
    const xml = files["word/document.xml"]!;
    expect(xml.split('w:val="Heading1"').length - 1).toBe(doc.sections.length);
    expect(xml.split('w:val="ListBullet"').length - 1).toBe(doc.sections.flatMap((s) => s.entries).flatMap((e) => e.bullets).length);
    const used = [...xml.matchAll(/r:id="(link\d+)"/g)].map((hit) => hit[1]);
    for (const id of used) expect(files["word/_rels/document.xml.rels"]).toContain(`Id="${id}"`);
  });
  it("leaves out characters XML cannot hold", () => {
    const xml = docxFiles(odd)["word/document.xml"]!;
    expect(xml).toContain("A &amp; B &lt;&quot;c&quot;&gt;");
    expect(xml).not.toMatch(/[\u0000-\u0009\ud800-\udfff]/);
  });
  it("is a valid zip", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    const bytes = toDocx(doc);
    const view = new DataView(bytes.buffer);
    const end = bytes.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint32(view.getUint32(end + 16, true), true)).toBe(0x02014b50);
  });
});
