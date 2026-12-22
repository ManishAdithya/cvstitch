import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { toBackup } from "@/domain/backup";
import { largeState } from "../support/large";

/**
 * Time from a key press to the frame that shows it, with 50 projects and 300 bullets.
 * Runs alone, on the production build, at full speed and with the processor slowed four times.
 */
const KEYS = 100;
const data = JSON.stringify(toBackup(largeState()));

async function measure(page: Page) {
  await page.evaluate(() => {
    const keys: number[] = [];
    const pages: number[] = [];
    let waiting: number[] = [];
    document.addEventListener(
      "keydown",
      (event) => {
        const start = event.timeStamp;
        waiting.push(start);
        // A task queued from an animation frame runs just after that frame has been painted.
        requestAnimationFrame(() => {
          const channel = new MessageChannel();
          channel.port1.onmessage = () => keys.push(performance.now() - start);
          channel.port2.postMessage(0);
        });
      },
      true,
    );
    const sheet = document.querySelector("aside .resume");
    if (sheet)
      new MutationObserver(() => {
        const now = performance.now();
        pages.push(...waiting.map((start) => now - start));
        waiting = [];
      }).observe(sheet, { subtree: true, characterData: true, childList: true });
    Object.assign(window, { results: { keys, pages } });
  });
  await page.keyboard.type("made up words ".repeat(20).slice(0, KEYS), { delay: 50 });
  await page.waitForTimeout(400);
  const results = await page.evaluate(() => (window as unknown as { results: Record<"keys" | "pages", number[]> }).results);
  const summary = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    const at = (q: number) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0);
    return `median ${at(0.5)} ms, 95% within ${at(0.95)} ms, slowest ${at(1)} ms`;
  };
  const p95 = [...results.keys].sort((a, b) => a - b)[Math.floor(0.95 * results.keys.length)] ?? Infinity;
  return { count: results.keys.length, p95, key: summary(results.keys), preview: results.pages.length ? summary(results.pages) : "not shown" };
}

const PLACES = [
  { name: "library bullet", path: "/library?kind=project", open: /^Project 1 bullet 1:/ },
  { name: "resume with 5 projects, 30 bullets", path: "normal", open: /^Edit: Project 1 bullet 1:/ },
  { name: "resume with all 50 projects, 300 bullets", path: "full", open: /^Edit: Project 1 bullet 1:/ },
];

test.describe.configure({ mode: "serial" });
for (const slowdown of [1, 4])
  for (const place of PLACES)
    test(`${place.name}, ${slowdown}x slowdown`, async ({ page }) => {
      await page.goto("/backup");
      await page.getByLabel("Backup file").setInputFiles({ name: "large.json", mimeType: "application/json", buffer: Buffer.from(data) });
      await page.getByRole("button", { name: "Import", exact: true }).click();
      await expect(page.getByText("Saved in this browser")).toBeVisible();
      if (place.path.startsWith("/")) await page.goto(place.path);
      else {
        await page.goto("/resumes");
        await page.getByRole("link", { name: place.path === "full" ? /^Everything/ : /^Normal/ }).click();
      }
      await page.getByRole("button", { name: place.open }).click();
      await expect(page.locator("textarea")).toBeFocused();
      await page.waitForTimeout(500);
      const client = await page.context().newCDPSession(page);
      await client.send("Emulation.setCPUThrottlingRate", { rate: slowdown });
      const result = await measure(page);
      console.log(`\n${place.name} (${slowdown}x slowdown)\n  key:     ${result.key}\n  preview: ${result.preview}`);
      expect(result.count).toBe(KEYS);
      // The target is for a normal computer. The slowed runs are reported, with a loose limit to catch regressions.
      expect(result.p95).toBeLessThan(slowdown === 1 ? 50 : 200);
    });
