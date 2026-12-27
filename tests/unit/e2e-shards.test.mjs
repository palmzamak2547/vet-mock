// scripts/e2e-shards.mjs decides which spec files each e2e runner of smoke-e2e.yml runs. A file it leaves
// out would run nowhere while the check stays green, so the first test is that none ever is.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { CONNECTED_RUNNERS, CONNECTED_SECONDS, ENGINES, matrixCounts, packShards, secondsFromLog, specFiles } from '../../scripts/e2e-shards.mjs';

const weights = JSON.parse(readFileSync(new URL('../e2e/shard-seconds.json', import.meta.url), 'utf8'));
process.env.CI = '1';
const { default: config } = await import('../../playwright.config.js');

test('every spec file is on exactly one runner of each engine', () => {
  const files = specFiles();
  for (const [engine, count] of Object.entries(matrixCounts())) {
    const packed = packShards({ engine, count, files, weights }).flatMap((s) => s.files).sort();
    assert.deepEqual(packed, files, engine);
  }
});

test('the list is what Playwright itself would run, and the engines are its projects', () => {
  const ignored = [config.testIgnore || []].flat();
  const matches = (file) => ignored.some((p) => {
    const re = p instanceof RegExp ? p : new RegExp(`^${p.replace(/^\*\*\//, '').replaceAll('.', '\\.').replaceAll('*', '.*')}$`);
    return re.test(p instanceof RegExp ? `tests/e2e/${file}` : file);
  });
  const expected = readdirSync(new URL('../e2e/', import.meta.url)).filter((f) => f.endsWith('.spec.js') && !matches(f)).sort();
  assert.ok(expected.length > 100);
  assert.deepEqual(specFiles(), expected);
  assert.deepEqual(Object.values(ENGINES).flat().sort(), config.projects.map((p) => p.name).sort());
});

test('a spec nobody has measured still runs, at the median weight', () => {
  const files = [...specFiles(), 'a-brand-new.spec.js'];
  for (const [engine, count] of Object.entries(matrixCounts())) {
    const shards = packShards({ engine, count, files, weights });
    assert.equal(shards.filter((s) => s.files.includes('a-brand-new.spec.js')).length, 1, engine);
  }
});

test('the runners of an engine have the same work, within one minute of tests', () => {
  const files = specFiles();
  for (const [engine, count] of Object.entries(matrixCounts())) {
    const seconds = packShards({ engine, count, files, weights }).map((s) => s.seconds);
    assert.ok(Math.max(...seconds) - Math.min(...seconds) < 60, `${engine}: ${seconds.map(Math.round).join(', ')} s`);
  }
});

test('most spec files have a measured weight, so the packing means something', () => {
  const files = specFiles();
  for (const [project, known] of Object.entries(weights)) {
    const missing = files.filter((f) => known[f] === undefined);
    assert.ok(missing.length <= files.length * 0.25,
      `${missing.length} of ${files.length} spec files have no measured time on ${project}: run node scripts/e2e-shards.mjs --record`);
  }
});

test('the packing is the same on every runner, and one name never selects another file', () => {
  const input = { engine: 'webkit', count: 7, files: specFiles(), weights };
  assert.deepEqual(packShards(input), packShards({ ...input, files: [...input.files].reverse() }));
  // Playwright reads a file argument as a regular expression over the path.
  for (const f of input.files) {
    assert.deepEqual(input.files.filter((g) => new RegExp(`tests/e2e/${f}`).test(`tests/e2e/${g}`)), [f]);
  }
});

test('the first Chromium runners keep room for the connected specs', () => {
  const shards = packShards({ engine: 'chromium', count: 5, files: specFiles(), weights: { ...weights } });
  const others = Math.min(...shards.slice(CONNECTED_RUNNERS).map((s) => s.seconds));
  for (const s of shards.slice(0, CONNECTED_RUNNERS)) {
    const own = s.seconds - CONNECTED_SECONDS / CONNECTED_RUNNERS; // a spec nobody has measured counts at the median, here too
    assert.ok(own < others - 200, `${Math.round(own)} s of its own`);
  }
});

test('the seconds are read from the list reporter of a job log', () => {
  const log = [
    '2026-12-21T02:10:01.0000000Z   ✓    1 [webkit-mobile] › tests/e2e/atlas.spec.js:12:3 › the dog turns (12.5s)',
    '2026-12-21T02:10:09.0000000Z   ✘    2 [webkit-mobile] › tests/e2e/atlas.spec.js:30:3 › labels (2 of 3) (30.0s)',
    '2026-12-21T02:10:40.0000000Z   ✓    3 [webkit-mobile] › tests/e2e/atlas.spec.js:30:3 › labels (2 of 3) (retry #1) (900ms)',
    '2026-12-21T02:10:41.0000000Z   -    4 [webkit-mobile] › tests/e2e/admin-recovery.spec.js:9:1 › needs a database',
    '2026-12-21T02:10:42.0000000Z   ✓    5 [chromium-mobile] › tests/e2e/exam.spec.js:9:1 › a long one (1.2m)',
    'a line that is not a test',
  ].join('\n');
  assert.deepEqual(secondsFromLog(log), {
    'webkit-mobile': { 'atlas.spec.js': 43.4, 'admin-recovery.spec.js': 0 },
    'chromium-mobile': { 'exam.spec.js': 72 },
  });
});
