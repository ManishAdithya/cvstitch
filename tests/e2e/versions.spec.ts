import { expect, test } from "@playwright/test";
import { openSample, openVersion, preview, saved } from "../support/app";

test("builds a resume from nothing and keeps it after a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Start your library" }).click();
  await page.getByRole("button", { name: "Add your details" }).click();
  await page.getByLabel("Full name").fill("Sam Example");
  await page.getByRole("button", { name: /^Projects/ }).click();
  await page.getByRole("button", { name: "Add a project" }).click();
  await page.getByLabel("Project name").fill("Lantern");
  await page.getByRole("button", { name: "Add a bullet", exact: true }).click();
  await page.getByLabel("Bullet", { exact: true }).fill("Wrote a made-up thing.");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("button", { name: "Wrote a made-up thing." })).toBeFocused();

  await page.getByRole("link", { name: "Versions" }).click();
  await page.getByRole("button", { name: "New resume" }).click();
  await page.getByRole("button", { name: "Create resume" }).click();
  await expect(page.getByText("Give this resume a name")).toBeVisible();
  await page.getByLabel("Company or name").fill("Brightwater");
  await page.getByLabel("Role").fill("Developer");
  await page.getByRole("button", { name: "Create resume" }).click();

  await expect(page.getByRole("heading", { name: "Brightwater" })).toBeVisible();
  for (const text of ["Sam Example", "Lantern", "Wrote a made-up thing."]) await expect(preview(page).getByText(text)).toBeVisible();
  await expect(preview(page).getByText("Fits on one page")).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Brightwater" })).toBeVisible();
  await expect(preview(page).getByText("Wrote a made-up thing.")).toBeVisible();
});

test("keeps the last keystrokes when the page is reloaded straight away", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Kestrel Bank");
  await saved(page);
  await page.getByRole("button", { name: /^Edit: Rebuilt/ }).click();
  await page.getByLabel("Bullet wording").fill("Typed just before closing.");
  await page.reload();
  await expect(preview(page).getByText("Typed just before closing.")).toBeVisible();
});

test("shares library edits, overrides one resume and resets it", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Kestrel Bank");
  const editor = page.getByLabel("Bullet wording");

  await page.getByRole("button", { name: /^Edit: Rebuilt/ }).click();
  await editor.fill("Only for Kestrel.");
  await expect(preview(page).getByText("Only for Kestrel.")).toBeVisible();
  await expect(page.getByText("Original in your library")).toBeVisible();

  await page.getByRole("link", { name: "Versions" }).click();
  await openVersion(page, "Lumen Maps");
  await page.getByRole("button", { name: /^Edit: Rebuilt/ }).click();
  await page.getByLabel(/Edit in all 4 resumes/).check();
  await editor.fill("Changed for everyone.");
  await expect(preview(page).getByText("Changed for everyone.")).toBeVisible();

  await page.getByRole("link", { name: "Versions" }).click();
  await openVersion(page, "Kestrel Bank");
  await expect(preview(page).getByText("Only for Kestrel.")).toBeVisible();
  await page.getByRole("button", { name: "Edit: Only for Kestrel." }).click();
  await page.getByRole("button", { name: "Reset wording" }).click();
  await expect(preview(page).getByText("Changed for everyone.")).toBeVisible();
});

test("renames, duplicates and deletes", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "General");
  await page.getByRole("button", { name: "Rename" }).click();
  await page.getByLabel("Company or name").fill("Everything");
  await page.getByRole("button", { name: "Save name" }).click();
  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(page.getByRole("heading", { name: "Everything copy" })).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete resume" }).click();
  await expect(page.getByRole("heading", { name: "Versions" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Everything/ })).toHaveCount(1);
});

test("reorders with the keyboard and keeps focus", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Northbeam");
  const down = page.getByRole("button", { name: "Move Fernway Health down" });
  await down.focus();
  await page.keyboard.press("Enter");
  await expect(down).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(down).toHaveAttribute("aria-disabled", "true");
  await expect(down).toBeFocused();
  await expect(preview(page).locator(".entry h3").nth(2)).toHaveText(/Fernway/);
  await page.getByRole("button", { name: "Move Skills section up" }).click();
  await expect(preview(page).locator(".resume h2")).toHaveText(["Summary", "Experience", "Skills", "Projects", "Education", "Certifications"]);
});

test("shows deleted items in the resumes that used them, and restores them", async ({ page }) => {
  await openSample(page);
  await page.goto("/library?kind=project");
  await page.getByRole("button", { name: /^Opsboard/ }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("It is used in Northbeam, Kestrel Bank, General.");
  await dialog.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("link", { name: "Versions" }).click();
  await openVersion(page, "Northbeam");
  await expect(preview(page).getByText("Opsboard")).toHaveCount(0);
  await expect(page.getByText("Deleted from your library, so")).toBeVisible();
  await page.getByRole("button", { name: "Restore Opsboard" }).click();
  await expect(preview(page).getByText("Opsboard")).toBeVisible();
});

test("explains a missing resume", async ({ page }) => {
  await page.goto("/edit?v=nope");
  await expect(page.getByText("This resume isn’t here")).toBeVisible();
});

test("keeps two tabs in step", async ({ page, context }) => {
  await openSample(page);
  await saved(page);
  const other = await context.newPage();
  await other.goto("/");
  await other.getByRole("button", { name: "Duplicate Northbeam" }).click();
  await expect(page.getByRole("link", { name: /^Northbeam copy/ })).toBeVisible();
});
