import { defineConfig } from '@playwright/test';
const old = { VITE_HOME: 'http://localhost:4173/', VITE_OLD_HOME: 'http://localhost:4175' };
export default defineConfig({
  testDir: 'tests/e2e', fullyParallel: true, workers: process.env.CI ? 2 : 4, reporter: 'list',
  use: { baseURL: 'http://localhost:4173/', viewport: { width: 1440, height: 900 }, locale: 'en-GB', timezoneId: 'Europe/Madrid' },
  webServer: [
    { command: 'npm run preview', url: 'http://localhost:4173/', reuseExistingServer: !process.env.CI },
    // the same site as it will be at its old address, see tests/e2e/move.spec.ts
    { command: 'npx vite build --outDir dist-old && npx vite preview --outDir dist-old --port 4175 --strictPort --bypass-lock', url: 'http://localhost:4175/', reuseExistingServer: !process.env.CI, env: old },
  ],
});
