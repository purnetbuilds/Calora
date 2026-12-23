import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 5199); // Two runs side by side need two ports.

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 4,
  use: { baseURL: `http://localhost:${PORT}`, viewport: { width: 1440, height: 900 } },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    // Blank on purpose: tests must never reach a real database or payment account.
    env: { DATABASE_URL: "", RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "", RAZORPAY_WEBHOOK_SECRET: "" },
  },
});
