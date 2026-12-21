import { defineConfig } from "@playwright/test";

// Headed system Chrome on a real GPU. Not part of `pnpm test` or CI.
// E2E_LABEL (baseline | candidate) names the results folder used to compare provider versions.
export default defineConfig({
  testDir: "./e2e/mvt",
  timeout: 90_000,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3100",
    channel: "chrome",
    headless: false,
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  },
  webServer: {
    // E2E_PROD=1 serves a production build (bundled worker) instead of the dev server.
    command: process.env.E2E_PROD
      ? "pnpm exec vite preview -c vite.config.e2e-prod.ts --port 3100 --strictPort"
      : "pnpm exec vite -c vite.config.example.ts --port 3100 --strictPort",
    url: "http://localhost:3100/e2e/harness/index.html",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
