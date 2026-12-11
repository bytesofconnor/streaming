import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/a11y",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3000",
  },
  webServer: {
    command: "npm run start",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        // Chromium reports hover even at a phone width. These settings make (hover: hover) false, matching a touch device.
        launchOptions: {
          args: ["--blink-settings=primaryHoverType=0,availableHoverTypes=1,primaryPointerType=2,availablePointerTypes=4"],
        },
      },
    },
    { name: "desktop", use: { viewport: { width: 1920, height: 1080 } } },
  ],
});
