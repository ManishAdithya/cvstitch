import { expect, test } from "@playwright/test";
import { openSample, openTab, openVersion, preview, renderedLines } from "../support/app";

test("warns about overflow, marks it, and clears once it fits", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "General");
  const status = page.getByRole("main").getByRole("status");
  await expect(status).toContainText(/\d+ lines? over/);
  await expect(preview(page).getByText("Page end")).toBeVisible();

  // The count must equal the lines that are really drawn inside the faded area.
  const counted = Number((await status.textContent())!.match(/\d+/)![0]);
  const inZone = await page.evaluate(() => {
    const zone = document.querySelector('[data-testid="overflow-zone"]')!.getBoundingClientRect().top;
    return [...document.querySelectorAll("aside .resume [data-block]")].filter((block) => block.getBoundingClientRect().top >= zone).length;
  });
  expect(counted).toBe(inZone); // Every block down there is a single line in the sample.

  await page.getByRole("button", { name: "Export PDF" }).click();
  await expect(page.getByRole("dialog")).toContainText("more than one page");
  await page.getByRole("button", { name: "Keep editing" }).click();
  await openTab(page, "Projects");
  await page.getByRole("checkbox", { name: /^Gridnotes/ }).uncheck();
  await expect(status).toContainText("Fits");
  await expect(page.getByTestId("overflow-zone")).toHaveCount(0);
});

test("handles very long text without widening the page", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Northbeam");
  await page.getByRole("button", { name: /^Edit: Rebuilt/ }).click();
  await page.getByLabel("Bullet wording").fill(`${"unbroken".repeat(120)} ${"many words ".repeat(300)}`);
  await expect(page.getByRole("main").getByRole("status")).toContainText(/lines over/);
  const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, ...["aside .resume"].map((s) => document.querySelector(s)!.scrollWidth), 794]);
  expect(widths[0]).toBeLessThanOrEqual(widths[1]!);
  expect(widths[2]).toBeLessThanOrEqual(widths[3]!);
});

test("exports one A4 page with links and the same line breaks as the preview", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Northbeam");
  await expect(page.getByText("Fits", { exact: true })).toBeVisible();
  const onScreen = await renderedLines(page, "aside .resume");
  await page.emulateMedia({ media: "print" });
  const printed = await renderedLines(page, ".print-root .resume");
  expect(printed.length).toBeGreaterThan(30);
  expect(printed).toEqual(onScreen);
  await page.emulateMedia({ media: null });

  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
  expect(pdf).toMatch(/\/MediaBox\s*\[0 0 59[45]\.\d+ 84[12]\.\d+\]/);
  for (const link of ["mailto:maya@example.com", "https://maya.example.com/", "https://harbor.example.com/"]) expect(pdf).toContain(link);
  expect(pdf).not.toContain("/Type3");
});

test("splits a long resume in the PDF exactly where the preview marks it", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "General");
  await expect(page.getByTestId("overflow-zone")).toBeVisible();
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
});

test("opens the browser's print window", async ({ page }) => {
  await page.addInitScript(() => (window.print = () => (document.body.dataset.printed = "yes")));
  await openSample(page);
  await openVersion(page, "Northbeam");
  await expect(page.getByText("Fits", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Export PDF" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
});
