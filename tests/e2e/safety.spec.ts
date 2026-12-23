import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openSample, openVersion, saved } from "../support/app";

const notice = (page: Page) => page.getByRole("complementary", { name: "Keep your resumes safe" });
const memo = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("cvstitch-safety") ?? "{}"));

test("asks the browser to keep the data once there is a resume, and only once", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.storage.persisted = async () => false;
    navigator.storage.persist = async () => {
      localStorage.asked = Number(localStorage.asked ?? 0) + 1;
      return true;
    };
  });
  await page.goto("/resumes");
  await expect(page.getByText("No resumes yet")).toBeVisible();
  expect(await page.evaluate(() => localStorage.asked)).toBeUndefined();
  await openSample(page);
  await page.getByRole("button", { name: "Duplicate Google" }).click();
  await saved(page);
  await page.reload();
  await expect(page.getByRole("link", { name: /^Google copy/ })).toBeVisible();
  expect(await page.evaluate(() => localStorage.asked)).toBe("1");
});

test("reminds after real work, not while editing, and stops after a backup", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Google");
  for (let i = 0; i < 11; i++) for (const direction of ["down", "up"]) {
    await page.getByRole("button", { name: `Move Profile section ${direction}` }).click();
    await saved(page);
  }
  await expect.poll(async () => (await memo(page)).changes).toBeGreaterThanOrEqual(20);
  await expect(notice(page)).toHaveCount(0);
  await page.getByRole("link", { name: "My resumes" }).click();
  await expect(notice(page)).toContainText("Keep a copy of your resumes");
  const download = page.waitForEvent("download");
  await notice(page).getByRole("button", { name: "Download backup" }).click();
  expect((await download).suggestedFilename()).toMatch(/^cvstitch-backup-/);
  await expect(notice(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("link", { name: /^Google/ })).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
});

test("reminds after exporting a PDF, and Not now is remembered", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Google");
  await saved(page);
  await page.evaluate(() => {
    localStorage.setItem("cvstitch-safety", JSON.stringify({ ...JSON.parse(localStorage.getItem("cvstitch-safety")!), changes: 30 }));
    window.dispatchEvent(new Event("afterprint"));
  });
  await expect(notice(page)).toBeVisible();
  // The editor still fits the window with the message above it.
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  await notice(page).getByRole("button", { name: "Not now" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Export PDF" })).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
});

test.describe("inside another app", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.30", viewport: { width: 390, height: 844 }, permissions: ["clipboard-read", "clipboard-write"], contextOptions: { reducedMotion: "reduce" } });
  test("warns on the home page and copies the link", async ({ page }) => {
    await page.goto("/");
    await expect(notice(page)).toContainText("Open this page in Chrome or Safari first");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
    await notice(page).getByRole("button", { name: "Copy link" }).click();
    await expect(notice(page).getByRole("button", { name: "Link copied" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(page.url()).origin);
    await notice(page).getByRole("button", { name: "Continue here" }).click();
    await expect(notice(page)).toHaveCount(0);
  });
});

test.describe("in Safari", () => {
  test.use({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15" });
  test("warns once there is a resume, and only until it is read", async ({ page }) => {
    await page.goto("/");
    await expect(notice(page)).toHaveCount(0);
    await openSample(page);
    await openVersion(page, "Google");
    await expect(notice(page)).toContainText("Safari may delete your resumes");
    await notice(page).getByRole("button", { name: "Got it" }).click();
    await page.reload();
    await expect(page.getByRole("button", { name: "Export PDF" })).toBeVisible();
    await expect(notice(page)).toHaveCount(0);
  });
});
