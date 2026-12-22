import { expect, test } from "@playwright/test";
import { openSample, openVersion } from "../support/app";

test("switches between editing and preview, and warns in both", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "General");
  const view = page.getByRole("group", { name: "View" });
  await expect(view.getByText(/lines run past page one/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Export PDF" })).toBeHidden();
  await view.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByRole("button", { name: "Export PDF" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Maya Lindqvist" })).toBeInViewport();
  await expect(page.getByRole("status")).toContainText(/lines run past page one/);
  await view.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByRole("heading", { name: "General" })).toBeVisible();
});

test("never scrolls sideways", async ({ page }) => {
  await openSample(page);
  for (const path of ["/", "/library", "/library?kind=project", "/backup"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("opens an item over the list and returns to it", async ({ page }) => {
  await openSample(page);
  await page.goto("/library?kind=experience");
  await page.getByRole("button", { name: /^Moved 60/ }).click();
  await expect(page.getByRole("heading", { name: "Library" })).toBeHidden();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("button", { name: /^Moved 60/ })).toBeFocused();
});
