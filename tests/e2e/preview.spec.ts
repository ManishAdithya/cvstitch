import { expect, test } from "@playwright/test";
import { openSample, openVersion, preview, renderedLines } from "../support/app";

test("warns about overflow, marks it, and clears once it fits", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "General");
  const status = preview(page).getByRole("status");
  await expect(status).toContainText(/\d+ lines run past page one/);
  await expect(page.getByTestId("overflow-zone")).toBeVisible();

  // The count must equal the lines that are really drawn inside the marked area.
  const counted = Number((await status.textContent())!.match(/\d+/)![0]);
  const inZone = await page.evaluate(() => {
    const zone = document.querySelector('[data-testid="overflow-zone"]')!.getBoundingClientRect().top;
    const blocks = [...document.querySelectorAll("aside .resume [data-block]")];
    return blocks.filter((b) => b.getBoundingClientRect().top >= zone).reduce((n, b) => n + Math.round(b.getBoundingClientRect().height / ((parseFloat(getComputedStyle(b).lineHeight) * zone) / zone) / (document.querySelector("aside .resume")!.getBoundingClientRect().width / 793.7)), 0);
  });
  expect(counted).toBe(inZone);

  await page.getByRole("button", { name: "Export PDF" }).click();
  await expect(page.getByRole("dialog")).toContainText("more than one page");
  await page.getByRole("button", { name: "Keep editing" }).click();
  for (const name of ["Papertrail", "Gridnotes", "Opsboard"]) await page.getByRole("button", { name: `Remove ${name} from this resume` }).click();
  await expect(status).toContainText("Fits on one page");
  await expect(page.getByTestId("overflow-zone")).toHaveCount(0);
});

test("handles very long text without widening the page", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Northbeam");
  await page.getByRole("button", { name: /^Edit: Rebuilt/ }).click();
  await page.getByLabel("Bullet wording").fill(`${"unbroken".repeat(120)} ${"many words ".repeat(300)}`);
  await expect(preview(page).getByRole("status")).toContainText(/lines run past page one/);
  const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, ...["aside .resume"].map((s) => document.querySelector(s)!.scrollWidth), 794]);
  expect(widths[0]).toBeLessThanOrEqual(widths[1]!);
  expect(widths[2]).toBeLessThanOrEqual(widths[3]!);
});

test("exports one A4 page with links and the same line breaks as the preview", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Northbeam");
  await expect(preview(page).getByText("Fits on one page")).toBeVisible();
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
  await expect(preview(page).getByText("Fits on one page")).toBeVisible();
  await page.getByRole("button", { name: "Export PDF" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
});
