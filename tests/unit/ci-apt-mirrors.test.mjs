// scripts/ci-apt-mirrors.sh chooses which Ubuntu mirror apt starts from on a GitHub runner. Each of the
// two mirrors has taken the release gate down once (22 Oct and 11 Nov 2026), so the choice is tested
// here against a pretend mirror list, and a release-gate workflow that calls apt without the script fails.
import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SCRIPT = path.join(ROOT, 'scripts/ci-apt-mirrors.sh');
const AZURE = 'http://azure.archive.ubuntu.com/ubuntu/';
const ARCHIVE = 'https://archive.ubuntu.com/ubuntu/';
const SECURITY = 'https://security.ubuntu.com/ubuntu/';
const KERNEL = 'https://mirrors.edge.kernel.org/ubuntu/';
const MIT = 'https://mirrors.mit.edu/ubuntu/';
const RUNNER_LIST = `${AZURE}\tpriority:1\n${ARCHIVE}\tpriority:2\n${SECURITY}\tpriority:3\n`;

// The script runs on the Linux runner. On a Windows checkout `bash` may be another system's shell,
// so the choice is exercised where it really runs; the static checks below run everywhere.
const onRunner = { skip: process.platform === 'win32' ? 'the script runs on the Linux runner' : false };

function order(list, alive) {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'apt-mirrors-')), 'apt-mirrors.txt');
  writeFileSync(file, list);
  const out = execFileSync('bash', [SCRIPT, '1', '--order-only'], {
    encoding: 'utf8',
    env: { ...process.env, APT_MIRRORS_FILE: file, APT_SUDO: '', APT_MIRRORS_ALIVE: alive.join(' ') },
  });
  const text = readFileSync(file, 'utf8');
  const priority = Object.fromEntries(text.trim().split('\n').map((line) => {
    const [url, p] = line.split('\t');
    return [url, Number(String(p).replace('priority:', ''))];
  }));
  return { out, text, priority };
}

test('both mirrors answer: the public archive goes first, Azure stays as the fallback', onRunner, () => {
  const { priority } = order(RUNNER_LIST, [ARCHIVE, AZURE]);
  assert.deepEqual(priority, { [SECURITY]: 3, [ARCHIVE]: 1, [AZURE]: 9 });
});

test('the public archive is down (11 Nov): apt starts from Azure and keeps the archive as the fallback', onRunner, () => {
  const { priority } = order(RUNNER_LIST, [AZURE]);
  assert.deepEqual(priority, { [SECURITY]: 3, [AZURE]: 1, [ARCHIVE]: 9 });
});

test('Azure is slow or down (22 Oct): apt starts from the public archive', onRunner, () => {
  const { priority } = order(RUNNER_LIST, [ARCHIVE]);
  assert.deepEqual(priority, { [SECURITY]: 3, [ARCHIVE]: 1, [AZURE]: 9 });
});

test('the runners\' regional mirror on AWS (25 Nov) is weighed the way Azure\'s was', onRunner, () => {
  const EC2 = 'http://us-east-2.ec2.archive.ubuntu.com/ubuntu/';
  const list = `${EC2}\tpriority:1\n${ARCHIVE}\tpriority:2\n${SECURITY}\tpriority:3\n`;
  assert.deepEqual(order(list, [ARCHIVE]).priority, { [SECURITY]: 3, [ARCHIVE]: 1, [EC2]: 9 });
  assert.deepEqual(order(list, [EC2]).priority, { [SECURITY]: 3, [EC2]: 1, [ARCHIVE]: 9 });
});

test('no ubuntu.com name answers (11 Nov): apt uses only the outside mirrors that do, and the log says so', onRunner, () => {
  const { text, out } = order(RUNNER_LIST, [KERNEL, MIT]);
  assert.equal(text, `${KERNEL}\tpriority:1\n${MIT}\tpriority:9\n`);
  assert.match(out, /::warning::no ubuntu\.com mirror answers on this runner/);
  assert.equal(order(RUNNER_LIST, [MIT]).text, `${MIT}\tpriority:1\n`, 'a dead outside mirror is not listed either');
});

