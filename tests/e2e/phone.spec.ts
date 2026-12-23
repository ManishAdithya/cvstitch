import { expect, test } from "@playwright/test";
import { openSample, openVersion } from "../support/app";

test("switches between Library, Preview and Sections, with the fit message always shown", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "General");
  const view = page.getByRole("group", { name: "View" });
  const status = page.getByRole("status");
  await expect(status).toContainText(/lines? over/);
  await page.getByRole("button", { name: /^Edit: Moved 60/ }).click();
  await expect(page.getByTestId("thread")).toBeHidden();

  await view.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByRole("heading", { name: "Ananya Iyer" })).toBeInViewport();
  await expect(page.locator("aside li[data-active]")).toHaveText(/^Moved 60/);
  await expect(page.locator("aside li[data-active]")).toBeInViewport();
  await expect(status).toBeInViewport();

  await view.getByRole("button", { name: "Sections" }).click();
  await expect(page.getByRole("button", { name: "Move Skills section up" })).toBeInViewport();
  await expect(status).toBeInViewport();
});

test("never scrolls sideways", async ({ page }) => {
  await openSample(page);
  for (const path of ["/", "/resumes", "/library", "/library?kind=project", "/backup", "/import"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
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
