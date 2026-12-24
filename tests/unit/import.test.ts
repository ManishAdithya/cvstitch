import { describe, expect, it } from "vitest";
import { applyAction } from "@/domain/actions";
import { draftToState, isEmptyDraft, parseResume, splitSkills } from "@/domain/importText";
import { sortedVersions } from "@/domain/queries";
import { parseBackup, toBackup } from "@/domain/backup";
import { allSections } from "@/domain/sections";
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

/** Every entry has a mark, and the points inside have another one. */
const NESTED = `Meera Sample
EDUCATION
• Sample Vishwa Vidyapeetham, Pune Campus\t2021 – 2025
B.Tech in Computer Science
PROJECTS
• StudyHub – Class Notes Platform\tNov 2024 – Present
React, Vite, Tailwind, Node.js, Express 5, MongoDB Atlas, JWT, Object Store\thttps://studyhub.example.com/ https://github.com/example/studyhub
◦ Built a notes platform used by 50 students.
◦ Added sign-in and reminders.
• Paper Lens – Exam Analyser\tNov 2024
Python, FastAPI, SQLite\thttps://github.com/example/lens
◦ Reads scans in 2024 and older formats.
EXPERIENCE
• Team Sample [ ] – Mobile Security Team\t2022 – 2023
Security Researcher\tPune, Maharashtra
◦ Studied a sample app.
◦ Ran workshops.
CERTIFICATIONS AND EVENTS
• 100 Days of Code: The Python Course\thttps://example.com/cert , Example Academy\tAug 2023
• App Testing – Expert Edition, Example Academy\tJul 2023
• Attended Example Conf 2024 (talks, workshops and contests)\tMar 2024`;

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
      { organisation: "Example Retail", role: "Software Engineer Intern", location: "Bengaluru", start: "06/2020", end: "12/2020", bullets: ["Wrote tests for the checkout page"] },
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
    expect(draft.order).toEqual(["summary", "experience", "project", "skill", "education", "certification", draft.own[0]!.kind]);
  });
  it("keeps sections it does not know", () => {
    expect(draft.own).toMatchObject([{ title: "Languages", entries: [{ title: "", detail: "English, Marathi" }] }]);
    expect(draft.unsorted).toEqual([]);
    expect(parseResume("Skills\nJava\nReferences\nAvailable on request").unsorted).toEqual(["References:", "Available on request"]);
    expect(parseResume("Awards\n• Won a quiz\n• Won a race").own[0]!.entries).toMatchObject([{ title: "", bullets: ["Won a quiz", "Won a race"] }]);
    expect(parseResume("Awards\n• Quiz winner, Example Club\tMar 2024\n• Race winner\t2023").own[0]!.entries).toMatchObject([{ title: "Quiz winner, Example Club", date: "Mar 2024" }, { title: "Race winner", date: "2023" }]);
  });

  it("tells entries from the points inside them when both have marks", () => {
    const nested = parseResume(NESTED);
    expect(nested.project).toEqual([
      { name: "StudyHub – Class Notes Platform", tech: "React, Vite, Tailwind, Node.js, Express 5, MongoDB Atlas, JWT, Object Store", url: "https://github.com/example/studyhub", website: "https://studyhub.example.com/", date: "Nov 2024 – Present", bullets: ["Built a notes platform used by 50 students.", "Added sign-in and reminders."] },
      { name: "Paper Lens – Exam Analyser", tech: "Python, FastAPI, SQLite", url: "https://github.com/example/lens", website: "", date: "Nov 2024", bullets: ["Reads scans in 2024 and older formats."] },
    ]);
    expect(nested.experience).toEqual([{ organisation: "Team Sample – Mobile Security Team", role: "Security Researcher", start: "2022", end: "2023", location: "Pune, Maharashtra", bullets: ["Studied a sample app.", "Ran workshops."] }]);
    expect(nested.education).toEqual([{ qualification: "B.Tech in Computer Science", institution: "Sample Vishwa Vidyapeetham", start: "2021", end: "2025", detail: "Pune Campus" }]);
    expect(nested.certification).toEqual([
      { name: "100 Days of Code: The Python Course", issuer: "Example Academy", year: "Aug 2023", url: "https://example.com/cert" },
      { name: "App Testing – Expert Edition", issuer: "Example Academy", year: "Jul 2023", url: "" },
      { name: "Attended Example Conf 2024 (talks, workshops and contests)", issuer: "", year: "Mar 2024", url: "" },
    ]);
    expect(nested.titles).toEqual({ certification: "Certifications and Events" });
    expect(nested.unsorted).toEqual([]);
  });

  it("starts an entry at each marked line that ends with a date", () => {
    const { experience, project } = parseResume("Experience\n• Example Retail, Analyst\t2021 – 2023\n• Built dashboards\n• Sample Bank, Intern\t2020 – 2021\n• Wrote reports\nProjects\n• Trail Maps: Offline maps for people who walk.\n• Ledger Buddy: Personal finance tracker.");
    expect(experience).toMatchObject([{ organisation: "Example Retail", role: "Analyst", bullets: ["Built dashboards"] }, { organisation: "Sample Bank", role: "Intern", bullets: ["Wrote reports"] }]);
    expect(project).toMatchObject([{ name: "Trail Maps", bullets: ["Offline maps for people who walk."] }, { name: "Ledger Buddy", bullets: ["Personal finance tracker."] }]);
  });

  it("splits a line of skills", () => expect(splitSkills("Java, AWS (S3, EC2), java, and Go,")).toEqual(["Java", "AWS (S3, EC2)", "Go"]));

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
    expect(doc.sections.map((section) => section.kind)).toEqual(["summary", "experience", "project", "skill", "education", "certification", expect.stringMatching(/^own-/)]);
    expect(doc.sections.at(-1)).toMatchObject({ title: "Languages", entries: [{ title: "", detail: "English, Marathi" }] });
    // A second import uses the same section again.
    const again = applyAction(next, { type: "state/add", state: draftToState(parseResume(WRAPPED), "Again", next.items) });
    expect(allSections(again.items).filter((section) => section.title === "Languages")).toHaveLength(1);
    expect(resolveResume(again, sortedVersions(again.versions).at(-1)!).sections.at(-1)!.title).toBe("Languages");
    const saved = parseBackup(JSON.stringify(toBackup(again)));
    expect(saved.ok && saved.state).toEqual(again);
    expect(doc.sections[1]!.entries[0]!.bullets).toHaveLength(2);
  });
});
