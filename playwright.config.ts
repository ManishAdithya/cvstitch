import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 3210);

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  workers: 4,
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", actionTimeout: 8000 },
  // Always the production build: run `npm run build` first.
  webServer: { command: `npx next start -p ${PORT}`, port: PORT, reuseExistingServer: true },
  projects: [
    { name: "desktop", testDir: "tests/e2e", testIgnore: /phone/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", testDir: "tests/e2e", testMatch: /phone|accessibility/, use: { ...devices["Pixel 7"] } },
    { name: "performance", workers: 1, testDir: "tests/performance", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
});
