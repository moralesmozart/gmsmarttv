// The journeys that need a server. Start one first: see "The server" in README.md.
import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/connected', fullyParallel: true, workers: 2, reporter: 'list',
  use: { baseURL: 'http://localhost:4174/', viewport: { width: 1440, height: 900 }, locale: 'en-GB', timezoneId: 'Europe/Madrid' },
  webServer: { command: 'npx vite build --outDir dist-server && npx vite preview --outDir dist-server --port 4174 --strictPort --bypass-lock', url: 'http://localhost:4174/', reuseExistingServer: !process.env.CI,
    env: { VITE_SERVER_URL: process.env.SERVER_URL || 'http://127.0.0.1:54321', VITE_SERVER_KEY: process.env.SERVER_KEY || '' } },
});
