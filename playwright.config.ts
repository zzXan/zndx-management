import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests', workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { viewport: { width: 1648, height: 928 }, deviceScaleFactor: 1 },
  projects: [
    { name: 'browser', testMatch: '**/canvas.spec.ts', use: { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } } },
    { name: 'electron', testMatch: '**/electron.spec.ts' },
  ],
  webServer: process.env.ELECTRON_TEST === '1' ? undefined : {
    command: 'npm run preview -- --port 5173', url: 'http://127.0.0.1:5173', reuseExistingServer: false,
  },
});
