// ============================================================
// pomodoro-run.test.mjs — a running Pomodoro survives the rest of VetMock
// (B66) and keeps to the times the student set (B70)
// ============================================================
// B66. Every anchor lived in PomodoroTimer's component state, and the timer
// is mounted only on the focus screen. Opening the library, notes or a
// question set unmounted it: the session ended with no record, and /app/focus
// reopened idle at 25:00.
// B70. (a) Strict Mode relied on a 5 s setTimeout alone; a page suspended
// while hidden could see the visible event first and survive any absence.
// (b) The break lines said "5 นาที" / "15 นาที" whatever was set. (c) The
// sliders fed the running phase, so dragging Focus below the time spent ended
// it at once and logged the new slider value as its length.
//
// PomodoroTimer runs from its real source: JSX compiled with the esbuild Vite
// ships, the real lib/pomodoro-run.js, React's hooks swapped for a small
// deterministic harness, and a clock the test moves.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const { transformWithEsbuild } = await import('vite');

// ── Environment ───────────────────────────────────────────────────────────
const rows = new Map();
const docListeners = new Map();
let now = Date.UTC(2026, 8, 26, 3, 0, 0);
const realNow = Date.now;
Date.now = () => now;
let confirmAnswer = true;
globalThis.window = {
  localStorage: {
    getItem: (k) => (rows.has(k) ? rows.get(k) : null),
    setItem: (k, v) => rows.set(k, String(v)),
    removeItem: (k) => rows.delete(k),
  },
  dispatchEvent: () => true,
  // Resetting a running round asks first; the next test answers through this.
  confirm: () => confirmAnswer,
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
};
globalThis.document = {
  hidden: false,
  addEventListener: (t, fn) => docListeners.set(t, fn),
  removeEventListener: (t) => docListeners.delete(t),
};
test.after(() => { Date.now = realNow; });

const run = await import('../../src/lib/pomodoro-run.js');
const buddyLib = await import('../../src/lib/buddy.js');
const dialogLib = await import('../../src/lib/dialog.js');
const sound = await import('../../src/lib/ui-sound.js');
const cues = [];
const cancelledCues = [];

// ── Harness ───────────────────────────────────────────────────────────────
const h = (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) });

async function compileTimer() {
  const file = 'src/components/PomodoroTimer.jsx';
  const src = readFileSync(resolve(process.cwd(), file), 'utf8').replace(/\r\n/g, '\n');
  const body = src.replace(/^import[\s\S]*?from\s+'[^']+';\s*$/gm, '').replace('export default function ', 'function ');
  const { code } = await transformWithEsbuild(body, file, { loader: 'jsx', jsx: 'transform', jsxFactory: 'h', jsxFragment: 'Fragment' });
  // Only what the component imports from lib/pomodoro-run.js, as it ships.
  const fromRun = /import\s*\{([^}]*)\}\s*from\s*'\.\.\/lib\/pomodoro-run\.js'/.exec(src)?.[1]
    .split(',').map((n) => n.trim()).filter(Boolean) || [];
  return (hooks) => {
    const scope = {
      h, Fragment: 'Fragment', ...hooks, ...Object.fromEntries(fromRun.map((n) => [n, run[n]])),
      PomodoroChick: 'PomodoroChick', FocusBackdrop: 'FocusBackdrop', StudyBreak: 'StudyBreak', MotionButton: 'MotionButton',
      SettledDigits: 'SettledDigits',
      buddyArt: buddyLib.buddyArt, confirmDialog: dialogLib.confirmDialog,
      playBoundedUiSound: (id) => {
        cues.push(id);
        return () => cancelledCues.push(id);
      },
      prepareUiSound: sound.prepareUiSound,
    };
    return new Function(...Object.keys(scope), `${code}\nreturn PomodoroTimer;`)(...Object.values(scope));
  };
}
const make = await compileTimer();

const live = new Set();
test.afterEach(() => { for (const v of live) v.unmount(); live.clear(); });

