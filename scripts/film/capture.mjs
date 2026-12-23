// Records the real app for the demo video: a picture after every step, where the pointer was, and the
// words of the video in the site's own font. Everything typed here is made up.
//   npm run build && npm start      then      node scripts/film/capture.mjs [site] [folder]
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { runnerImport } from "vite";

const [site = "http://localhost:3000", out = "scripts/film/shots"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const load = async (file) => (await runnerImport(file, { configFile: false, resolve: { alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) } } })).module;
const { sampleState } = await load("./src/domain/sample.ts");
const { toBackup } = await load("./src/domain/backup.ts");

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
const page = await context.newPage();
await page.addInitScript(() => (window.print = () => {}));
const scenes = {};
let shots;
let at = [900, 700];
const scene = (name) => (shots = scenes[name] = []);
/** `wait` is how long this picture stays, in seconds. */
const shoot = async (wait, click = false) => {
  const file = `${Object.keys(scenes).at(-1)}-${shots.length}.jpg`;
  await page.screenshot({ path: `${out}/${file}`, type: "jpeg", quality: 90, caret: "initial" });
  shots.push({ file, at, wait, click });
};
const press = async (target, wait = 0.35) => {
  const box = await target.boundingBox();
  at = [box.x + Math.min(box.width * 0.6, 170), box.y + box.height * 0.6];
  shots.at(-1).wait = Math.max(shots.at(-1).wait, 0.55);
  await target.click();
  await page.mouse.move(1439, 899);
  await page.waitForTimeout(120);
  await shoot(wait, true);
};
const type = async (text, step = 2) => {
  for (let i = 0; i < text.length; i += step) {
    await page.keyboard.type(text.slice(i, i + step));
    await shoot(0.05);
  }
  shots.at(-1).wait = 0.3;
};
const button = (name) => page.getByRole("button", { name, exact: true }).first();
const bringIn = async (state) => {
  await page.goto(`${site}/backup`);
  await page.getByLabel("Backup file").setInputFiles({ name: "film.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(toBackup(state))) });
  await button("Import").click();
  await page.waitForTimeout(500);
};

// 1. Write one job into an empty library.
await page.goto(`${site}/library?kind=experience`);
await page.waitForTimeout(500);
scene("write");
await shoot(0.7);
await press(button("Add a job"));
await type("Nalampur Health");
await press(page.getByLabel("Role"), 0.15);
await type("Frontend Engineer");
await press(page.getByRole("complementary").getByRole("button", { name: "Add a bullet" }), 0.25);
await type("Rebuilt the booking flow in React, cutting failed bookings by 31%.", 3);
shots.at(-1).wait = 0.9;

// 2. Add a section of their own.
const full = sampleState();
await page.goto(`${site}/library`);
await page.waitForTimeout(400);
await context.clearCookies();
await page.evaluate(() => new Promise((done) => (indexedDB.deleteDatabase("cvstitch").onsuccess = done, setTimeout(done, 800))));
await bringIn({ items: full.items, versions: {} });
await page.goto(`${site}/library?kind=experience`);
await page.addStyleTag({ content: ".border-accent { display: none !important; }" });
await page.waitForTimeout(400);
scene("sections");
at = [900, 640];
await shoot(0.6);
await press(button("Add or edit sections"), 0.7);
await page.evaluate(() => scrollTo(0, 330));
await page.waitForTimeout(150);
await shoot(0.4);
await press(button("Add Achievements"), 0.7);
await page.evaluate(() => scrollTo(0, 0));
await press(button("Add an entry"), 0.25);
await type("Smart India Hackathon, 2nd place", 3);
shots.at(-1).wait = 0.8;
await page.getByRole("complementary").getByRole("button", { name: "Delete" }).click();

// 3. Make a resume for one company.
await page.goto(`${site}/resumes`);
await page.addStyleTag({ content: ".border-accent { display: none !important; }" });
await page.waitForTimeout(400);
scene("create");
at = [1000, 600];
await shoot(0.5);
await press(button("New resume"));
await type("Google");
await press(page.getByLabel("Role"), 0.15);
await type("Frontend Engineer", 3);
await press(button("Create resume"), 0.1);
await page.waitForTimeout(900);
// The film turns the page here, so the form stays until then.
shots.at(-1).file = shots.at(-2).file;

// 4. It is too long, so untick something.
scene("fit");
at = [900, 640];
await shoot(1.1);
await page.getByRole("navigation", { name: "Library sections" }).getByRole("button", { name: "Projects", exact: true }).waitFor();
await press(page.getByRole("navigation", { name: "Library sections" }).getByRole("button", { name: "Projects", exact: true }), 0.5);
// The long page on its own, and where the project that will go is on it.
const print = async (name) => {
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => document.querySelector(".print-root .resume").style.setProperty("min-height", "297mm", "important"));
  const sheet = page.locator(".print-root .resume");
  await sheet.screenshot({ path: `${out}/${name}.png` });
  const spans = await sheet.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const blocks = [...node.querySelectorAll("[data-block]")].map((block) => ({ text: block.textContent, top: (block.getBoundingClientRect().top - box.top) / box.width, bottom: (block.getBoundingClientRect().bottom - box.top) / box.width }));
    return { height: box.height / box.width, blocks };
  });
  await page.emulateMedia({ media: null });
  await page.waitForTimeout(200);
  return spans;
};
const long = await print("long");
const box = page.getByRole("checkbox", { name: /^Gridnotes/ });
// Room below the list, so that nothing moves under the pointer when a project closes.
await box.evaluate((node) => {
  let pane = node.parentElement;
  while (pane && !(pane.scrollHeight > pane.clientHeight + 4 && getComputedStyle(pane).overflowY !== "visible")) pane = pane.parentElement;
  pane.insertAdjacentHTML("beforeend", '<div style="height:900px"></div>');
  const other = [...pane.querySelectorAll("input[type=checkbox]")].find((input) => /^Papertrail/.test(input.getAttribute("aria-label") ?? input.labels?.[0]?.textContent ?? ""));
  pane.scrollTop += (other ?? node).getBoundingClientRect().top - 290;
});
await page.waitForTimeout(150);
await shoot(0.3);
const before = await page.locator("aside .resume").first().boundingBox();
await press(box, 1);
const other = page.getByRole("checkbox", { name: /^Papertrail/ });
await press(other, 1.2);
const short = await print("short");
await press(button("Export PDF"), 0.6);

