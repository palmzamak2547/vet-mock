// ============================================================
// contribution-fetch-errors.test.mjs — a failed read is not an empty list
// ============================================================
// fetchMySubmissions, fetchReviewQueue and fetchLeaderboard turned a
// PostgREST/Postgres error into `[]`, and fetchSubmissionReviews never read
// `error` at all. Every caller already had a try/catch with a Thai error
// state waiting behind it — ReviewQueueView's queueError, and now
// ContributeView's loadError — but none of that could ever run, because the
// promise always resolved. A reviewer whose request failed was told the
// queue was empty; a contributor with fifteen questions in review was told
// they had never submitted anything, with score 0 next to it.
//
// fetchMyReputation in the same file was fixed the same way earlier and its
// comment explains why: a swallowed error is indistinguishable from "this
// user has no row". The four fetchers below get the same rule.
//
// contributions.js imports ./supabase.js, which reads import.meta.env at
// module scope and cannot load outside Vite. Node's own module hooks swap
// that one import for a stub whose client the test controls, so the real
// fetchers run against a real `{ data, error }` result.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

import { loadModule, mount, settle, textOf } from '../helpers/fake-react.mjs';

const STUB_URL = 'vetmock-test:supabase-stub';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const parent = String(context.parentURL || '');
    if (specifier === './supabase.js' && parent.endsWith('/src/lib/contributions.js')) {
      return { url: STUB_URL, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === STUB_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: [
          'export const hasSupabase = true;',
          'export function getSupabase() { return Promise.resolve(globalThis.__vmxTestSupabase); }',
        ].join('\n'),
      };
    }
    return nextLoad(url, context);
  },
});

const lib = await import('../../src/lib/contributions.js');

/** A supabase-js client whose every query resolves to `result`. */
function installClient(result, { user = { id: 'user-1' } } = {}) {
  const q = {};
  for (const m of ['select', 'order', 'limit', 'eq', 'in', 'neq', 'maybeSingle']) q[m] = () => q;
  q.then = (onOk, onErr) => Promise.resolve(result).then(onOk, onErr);
  globalThis.__vmxTestSupabase = {
    auth: { getUser: async () => ({ data: { user } }) },
    from: () => q,
  };
}

const FETCHERS = [
  ['fetchMySubmissions', () => lib.fetchMySubmissions(20)],
  ['fetchReviewQueue (peer)', () => lib.fetchReviewQueue({ founderOnly: false })],
  ['fetchReviewQueue (founder)', () => lib.fetchReviewQueue({ founderOnly: true })],
  ['fetchSubmissionReviews', () => lib.fetchSubmissionReviews('sub-1')],
  ['fetchLeaderboard', () => lib.fetchLeaderboard(20)],
];

for (const [name, call] of FETCHERS) {
  test(`${name}: a query error rejects instead of reading as an empty list`, async () => {
    const error = new Error('relation "public.q_submissions" does not exist');
    installClient({ data: null, error });
    await assert.rejects(
      call(),
      /does not exist/,
      `${name} resolved for a failed query — the caller cannot tell "the read failed" from "there is nothing here"`,
    );
  });

  test(`${name}: a successful query still returns its rows`, async () => {
    const rows = [{ id: 'row-1' }, { id: 'row-2' }];
    installClient({ data: rows, error: null });
    assert.deepEqual(await call(), rows);
  });

  test(`${name}: a genuinely empty result is an empty list`, async () => {
    installClient({ data: [], error: null });
    assert.deepEqual(await call(), []);
  });
}

// ─── ContributeView: the failure has somewhere to go ─────────────
// The page itself, with the two reads standing in for a server that answers, that has nothing, and that fails.
async function contribute(reputation, submissions) {
  globalThis.__reads = { reputation, submissions };
  const { default: View } = await loadModule('src/views/ContributeView.jsx', {
    stubs: [
      { match: '/lib/supabase\\.js$', contents: 'export const getSupabase = async () => null;' },
      { match: '\\.css$', contents: '' },
      { match: '/BackBar\\.jsx$', contents: 'export default function BackBar() { return null; }' },
      { match: '/StatePanel\\.jsx$', contents: 'export default function StatePanel({ title, actionLabel }) { return title + actionLabel; }' },
      { match: '/lib/contributions\\.js$', contents: `
        export const CONTRIBUTION_SOURCE_TYPES = [], LEVELS = [];
        export const validateSubmission = () => ({ canSubmit: false, errors: [], warnings: [] });
        export const submitProposal = async () => ({}), ensureContributorRow = async () => {};
        export const loadContributionDraft = () => null, saveContributionDraft = () => {};
        export const letterOf = () => 'A', relTime = () => '';
        export const statusMeta = () => ({ label: 'สถานะ', step: 1 });
        export const ROLE_META = { contributor: { label: 'ผู้ส่งคำถาม' } };
        export const fetchMyReputation = async () => globalThis.__reads.reputation();
        export const fetchMySubmissions = async () => globalThis.__reads.submissions();` },
    ],
  });
  // The page is a door (signed in or not) and the form behind it, which holds the state.
  const form = View({ user: { id: 'u1' }, goHome() {}, setView() {}, selectedYear: 5 });
  const inst = mount(form.type, form.props);
  const early = textOf(inst.tree);
  await settle(inst, 10);
  const text = textOf(inst.tree);
  inst.unmount();
  return { early, text };
}
const EMPTY = /ยังไม่มี ส่งข้อแรก/;
const down = async () => { throw new Error('connection reset'); };

test('ContributeView: a failed read says so with a way to try again, not "none yet" and not score 0', async () => {
  const { text } = await contribute(down, down);
  assert.match(text, /โหลดคำถามที่ส่งไม่สำเร็จ[\s\S]*ลองอีกครั้ง/);
  assert.doesNotMatch(text, EMPTY);
  assert.doesNotMatch(text, /คะแนน 0|ผ่านแล้ว 0/);
});

test('ContributeView: a new student reads "none yet" once the answer is in, and not before', async () => {
  const { early, text } = await contribute(async () => null, async () => []);
  assert.doesNotMatch(early, EMPTY);
  assert.match(text, EMPTY);
  assert.match(text, /คะแนน 0/);
});