function mount(props) {
  const slots = [];
  const effects = [];
  let cursor = 0; let effectCursor = 0; let dirty = false;
  const queued = [];
  // The one-second tick: the component's setInterval lands here and
  // view.tick() runs it, the way a second passing does.
  const intervals = new Map(); let nextInterval = 1;
  const changed = (a, b) => !a || !b || a.length !== b.length || a.some((d, n) => !Object.is(d, b[n]));
  const hooks = {
    useState(init) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = typeof init === 'function' ? init() : init;
      return [slots[i], (v) => {
        const next = typeof v === 'function' ? v(slots[i]) : v;
        if (!Object.is(next, slots[i])) { slots[i] = next; dirty = true; }
      }];
    },
    useRef(init) { const i = cursor++; if (!(i in slots)) slots[i] = { current: init }; return slots[i]; },
    useMemo(fn, deps) {
      const i = cursor++;
      if (!(i in slots) || changed(slots[i].deps, deps)) slots[i] = { deps, value: fn() };
      return slots[i].value;
    },
    useCallback(fn, deps) { return hooks.useMemo(() => fn, deps); },
    useEffect(fn, deps) {
      const i = effectCursor++;
      const prev = effects[i];
      if (!prev || !deps || changed(prev.deps, deps)) queued.push({ i, fn, deps });
    },
    setInterval(fn) { const id = nextInterval++; intervals.set(id, fn); return id; },
    clearInterval(id) { intervals.delete(id); },
  };
  const Component = make(hooks);
  const view = {
    tree: null,
    render(next = props) {
      props = next;
      let guard = 0;
      do {
        if (++guard > 30) throw new Error('render loop');
        cursor = 0; effectCursor = 0; dirty = false;
        view.tree = Component(props);
        for (const e of queued.splice(0)) {
          effects[e.i]?.cleanup?.();
          const cleanup = e.fn();
          effects[e.i] = { deps: e.deps, cleanup: typeof cleanup === 'function' ? cleanup : null };
        }
      } while (dirty);
      return view;
    },
    tick() {
      for (const fn of [...intervals.values()]) fn();
      return view.render();
    },
    // React's bail-out: the component ran but neither its state nor its props
    // changed, so React drops that render's effects and keeps its hook list,
    // deps included (what WebKit showed on 2026-10-12: the expiry effect never
    // ran again once a bail-out render had seen the time run out).
    bailout() {
      cursor = 0; effectCursor = 0; dirty = false;
      view.tree = Component(props);
      for (const e of queued.splice(0)) effects[e.i] = { cleanup: effects[e.i]?.cleanup ?? null, deps: e.deps };
      return view;
    },
    unmount() {
      if (!live.delete(view)) return;
      for (const e of effects) e?.cleanup?.();
    },
  };
  live.add(view);
  return view.render(props);
}

const textOf = (node) => (node == null || typeof node === 'boolean' ? ''
  : typeof node !== 'object' ? String(node)
    : Array.isArray(node) ? node.map(textOf).join('')
      : node.type === 'SettledDigits' ? node.props.value : textOf(node.children));
function findAll(node, pred, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) { for (const n of node) findAll(n, pred, out); return out; }
  if (pred(node)) out.push(node);
  return findAll(node.children, pred, out);
}
const clock = (view) => findAll(view.tree, (n) => n.type === 'div' && /^\d\d:\d\d$/.test(textOf(n)))[0] && textOf(findAll(view.tree, (n) => n.type === 'div' && /^\d\d:\d\d$/.test(textOf(n)))[0]);
const status = (view) => textOf(findAll(view.tree, (n) => n.props?.['aria-live'] === 'polite')[0]);
const button = (view, label) => findAll(view.tree, (n) => n.props?.['aria-label'] === label)[0];
const MIN = 60_000;

function fresh({ strictFocus = false, focusMin = 25, shortBreakMin = 5, longBreakMin = 15 } = {}) {
  rows.clear(); docListeners.clear(); document.hidden = false;
  cues.length = 0;
  cancelledCues.length = 0;
  const log = [];
  const props = { config: { focusMin, shortBreakMin, longBreakMin, strictFocus }, onSessionComplete: (s) => log.push(s) };
  return { props, log };
}

