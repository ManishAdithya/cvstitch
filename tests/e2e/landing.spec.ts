import { expect, test } from "@playwright/test";
import { openSample } from "../support/app";

test("always shows whole resumes, at every window size", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [1200, 760], [1024, 768], [814, 917], [390, 844], [320, 640]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    // Reads every page's position against each ancestor that could cut it off, and the window's sides.
    const cropped = await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolve) => setTimeout(resolve, 400));
      document.getAnimations().forEach((animation) => animation.finish());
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

test("switches the example resume and leaves no copies behind", async ({ page }) => {
  await page.goto("/");
  const example = page.locator("main .resume").first();
  await expect(example.locator(".entry h3")).toHaveCount(9);
  await page.getByRole("button", { name: /^VISA/ }).click();
  await expect(page.getByRole("button", { name: /^VISA/ })).toHaveAttribute("aria-pressed", "true");
  await expect(example.getByText("Gridnotes")).toBeVisible();
  await expect(example.locator("[data-ghost]")).toHaveCount(0);
  await expect(example.locator(".entry h3")).toHaveCount(6);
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

test("offers sample data without replacing real work", async ({ page }) => {
  await openSample(page);
  await page.getByRole("button", { name: "Delete General" }).click();
  await page.getByRole("button", { name: "Delete resume" }).click();
  await page.goto("/");
  await page.getByRole("button", { name: "See an example first" }).click();
  await expect(page.getByRole("heading", { name: "My resumes" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^General/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /^Google/ })).toHaveCount(1);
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
  await page.getByRole("button", { name: /^VISA/ }).click();
  await page.getByRole("region", { name: "Good to know" }).scrollIntoViewIfNeeded();
  const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && Number(a.effect?.getComputedTiming().duration) > 10).map((a) => (a as CSSAnimation).animationName ?? "scripted"));
  expect(moving).toEqual([]);
});

test("the guide lines that follow the mouse show on white as well as on the mat", async ({ page }) => {
  await page.goto("/");
  /** The strongest difference in brightness along a short strip across the vertical line. */
  const contrastAt = async (x: number, y: number) => {
    await page.mouse.move(x, y);
    await page.waitForTimeout(500);
    const png = (await page.screenshot({ clip: { x: x - 8, y: y - 30, width: 16, height: 1 } })).toString("base64");
    return page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const context = new OffscreenCanvas(16, 1).getContext("2d")!;
      context.drawImage(image, 0, 0);
      const { data: pixels } = context.getImageData(0, 0, 16, 1);
      const light = Array.from({ length: 16 }, (_, i) => (pixels[i * 4]! + pixels[i * 4 + 1]! + pixels[i * 4 + 2]!) / 3);
      return Math.max(...light) - Math.min(...light);
    }, png);
  };
  const steps = page.getByRole("region", { name: "How it works" });
  await steps.scrollIntoViewIfNeeded();
  await steps.evaluate((node) => window.scrollTo(0, node.getBoundingClientRect().top + scrollY - 100));
  await page.waitForTimeout(1200);
  // Beside the heading, where the section is plain white.
  expect(await contrastAt(1100, 220)).toBeGreaterThan(50);
});
