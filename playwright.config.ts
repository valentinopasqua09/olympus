import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e', fullyParallel: true, forbidOnly: !!process.env.CI, reporter: 'line',
  use: { baseURL: 'http://localhost:4173/olympus/' },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/olympus/', reuseExistingServer: false },
  projects: [
    { name: 'mac', use: { ...devices['Desktop Chrome'] } },
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
  ],
});
