// Browser tests against the production build, in the Chrome already on this computer. Run `npm run build` first.

import { defineConfig } from '@playwright/test';

const PORT = 3105;

export default defineConfig({
  testDir: './e2e',
  testMatch: '*.e2e.ts',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, channel: 'chrome', trace: 'retain-on-failure' },
  webServer: { command: `npm start -- -p ${PORT}`, url: `http://localhost:${PORT}`, reuseExistingServer: false },
});