test('the timer cues mark focus start, focus end and break end', () => {
  const { props } = fresh({ focusMin: 5, shortBreakMin: 1 });
  const view = mount(props);
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  now += 5 * MIN;
  view.tick();
  now += MIN;
  view.tick();
  assert.deepEqual(cues, ['focus-start', 'focus-end', 'break-end']);
});

test('Pomodoro cancels requests when their phase ends, a new run starts, or the timer unmounts', () => {
  const { props } = fresh({ focusMin: 5, shortBreakMin: 1 });
  const view = mount(props);
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  now += 5 * MIN;
  view.tick();
  assert.deepEqual(cancelledCues, ['focus-start']);
  now += MIN;
  view.tick();
  assert.deepEqual(cancelledCues, ['focus-start', 'focus-end']);
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  assert.deepEqual(cancelledCues, ['focus-start', 'focus-end', 'break-end']);
  view.unmount();
  assert.deepEqual(cancelledCues, ['focus-start', 'focus-end', 'break-end', 'focus-start']);
});

test('a hidden timer rings once on return for a recent deadline, and skips old deadlines', () => {
  const { props } = fresh({ focusMin: 5, shortBreakMin: 1 });
  let view = mount(props);
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  document.hidden = true;
  now += 6 * MIN + 5000;
  view.tick();
  assert.deepEqual(cues, ['focus-start']);
  document.hidden = false;
  docListeners.get('visibilitychange')?.();
  view.tick();
  assert.deepEqual(cues, ['focus-start', 'break-end']);
  view.unmount();
  view = mount(props);
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  view.unmount();
  now += 7 * MIN + 1;
  mount(props);
  assert.deepEqual(cues, ['focus-start', 'break-end', 'focus-start']);
});

// ── B66 ───────────────────────────────────────────────────────────────────
test('a focus left for another screen is still running when the student comes back', () => {
  const { props, log } = fresh();
  let view = mount(props);
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  now += 10 * MIN;
  view.unmount(); // the student opens the library
  now += 3 * MIN;
  view = mount(props); // and comes back to /app/focus
  assert.equal(clock(view), '12:00');
  assert.match(status(view), /กำลังโฟกัส/);
  assert.deepEqual(log, [], 'nothing was recorded while it ran');
});

test('a focus that finished while the student was elsewhere is recorded, and its break resumes on time', () => {
  const { props, log } = fresh();
  let view = mount(props);
  const started = now;
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  view.unmount();
  now += 27 * MIN; // focus ended two minutes ago
  view = mount(props);
  assert.deepEqual(log, [{ durationMin: 25, completed: true, endedAt: started + 25 * MIN }]);
  assert.equal(clock(view), '03:00', 'the break started when the focus ended');
  view.unmount();
  now += 60 * MIN; // and the break is long over too
  view = mount(props);
  assert.match(status(view), /พร้อมเริ่ม/);
  assert.equal(log.length, 1, 'recorded once');
  assert.equal(rows.has(run.POMODORO_RUN_KEY), false);
});

