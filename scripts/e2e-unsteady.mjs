#!/usr/bin/env node
// node scripts/e2e-unsteady.mjs <playwright json report>...
//
// Only a test on the counted list may pass on its retry. CI gives every e2e test one retry
// (playwright.config.js), so a test that fails one attempt in three still shows green, nobody
// fixes it, and it turns a pull request red the day both attempts fail: from 9 to 15 Nov 2026,
// specs a pull request did not touch cost 22 of 84 lost CI rounds. This reads Playwright's JSON
// report and fails when a test was "flaky" (failed, then passed on its retry) and is not listed in
// tests/e2e/unsteady.json with its reason and the date it was listed.
//
// The list can only shrink: tests/unit/e2e-unsteady.test.mjs pins its length to a budget that is
// lowered when an entry is fixed and never raised. Fix a newly unsteady test at its cause (read its
// trace; AGENTS.md, "E2E and CI", and docs/CONTRIBUTING-CI.md say what WebKit is known to do); list it
// only when the cause is outside the app, and lower nothing else to make room.
//
// It also prints a notice for each navigation the CI image's WebKit failed with its internal error
// and tests/e2e/fixtures.js tried once more, so every sighting stays on the run page.
//
// And it prints what the page showed at each failed attempt, as Playwright's page snapshot, folded in the job
// log. The artifact holds the same file, but not every reader of a run can download one: on 23 Dec 2026 a set
// that started with 63 questions instead of the ten tapped was read from the log's one line and the code alone.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const LIST = 'tests/e2e/unsteady.json';

export function readUnsteady(root = repo) {
  return JSON.parse(fs.readFileSync(path.join(root, LIST), 'utf8')).tests;
}

// fn(spec, test, file) for every test in a Playwright JSON report; `file` is relative to tests/e2e.
function eachTest(report, fn) {
  const walk = (suite, file) => {
    for (const s of suite.suites || []) walk(s, s.file || file);
    for (const spec of suite.specs || []) {
      for (const t of spec.tests || []) fn(spec, t, (spec.file || file || '').replace(/\\/g, '/'));
    }
  };
  for (const s of report.suites || []) walk(s, s.file);
}

/** Tests that passed only on a retry: [{ file, line, title, project }]. `file` is relative to tests/e2e. */
export function flakyTests(report) {
  const out = [];
  eachTest(report, (spec, t, file) => {
    if (t.status === 'flaky') out.push({ file, line: spec.line, title: spec.title, project: t.projectName });
  });
  return out;
}

/** Navigations tried once more after WebKit's internal error, one per sighting: [{ file, line, title, project, description }]. */
export function navigationRetries(report) {
  const out = [];
  eachTest(report, (spec, t, file) => {
    for (const r of t.results || []) {
      for (const a of r.annotations || []) {
        if (a.type !== 'webkit-navigation-retried') continue;
        out.push({ file, line: spec.line, title: spec.title, project: t.projectName, description: String(a.description || '').split(/\r?\n/)[0] });
      }
    }
  });
  return out;
}

const SNAPSHOT_LINES = 140;

/** What a page showed, from Playwright's error-context.md: its snapshot without the refs, cut to a readable length. */
export function pageSnapshot(context) {
  const block = /# Page snapshot\s+```ya?ml\n([\s\S]*?)\n```/.exec(String(context || ''));
  if (!block) return [];
  const lines = block[1].split('\n').map((l) => l.replace(/ \[(?:ref=\w+|cursor=\w+)\]/g, ''));
  return lines.length > SNAPSHOT_LINES ? [...lines.slice(0, SNAPSHOT_LINES), `… ${lines.length - SNAPSHOT_LINES} more lines`] : lines;
}

/** Every attempt that failed, whatever came of its retry: [{ file, line, title, project, attempt, error, context }]; `context` is a path. */
export function failedAttempts(report) {
  const out = [];
  eachTest(report, (spec, t, file) => {
    if (t.status === 'expected' || t.status === 'skipped') return;
    (t.results || []).forEach((r, i) => {
      if (r.status === 'passed' || r.status === 'skipped') return;
      const error = String(r.error?.message || r.errors?.[0]?.message || r.status).replace(/\u001b\[[0-9;]*m/g, '');
      const context = (r.attachments || []).find((a) => a.name === 'error-context')?.path || null;
      out.push({ file, line: spec.line, title: spec.title, project: t.projectName, attempt: i + 1, error, context });
    });
  });
  return out;
}

/** The list entry that allows this flaky test its retry, or undefined. */
export function allowedBy(test, list) {
  // By title, not line: an edit above a listed test moves its line and must not take its retry away.
  return list.find((e) => e.spec === `tests/e2e/${test.file}` && e.title === test.title && (!e.projects || e.projects.includes(test.project)));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const list = readUnsteady();
  const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const flaky = [];
  const retried = [];
  const failed = [];
  for (const f of files) {
    if (!fs.existsSync(f)) continue;
    const report = JSON.parse(fs.readFileSync(f, 'utf8'));
    flaky.push(...flakyTests(report));
    retried.push(...navigationRetries(report));
    failed.push(...failedAttempts(report));
  }
  for (const n of retried) {
    console.log(`::notice file=tests/e2e/${n.file},line=${n.line},title=WebKit navigation tried twice::${n.title} (${n.project}) ${n.description}`);
  }
  for (const f of failed) {
    const shown = f.context && fs.existsSync(f.context) ? pageSnapshot(fs.readFileSync(f.context, 'utf8')) : [];
    console.log(`::group::what the page showed: ${f.title} (${f.project}), attempt ${f.attempt}`);
    // Behind a bar, so that no text of a page is read as a command of the runner.
    for (const line of [`tests/e2e/${f.file}:${f.line}`, ...f.error.split('\n').slice(0, 20), '', ...(shown.length ? shown : ['no page snapshot was kept'])]) console.log(`| ${line}`);
    console.log('::endgroup::');
  }
  const unlisted = flaky.filter((t) => !allowedBy(t, list));
  for (const t of flaky.filter((x) => allowedBy(x, list))) {
    console.log(`listed, passed on its retry: tests/e2e/${t.file}:${t.line} (${t.project}) ${t.title}`);
  }
  for (const t of unlisted) {
    console.log(`::error file=tests/e2e/${t.file},line=${t.line},title=passed only on its retry::${t.title} (${t.project}) failed once and passed on the retry. Only a test listed in ${LIST} may; fix it at its cause.`);
  }
  if (process.env.GITHUB_STEP_SUMMARY && flaky.length) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, [`## e2e tests that passed only on their retry: ${flaky.length}`, '', '| listed | project | test |', '|---|---|---|',
      ...flaky.map((t) => `| ${allowedBy(t, list) ? 'yes' : '**no**'} | ${t.project} | tests/e2e/${t.file}:${t.line} ${t.title} |`), ''].join('\n'));
  }
  console.log(`${flaky.length} test(s) passed only on their retry, ${unlisted.length} of them not on the list`);
  if (unlisted.length) process.exit(1);
}
