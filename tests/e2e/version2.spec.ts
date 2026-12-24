import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { openSample, openTab, openVersion, preview, saved } from "../support/app";

const library = (page: Page) => page.getByRole("region", { name: "Library" });
const undo = (page: Page) => page.getByRole("button", { name: "Undo", exact: true }).filter({ visible: true }).first();
const redo = (page: Page) => page.getByRole("button", { name: "Redo", exact: true }).filter({ visible: true }).first();

async function drag(page: Page, from: Locator, to: Locator, below = false) {
  await from.scrollIntoViewIfNeeded();
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + 60, a.y + 8);
  await page.mouse.down();
  await page.mouse.move(b.x + 60, below ? b.y + b.height - 2 : b.y + 2, { steps: 12 });
  await page.mouse.up();
}

test.describe("undo and redo", () => {
  test("brings back a deleted resume, also after leaving the page", async ({ page }) => {
    await openSample(page);
    await page.getByRole("button", { name: "Delete Google" }).click();
    await page.getByRole("button", { name: "Delete resume" }).click();
    const card = page.getByRole("link", { name: /^Google/ });
    await expect(card).toHaveCount(0);
    await expect(page.getByTestId("undo-note")).toContainText("Deleted Google");
    await page.getByTestId("undo-note").getByRole("button", { name: "Undo" }).click();
    await expect(card).toBeVisible();
    await saved(page);
    await page.reload();
    await expect(card).toBeVisible();
    await expect(undo(page)).toHaveAttribute("aria-disabled", "true");
  });

  test("works from the keyboard, also while typing", async ({ page }) => {
    await openSample(page);
    await openVersion(page, "Google");
    const bullet = preview(page).getByText(/^Moved 60 screens/);
    await library(page).getByRole("checkbox", { name: /^Moved 60/ }).click();
    await expect(bullet).toHaveCount(0);
    await page.keyboard.press("Control+z");
    await expect(bullet).toBeVisible();
    await page.keyboard.press("Control+Shift+z");
    await expect(bullet).toHaveCount(0);
    await page.keyboard.press("Control+z");
    await page.keyboard.press("Control+y");
    await expect(bullet).toHaveCount(0);

    await page.getByRole("button", { name: /^Edit: Set up Playwright/ }).click();
    await page.keyboard.type(" Extra words.");
    await expect(preview(page).getByText(/Extra words/)).toBeVisible();
    await page.keyboard.press("Control+z");
    await expect(preview(page).getByText(/Extra words/)).toHaveCount(0);
    await expect(page.getByLabel("Bullet wording")).toHaveValue(/every pull request\.$/);
    await expect(bullet).toHaveCount(0);
  });

  test("an empty new bullet leaves no step behind", async ({ page }) => {
    await openSample(page);
    await openVersion(page, "Google");
    const before = await undo(page).getAttribute("title");
    await page.getByRole("button", { name: "Add a bullet to Nalampur Health" }).click();
    await page.keyboard.press("Escape");
    await expect(library(page).getByText("Empty bullet")).toHaveCount(0);
    await expect(undo(page)).toHaveAttribute("title", before!);
    await expect(redo(page)).toHaveAttribute("aria-disabled", "true");
  });

  test("a change in another tab clears it, so that work is never undone from here", async ({ page, context }) => {
    await openSample(page);
    const other = await context.newPage();
    await other.goto("/resumes");
    await other.getByRole("button", { name: "Duplicate Google" }).click();
    await expect(page.getByRole("link", { name: /^Google copy/ })).toBeVisible();
    await expect(undo(page)).toHaveAttribute("aria-disabled", "true");
  });
});