// The log row was stamped when /app/focus noticed the end, so a focus that
// ran out one evening and was found two days later counted as that later
// day's minutes, count and streak day.
test('a focus found finished days later reports the moment it ended, and the view logs that moment', () => {
  const { props, log } = fresh();
  let view = mount(props);
  const started = now;
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  view.unmount();
  now += 36 * 60 * MIN; // back a day and a half later
  view = mount(props);
  assert.deepEqual(log, [{ durationMin: 25, completed: true, endedAt: started + 25 * MIN }]);
  view.unmount();
  const viewSrc = readFileSync(resolve(process.cwd(), 'src/views/PomodoroView.jsx'), 'utf8');
  assert.match(viewSrc, /useCallback\(\(\{ durationMin, completed, endedAt \}\) => \{\s*recordSession\(\{ durationMin, completed, endedAt \}\);/,
    'PomodoroView must hand the end moment to recordSession');
});

test('Strict Mode: leaving the focus screen for longer than the grace fails the session, a short hop does not', () => {
  let { props, log } = fresh({ strictFocus: true });
  let view = mount(props);
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  view.unmount();
  now += 3_000;
  view = mount(props);
  assert.match(status(view), /กำลังโฟกัส/);
  assert.deepEqual(log, []);

  ({ props, log } = fresh({ strictFocus: true }));
  view = mount(props);
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  now += 4 * MIN;
  view.unmount();
  now += 40 * MIN; // gone past the whole focus
  view = mount(props);
  assert.match(status(view), /ลูกไก่หนี/);
  assert.deepEqual(log, [{ durationMin: 25, completed: false }], 'recorded as failed, never as completed');
});

test('reset asks before dropping a running round; reset and a finished break leave nothing to restore', async () => {
  const { props } = fresh();
  let view = mount(props);
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  assert.equal(rows.has(run.POMODORO_RUN_KEY), true);
  confirmAnswer = false;
  await button(view, 'เริ่มใหม่').props.onClick();
  view.render();
  assert.equal(rows.has(run.POMODORO_RUN_KEY), true, 'declining the question keeps the running round');
  assert.equal(button(view, 'หยุดชั่วคราว') != null, true);
  confirmAnswer = true;
  await button(view, 'เริ่มใหม่').props.onClick();
  view.render();
  view.unmount();
  assert.equal(rows.has(run.POMODORO_RUN_KEY), false);
  view = mount(props);
  assert.equal(clock(view), '25:00');
});

// ── B70 ───────────────────────────────────────────────────────────────────
test('(a) Strict Mode fails on the wall clock when a suspended page wakes', () => {
  const { props, log } = fresh({ strictFocus: true });
  const view = mount(props);
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  document.hidden = true;
  docListeners.get('visibilitychange')();
  now += 60_000; // the phone was locked; the 5 s timer never got to run
  document.hidden = false;
  docListeners.get('visibilitychange')(); // the visible event runs first
  view.render();
  assert.match(status(view), /ลูกไก่หนี/);
  assert.deepEqual(log, [{ durationMin: 25, completed: false }]);
});

test('Strict Focus credits a deadline within the hidden-tab grace, including a suspended page', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const suspended of [false, true]) {
    const { props, log } = fresh({ strictFocus: true, focusMin: 5 });
    const deadline = now + 5 * MIN;
    run.saveRun({ state: 'focus', startedAt: now, runMin: 5, strict: true });
    const view = mount(props);
    now = deadline - 2_000;
    document.hidden = true;
    docListeners.get('visibilitychange')();
    now += run.VISIBILITY_GRACE_MS + 1;
    if (!suspended) {
      t.mock.timers.tick(run.VISIBILITY_GRACE_MS);
      view.tick();
      assert.deepEqual(log, [{ durationMin: 5, completed: true, endedAt: deadline }]);
      assert.deepEqual(cues, [], 'audio stays quiet while hidden');
    }
    document.hidden = false;
    docListeners.get('visibilitychange')();
    view.tick();
    assert.deepEqual(log, [{ durationMin: 5, completed: true, endedAt: deadline }]);
    assert.equal(clock(view), '04:57');
    view.unmount();
  }
});

test('Strict Focus still fails when a suspended page wakes after a deadline beyond the grace', () => {
  const { props, log } = fresh({ strictFocus: true, focusMin: 5 });
  run.saveRun({ state: 'focus', startedAt: now, runMin: 5, strict: true });
  const view = mount(props);
  now += 5 * MIN - 5_001;
  document.hidden = true;
  docListeners.get('visibilitychange')();
  now += 6_000;
  view.tick();
  document.hidden = false;
  docListeners.get('visibilitychange')();
  view.render();
  assert.deepEqual(log, [{ durationMin: 5, completed: false }]);
  assert.deepEqual(cues, []);
});

