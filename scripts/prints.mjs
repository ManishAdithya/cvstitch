// Takes the pictures of the example resumes that the landing page folds into paper planes.
// Run it again after changing the sample data or the resume template, with the site running:
//   npm run build && npm start      then      node scripts/prints.mjs
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { runnerImport } from "vite";

const site = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 1200 }, deviceScaleFactor: 1.6 });
// Vite comes with the unit tests, and can load the sample straight from its TypeScript file.
const load = async (file) => (await runnerImport(file, { configFile: false, resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } } })).module;
const { sampleState } = await load("./src/domain/sample.ts");
const { toBackup } = await load("./src/domain/backup.ts");
await page.goto(`${site}/backup`);
await page.getByLabel("Backup file").setInputFiles({ name: "sample.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(toBackup(sampleState()))) });
await page.getByRole("button", { name: "Import", exact: true }).click();
for (const name of ["Google", "Microsoft", "VISA"]) {
  await page.goto(`${site}/resumes`);
  await page.getByRole("link", { name: new RegExp(`^${name}`) }).click();
  await page.locator(".print-root .resume").waitFor({ state: "attached" });
  await page.emulateMedia({ media: "print" });
  await page.addStyleTag({ content: ".print-root .resume { min-height: 297mm !important; }" });
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".print-root .resume").screenshot({ path: `public/prints/${name.toLowerCase()}.png` });
  await page.emulateMedia({ media: null });
}
await browser.close();
