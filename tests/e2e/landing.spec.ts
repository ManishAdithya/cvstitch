import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openSample } from "../support/app";

test("always shows whole resumes, at every window size", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [1200, 760], [1024, 768], [814, 917], [390, 844], [320, 640]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    // Reads every page's position against each ancestor that could cut it off, and the window's sides.
    const cropped = await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolve) => setTimeout(resolve, 400));
      document.getAnimations().forEach((animation) => animation.effect?.getComputedTiming().endTime !== Infinity && animation.finish());
      return [...document.querySelectorAll<HTMLElement>(".resume")].flatMap((sheet, i) => {
        const box = sheet.getBoundingClientRect();
        const text = [...sheet.querySelectorAll("[data-block]")].at(-1)!.getBoundingClientRect().bottom;
        for (let node = sheet.parentElement; node && node !== document.body; node = node.parentElement) {
          if (getComputedStyle(node).overflow === "visible") continue;
          const clip = node.getBoundingClientRect();
          if (text > clip.bottom + 1 || box.left < clip.left - 1 || box.right > clip.right + 1) return [`${innerWidth}px, resume ${i + 1}`];
        }
        return box.left < 0 || box.right > innerWidth ? [`${innerWidth}px, resume ${i + 1} past the side`] : [];
      });
    });
    expect(cropped).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
});

/** Puts one step of the story in the middle of the window and waits until the resume beside it has settled. */
const showStep = async (page: Page, index: number) => {
  await page.locator("[data-step]").nth(index).evaluate((node) => {
    const box = node.getBoundingClientRect();
    window.scrollTo(0, scrollY + box.top + box.height / 2 - innerHeight / 2);
  });
  await page.waitForTimeout(2500);
};
const planes = (page: Page) => page.getByTestId("planes");
const ready = (page: Page) => expect(planes(page)).toHaveAttribute("data-ready", "");

test("unfolds the paper plane into a flat resume and folds it up again while scrolling", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await expect(planes(page)).toHaveAttribute("data-fold", "1.00");
  for (const [step, fold] of [[1, "0.00"], [2, "0.00"], [3, "1.00"], [1, "0.00"]] as const) {
    await showStep(page, step);
    await expect(planes(page)).toHaveAttribute("data-fold", fold);
  }
});

test("switches the example resume", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await showStep(page, 2);
  await expect(planes(page)).toHaveAttribute("data-print", "0");
  await page.getByRole("button", { name: /^VISA/ }).click();
  await expect(page.getByRole("button", { name: /^VISA/ })).toHaveAttribute("aria-pressed", "true");
  await expect(planes(page)).toHaveAttribute("data-print", "2");
});

test("shows a plain picture of the resume when the browser cannot draw in 3D", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  await expect(planes(page).locator("span")).toHaveCSS("background-image", /google\.png/);
  await page.getByRole("button", { name: /^VISA/ }).click();
  await expect(planes(page).locator("span")).toHaveCSS("background-image", /visa\.png/);
});

test("leaves no long empty stretch between sections", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    // The empty space from the end of one step's words to the start of the next one's.
    const gaps = await page.locator("[data-step]").evaluateAll((steps) => {
      const words = steps.map((step) => (step.matches("li") ? step.firstElementChild! : step)).map((node) => {
        const all = [...node.querySelectorAll("h1, h3, p, button, a")].map((child) => child.getBoundingClientRect());
        return { top: Math.min(...all.map((box) => box.top)), bottom: Math.max(...all.map((box) => box.bottom)) };
      });
      return words.slice(2).map((box, i) => box.top - words[i + 1]!.bottom);
    });
    gaps.forEach((gap) => expect(gap).toBeLessThan(height * 0.55));
  }
});

test("corrects every example that follows the library, and saves nothing", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("One line from your work experience").fill("Typed on the landing page.");
  const copies = page.getByRole("region", { name: "Fix a mistake once" });
  await expect(copies.locator(".resume").getByText("Typed on the landing page.")).toHaveCount(2);
  await expect(copies.getByText("Has its own wording", { exact: true })).toHaveCount(1);
  await page.goto("/resumes");
  await expect(page.getByText("No resumes yet")).toBeVisible();
});

test("shows what fits as projects are switched off and on", async ({ page }) => {
  await page.goto("/");
  const demo = page.getByRole("region", { name: "Keep it to one page" });
  await expect(demo.getByRole("status")).toHaveText(/lines over/);
  await demo.getByRole("checkbox", { name: /Gridnotes/ }).uncheck();
  await expect(demo.getByRole("status")).toHaveText("Fits");
  await demo.getByRole("checkbox", { name: /Gridnotes/ }).check();
  await expect(demo.getByRole("status")).toHaveText(/lines over/);
});

test("never puts examples in the app", async ({ page }) => {
  await page.goto("/resumes");
  await expect(page.getByRole("heading", { name: "No resumes yet" })).toBeVisible();
  await expect(page.getByRole("button", { name: /example|sample/i })).toHaveCount(0);
  await page.goto("/library?kind=experience");
  await expect(page.getByRole("heading", { name: "No experience yet" })).toBeVisible();
});

test("measures correctly while lines are still moving", async ({ page }) => {
  await openSample(page);
  await page.getByRole("link", { name: /^General/ }).click();
  const status = page.getByRole("main").getByRole("status");
  await expect(status).toContainText("2 lines over");
  await page.getByRole("button", { name: "Projects", exact: true }).click();
  const box = page.getByRole("checkbox", { name: /^Gridnotes/ });
  // Several changes inside one animation must end on the same answer.
  await box.evaluate((node: HTMLInputElement) => new Promise<void>((resolve) => {
    let left = 6;
    const timer = setInterval(() => {
      (document.getElementById(node.id) as HTMLInputElement).click();
      if (!--left) resolve(clearInterval(timer));
    }, 70);
  }));
  await expect(status).toContainText("2 lines over");
  await expect(page.locator("aside [data-ghost]")).toHaveCount(0);
});

test("stays still when reduced motion is requested", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: /^VISA/ }).click();
  await expect(planes(page)).toHaveAttribute("data-print", "2");
  await page.getByRole("region", { name: "Good to know" }).scrollIntoViewIfNeeded();
  const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && Number(a.effect?.getComputedTiming().duration) > 10).map((a) => (a as CSSAnimation).animationName ?? "scripted"));
  expect(moving).toEqual([]);
  await expect(planes(page)).toHaveAttribute("data-fold", "1.00");
});

test("plays the demo video only when asked", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => request.url().includes("demo.mp4") && asked.push(request.url()));
  await page.goto("/");
  await page.locator("#demo").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  expect(asked).toEqual([]);
  await page.getByRole("button", { name: "Play the demo video" }).click();
  const video = page.locator("#demo video");
  await expect(video).toHaveAttribute("controls", "");
  expect(asked.length).toBeGreaterThan(0);
  const error = await video.evaluate((node: HTMLVideoElement) => node.error?.code ?? 0);
  // The test browser has no H.264, so it may refuse to decode the file (4) but must have asked for it.
  expect([0, 4]).toContain(error);
});
