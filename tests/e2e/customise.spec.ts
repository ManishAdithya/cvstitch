import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { openSample, openVersion, preview, saved } from "../support/app";

test.beforeEach(async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Google");
});

const headings = (page: Page) => preview(page).locator(".resume h2");
const USUAL = ["Profile", "Experience", "Projects", "Skills", "Education", "Certifications"];
const MOVED = ["Skills", "Profile", "Experience", "Projects", "Education", "Certifications"];

async function drag(page: Page, from: Locator, to: Locator, drop = true) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + 40, a.y + 8);
  await page.mouse.down();
  await page.mouse.move(b.x + 40, b.y + 2, { steps: 12 });
  if (drop) await page.mouse.up();
}

test("drags sections in the list with the mouse, and Escape cancels", async ({ page }) => {
  const row = (kind: string) => page.getByRole("region", { name: "Sections" }).locator(`[data-section=${kind}]`);
  await drag(page, row("skill"), row("summary"), false);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(headings(page)).toHaveText(USUAL);
  // The row slides back to its place first.
  await page.waitForTimeout(300);
  await drag(page, row("skill"), row("summary"));
  await expect(headings(page)).toHaveText(MOVED);
  await saved(page);
  await page.reload();
  await expect(headings(page)).toHaveText(MOVED);
});

test("drags sections on the page itself", async ({ page }) => {
  await page.waitForTimeout(900);
  const section = (kind: string) => preview(page).locator(`[data-section=${kind}]`);
  await drag(page, section("skill"), section("summary"));
  await expect(headings(page)).toHaveText(MOVED);
});

test("renames a heading, also when it is emptied first", async ({ page }) => {
  await page.getByRole("button", { name: "Edit Profile heading" }).click();
  const field = page.getByLabel("Heading on this resume");
  await expect(field).toBeFocused();
  await field.fill("");
  await expect(field).toHaveValue("");
  await expect(headings(page).first()).toHaveText("Profile");
  await field.pressSequentially("About me");
  await expect(headings(page).first()).toHaveText("About me");
  await field.press("Enter");
  await expect(page.getByRole("button", { name: "Edit About me heading" })).toBeFocused();
});

test("less space between sections frees room on the page", async ({ page }) => {
  const spare = async () => Number(/(\d+) mm/.exec(await page.getByText(/mm to spare/).innerText())![1]);
  await expect(page.getByText(/mm to spare/)).toBeVisible();
  const before = await spare();
  await page.getByLabel("Space between sections").fill("4");
  await expect.poll(spare).toBeGreaterThan(before + 10);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.poll(spare).toBe(before);
});

test("adds project links and website links", async ({ page }) => {
  await page.getByRole("button", { name: "Projects", exact: true }).first().click();
  await page.getByRole("button", { name: "Add links for Opsboard" }).click();
  await page.getByLabel("Project link").fill("code.example.com/ops");
  await page.getByLabel("Website link").fill("ops.example.com");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(preview(page).getByRole("link", { name: "code.example.com/ops" })).toHaveAttribute("href", "https://code.example.com/ops");
  await expect(preview(page).getByRole("link", { name: "ops.example.com", exact: true })).toHaveAttribute("href", "https://ops.example.com/");

  await page.getByRole("button", { name: "Profile", exact: true }).first().click();
  await page.getByRole("button", { name: "Add a website link" }).click();
  await expect(page.getByLabel("Web address").last()).toBeFocused();
  await page.keyboard.type("blog.example.com");
  await expect(preview(page).getByRole("link", { name: "blog.example.com" })).toBeVisible();
});

test("centres the name and contact lines", async ({ page }) => {
  const off = await preview(page).locator(".resume").evaluate((sheet) => {
    const middle = (box: DOMRect) => box.left + box.width / 2;
    return [...sheet.querySelectorAll("h1, .contact")].map((line) => {
      const range = document.createRange();
      range.selectNodeContents(line);
      return Math.abs(middle(range.getBoundingClientRect()) - middle(sheet.getBoundingClientRect()));
    });
  });
  expect(off).toHaveLength(3);
  for (const distance of off) expect(distance).toBeLessThan(2);
  await expect(preview(page).locator(".contact svg")).toHaveCount(3);
});
