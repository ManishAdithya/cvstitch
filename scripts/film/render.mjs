// Turns film.ts into pictures or a video.
//   node scripts/film/render.mjs <shots folder> <out folder> 1,5,9        single pictures at those seconds
//   node scripts/film/render.mjs <shots folder> <out folder> all [fps] [third]   the silent video and sound cues, or only one third of it again
import { spawn } from "node:child_process";
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const [shots, out, what = "all", rate = "60", only] = process.argv.slice(2);
const fps = Number(rate);
mkdirSync(out, { recursive: true });
const root = resolve(".");
const files = realpathSync.native(resolve(shots)).replaceAll("\\", "/");
const server = await createServer({ configFile: false, root, publicDir: "public", appType: "mpa", logLevel: "error", server: { port: 3290, hmr: false, watch: null, fs: { allow: [root, files] } }, optimizeDeps: { noDiscovery: true } });
await server.listen();
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu"] });
const openPage = async () => {
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(error.message));
  await page.goto("http://localhost:3290/scripts/film/blank.html");
  await page.evaluate(async (folder) => {
    const canvas = document.body.appendChild(document.createElement("canvas"));
    const { open } = await import("/scripts/film/film.ts");
    window.film = await open(canvas, folder, 1920, 1080);
    window.take = async (t, fps, blur) => {
      await window.film.frame(t, fps, blur);
      const bytes = new Uint8Array(await (await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.96))).arrayBuffer());
      let text = "";
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(text);
    };
  }, `/@fs/${files}`);
  return page;
};
try {
  if (what !== "all") {
    const page = await openPage();
    console.log("length", await page.evaluate(() => window.film.length));
    for (const t of what.split(",")) writeFileSync(`${out}/still-${Number(t).toFixed(2).padStart(5, "0")}.jpg`, Buffer.from(await page.evaluate(([t, fps]) => window.take(t, fps, 10), [Number(t), fps]), "base64"));
  } else {
    const pages = await Promise.all([1, 2, 3].map(openPage));
    const { length, cues } = await pages[0].evaluate(() => ({ length: window.film.length, cues: window.film.cues }));
    writeFileSync(`${out}/cues.json`, JSON.stringify(cues));
    const total = Math.round(length * fps);
    const each = Math.ceil(total / pages.length);
    const began = Date.now();
    await Promise.all(
      pages.map(async (page, n) => {
        if (only !== undefined && Number(only) !== n) return;
        const encoder = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", String(fps), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-pix_fmt", "yuv420p", `${out}/part-${n}.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
        for (let i = n * each; i < Math.min(total, (n + 1) * each); i++) {
          const picture = Buffer.from(await page.evaluate(([t, fps]) => window.take(t, fps, 10), [(i + 0.5) / fps, fps]), "base64");
          if (!encoder.stdin.write(picture)) await new Promise((go) => encoder.stdin.once("drain", go));
        }
        encoder.stdin.end();
        await new Promise((done) => encoder.on("close", done));
      }),
    );
    writeFileSync(`${out}/parts.txt`, pages.map((_, n) => `file part-${n}.mp4`).join("\n"));
    console.log(total, "pictures in", Math.round((Date.now() - began) / 1000), "s,", length.toFixed(2), "s long");
  }
} finally {
  await browser.close();
  await server.close();
}
