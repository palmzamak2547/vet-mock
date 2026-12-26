#!/usr/bin/env node
// What the nightly look found that the nights before had not (scripts/screens.mjs --night --scan).
//
//   node scripts/screens-night.mjs <run's folder> <out> [<last ledger.json>]
//
// The ledger is every finding the nights have met: site, size, screen, detector and the element it names.
//   new    not in the ledger, though that site was already looked at in that size: written up with a picture
//   known  met the first time a site was looked at in a size, before there was anything to compare with
//   gone   the same screen in the same size no longer has it: dropped, and new again if it comes back
// What broke on the walk with no plan (scripts/walk.mjs --join) is new from its first night and stays for
// WALK_DAYS: the next walk goes elsewhere, so not meeting it again says nothing.
// Writes out/ledger.json, out/summary.md and the pictures the summary shows. It gates nothing.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MOST = 40;
const WALK_DAYS = 14;
const walked = (r) => r.screen === 'walk';
const days = (from, to) => (Date.parse(to) - Date.parse(from)) / 864e5;
const place = (r) => `${r.site}|${r.size}`;
const id = (r, f) => [r.site, r.size, r.screen, f.detector, f.a?.sig || ''].join('|');

/** @returns the next ledger: { looked: [place], findings: { id: row } } */
export function nextLedger(last, rows, day) {
  const looked = new Set(last?.looked || []);
  const findings = { ...(last?.findings || {}) };
  const here = new Set(rows.map((r) => `${r.site}|${r.size}|${r.screen}|`));
  const seen = new Map();
  for (const r of rows) {
    for (const f of r.findings) {
      const k = id(r, f);
      if (!seen.has(k)) seen.set(k, { site: r.site, size: r.size, screen: r.screen, path: r.path, scheme: r.scheme, look: r.look, engine: r.engine, detector: f.detector, sig: f.a?.sig || '', text: (f.a?.text || '').slice(0, 60), detail: String(f.detail).slice(0, 160), picture: r.picture, ...(r.again ? { again: r.again } : {}), count: 0 });
      seen.get(k).count += 1;
    }
    if (r.failed) seen.set([r.site, r.size, r.screen, 'failed', ''].join('|'), { site: r.site, size: r.size, screen: r.screen, path: r.path, scheme: r.scheme, look: r.look, engine: r.engine, detector: 'failed', sig: '', text: '', detail: r.failed, picture: r.picture, count: 1 });
  }
  for (const k of Object.keys(findings)) {
    const gone = walked(findings[k]) ? days(findings[k].last, day) > WALK_DAYS : here.has(`${k.split('|').slice(0, 3).join('|')}|`);
    if (!seen.has(k) && gone) delete findings[k];
  }
  for (const [k, row] of seen) {
    const was = findings[k];
    findings[k] = was ? { ...was, last: day } : { ...row, first: day, last: day, state: walked(row) || looked.has(place(row)) ? 'new' : 'known' };
  }
  return { day, looked: [...new Set([...looked, ...rows.filter((r) => !walked(r)).map(place)])].sort(), findings };
}

export function nightSummary(ledger, rounds) {
  const all = Object.values(ledger.findings);
  const fresh = all.filter((f) => f.state === 'new').sort((a, b) => b.first.localeCompare(a.first) || a.site.localeCompare(b.site) || a.screen.localeCompare(b.screen));
  const known = all.filter((f) => f.state === 'known');
  const round = (r) => `${r.site} ${r.size} ${r.scheme}${r.look === 'plain' ? '' : ` ${r.look}`} ${r.engine}`;
  const command = (f) => f.again || `npm run screens -- --site=${f.site} --size=${f.size} --scheme=${f.scheme} --look=${f.look} --engine=${f.engine} --only==${f.screen} --scan --build`;
  const bySite = Object.entries(Object.groupBy(known, (f) => f.site)).map(([site, list]) => `${site} ${list.length}`).join(', ');
  return [
    `Looked at last on ${ledger.day}: ${rounds.map(round).join('; ')}.`, '',
    'One night opens each site in another size, theme, look and engine (`nightRounds` in `scripts/lib/screens.mjs`). This issue is rewritten every night and holds nothing up. A finding leaves it once the same screen no longer has it.', '',
    fresh.length ? `## New (${fresh.length})` : '## Nothing new', '',
    ...fresh.slice(0, MOST).flatMap((f) => [
      `- **${f.site} ${f.screen}** (${round(f).slice(f.site.length + 1)}), since ${f.first}: ${f.detector}, ${f.detail.replace(/\|/g, '/')}`,
      `  \`${f.sig || 'the page'}\`${f.text ? ` "${f.text.replace(/[`"\n]/g, ' ')}"` : ''}${f.shown ? ` [picture]({base}/${f.shown})` : ''}`,
      `  \`${command(f)}\``,
    ]),
    ...(fresh.length > MOST ? ['', `and ${fresh.length - MOST} more in \`ledger.json\``] : []), '',
    known.length ? `Known since the first look at each size: ${known.length} (${bySite}), listed in [ledger.json]({base}/ledger.json).` : '', '',
  ].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [from, out, lastFile] = process.argv.slice(2);
  if (!out) { console.error('usage: screens-night.mjs <run folder> <out> [<last ledger.json>]'); process.exit(2); }
  const rows = JSON.parse(readFileSync(path.join(from, 'screens.json'), 'utf8'));
  const last = lastFile && existsSync(lastFile) ? JSON.parse(readFileSync(lastFile, 'utf8')) : null;
  const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const ledger = nextLedger(last, rows, day);
  mkdirSync(out, { recursive: true });
  for (const f of Object.values(ledger.findings)) {
    // Each night's commit replaces the last one, so an open finding brings its picture along.
    const old = f.shown && lastFile && path.join(path.dirname(lastFile), f.shown);
    delete f.shown;
    if (f.state !== 'new') continue;
    const [source, name] = f.first === day ? [path.join(from, f.picture || ' '), (f.picture || '').split(/[\\/]/).join('-')] : [old, old && path.basename(old)];
    if (!source || !existsSync(source)) continue;
    copyFileSync(source, path.join(out, name));
    f.shown = name;
  }
  writeFileSync(path.join(out, 'ledger.json'), `${JSON.stringify(ledger, null, 1)}\n`);
  const rounds = [...new Map(rows.map((r) => [[r.site, r.size, r.scheme, r.look, r.engine].join(), r])).values()];
  writeFileSync(path.join(out, 'summary.md'), nightSummary(ledger, rounds));
  const n = Object.values(ledger.findings);
  console.log(`${n.filter((f) => f.state === 'new').length} new, ${n.filter((f) => f.state === 'known').length} known`);
}