test('an outside mirror is never used while a ubuntu.com mirror answers', onRunner, () => {
  const { text } = order(RUNNER_LIST, [AZURE, KERNEL, MIT]);
  assert.doesNotMatch(text, /kernel\.org|mit\.edu/);
});

test('nothing answers the probe: the runner\'s two stay listed, and the log says so', onRunner, () => {
  const { priority, out } = order(RUNNER_LIST, []);
  assert.deepEqual(priority, { [SECURITY]: 3, [ARCHIVE]: 1, [AZURE]: 9 });
  assert.match(out, /::warning::no Ubuntu mirror answered the probe/);
});

test('a mirror list the script does not recognise is left exactly as it was', onRunner, () => {
  const ports = 'http://ports.ubuntu.com/ubuntu-ports/\tpriority:1\n';
  assert.equal(order(ports, []).text, ports);
  const one = `${ARCHIVE}\tpriority:1\n`;
  assert.equal(order(one, [ARCHIVE]).text, one);
});

test('the script is checked out with Unix line ends, or bash on the runner cannot read it', () => {
  assert.doesNotMatch(readFileSync(SCRIPT, 'utf8'), /\r/);
  assert.match(readFileSync(path.join(ROOT, '.gitattributes'), 'utf8'), /^\*\.sh text eol=lf$/m);
});

test('every apt call of a release-gate workflow goes through the script', () => {
  // The four workflows whose checks a pull request waits for (build.yml joined smoke-e2e.yml on 16 Nov 2026). android.yml installs ffmpeg with apt too,
  // but it builds the app wrapper by hand and gates nothing.
  // scripts/ci-browser.sh installs the browsers of smoke-e2e.yml (23 Dec 2026), so it is held to the same rule.
  const gate = ['.github/workflows/smoke-e2e.yml', '.github/workflows/vca.yml', '.github/workflows/ai.yml',
    '.github/workflows/research-r-parity.yml', 'scripts/ci-browser.sh'];
  const bare = [];
  for (const name of gate) {
    const lines = readFileSync(path.join(ROOT, name), 'utf8').split(/\r?\n/);
    lines.forEach((line, i) => {
      if (/^\s*#/.test(line)) return;
      if (/\bapt(-get)?\s+(install|update)\b|playwright install(-deps| --with-deps)/.test(line) && !line.includes('/ci-apt-mirrors.sh')) {
        bare.push(`${name}:${i + 1}: ${line.trim()}`);
      }
    });
  }
  assert.deepEqual(bare, [], 'these lines ask apt directly: run them as `bash scripts/ci-apt-mirrors.sh <seconds> <command>`');
  const uses = gate.flatMap((name) => readFileSync(path.join(ROOT, name), 'utf8').match(/ci-apt-mirrors\.sh"? \d+ /g) || []);
  assert.equal(uses.length, 3, 'the browser installer asks apt for the engine, for software GL and to repair a failed cache, each time through the script');
  const smoke = readFileSync(path.join(ROOT, '.github/workflows/smoke-e2e.yml'), 'utf8');
  assert.equal((smoke.match(/run: bash scripts\/ci-browser\.sh \S+.* --gl$/gm) || []).length, 4, 'build, changed specs, the runners and the first look');
});

// 23 Dec 2026, the second run of #462: the cached packages of the first run did not install (dpkg would not
// deconfigure libasound2t64 for its new data package), and the mirrors then refused to install anything
// beside the half-installed library, so all 17 runners failed. The cache may only ever save time.
test('a cache of system packages that does not install is repaired before the mirrors are asked', () => {
  const script = readFileSync(path.join(ROOT, 'scripts/ci-browser.sh'), 'utf8');
  assert.match(script, /dpkg --install --auto-deconfigure /);
  const repair = script.indexOf('--fix-broken');
  assert.ok(repair > script.indexOf('::warning title=browser cache'), 'after the cache failed');
  assert.ok(repair < script.indexOf('npx playwright install --with-deps'), 'before the full install');
});
