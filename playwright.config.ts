import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e', fullyParallel: true, forbidOnly: !!process.env.CI, reporter: 'line',
  use: { baseURL: 'http://localhost:4173/olympus/' },
  webServer: [
    { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/olympus/', reuseExistingServer: false },
    { command: 'npx vite --port 4174 --strictPort', url: 'http://localhost:4174/olympus/tests/e2e/blank.html', reuseExistingServer: false },
  ],
  projects: [
    { name: 'mac', use: { ...devices['Desktop Chrome'] } },
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
  ],
});
