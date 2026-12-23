import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { toBackup } from "@/domain/backup";
import { sampleState } from "@/domain/sample";

/** Brings in the full sample, with its resumes and skills, the way someone would bring in their own backup. */
export async function openSample(page: Page) {
  await page.goto("/backup");
  await page.getByLabel("Backup file").setInputFiles({ name: "sample.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(toBackup(sampleState()))) });
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.getByRole("link", { name: "My resumes" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "My resumes" })).toBeVisible();
}

export async function openVersion(page: Page, name: string) {
  await page.getByRole("link", { name: new RegExp(`^${name}`) }).click();
  await expect(page.getByRole("heading", { name, level: 1 }).first()).toBeVisible();
}

/** Opens a tab of the library panel in the editor. */
export const openTab = (page: Page, name: string) => page.getByRole("navigation", { name: "Library sections" }).getByRole("button", { name, exact: true }).click();

export const preview = (page: Page) => page.getByRole("complementary", { name: "Resume preview" });
export const saved = (page: Page) => expect(page.getByText("Saved in this browser").filter({ visible: true })).toBeVisible();

/** The text of each rendered line, read from the real layout. */
export const renderedLines = (page: Page, selector: string) =>
  page.evaluate((target) => {
    const root = document.querySelector(target)!;
    const scale = root.getBoundingClientRect().width / (root as HTMLElement).offsetWidth;
    return [...root.querySelectorAll("[data-block]")].flatMap((block) => {
      const lines: string[] = [];
      let last = -Infinity;
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      while (walker.nextNode()) {
        const node = walker.currentNode;
        for (let i = 0; i < node.textContent!.length; i++) {
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const rect = range.getClientRects()[0];
          if (!rect) continue;
          if (rect.top > last + 6 * scale) lines.push("");
          last = Math.max(last, rect.top);
          lines.push((lines.pop() ?? "") + node.textContent![i]);
        }
      }
      return lines.map((line) => line.trim());
    });
  }, selector);
