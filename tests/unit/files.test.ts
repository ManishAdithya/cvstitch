import { describe, expect, it } from "vitest";
import { latexToText } from "@/domain/fromLatex";
import { parseResume } from "@/domain/importText";
import { pdfToText } from "@/domain/pdfText";
import type { PdfLink, PdfPiece } from "@/domain/pdfText";
import { sortedVersions } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import { sampleState } from "@/domain/sample";
import { toLatex } from "@/domain/toLatex";
import { COMMON_TEMPLATE, MODERNCV } from "../support/latex";

const read = (source: string) => parseResume(latexToText(source).text);
const inDocument = (body: string) => latexToText(`\\begin{document}${body}\\end{document}`).text;

describe("reading a .tex file", () => {
  it("follows the file's own commands", () => {
    const draft = read(COMMON_TEMPLATE);
    expect(draft.profile).toMatchObject({ name: "Ravi Testname", email: "ravi@example.com", phone: "+91 55501 00000", links: ["https://linkedin.com/in/example-ravi", "https://github.com/example-ravi"] });
    expect(draft.experience).toEqual([
      {
        organisation: "Sample Payments",
        role: "Backend Developer",
        location: "Pune, India",
        start: "June 2020",
        end: "Present",
        bullets: ["Cut report time by 40% using Java & SQL, for a team that runs forty reports every night across 3 regions", "Wrote the team guide"],
      },
      { organisation: "Example Retail", role: "Software Intern", location: "Bengaluru, India", start: "Jan. 2020", end: "May 2020", bullets: ["Tested the checkout page"] },
    ]);
    expect(draft.project).toEqual([{ name: "Ledger Buddy", tech: "Java, Spring Boot", url: "https://github.com/example-ravi/ledger", website: "", date: "June 2021", bullets: ["Imports bank statements"] }]);
    expect(draft.skill.map(({ group, name }) => `${group}: ${name}`)).toEqual(["Languages: Java", "Languages: SQL", "Languages: C#", "Tools: Git", "Tools: Docker"]);
    expect(draft.education).toMatchObject([{ institution: "Sample Institute of Technology", qualification: "B.Tech in Computer Science", start: "Aug. 2016", end: "May 2020" }]);
    expect(draft.unsorted).toEqual([]);
  });

  it("knows the commands of resume classes", () => {
    const draft = read(MODERNCV);
    expect(draft.profile).toMatchObject({ name: "Meera Sample", headline: "Data Analyst", email: "meera@example.com", phone: "+91 55502 00000", links: ["https://linkedin.com/in/example-meera"] });
    expect(draft.experience).toEqual([{ organisation: "Example Retail", role: "Data Analyst", location: "Kochi", start: "2021", end: "Present", bullets: ["Weekly reports:", "Built sales dashboards", "Trained 12 people"] }]);
    expect(draft.education).toMatchObject([{ qualification: "B.Sc in Statistics", institution: "Example University", start: "2017", end: "2020" }]);
    expect(draft.skill).toHaveLength(4);
  });

  it("reads back every resume this app exports", () => {
    const state = sampleState();
    for (const version of sortedVersions(state.versions)) {
      const doc = resolveResume(state, version);
      const draft = read(toLatex(doc));
      const bullets = (kind: string) => doc.sections.filter((section) => section.kind === kind).flatMap((section) => section.entries.flatMap((entry) => entry.bullets.map((bullet) => bullet.text)));
      expect(draft.profile.name).toBe(doc.name);
      expect(draft.experience.flatMap((job) => job.bullets)).toEqual(bullets("experience"));
      expect(draft.project.flatMap((project) => project.bullets)).toEqual(bullets("project"));
      expect(draft.unsorted).toEqual([]);
    }
  });

  it("tells lists inside lists apart", () => {
    const draft = read("\\begin{document}\\section{Projects}\\begin{itemize}\\item \\textbf{StudyHub -- Notes Platform} \\hfill Nov 2024 \\\\ React, Node.js \\begin{itemize}\\item Built it\\item Ran it\\end{itemize}\\item \\textbf{Lens} \\hfill 2023 \\begin{itemize}\\item Reads scans\\end{itemize}\\end{itemize}\\end{document}");
    expect(draft.project).toMatchObject([{ name: "StudyHub – Notes Platform", tech: "React, Node.js", date: "Nov 2024", bullets: ["Built it", "Ran it"] }, { name: "Lens", date: "2023", bullets: ["Reads scans"] }]);
  });

  it("handles symbols, accents, comments and definitions with a default", () => {
    expect(inDocument("Jos\\'e Mu\\~noz, caf\\'{e} \\& 50\\% -- \\$5~k % hidden\n\nnext")).toBe("José Muñoz, café & 50% – $5 k\nnext");
    expect(inDocument("\\newcommand{\\at}[2][Pune]{#2 in #1}\\at{Built} and \\at[Kochi]{Sold}")).toBe("Built in Pune and Sold in Kochi");
    expect(inDocument("\\begin{itemize}\\item One\\item Two\n\\end{itemize}After")).toBe("• One\n• Two\n\nAfter");
  });

  it("names the files it cannot open", () => {
    expect(latexToText("\\begin{document}\\input{sections/work}\\include{skills}\\end{document}")).toEqual({ text: "", missing: ["sections/work", "skills"] });
  });

  it("stops on endless, broken and huge files", () => {
    const start = performance.now();
    for (const body of ["\\newcommand{\\a}{\\a\\a}\\a", "\\def\\a#1{\\a{#1#1}}\\a{xx}", "{".repeat(50_000), "\\textbf{".repeat(20_000), "\\href{".repeat(20_000), "\\", "\\begin{", "\\item[", "x ".repeat(200_000), "\\newcommand{\\b}{\\c\\c\\c\\c}\\newcommand{\\c}{\\d\\d\\d\\d}\\newcommand{\\d}{\\b\\b}\\b"]) {
      expect(() => (latexToText(body), inDocument(body))).not.toThrow();
    }
    expect(performance.now() - start).toBeLessThan(5000);
  });
});

