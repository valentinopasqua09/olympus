import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e', globalSetup: './tests/e2e/lives.ts', fullyParallel: true, forbidOnly: !!process.env.CI, reporter: 'line',
  // GitHub's machines are about four times slower than a Mac. Only the patience changes, never what is checked.
  timeout: process.env.CI ? 150_000 : 30_000, expect: { timeout: process.env.CI ? 20_000 : 5_000 },
  // No test ever reaches a real server: everything outside this machine goes to a door that does not exist. The real server has its own tests (tests/real).
  use: { baseURL: 'http://localhost:4173/olympus/', launchOptions: { proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } } },
  webServer: [
    { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/olympus/', reuseExistingServer: !process.env.CI },
    { command: 'npx vite --port 4174 --strictPort', url: 'http://localhost:4174/olympus/tests/e2e/blank.html', reuseExistingServer: !process.env.CI },
  ],
  projects: [
    { name: 'mac', use: { ...devices['Desktop Chrome'] } },
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
  ],
});
