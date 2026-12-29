// playwright.config.js as `npm run check` runs it: each engine reads its own list of specs ($VMX_CHECK_PLAN), the
// server is already up, and only what failed is told.
import { readFileSync } from 'node:fs';
import base from '../../playwright.config.js';

const { engines, workers } = JSON.parse(readFileSync(process.env.VMX_CHECK_PLAN, 'utf8'));
export default {
  ...base,
  testDir: new URL('../../tests/e2e', import.meta.url).pathname,
  outputDir: process.env.PLAYWRIGHT_OUTPUT_DIR,
  webServer: undefined,
  workers,
  retries: 0,
  reporter: [[new URL('./check-reporter.mjs', import.meta.url).pathname]],
  use: { ...base.use, trace: 'off' },
  projects: base.projects.filter((p) => engines[p.name]?.length).map((p) => ({ ...p, testMatch: engines[p.name].map((f) => `**/${f}`) })),
};
