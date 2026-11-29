import { defineConfig, devices } from "@playwright/test";

/**
 * smoke.spec.ts runs against any running build (no Supabase needed).
 * Start the app first, e.g. `npm run build && npm start`, then `npm run test:e2e`.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "off",
    // Optional: reuse a preinstalled Chromium (e.g. CI images) instead of `playwright install`.
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
