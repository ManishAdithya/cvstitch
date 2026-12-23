import { expect, test } from "@playwright/test";
import { openSample, openVersion } from "../support/app";

for (const width of [1280, 700, 375, 320]) {
  test(`every page leads back to the home page at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openSample(page);
    await openVersion(page, "Google");
    const editor = page.url();
    for (const path of ["/resumes", "/library", "/library?kind=project", "/backup", "/import", editor]) {
      await page.goto(path);
      const home = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home" });
      await expect(home).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
      await home.click();
      await expect(page.getByRole("heading", { name: "Make the right resume for every job." })).toBeVisible();
    }
  });
}
