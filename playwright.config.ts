import { defineConfig, devices } from '@playwright/test'

// Override for containerized runs:
//   BASE_URL=http://host.docker.internal:5173 CHROMIUM_BIN=/usr/bin/chromium npx playwright test
const baseURL = process.env.BASE_URL ?? 'http://localhost:5173'
const executablePath = process.env.CHROMIUM_BIN

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.PW_JSON ? 'json' : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // Only auto-start the dev server when targeting localhost (host workflow).
  ...(process.env.BASE_URL
    ? {}
    : {
        webServer: {
          command: 'bun run dev',
          url: 'http://localhost:5173',
          reuseExistingServer: !process.env.CI,
        },
      }),
})
