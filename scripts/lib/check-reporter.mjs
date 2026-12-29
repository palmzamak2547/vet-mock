// Playwright's part of `npm run check`: nothing while tests pass, a few lines for one that does not. What each test
// did is written to $VMX_CHECK_REPORT for scripts/check.mjs to sum up.
import { appendFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ESC = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
/** The lines of an error that say what was wrong: the message, what was wanted, what was there, and the line of the test that asked. */
export function errorLines(message = '', snippet = '') {
  const lines = message.replace(ESC, '').split('\n').map((l) => l.trimEnd());
  const said = lines.filter((l, i) => i === 0 || (/^\s*(Expected|Received|Locator|Error|- |\+ )/.test(l) && !/^\s*- (Expect "|unexpected value|waiting for|\d+ ×)/.test(l)));
  const asked = snippet.replace(ESC, '').split('\n').find((l) => /^\s*>\s*\d+ \|/.test(l));
  return [...[...new Set(said)].map((l) => l.trim().slice(0, 200)).filter(Boolean).slice(0, 7), ...(asked ? [asked.trim().replace(/\s+/g, ' ').slice(0, 200)] : [])];
}

export default class CheckReporter {
  constructor() { this.file = process.env.VMX_CHECK_REPORT; writeFileSync(this.file, ''); }
  onTestEnd(test, result) {
    const [, project, file, ...titles] = test.titlePath();
    appendFileSync(this.file, `${JSON.stringify({
      project, file: path.basename(file), line: test.location.line, title: titles.join(' › '), status: result.status, ok: test.ok(),
      ms: result.duration, error: result.status === test.expectedStatus ? [] : errorLines(result.error?.message, result.error?.snippet),
      picture: result.attachments.find((a) => a.contentType === 'image/png')?.path || '',
    })}\n`);
  }
  onError(error) { appendFileSync(this.file, `${JSON.stringify({ project: '', file: '', title: 'the run itself', status: 'failed', ok: false, ms: 0, error: errorLines(error.message) })}\n`); }
  printsToStdio() { return false; }
}
