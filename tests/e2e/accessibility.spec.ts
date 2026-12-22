import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openSample } from "../support/app";

const problems = async (page: import("@playwright/test").Page) =>
  (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);

test("has no automatically detectable accessibility problems", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Try it with sample data" })).toBeVisible();
  expect(await problems(page)).toEqual([]);
  await openSample(page);
  expect(await problems(page)).toEqual([]);
  await page.getByRole("button", { name: "New resume" }).click();
  expect(await problems(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "New resume" })).toBeFocused();
  await page.getByRole("link", { name: /^General/ }).click();
  await page.getByRole("button", { name: /^Edit: Rebuilt/ }).click();
  await expect(page.getByLabel("Bullet wording")).toBeFocused();
  expect(await problems(page)).toEqual([]);
  await page.goto("/library");
  await expect(page.getByLabel("Full name")).toBeVisible();
  expect(await problems(page)).toEqual([]);
  await page.goto("/library?kind=experience");
  await page.getByRole("button", { name: /^Moved 60/ }).click();
  expect(await problems(page)).toEqual([]);
  await page.goto("/backup");
  await expect(page.getByRole("button", { name: "Choose a file" })).toBeVisible();
  expect(await problems(page)).toEqual([]);
});
