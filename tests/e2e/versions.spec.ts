import { expect, test } from "@playwright/test";
import { openSample, openTab, openVersion, preview, saved } from "../support/app";

test("starts from the landing page, builds a resume and keeps it after a reload", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Send the right resume.");
  await page.getByRole("link", { name: "Start a resume" }).first().click();
  await page.getByRole("button", { name: "Create resume" }).click();
  await expect(page.getByText("Give this resume a name")).toBeVisible();
  await page.getByLabel("Company or name").fill("Brightwater");
  await page.getByLabel("Role").fill("Developer");
  await page.getByRole("button", { name: "Create resume" }).click();
  await expect(page.getByRole("heading", { name: "Brightwater" })).toBeVisible();

  await page.getByRole("button", { name: "Add your details" }).click();
  await page.getByLabel("Full name").fill("Sam Example");
  await page.getByRole("button", { name: "Done" }).click();
  await openTab(page, "Projects");
  await page.getByRole("button", { name: "Add a project" }).click();
  await page.getByLabel("Project name").fill("Lantern");
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Add a bullet to Lantern" }).click();
  await page.getByLabel("Bullet wording").fill("Wrote a made-up thing.");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("button", { name: "Edit: Wrote a made-up thing." })).toBeFocused();

  for (const text of ["Sam Example", "Lantern", "Wrote a made-up thing."]) await expect(preview(page).getByText(text)).toBeVisible();
  await expect(page.getByText("Fits", { exact: true })).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(preview(page).getByText("Wrote a made-up thing.")).toBeVisible();
});

test("adds, edits and deletes in the library", async ({ page }) => {
  await page.goto("/library?kind=skill");
  await page.getByRole("button", { name: "Add a skill" }).click();
  await page.getByLabel("Skill", { exact: true }).fill("Knitting");
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Knitting" }).click();
  await page.getByLabel("Skill", { exact: true }).fill("Weaving");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("No skills yet")).toBeVisible();
});

test("throws away an added bullet that was never written", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Google");
  const rows = page.getByRole("button", { name: /^Edit: / });
  const before = await rows.count();
  await page.getByRole("button", { name: "Add a bullet to Nalampur Health" }).click();
  await page.getByRole("button", { name: /^Edit: Moved 60/ }).click();
  await expect(rows).toHaveCount(before - 1);
  await page.keyboard.press("Escape");
  await expect(rows).toHaveCount(before);
});

test("keeps the last keystrokes when the page is reloaded straight away", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Microsoft");
  await saved(page);
  await page.getByRole("button", { name: /^Edit: Rebuilt/ }).click();
  await page.getByLabel("Bullet wording").fill("Typed just before closing.");
  await page.reload();
  await expect(preview(page).getByText("Typed just before closing.")).toBeVisible();
});

test("shares library edits, overrides one resume and resets it", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Microsoft");
  const editor = page.getByLabel("Bullet wording");

  await page.getByRole("button", { name: /^Edit: Rebuilt/ }).click();
  await editor.fill("Only for Microsoft.");
  await expect(preview(page).getByText("Only for Microsoft.")).toBeVisible();
  await expect(page.getByText("Reworded for this resume. In your library:")).toBeVisible();

  await page.getByRole("link", { name: "My resumes" }).click();
  await openVersion(page, "VISA");
  await page.getByRole("button", { name: /^Edit: Rebuilt/ }).click();
  await page.getByLabel(/Edit in all 4 resumes/).check();
  await editor.fill("Changed for everyone.");
  await expect(preview(page).getByText("Changed for everyone.")).toBeVisible();

  await page.getByRole("link", { name: "My resumes" }).click();
  await openVersion(page, "Microsoft");
  await expect(preview(page).getByText("Only for Microsoft.")).toBeVisible();
  await page.getByRole("button", { name: "Edit: Only for Microsoft." }).click();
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
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete resume" }).click();
  await expect(page.getByRole("heading", { name: "My resumes" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Everything/ })).toHaveCount(1);
});

test("reorders with the keyboard and keeps focus", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Google");
  const down = page.getByRole("button", { name: "Move Nalampur Health down" });
  await down.focus();
  await page.keyboard.press("Enter");
  await expect(down).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(down).toHaveAttribute("aria-disabled", "true");
  await expect(down).toBeFocused();
  await expect(preview(page).locator(".entry h3").nth(2)).toHaveText(/Nalampur/);
  await page.getByRole("button", { name: "Move Skills section up" }).click();
  await expect(preview(page).locator(".resume h2")).toHaveText(["Profile", "Experience", "Skills", "Projects", "Education", "Certifications"]);
  await page.getByRole("button", { name: /^Edit: Moved 60/ }).click();
  await page.getByRole("button", { name: /^Move Moved 60.* up$/ }).click();
  await expect(preview(page).locator(".entry").nth(2).locator("li").first()).toHaveText(/^Moved 60/);
});

test("shows deleted items in the resumes that used them, and restores them", async ({ page }) => {
  await openSample(page);
  await page.goto("/library?kind=project");
  await page.getByRole("button", { name: /^Opsboard/ }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("It is used in Google, Microsoft, General.");
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("link", { name: "My resumes" }).click();
  await openVersion(page, "Google");
  await expect(preview(page).getByText("Opsboard")).toHaveCount(0);
  await expect(page.getByText("Something this resume used in Projects was deleted.")).toBeVisible();
  await page.getByRole("button", { name: "Show", exact: true }).click();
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
  await other.goto("/resumes");
  await other.getByRole("button", { name: "Duplicate Google" }).click();
  await expect(page.getByRole("link", { name: /^Google copy/ })).toBeVisible();
});