test('a new Strict Focus run completes after the previous focus and break expired while hidden', () => {
  const { props, log } = fresh({ strictFocus: true, focusMin: 5, shortBreakMin: 1 });
  const view = mount(props);
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  now += 5 * MIN - 2_000;
  document.hidden = true;
  docListeners.get('visibilitychange')();
  now += 2 * MIN + 3_000;
  view.tick();
  assert.equal(log.length, 1);
  assert.equal(docListeners.has('visibilitychange'), false, 'both deadlines are over');

  document.hidden = false;
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  now += 5 * MIN;
  view.tick();
  assert.deepEqual(log.map(({ completed }) => completed), [true, true]);
  assert.equal(clock(view), '01:00');
});

test('(a) a glance under the grace keeps the session', () => {
  const { props, log } = fresh({ strictFocus: true });
  const view = mount(props);
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  document.hidden = true;
  docListeners.get('visibilitychange')();
  now += 2_000;
  document.hidden = false;
  docListeners.get('visibilitychange')();
  view.render();
  assert.match(status(view), /กำลังโฟกัส/);
  assert.deepEqual(log, []);
});

test('(b) the break line says the break length the student set', () => {
  assert.equal(run.statusLabel('shortBreak', true, 10), 'พักสายตา 10 นาที');
  assert.match(run.statusLabel('longBreak', true, 30), /^พักยาว 30 นาที/);
  const { props } = fresh({ shortBreakMin: 10 });
  const view = mount(props);
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  now += 25 * MIN;
  view.tick();
  assert.equal(clock(view), '10:00');
  assert.equal(status(view), 'พักสายตา 10 นาที');
});

test('(c) moving a slider mid-session changes the next phase, not the running one', () => {
  const { props, log } = fresh();
  const view = mount(props);
  const started = now;
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  now += 12 * MIN;
  view.render({ ...props, config: { ...props.config, focusMin: 10 } });
  view.tick();
  assert.equal(clock(view), '13:00', 'the running focus kept its 25 minutes');
  assert.deepEqual(log, []);
  now += 13 * MIN;
  view.tick();
  assert.deepEqual(log, [{ durationMin: 25, completed: true, endedAt: started + 25 * MIN }], 'logged as the length that ran');
  now += 5 * MIN;
  view.tick();
  assert.match(status(view), /พร้อมเริ่ม/);
  assert.equal(clock(view), '10:00', 'the next focus uses the new slider value');
});

// ── 2026-10-12 ────────────────────────────────────────────────────────────
// The remaining time was read from Date.now() during render. A render React
// bailed out of (nothing in state or props changed) then kept "0 left" in the
// expiry effect's deps without running it, so the effect never ran again: in
// WebKit a clock jump past the end of a focus (a locked phone, a throttled
// tab) left the timer at 00:00 for good, with no break and no session logged.
test('a clock jump past the end of a focus starts the break even after a render React bails out of', () => {
  const { props, log } = fresh({ focusMin: 5, shortBreakMin: 1 });
  const view = mount(props);
  const started = now;
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  now += 301_000; // the phone was locked through the end; no tick ran
  view.bailout();
  view.tick(); // the first second after waking
  assert.deepEqual(log, [{ durationMin: 5, completed: true, endedAt: started + 5 * MIN }], 'the focus is counted');
  assert.equal(status(view), 'พักสายตา 1 นาที', 'and the break has started');
  assert.equal(clock(view), '00:59', 'the break began when the focus ended');
});

test('a stored run that cannot be read is ignored', () => {
  const { props } = fresh();
  rows.set(run.POMODORO_RUN_KEY, '{not json');
  assert.equal(run.loadRun(), null);
  rows.set(run.POMODORO_RUN_KEY, JSON.stringify({ state: 'focus', startedAt: 'x', runMin: 25 }));
  assert.equal(run.loadRun(), null);
  assert.equal(clock(mount(props)), '25:00');
});

test('statusLabel names a picked buddy and keeps the hatching chick otherwise', () => {
  assert.match(run.statusLabel('idle', true), /ฟักลูกไก่/);
  assert.match(run.statusLabel('idle', true, 25, 'พอร์กี้'), /โฟกัสกับพอร์กี้/);
  assert.doesNotMatch(run.statusLabel('idle', true, 25, 'พอร์กี้'), /ไก่/);
  assert.match(run.statusLabel('focus', true, 25, 'พอร์กี้'), /พอร์กี้จะหนี/);
  assert.equal(run.statusLabel('failed', true, 25, 'มีมี่'), 'มีมี่หนีไปแล้ว! เริ่มใหม่อีกครั้ง');
  assert.equal(run.statusLabel('failed'), 'ลูกไก่หนีไปแล้ว! เริ่มใหม่อีกครั้ง');
});

