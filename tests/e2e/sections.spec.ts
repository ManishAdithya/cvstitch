import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openSample, openTab, openVersion, preview, saved } from "../support/app";

const libraryTab = (name: string | RegExp) => ({ name });

test("adds a section with an entry and an own field, and prints them on a resume", async ({ page }) => {
  await openSample(page);
  await page.goto("/library");
  const tabs = page.getByRole("navigation", { name: /section/i });
  await page.getByRole("button", { name: "Add or edit sections" }).click();
  await page.getByRole("button", { name: "Add Achievements" }).click();
  await expect(tabs.getByRole("button", libraryTab(/^Achievements/))).toHaveAttribute("aria-current", "true");
  await page.getByRole("button", { name: "Add an entry" }).first().click();
  await page.getByRole("textbox", { name: "Title" }).fill("Smart India Hackathon");
  await page.getByRole("button", { name: "Add a field" }).click();
  await page.getByLabel("Field name").fill("Rank");
  await page.getByLabel("Text", { exact: true }).fill("2nd of 400");
  await saved(page);
  await page.reload();
  await page.goto("/resumes");
  await openVersion(page, "Google");
  await openTab(page, "Achievements");
  await page.getByRole("checkbox", { name: /Smart India Hackathon/ }).check();
  await expect(preview(page)).toContainText("Achievements");
  await expect(preview(page)).toContainText("Rank: 2nd of 400");
});

test("adds a field to the profile", async ({ page }) => {
  await openSample(page);
  await page.goto("/library");
  await page.getByRole("button", { name: "Add a field" }).click();
  await page.getByLabel("Field name").fill("Notice period");
  await page.getByLabel("Text", { exact: true }).fill("30 days");
  await saved(page);
  await page.goto("/resumes");
  await openVersion(page, "Google");
  await expect(preview(page)).toContainText("Notice period: 30 days");
});

test("renames, removes and brings back a section", async ({ page }) => {
  await openSample(page);
  await page.goto("/library");
  const tabs = page.getByRole("navigation", { name: /section/i });
  await page.getByRole("button", { name: "Add or edit sections" }).click();
  await page.getByLabel("Name of the Experience section").fill("Work history");
  await expect(tabs.getByRole("button", libraryTab(/^Work history/))).toBeVisible();
  await page.getByRole("button", { name: "Remove the Certifications section" }).click();
  await expect(tabs.getByRole("button", libraryTab(/^Certifications/))).toHaveCount(0);
  await saved(page);
  const editor = async () => {
    await page.goto("/resumes");
    await openVersion(page, "Google");
  };
  await editor();
  await expect(preview(page)).toContainText("Work history");
  await expect(preview(page)).not.toContainText("Certifications");
  await page.goto("/library");
  await page.getByRole("button", { name: "Add or edit sections" }).click();
  await page.getByRole("button", { name: "Bring back Certifications" }).click();
  await saved(page);
  await editor();
  await expect(preview(page)).toContainText("Certifications");
});

/** As if the examples had been loaded before this version of the app. */
const comeBack = async (page: Page) => {
  await openSample(page);
  await saved(page);
  await page.evaluate(() => localStorage.removeItem("cvstitch-examples-cleared"));
  await page.reload();
};

test("takes the examples out of the library and the resumes by itself, for good", async ({ page }) => {
  await comeBack(page);
  await expect(page.getByRole("heading", { name: "No resumes yet" })).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "No resumes yet" })).toBeVisible();
  for (const kind of ["experience", "project", "skill", "education", "certification"]) {
    await page.goto(`/library?kind=${kind}`);
    await expect(page.getByRole("heading", { name: /^No .* yet$/ })).toBeVisible();
  }
  await page.goto("/library");
  await expect(page.getByRole("button", { name: "Add your details" })).toBeVisible();
});

test("can bring the examples back with undo, and then leaves them", async ({ page }) => {
  await comeBack(page);
  await page.getByRole("button", { name: /^Undo/ }).last().click();
  await expect(page.getByRole("link", { name: /^Google/ })).toHaveCount(1);
  await saved(page);
  await page.reload();
  await expect(page.getByRole("link", { name: /^Google/ })).toHaveCount(1);
});

test("deletes everything after asking, and can undo it", async ({ page }) => {
  await openSample(page);
  await page.goto("/library?kind=experience");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Nalampur Health")).toBeVisible();
  await page.getByRole("button", { name: "Delete everything" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByRole("heading", { name: /^No experience yet$/ })).toBeVisible();
  await page.getByRole("button", { name: /^Undo/ }).last().click();
  await expect(page.getByText("Nalampur Health")).toBeVisible();
});