const at = (x: number, y: number, text: string, size = 10): PdfPiece => ({ text, x, y, size, width: text.length * size * 0.5 });
const over = (piece: PdfPiece, url: string): PdfLink => ({ url, left: piece.x, right: piece.x + piece.width, bottom: piece.y - 2, top: piece.y + piece.size });

describe("putting PDF text back in order", () => {
  it("joins wrapped bullets, keeps dates apart and writes out project links", () => {
    const project = at(40, 690, "Ledger Buddy");
    const text = pdfToText([
      {
        pieces: [
          at(200, 800, "Ravi Testname", 20), at(40, 760, "Experience", 13), at(40, 745, "Sample Payments, Developer"), at(480, 745, "2021 – 2023"),
          at(40, 732, "•"), at(52, 732, "Built the settlement service that handles two million payments a day and"), at(52, 720, "Keeps working when a region is down"),
          at(40, 705, "Projects", 13), project, at(40, 677, "•"), at(52, 677, "Imports bank statements"),
        ],
        links: [over(project, "https://github.com/example/ledger")],
      },
    ]);
    expect(text.split("\n")).toEqual([
      "Ravi Testname", "Experience", "Sample Payments, Developer\t2021 – 2023",
      "• Built the settlement service that handles two million payments a day and Keeps working when a region is down", "",
      "Projects", "Ledger Buddy\thttps://github.com/example/ledger", "• Imports bank statements",
    ]);
  });

  it("keeps the links of entries that have a bullet mark, and drops icons", () => {
    const cert = at(52, 745, "Python Course");
    const code = at(500, 700, "\u0080 Live");
    const text = pdfToText([{ pieces: [at(40, 760, "Certifications", 13), at(40, 745, "•"), cert, at(118, 745, ", Example Academy"), at(480, 745, "Aug 2023"), at(40, 730, "Projects", 13), at(40, 712, "•"), at(52, 712, "StudyHub"), at(480, 712, "Nov 2024"), at(52, 700, `${"Long Technology Name, ".repeat(5)}Java`, 6), code, at(52, 688, "◦"), at(64, 688, "Built it")], links: [over(cert, "https://example.com/cert"), over(code, "https://studyhub.example.com")] }]);
    const draft = parseResume(text);
    expect(draft.certification).toEqual([{ name: "Python Course", issuer: "Example Academy", year: "Aug 2023", url: "https://example.com/cert" }]);
    expect(draft.project).toMatchObject([{ name: "StudyHub", date: "Nov 2024", url: "https://studyhub.example.com", bullets: ["Built it"] }]);
  });

  it("reads two columns one after the other, also across pages", () => {
    const text = pdfToText([
      { pieces: [at(40, 780, "Contact", 12), at(220, 790, "Meera Sample", 20), at(40, 765, "meera@example.com"), at(40, 740, "Skills", 12), at(40, 725, "Python"), at(220, 740, "Experience", 12), at(220, 725, "Example Retail, Analyst"), at(480, 725, "2021 – 2023"), at(40, 710, "SQL"), at(220, 710, "• Built dashboards")], links: [] },
      { pieces: [at(40, 780, "Excel"), at(220, 780, "• Trained 12 people")], links: [] },
    ]);
    const draft = parseResume(text);
    expect(draft.profile).toMatchObject({ name: "Meera Sample", email: "meera@example.com" });
    expect(draft.skill.map((skill) => skill.name)).toEqual(["Python", "SQL", "Excel"]);
    expect(draft.experience).toEqual([{ organisation: "Example Retail", role: "Analyst", start: "2021", end: "2023", bullets: ["Built dashboards", "Trained 12 people"] }]);
  });

  it("uses the address of an icon that has no text", () => {
    const link = { url: "https://github.com/example", left: 200, right: 210, bottom: 768, top: 780 };
    expect(pdfToText([{ pieces: [at(40, 800, "Ravi Testname"), at(40, 770, "ravi@example.com"), at(200, 770, "\uf09b")], links: [link] }])).toBe("Ravi Testname\nravi@example.com\thttps://github.com/example");
  });

  it("copes with an empty page", () => expect(pdfToText([{ pieces: [], links: [] }])).toBe(""));
});

it("turns list marks that were drawn as shapes into bullets", () => {
  const dots = [{ left: 42, right: 46, y: 703.3 }, { left: 42, right: 46, y: 691.3 }, { left: 300, right: 304, y: 691.3 }];
  expect(pdfToText([{ pieces: [at(40, 715, "Experience", 13), at(54, 700, "Built dashboards"), at(54, 688, "Trained 12 people")], links: [], dots }])).toBe("Experience\n• Built dashboards\n• Trained 12 people");
});