// A picked buddy sits in the ring. Mochi reads along during a focus (its drawn
// 'read' pose) and shows its portrait otherwise; a clinic mascot keeps its one
// picture. The <img> is keyed on its source, as lib/art-fallback.js requires.
test('the buddy in the ring: Mochi reads during a focus, a clinic mascot keeps its picture', () => {
  const ringImg = (view) => findAll(view.tree, (n) => n.type === 'img')[0];
  const { props } = fresh({ strictFocus: true });
  const mochi = mount({ ...props, avatar: buddyLib.MOCHI_BUDDY, buddyName: 'โมจิ' });
  assert.equal(ringImg(mochi).props.src, buddyLib.MOCHI_BUDDY.src, 'idle: the portrait');
  button(mochi, 'เริ่มโฟกัส').props.onClick();
  mochi.render();
  assert.equal(ringImg(mochi).props.src, buddyLib.MOCHI_BUDDY.poses.read, 'focus: Mochi reads along');
  assert.equal(ringImg(mochi).props.key, buddyLib.MOCHI_BUDDY.poses.read, 'keyed on its source');
  assert.match(status(mochi), /โมจิจะหนี/, 'the status line talks about the buddy');
  mochi.unmount();
  const porky = buddyLib.BUDDIES.find((b) => b.id === 'porky');
  const view = mount({ ...fresh().props, avatar: porky, buddyName: porky.nameTh });
  button(view, 'เริ่มโฟกัส').props.onClick();
  view.render();
  assert.equal(ringImg(view).props.src, porky.src, 'a clinic mascot keeps its picture in focus');
  view.unmount();
});

// Dark mode: the timer's own buttons and ring track came with fixed light
// colours (a white Reset/Pause block and a pale yellow ring on a dark screen)
// and the platform's button font. They follow the theme now, and say what
// they do in Thai.
test('the timer follows the theme and speaks Thai', () => {
  const { props } = fresh();
  const view = mount(props);
  const start = button(view, 'เริ่มโฟกัส');
  assert.equal(textOf(start).trim(), 'เริ่ม', 'the visible label is part of its name (label in name)');
  start.props.onClick();
  view.render();
  const pause = button(view, 'หยุดชั่วคราว');
  assert.equal(textOf(pause).trim(), 'หยุดชั่วคราว');
  assert.equal(pause.props.style.background, 'var(--clr-surface)', 'a themed surface, not a fixed white');
  assert.equal(pause.props.style.color, 'var(--clr-ink)');
  assert.equal(pause.props.style.fontFamily, 'inherit', 'the screen font, not the platform button font');
  assert.equal(pause.props.style.minHeight, 'var(--touch-min)');
  const reset = button(view, 'เริ่มใหม่');
  assert.equal(textOf(reset).trim(), 'เริ่มใหม่');
  const track = findAll(view.tree, (n) => n.type === 'circle')[0];
  assert.match(track.props.style?.stroke || '', /color-mix\(in srgb, var\(--clr-gold\)/, 'the track mixes theme tokens');
  assert.doesNotMatch(textOf(view.tree), /Start|Pause|Resume|Reset|Cycle/, 'no English button text');
  view.unmount();
});

test('a paused run says it is paused, in every active phase', () => {
  for (const state of ['focus', 'shortBreak', 'longBreak']) {
    assert.match(run.statusLabel(state, true, 25, undefined, true), /หยุดไว้ชั่วคราว/);
  }
  assert.doesNotMatch(run.statusLabel('focus', true, 25, undefined, false), /หยุดไว้ชั่วคราว/);
  assert.doesNotMatch(run.statusLabel('idle', true, 25, undefined, true), /หยุดไว้ชั่วคราว/);
});
