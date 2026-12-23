// The way back stands at the top of a page. Students said they could not find how to leave one when it was a
// button at the foot of a long page (src/components/BackBar.jsx), and until 23 Dec 2026 the groups, a group, the
// leaderboard and the student's own questions still had it there alone. A view with a way back at its foot has the
// shared bar at its top too, under one name for one place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../../src/views/', import.meta.url);
const views = readdirSync(dir).filter((f) => f.endsWith('View.jsx')).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]);

const OWN_WAY_BACK = new Map([
  ['ConnectAppsView.jsx', 'its first control is the way back'],
  ['PinboardView.jsx', 'its first control is the way back'],
  ['KnowledgeView.jsx', 'its first control is the way back'],
  ['OfflineGameView.jsx', 'its first control is the way back'],
  ['YearSelectView.jsx', 'a short step: the row under the choices'],
  ['PhaseSelectView.jsx', 'a short step: the row under the choices'],
  ['SRSessionView.jsx', 'the plan and its start fit one screen: the way back is in the start row'],
]);

test('a view with a way back at its foot has one at its top', () => {
  const without = views.filter(([f, src]) => /← (?:หน้าแรก|กลับ)/.test(src) && !/<BackBar\b/.test(src)).map(([f]) => f).sort();
  assert.deepEqual(without, [...OWN_WAY_BACK.keys()].sort());
});

test('the way Home has one name on the bar', () => {
  const other = views.flatMap(([f, src]) => [...src.matchAll(/<BackBar\b[^>]*onBack=\{(?:onExit \|\| )?goHome\}[^>]*>/g)]
    .filter((m) => /กลับหน้าแรก/.test(m[0])).map(() => f));
  assert.deepEqual(other, []);
});