test.describe("dragging inside sections", () => {
  test.beforeEach(async ({ page }) => {
    await openSample(page);
    await openVersion(page, "Google");
    await page.waitForTimeout(900);
  });
  const jobs = (page: Page) => preview(page).locator("[data-section=experience] h3");
  const firstJob = (page: Page) => preview(page).locator("[data-section=experience] .entry").first().locator("li");

  test("moves bullets on the page, and undo puts them back", async ({ page }) => {
    const before = await firstJob(page).allTextContents();
    await drag(page, firstJob(page).nth(2), firstJob(page).first());
    await expect(firstJob(page)).toHaveText([before[2]!, before[0]!, before[1]!, before[3]!]);
    await undo(page).click();
    await expect(firstJob(page)).toHaveText(before);
  });

  test("moves jobs on the page", async ({ page }) => {
    await drag(page, jobs(page).nth(1), jobs(page).first());
    await expect(jobs(page)).toHaveText([/^Margika/, /^Nalampur/, /^Kaveripur/]);
  });

  test("moves bullets and projects in the library, without ticking or opening them", async ({ page }) => {
    const before = await firstJob(page).allTextContents();
    const row = (text: string) => library(page).locator("[data-drag=bullet]").filter({ hasText: text });
    await drag(page, row(before[0]!), row(before[1]!), true);
    await expect(firstJob(page)).toHaveText([before[1]!, before[0]!, before[2]!, before[3]!]);
    await expect(page.getByLabel("Bullet wording")).toHaveCount(0);

    await openTab(page, "Projects");
    const names = preview(page).locator("[data-section=project] h3");
    const item = (text: string) => library(page).locator("[data-drag=item]").filter({ hasText: text }).locator("label").first();
    await drag(page, item("Opsboard"), item("Rail Timetable"));
    await expect(names).toHaveText([/^Opsboard/, /^Rail/, /^Papertrail/]);
  });

  test("scrolls the library when dragging to its edge", async ({ page }) => {
    const grip = library(page).locator("[data-drag=item] [data-handle]").first();
    const box = (await grip.boundingBox())!;
    const panel = (await library(page).boundingBox())!;
    await page.mouse.move(box.x + 5, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + 5, panel.y + panel.height - 6, { steps: 8 });
    await expect.poll(() => library(page).evaluate((node) => node.scrollTop)).toBeGreaterThan(150);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(jobs(page).first()).toHaveText(/^Nalampur/);
  });
});

test("matches a job post, and adds what is missing from the library", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Google");
  await openTab(page, "Match a job post");
  const field = page.getByLabel("Paste the job post");
  await field.fill("We need TypeScript, Playwright and Svelte. Kubernetes is a plus.");
  await expect(page.getByRole("heading", { name: "2 of 4 keywords are on this resume" })).toBeVisible();
  await page.getByRole("button", { name: "Add to resume: Gridnotes" }).click();
  await expect(page.getByRole("heading", { name: "3 of 4 keywords are on this resume" })).toBeFocused();
  await expect(preview(page).getByText("Gridnotes")).toBeVisible();
  await page.getByRole("button", { name: "Add as a skill: Kubernetes" }).click();
  await expect(page.getByLabel("Skill", { exact: true })).toHaveValue("Kubernetes");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("heading", { name: "4 of 4 keywords are on this resume" })).toBeVisible();
  await saved(page);
  await page.reload();
  await openTab(page, "Match a job post");
  await expect(field).toHaveValue(/Kubernetes is a plus/);
});

test("downloads Word and LaTeX files", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Google");
  const get = async (name: string) => {
    const waiting = page.waitForEvent("download");
    await page.getByRole("button", { name }).click();
    const file = await waiting;
    return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
  };
  const word = await get("Word (.docx)");
  expect(word.name).toBe("Ananya Iyer - Google.docx");
  expect(word.bytes.subarray(0, 4).toString("latin1")).toBe("PK\u0003\u0004");
  const tex = await get("LaTeX (.tex)");
  expect(tex.name).toBe("Ananya Iyer - Google.tex");
  expect(tex.bytes.toString("utf8")).toContain("cutting failed bookings by 31\\%");
});

test("imports a pasted resume after a check", async ({ page }) => {
  await page.goto("/resumes");
  await page.getByRole("link", { name: "Import a resume" }).click();
  await page.getByRole("button", { name: "Sort it for me" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Paste your resume first." })).toBeVisible();
  await page.getByLabel("Resume text").fill("Ravi Testname\nravi@example.com\n\nExperience\nSample Payments | Developer | Jan 2021 - Present\n• Built the settlement service.\n\nSkills\nJava, SQL\n\nHobbies\nChess");
  await page.getByRole("button", { name: "Sort it for me" }).click();
  await expect(page.getByRole("heading", { name: "Check what we found" })).toBeFocused();
  await expect(page.getByLabel("Full name")).toHaveValue("Ravi Testname");
  await expect(page.getByLabel("Section name")).toHaveValue("Hobbies");
  await expect(page.getByLabel("Text", { exact: true })).toHaveValue("Chess");
  await page.getByLabel("Company or organisation").fill("Sample Pay");
  await page.getByLabel("Skills", { exact: true }).fill("SQL");
  await page.getByLabel("Resume name").fill("Old one");
  await page.getByRole("button", { name: "Add to my library" }).click();
  await expect(page.getByRole("heading", { name: "Old one", level: 1 })).toBeVisible();
  const sheet = preview(page).locator(".resume");
  await expect(sheet).toContainText("Sample Pay, Developer");
  await expect(sheet).toContainText("Built the settlement service.");
  await expect(sheet).toContainText("SQL");
  await expect(sheet).toContainText("Chess");
  await expect(sheet).not.toContainText("Java");
  await undo(page).click();
  await expect(page.getByRole("heading", { name: /This resume isn.t here/ })).toBeVisible();
});
