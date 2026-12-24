import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openSample, openVersion, preview } from "../support/app";
import { COMMON_TEMPLATE } from "../support/latex";

const choose = (page: Page, name: string, buffer: Buffer) => page.getByLabel("Resume file").setInputFiles({ name, mimeType: "application/octet-stream", buffer });
const checking = (page: Page) => expect(page.getByRole("heading", { name: "Check what we found" })).toBeFocused();

/** Prints a made-up page to a real PDF in a tab of its own. */
async function makePdf(page: Page, html: string) {
  const tab = await page.context().newPage();
  await tab.setContent(html);
  const pdf = await tab.pdf({ format: "A4" });
  await tab.close();
  return pdf;
}

const TWO_COLUMNS = `<style>body{font:14px Arial;margin:0}h2{font-size:18px;margin:12px 0 4px}main{display:grid;grid-template-columns:200px 1fr;gap:30px}p{margin:2px 0}.row{display:flex;justify-content:space-between}ul{margin:2px 0;padding-left:18px}</style>
<main><aside><h2>Contact</h2><p>meera@example.com</p><p>+91 55502 00000</p><p><a href="https://linkedin.com/in/example-meera">LinkedIn</a></p><h2>Skills</h2><p>Python</p><p>SQL</p><p>Power BI</p></aside>
<section><h1>Meera Sample</h1><p>Data Analyst</p><h2>Work Experience</h2><div class="row"><b>Example Retail</b><span>Jan 2021 – Present</span></div><p>Data Analyst</p><ul><li>Built sales dashboards that the store managers in forty towns open every morning before the first customers arrive</li><li>Trained 12 people</li></ul>
<h2>Projects</h2><p><a href="https://github.com/example-meera/stock">Stock Watch</a> | Python, SQL</p><ul><li>Warns when a shelf runs low</li></ul></section></main>`;

test("reads a two-column PDF without uploading it", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || !/^(?:blob:|data:|http:\/\/localhost)/.test(request.url())) sent.push(request.url());
  });
  const pdf = await makePdf(page, TWO_COLUMNS);
  await page.goto("/import");
  await choose(page, "resume.pdf", pdf);
  await checking(page);
  await expect(page.getByLabel("Full name")).toHaveValue("Meera Sample");
  await expect(page.getByLabel("Email")).toHaveValue("meera@example.com");
  await expect(page.getByLabel("Website links, one per line")).toHaveValue("https://linkedin.com/in/example-meera");
  await expect(page.getByLabel("Company or organisation")).toHaveValue("Example Retail");
  await expect(page.getByLabel("Role")).toHaveValue("Data Analyst");
  await expect(page.getByLabel("Bullets, one per line").first()).toHaveValue("Built sales dashboards that the store managers in forty towns open every morning before the first customers arrive\nTrained 12 people");
  await expect(page.getByLabel("Project name")).toHaveValue("Stock Watch");
  await expect(page.getByLabel("Project link")).toHaveValue("https://github.com/example-meera/stock");
  await expect(page.getByLabel("Skills", { exact: true })).toHaveValue("Python, SQL, Power BI");
  await expect(page.getByRole("heading", { name: "Not sorted" })).toHaveCount(0);
  await page.getByRole("button", { name: "Add to my library" }).click();
  await expect(preview(page).locator(".resume")).toContainText("Warns when a shelf runs low");
  expect(sent).toEqual([]);
});

const NESTED = `<style>body{font:13px Arial;margin:0}h1{text-align:center}h2{font-size:17px;margin:10px 0 4px}p{margin:2px 0}.row{display:flex;justify-content:space-between}.in{margin-left:14px}</style>
<h1>Meera Sample</h1><p>meera@example.com</p>
<h2>TECHNICAL SKILLS</h2><p>• <b>Languages:</b>Java, Python, SQL</p><p>• <b>Tools:</b>Git, Docker</p>
<h2>PROJECTS</h2>
<div class="row"><b>• StudyHub – Class Notes Platform</b><i>Nov 2024 – Present</i></div><div class="row in"><i>React, Vite, Tailwind, Node.js, Express, MongoDB</i><span><a href="https://studyhub.example.com/">Live</a> <a href="https://github.com/example/studyhub">Code</a></span></div><p class="in">◦ Built a notes platform used by 50 students</p><p class="in">◦ Added reminders</p>
<div class="row"><b>• Paper Lens – Exam Analyser</b><i>Nov 2024</i></div><div class="row in"><i>Python, FastAPI, SQLite</i><a href="https://github.com/example/lens">Code</a></div><p class="in">◦ Reads old exam papers</p>
<h2>CERTIFICATIONS AND EVENTS</h2><div class="row"><span>• <a href="https://example.com/cert">The Python Course</a>, Example Academy</span><i>Aug 2023</i></div>
<h2>LANGUAGES</h2><p>English, Marathi (read, write, speak)</p>`;

