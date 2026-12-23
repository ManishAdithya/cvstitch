import { describe, expect, it } from "vitest";
import { applyAction } from "@/domain/actions";
import { draftToState, isEmptyDraft, parseResume } from "@/domain/importText";
import { sortedVersions } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import { sampleState } from "@/domain/sample";

const WRAPPED = `RAVI TESTNAME
Backend Developer
Pune, Maharashtra | ravi@example.com | +91 55501 00000 | linkedin.com/in/example | github.com/example

PROFESSIONAL SUMMARY
Backend developer with four years of experience in payment systems,
mostly in Java and SQL.

WORK EXPERIENCE
Sample Payments Pvt Ltd                         Jan 2021 – Present
Senior Software Engineer
• Built the settlement service that handles two million payments a day and keeps working
when one region is down.
• Cut the nightly report from 3 hours to 20 minutes.
Software Engineer Intern | Example Retail | Bengaluru | 06/2020 - 12/2020
- Wrote tests for the checkout page

PROJECTS
Ledger Buddy | Java, Spring Boot | github.com/example/ledger
• Personal finance tracker with bank statement import.
Trail Maps (React, Node.js)
• Offline maps for walkers.

TECHNICAL SKILLS
Languages: Java, SQL, Python
Cloud: AWS (S3, EC2), Docker

EDUCATION
Sample Institute of Technology, Pune    2016 - 2020
B.Tech in Computer Science, CGPA: 8.4/10

CERTIFICATIONS
• Cloud Practitioner - Example Cloud (2022)

LANGUAGES
English, Marathi
Page 1 of 1`;

const ACADEMIC = `Meera Sample
meera@example.com

Education:
B.Sc, Physics
Example University
2019 – 2022
High School, Sample Vidyalaya, 2019, 94%

Experience
Teaching Assistant at Example University, Aug 2021 to May 2022
* Helped 40 students with lab work.

Skills
Python, MATLAB, Lab safety`;

describe("reading a pasted resume", () => {
  const draft = parseResume(WRAPPED);

  it("finds contact details", () => {
    expect(draft.profile).toMatchObject({ name: "Ravi Testname", headline: "Backend Developer", email: "ravi@example.com", phone: "+91 55501 00000", location: "Pune, Maharashtra", links: ["linkedin.com/in/example", "github.com/example"] });
    expect(draft.profile.summary).toBe("Backend developer with four years of experience in payment systems, mostly in Java and SQL.");
  });
  it("tells companies from roles in either order, and joins wrapped bullets", () => {
    expect(draft.experience).toEqual([
      {
        organisation: "Sample Payments Pvt Ltd",
        role: "Senior Software Engineer",
        start: "Jan 2021",
        end: "Present",
        bullets: ["Built the settlement service that handles two million payments a day and keeps working when one region is down.", "Cut the nightly report from 3 hours to 20 minutes."],
      },
      { organisation: "Example Retail", role: "Software Engineer Intern", start: "06/2020", end: "12/2020", bullets: ["Wrote tests for the checkout page"] },
    ]);
  });
  it("reads projects, skills, education and certifications", () => {
    expect(draft.project).toMatchObject([
      { name: "Ledger Buddy", tech: "Java, Spring Boot", url: "github.com/example/ledger" },
      { name: "Trail Maps", tech: "React, Node.js", url: "" },
    ]);
    expect(draft.skill.map(({ group, name }) => `${group}: ${name}`)).toEqual(["Languages: Java", "Languages: SQL", "Languages: Python", "Cloud: AWS (S3, EC2)", "Cloud: Docker"]);
    expect(draft.education).toEqual([{ institution: "Sample Institute of Technology", qualification: "B.Tech in Computer Science", start: "2016", end: "2020", detail: "Pune, CGPA: 8.4/10" }]);
    expect(draft.certification).toEqual([{ name: "Cloud Practitioner", issuer: "Example Cloud", year: "2022", url: "" }]);
    expect(draft.order).toEqual(["summary", "experience", "project", "skill", "education", "certification"]);
  });
  it("lists what it could not place", () => expect(draft.unsorted).toEqual(["LANGUAGES:", "English, Marathi"]));

  it("reads another common layout", () => {
    const other = parseResume(ACADEMIC);
    expect(other.education).toMatchObject([
      { qualification: "B.Sc, Physics", institution: "Example University", start: "2019", end: "2022" },
      { qualification: "High School", institution: "Sample Vidyalaya", end: "2019", detail: "94%" },
    ]);
    expect(other.experience).toEqual([{ organisation: "Example University", role: "Teaching Assistant", start: "Aug 2021", end: "May 2022", bullets: ["Helped 40 students with lab work."] }]);
    expect(other.skill.map((skill) => skill.name)).toEqual(["Python", "MATLAB", "Lab safety"]);
    expect(other.order[0]).toBe("education");
  });

  it("copes with empty, odd and very long text", () => {
    for (const text of ["", "\n\n", "•", "Experience", "Experience\n•\n•", "\u0000 }{ :::"]) expect(() => draftToState(parseResume(text), "x")).not.toThrow();
    expect(isEmptyDraft(parseResume("Experience\n\n"))).toBe(true);
    const start = performance.now();
    for (const text of ["a".repeat(60_000), "1 ".repeat(30_000), "a.".repeat(30_000), "( ".repeat(30_000), " ".repeat(30_000) + "x", `Experience\n${"Jan 2020 - ".repeat(6000)}`]) parseResume(text);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});

describe("saving an import", () => {
  it("adds everything and one resume, next to what is already there", () => {
    const before = sampleState();
    const next = applyAction(before, { type: "state/add", state: draftToState(parseResume(WRAPPED), "Imported") });
    const version = sortedVersions(next.versions).at(-1)!;
    expect(version.name).toBe("Imported");
    expect(Object.keys(next.versions)).toHaveLength(5);
    // Existing contact details are never overwritten.
    expect(next.items.profile).toBe(before.items.profile);
    const doc = resolveResume(next, version);
    expect(doc.sections.map((section) => section.kind)).toEqual(["summary", "experience", "project", "skill", "education", "certification"]);
    expect(doc.sections[1]!.entries[0]!.bullets).toHaveLength(2);
  });
});
