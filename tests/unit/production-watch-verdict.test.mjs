// ============================================================
// production-watch — the verdict the scheduled run gives the AI health answer
// ============================================================
// The workflow reads /api/ai-chat?health=1 and turns three words into red,
// a warning or nothing. The part that decides is plain shell between the
// `verdict:begin` and `verdict:end` markers, so this test runs that very text
// under bash with the variables the workflow's jq lines would set. It checks
// the case the watch exists for (the fallback's model retired: red, with a
// message that names where to change it) and the two that must not page
// anyone: no Anthropic key, and a model that could not be asked about.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const yml = readFileSync('.github/workflows/production-watch.yml', 'utf8').replace(/\r\n/g, '\n');
const begin = yml.indexOf('# verdict:begin');
const end = yml.indexOf('# verdict:end');
assert.ok(begin > 0 && end > begin, 'the verdict block is marked in the workflow');
const block = yml.slice(yml.indexOf('\n', begin) + 1, end).split('\n').map((l) => l.replace(/^ {10}/, '')).join('\n');

function verdict({ health = 'ok', balance = 'available', model = 'served', code = '200' }) {
  const script = [
    'fail=0',
    'bad() { echo "::error::$1"; fail=1; }',
    `code='${code}'; health='${health}'; balance='${balance}'; model='${model}'`,
    block,
    'echo "FAIL=$fail"',
  ].join('\n');
  const run = spawnSync('bash', ['-c', script], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const lines = run.stdout.split('\n').filter(Boolean);
  return {
    red: lines.includes('FAIL=1'),
    errors: lines.filter((l) => l.startsWith('::error::')),
    warnings: lines.filter((l) => l.startsWith('::warning::')),
  };
}

test('served: green and silent', () => {
  const v = verdict({ model: 'served' });
  assert.deepEqual(v, { red: false, errors: [], warnings: [] });
});

test('retired: red, with a message that says what to change', () => {
  const v = verdict({ model: 'retired' });
  assert.equal(v.red, true);
  assert.equal(v.errors.length, 1);
  assert.match(v.errors[0], /no longer serves/);
  assert.match(v.errors[0], /ANTHROPIC_MODEL in api\/_lib\/llm\.js/);
  assert.match(v.errors[0], /AI_GRADER_MODEL/);
});

test('retired while DeepSeek is down too: the health word is down and the run is red once more', () => {
  const v = verdict({ model: 'retired', health: 'down', balance: 'empty' });
  assert.equal(v.red, true);
  assert.equal(v.errors.length, 3, 'balance, model and health each say their own thing');
  assert.match(v.errors[0], /DeepSeek balance is empty/);
  assert.match(v.errors[1], /no longer serves/);
});

test('cannot tell: a warning, never red', () => {
  const v = verdict({ model: 'unknown', health: 'ok' });
  assert.equal(v.red, false);
  assert.deepEqual(v.errors, []);
  assert.equal(v.warnings.length, 1);
  assert.match(v.warnings[0], /could not be asked/);
  assert.match(v.warnings[0], /not a retirement/);
});

test('no Anthropic key is a supported state: green and silent', () => {
  assert.deepEqual(verdict({ model: 'none' }), { red: false, errors: [], warnings: [] });
});

test('an older deployment with no model field is not a failure', () => {
  assert.deepEqual(verdict({ model: 'unreadable' }), { red: false, errors: [], warnings: [] });
});

test('the existing verdicts are unchanged', () => {
  assert.equal(verdict({ balance: 'empty', health: 'degraded' }).red, true, 'an empty DeepSeek balance is red');
  assert.equal(verdict({ health: 'down', balance: 'none', model: 'none' }).red, true);
  assert.equal(verdict({ health: 'unreadable', balance: 'unreadable', model: 'unreadable', code: '503' }).red, true);
  const degraded = verdict({ health: 'degraded', balance: 'unknown', model: 'served' });
  assert.equal(degraded.red, false);
  assert.equal(degraded.warnings.length, 1);
});

const probeBegin = yml.indexOf('# module-probe:begin');
const probeEnd = yml.indexOf('# module-probe:end');
assert.ok(probeBegin > 0 && probeEnd > probeBegin, 'the module probe is marked in the workflow');
const moduleProbe = yml.slice(yml.indexOf('\n', probeBegin) + 1, probeEnd)
  .split('\n').map((line) => line.replace(/^ {10}/, '')).join('\n');

function moduleVerdict(site, html, response = '200 application/javascript; charset=utf-8') {
  const script = [
    moduleProbe,
    'fail=0',
    'bad() { echo "::error::$1"; fail=1; }',
    'head_response=$3',
    'fetch() {',
    '  [[ " $* " == *" --head "* && " $* " == *" --globoff "* ]] || return 90',
    '  printf "HEAD %s\\n" "${!#}" >&2',
    '  printf "%s" "$head_response"',
    '}',
    'watch_module "$1" /dev/fd/3 3<<<"$2"',
    'exit "$fail"',
  ].join('\n');
  const run = spawnSync('bash', ['-uc', script, 'probe', site, html, response], { encoding: 'utf8' });
  assert.ok(run.status === 0 || run.status === 1, run.stderr);
  return {
    red: run.status === 1,
    requests: run.stderr.split('\n').filter((line) => line.startsWith('HEAD ')),
    log: run.stdout,
  };
}

test('all four production Vite entry tags resolve on their own origin', () => {
  for (const [site, entry] of [
    ['https://vetmock.com/', '/assets/main-BJeq_BVb.js'],
    ['https://vca.vetmock.com/', '/assets/index-mBX7ZZ9r.js'],
    ['https://ai.vetmock.com/', '/assets/index-DjguE0ww.js'],
    ['https://research.vetmock.com/', '/assets/index-C55moXah.js'],
  ]) {
    const verdict = moduleVerdict(site, `<script type="module" crossorigin src="${entry}"></script>`);
    assert.equal(verdict.red, false, verdict.log);
    assert.deepEqual(verdict.requests, [`HEAD ${new URL(entry, site).href}`]);
  }
});

test('valid relative and same-origin HTTPS module URLs are accepted', () => {
  for (const src of ['./assets/main.js', 'https://vetmock.com/assets/main.js']) {
    const verdict = moduleVerdict('https://vetmock.com/', `<script src='${src}' crossorigin type='module'></script>`);
    assert.equal(verdict.red, false, verdict.log);
    assert.deepEqual(verdict.requests, ['HEAD https://vetmock.com/assets/main.js']);
  }
});

test('pages may have several modules; only the first external one is probed', () => {
  const site = 'https://vetmock.com/';
  const main = '<script type="module" src="/assets/main.js"></script>';
  const second = '<script type="module" src="//off-origin.example/extra.js"></script>';
  const good = moduleVerdict(site, '<script type="module">console.log("inline")</script>' + main + second);
  assert.equal(good.red, false, good.log);
  assert.deepEqual(good.requests, ['HEAD https://vetmock.com/assets/main.js']);
  const bad = moduleVerdict(site, second + main);
  assert.equal(bad.red, true);
  assert.deepEqual(bad.requests, []);
});

test('missing, malformed, and off-origin modules fail without a HEAD request', () => {
  for (const html of [
    '<script type="module">console.log("inline")</script>',
    '<script type="module" src=""></script>',
    '<script type="module" src="https:///off-origin.example/a.js"></script>',
    '<script type="module" src="https://vetmock.com:8443/a.js"></script>',
    '<script type="module" src="http://vetmock.com/a.js"></script>',
    '<script type="module" src="//off-origin.example/a.js"></script>',
    '<script type="module" src="https://vetmock.com@off-origin.example/a.js"></script>',
    '<base href="https://off-origin.example/"><script type="module" src="assets/main.js"></script>',
  ]) {
    const verdict = moduleVerdict('https://vetmock.com/', html);
    assert.equal(verdict.red, true, html);
    assert.deepEqual(verdict.requests, [], html);
  }
});

test('a missing, redirected, or wrongly typed deployed module turns the watch red', () => {
  const site = 'https://vetmock.com/';
  const html = '<script type="module" src="/assets/main.js"></script>';
  for (const [response, message] of [
    ['404 text/plain', /answered 404/],
    ['302 text/html', /answered 302/],
    ['200 text/html; charset=utf-8', /expected JavaScript/],
    ['200 application/octet-stream', /expected JavaScript/],
    ['200 ', /no content type/],
  ]) {
    const verdict = moduleVerdict(site, html, response);
    assert.equal(verdict.red, true, response);
    assert.match(verdict.log, message);
    assert.deepEqual(verdict.requests, ['HEAD https://vetmock.com/assets/main.js']);
  }
});