test("keeps each project whole, and edits skills one group at a time", async ({ page }) => {
  await page.goto("/import");
  await choose(page, "nested.pdf", await makePdf(page, NESTED));
  await checking(page);
  const values = (label: string) => page.getByLabel(label, { exact: true }).evaluateAll((all) => all.map((field) => (field as HTMLInputElement).value));
  expect(await values("Project name")).toEqual(["StudyHub – Class Notes Platform", "Paper Lens – Exam Analyser"]);
  expect(await values("Website link")).toEqual(["https://studyhub.example.com/", ""]);
  expect(await values("Bullets, one per line")).toEqual(["Built a notes platform used by 50 students\nAdded reminders", "Reads old exam papers"]);
  await expect(page.getByLabel("Certification", { exact: true })).toHaveValue("The Python Course");
  await expect(page.getByLabel("Link", { exact: true })).toHaveValue("https://example.com/cert");
  await expect(page.getByLabel("Section name")).toHaveValue("Languages");
  expect(await values("Group")).toEqual(["Languages", "Tools"]);
  const first = page.getByRole("group", { name: "Skill group 1" }).getByLabel("Skills");
  await first.press("End");
  await first.pressSequentially(", Go, ");
  await expect(first).toHaveValue("Java, Python, SQL, Go, ");
  await page.getByRole("button", { name: "Leave out: Tools" }).click();
  await page.getByRole("button", { name: "Add a group" }).click();
  await page.keyboard.type("Cloud");
  await page.getByRole("group", { name: "Skill group 2" }).getByLabel("Skills").fill("AWS (S3, EC2), Docker");
  await expect(page.getByRole("heading", { name: "Not sorted" })).toHaveCount(0);
  await page.getByRole("button", { name: "Add to my library" }).click();
  const resume = preview(page).locator(".resume");
  await expect(resume).toContainText("Languages: Java, Python, SQL, Go");
  await expect(resume).toContainText("Cloud: AWS (S3, EC2), Docker");
  await expect(resume).not.toContainText("Git, Docker");
  await expect(resume).toContainText("Nov 2024 – Present");
  await expect(resume.getByRole("heading", { name: "Certifications and Events" })).toBeVisible();
  await expect(resume).toContainText("English, Marathi (read, write, speak)");
});

test("reads back a PDF that this app exported", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Google");
  const bullets = await preview(page).locator(".resume li").allInnerTexts();
  const pdf = await page.pdf({ preferCSSPageSize: true });
  await page.goto("/import");
  await choose(page, "google.pdf", pdf);
  await checking(page);
  const fields = await page.getByLabel("Bullets, one per line").evaluateAll((all) => all.map((field) => (field as HTMLTextAreaElement).value));
  const tidy = (lines: string[]) => lines.map((line) => line.trim()).filter(Boolean).sort();
  expect(tidy(fields.join("\n").split("\n"))).toEqual(tidy(bullets));
  await expect(page.getByRole("heading", { name: "Not sorted" })).toHaveCount(0);
});

test("reads a .tex file, also when it is dropped on the page", async ({ page }) => {
  await page.goto("/import");
  const data = await page.evaluateHandle((source) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([source], "main.tex"));
    return transfer;
  }, COMMON_TEMPLATE);
  await page.getByText("or drop it here").dispatchEvent("drop", { dataTransfer: data });
  await checking(page);
  await expect(page.getByLabel("Full name")).toHaveValue("Ravi Testname");
  await expect(page.getByLabel("Company or organisation")).toHaveCount(2);
  // What was read can still be corrected as text.
  await page.getByRole("button", { name: "Back to the text" }).click();
  await expect(page.getByLabel("Resume text")).toHaveValue(/^Ravi Testname\n/);
});

test("explains files it cannot read", async ({ page }) => {
  await page.goto("/import");
  const alert = page.getByRole("alert").filter({ hasText: /\w/ });
  const cases: [name: string, content: Buffer | string, message: RegExp][] = [
    ["resume.docx", "PK", /Word files can't be read here/],
    ["photo.png", "x", /Choose a PDF or a \.tex file/],
    ["broken.pdf", "%PDF-1.7\nnot really", /looks damaged/],
    ["scan.pdf", await makePdf(page, `<svg width="300" height="300"><rect width="300" height="300"/></svg>`), /picture of a resume/],
    ["long.pdf", await makePdf(page, "<p style='break-after:page'>Page</p>".repeat(14)), /too long for a resume/],
    ["main.tex", "\\begin{document}\\input{work}\\end{document}", /only pulls in other files \(work\.tex\)/],
  ];
  for (const [name, content, message] of cases) {
    await choose(page, name, Buffer.from(content));
    await expect(alert).toHaveText(message);
  }
});
