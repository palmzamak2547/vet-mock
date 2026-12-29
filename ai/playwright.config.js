// ai.vetmock.com in a browser: the built site, on a desk, on a phone and on an iPhone's engine. No model, no account and no
// database behind it: tests/e2e/lib/ai-site.js of the main app answers every request.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

// Below every ephemeral range, as in the other suites (tests/unit/e2e-ports.test.mjs). AI_E2E_PORT lets a second checkout run beside the first.
const PORT = Number(process.env.AI_E2E_PORT || 24135);
const chromium = process.env.PLAYWRIGHT_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const inChromium = { browserName: 'chromium', launchOptions: chromium ? { executablePath: chromium } : {} };
const phone = { deviceScaleFactor: 2, isMobile: true, hasTouch: true };

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: /.*\.spec\.mjs$/,
  outputDir: process.env.PLAYWRIGHT_OUTPUT_DIR || path.join(os.tmpdir(), 'ai-e2e-results'),
  timeout: 45_000,
  expect: { timeout: 10_000 },
  retries: 0,
  workers: process.env.CI ? 2 : 3,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'off',
  },
  projects: [
    { name: 'desktop', use: { ...inChromium, viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { ...inChromium, ...phone, viewport: { width: 390, height: 664 } } },
    { name: 'iphone', use: { browserName: 'webkit', ...phone, viewport: { width: 390, height: 664 } } },
  ],
  webServer: {
    command: `npx vite build --logLevel error && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
