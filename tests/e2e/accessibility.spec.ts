import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openSample, openTab } from "../support/app";

const problems = async (page: import("@playwright/test").Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  return violations.flatMap(({ id, nodes }) => {
    // Links on the page preview are as small as the scaled page makes them. The app's own controls get no exception.
    const found = nodes.map((node) => node.target.join(" ")).filter((target) => id !== "target-size" || !/article > .* > a\b/.test(target));
    return found.length ? [`${id}: ${found.join(" | ")}`] : [];
  });
};

// Fades would otherwise be checked half way through.
test.use({ contextOptions: { reducedMotion: "reduce" } });

test("has no automatically detectable accessibility problems", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Start a resume" }).first()).toBeVisible();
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
  for (const tab of ["Skills", "Profile"]) {
    await openTab(page, tab);
    expect(await problems(page)).toEqual([]);
  }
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