// The words, letter by letter.
const words = {};
const LINES = {
  tired: ["Another job.", "#f7f7f5"], again: ["Another resume?", "#e08a70"],
  write: ["Write it down once", "#f7f7f5"], sections: ["Add any section", "#f7f7f5"], create: ["Name the job", "#1a2945"],
  fit: ["Too long? Untick.", "#f7f7f5"], fits: ["It fits.", "#e08a70"], send: ["Save it. Send it.", "#f7f7f5"],
  logo: ["CVStitch", "#f7f7f5"], url: ["cvstitch.vercel.app", "#e08a70"], free: ["Free. No sign-up.", "#f7f7f5"],
};
await page.goto(site);
for (const [name, [text, color]] of Object.entries(LINES)) {
  await page.evaluate(([text, color]) => {
    document.documentElement.style.background = "transparent";
    document.body.style.cssText = "background:transparent;display:block";
    document.body.innerHTML = `<div id="line" class="display" style="display:inline-block;white-space:pre;font-size:150px;line-height:1.25;padding:0 20px;color:${color}">${[...text].map((c) => `<span>${c}</span>`).join("")}</div>`;
  }, [text, color]);
  const line = page.locator("#line");
  await line.screenshot({ path: `${out}/word-${name}.png`, omitBackground: true });
  words[name] = await line.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return { width: box.width, height: box.height, letters: [...node.children].filter((c) => c.textContent.trim()).map((c) => [c.getBoundingClientRect().left - box.left, c.getBoundingClientRect().right - box.left]) };
  });
}
writeFileSync(`${out}/shots.json`, JSON.stringify({ scenes, words, long, short, preview: before }));
await browser.close();
for (const [name, list] of Object.entries(scenes)) console.log(name, list.length, list.reduce((sum, shot) => sum + shot.wait, 0).toFixed(1) + "s");
