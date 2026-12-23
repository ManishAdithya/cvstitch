import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { openSample, openVersion, preview, saved } from "../support/app";

const file = (content: string) => ({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(content) });

test("downloads a backup and restores it in an empty browser", async ({ page, browser }) => {
  await openSample(page);
  await page.goto("/backup");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download backup" }).click();
  const content = await readFile(await (await download).path(), "utf8");

  const context = await browser.newContext();
  const fresh = await context.newPage();
  await fresh.goto("/backup");
  await fresh.getByLabel("Backup file").setInputFiles(file(content));
  await expect(fresh.getByRole("dialog")).toContainText("4 resumes");
  await fresh.getByRole("button", { name: "Import", exact: true }).click();
  await fresh.getByRole("link", { name: "My resumes" }).filter({ visible: true }).click();
  await expect(fresh.getByRole("link", { name: /^Google/ })).toBeVisible();
  await context.close();
});

test("asks before importing, adds without overwriting, and replaces only after a safety copy", async ({ page }) => {
  await openSample(page);
  await page.goto("/backup");
  const empty = '{"app":"cvstitch","schema":1,"items":[],"versions":[]}';
  const input = page.getByLabel("Backup file");
  const resumes = page.getByRole("complementary").locator("dd").first();

  await input.setInputFiles(file(empty));
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(resumes).toHaveText("4");
  await input.setInputFiles(file(empty));
  await page.getByRole("button", { name: "Add to what I have" }).click();
  await expect(resumes).toHaveText("4");
  await input.setInputFiles(file(empty));
  const safety = page.waitForEvent("download");
  await page.getByRole("button", { name: "Replace everything" }).click();
  expect(JSON.parse(await readFile(await (await safety).path(), "utf8")).versions).toHaveLength(4);
  await expect(resumes).toHaveText("0");
});

test("rejects a damaged file and changes nothing", async ({ page }) => {
  await openSample(page);
  await page.goto("/backup");
  await page.getByLabel("Backup file").setInputFiles(file('{"app":"cvstitch","schema":1,"items":[{"kind":"bullet"}],"versions":[]}'));
  await expect(page.getByText("Your data has not changed")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("keeps working when storage is unavailable, and says so", async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
  });
  await page.goto("/resumes");
  await expect(page.getByText("nothing will be saved when you close this tab")).toBeVisible();
  await page.goto("/library?kind=experience");
  await page.getByRole("button", { name: "Add a job" }).first().click();
  await page.getByLabel("Company or organisation").fill("Typed by hand");
  await expect(page.getByText("Not saved").filter({ visible: true })).toBeVisible();
});

test("reports full storage, keeps the edit, and recovers", async ({ page }) => {
  await openSample(page);
  await openVersion(page, "Google");
  await saved(page);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
    Object.assign(window, { freeSpace: () => (IDBObjectStore.prototype.put = put) });
  });
  await page.getByRole("button", { name: /^Edit: Moved 60/ }).click();
  await page.getByLabel("Bullet wording").fill("Written while storage was full.");
  await expect(page.getByText("Your last change could not be saved")).toBeVisible();
  await expect(preview(page).getByText("Written while storage was full.")).toBeVisible();
  await page.evaluate(() => (window as unknown as { freeSpace: () => void }).freeSpace());
  await page.getByRole("button", { name: "Try again" }).click();
  await saved(page);
  await page.reload();
  await expect(preview(page).getByText("Written while storage was full.")).toBeVisible();
});

test("saves a click at once, without relying on the browser's closing events", async ({ page }) => {
  await page.addInitScript(() => {
    for (const type of ["pagehide", "beforeunload", "visibilitychange"]) window.addEventListener(type, (event) => event.stopImmediatePropagation(), true);
  });
  await openSample(page);
  await page.goto("/backup");
  await expect(page.getByRole("complementary").locator("dd").first()).toHaveText("4");
});
