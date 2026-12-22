import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openSample, openTab, openVersion, preview } from "../support/app";

const thread = (page: Page) => page.getByTestId("thread");

/** Distance in pixels between the thread's ends and the bullet and line it should touch. */
const gaps = (page: Page) =>
  page.evaluate(() => {
    const [start, end] = [...document.querySelectorAll('[data-testid="thread"] circle')].map((dot) => dot.getBoundingClientRect());
    const from = document.querySelector("[data-thread-from]")!.getBoundingClientRect();
    const to = document.querySelector("aside li[data-active]")!.getBoundingClientRect();
    const middle = (box: DOMRect) => box.top + box.height / 2;
    const outside = (y: number, box: DOMRect) => Math.max(0, box.top - y, y - box.bottom);
    return Math.max(Math.abs(start!.left + start!.width / 2 - from.right), outside(middle(start!), from), outside(middle(end!), to));
  });
const attached = (page: Page) => expect.poll(() => gaps(page)).toBeLessThan(1.5);

test.beforeEach(async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Northbeam");
});

test("joins the selected bullet to its line, and says so to screen readers", async ({ page }) => {
  await page.getByRole("button", { name: /^Edit: Moved 60/ }).click();
  await expect(thread(page)).toBeVisible();
  await expect(preview(page).locator("li[data-active]")).toHaveText(/^Moved 60/);
  await expect(page.locator("#announcer")).toHaveText("Linked to its line on the page, under Fernway Health");
  await attached(page);
  await page.keyboard.press("Escape");
  await expect(thread(page)).toHaveCount(0);
});

test("stays attached while editing, resizing, scrolling and reordering", async ({ page }) => {
  await page.getByRole("button", { name: /^Edit: Reduced the first/ }).click();
  await attached(page);
  await page.getByLabel("Bullet wording").fill("A much longer made-up sentence that wraps. ".repeat(6));
  await attached(page);
  await page.getByRole("button", { name: /^Move A much longer.* up$/ }).click();
  await attached(page);
  await page.setViewportSize({ width: 1280, height: 640 });
  await attached(page);
  await page.getByRole("region", { name: "Library", exact: true }).hover();
  await page.mouse.wheel(0, 60);
  await attached(page);
  await page.getByRole("button", { name: "Move Experience section down" }).click();
  await attached(page);
});

test("hides when either end is out of sight or not on the resume", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 560 });
  await page.getByRole("button", { name: /^Edit: Rebuilt/ }).click();
  await expect(thread(page)).toBeVisible();
  const library = page.getByRole("region", { name: "Library", exact: true });
  await library.evaluate((node) => (node.scrollTop = 2000));
  await expect(thread(page)).toBeHidden();
  await library.evaluate((node) => (node.scrollTop = 0));
  await expect(thread(page)).toBeVisible();
  await page.locator("aside [data-thread-clip]").evaluate((node) => (node.scrollTop = 2000));
  await expect(thread(page)).toBeHidden();

  await page.getByRole("button", { name: /^Edit: Ran weekly/ }).click();
  await expect(page.getByText("Not on this resume. Edits change the library.")).toBeVisible();
  await expect(thread(page)).toBeHidden();
  await expect(page.locator("#announcer")).toHaveText("This bullet is not on this resume");
});

test("slides reordered items, and does not when reduced motion is on", async ({ page }) => {
  const moving = () => page.evaluate(() => document.getAnimations().filter((a) => a.constructor.name === "Animation" && a.playState === "running").length);
  const down = page.getByRole("button", { name: "Move Summary section down" });
  await down.evaluate((node: HTMLElement) => node.click());
  expect(await moving()).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(moving).toBe(0);
  await down.evaluate((node: HTMLElement) => node.click());
  expect(await moving()).toBe(0);
  await openTab(page, "Projects");
  await page.getByRole("button", { name: /^Edit: Live incident/ }).click();
  await expect(thread(page)).toBeVisible();
});

test("leaves nothing behind when a removed card fades out", async ({ page }) => {
  await page.goto("/resumes");
  await page.getByRole("button", { name: "Delete Lumen Maps" }).click();
  await page.getByRole("button", { name: "Delete resume" }).click();
  await expect(page.locator("main li[data-flip]")).toHaveCount(3);
});
