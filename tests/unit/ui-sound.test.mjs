import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { renderSound, UI_SOUND_IDS } from '../../src/lib/ui-sound-synth.js';
import { readAloud, reserveReadAloud } from '../../src/lib/read-aloud-store.js';

const targets = {
  select: [0.035, 0.18], correct: [0.22, 0.5], wrong: [0.18, 0.4],
  done: [0.45, 0.5], 'focus-start': [0.16, 0.5], 'focus-end': [0.22, 0.6], 'break-end': [0.18, 0.5],
};

test('the cues have bounded peaks and quiet endpoints at browser sample rates', () => {
  assert.deepEqual(UI_SOUND_IDS, Object.keys(targets));
  for (const sampleRate of [44100, 48000, 96000]) {
    for (const [id, [duration, peak]] of Object.entries(targets)) {
      const samples = renderSound(id, sampleRate);
      assert.ok(samples instanceof Float32Array);
      assert.equal(samples[0], 0, id);
      assert.equal(samples.at(-1), 0, id);
      assert.ok(Math.abs(samples.length / sampleRate / duration - 1) < 0.15, id);
      let sum = 0;
      let max = 0;
      for (const sample of samples) {
        assert.ok(Number.isFinite(sample), id);
        sum += sample;
        max = Math.max(max, Math.abs(sample));
      }
      assert.ok(Math.abs(max / peak - 1) < 0.02, id);
      assert.ok(Math.abs(sum / samples.length) < 0.001, id);
    }
  }
  assert.deepEqual(renderSound('select', 44100), renderSound('select', 44100));
});

test('timer cues retain the old fundamental pitches', () => {
  const rate = 48000;
  const frequencies = [720, 880, 540];
  for (const [index, id] of ['focus-start', 'focus-end', 'break-end'].entries()) {
    const pcm = renderSound(id, rate);
    const powers = frequencies.map((hz) => {
      let real = 0;
      let imaginary = 0;
      for (let i = 0; i < pcm.length; i++) {
        const phase = 2 * Math.PI * i * hz / rate;
        real += pcm[i] * Math.cos(phase);
        imaginary += pcm[i] * Math.sin(phase);
      }
      return real ** 2 + imaginary ** 2;
    });
    assert.equal(powers.indexOf(Math.max(...powers)), index);
  }
});

const stored = new Map();
let sessionPaper = false;
let lecture = false;
let youtube = false;
const playingMedia = [];
let context;
let idle;
let initialContextState = 'running';
let playing = [];
const flushIdle = () => { const run = idle; idle = null; run?.(); };
const calls = { construct: 0, buffers: 0, gains: 0, start: 0, resume: 0 };
const activation = { hasBeenActive: true, isActive: true };

class FakeAudioContext extends EventTarget {
  constructor(options) {
    super();
    assert.deepEqual(options, { latencyHint: 'interactive' });
    calls.construct++;
    this.state = initialContextState;
    this.sampleRate = 48000;
    this.destination = {};
    context = this;
  }
  createBuffer(channels, length, rate) {
    assert.equal(channels, 1);
    assert.equal(rate, this.sampleRate);
    calls.buffers++;
    const pcm = new Float32Array(length);
    return { getChannelData: () => pcm };
  }
  createGain() {
    calls.gains++;
    return this.gain = { gain: { value: 0 }, connect() {} };
  }
  createBufferSource() {
    return {
      connect() {},
      start() { assert.ok(this.buffer); calls.start++; playing.push(this); },
      stop() { playing = playing.filter((source) => source !== this); this.onended?.(); },
    };
  }
  async resume() { calls.resume++; }
  async close() { this.state = 'closed'; }
}

globalThis.window = Object.assign(new EventTarget(), {
  AudioContext: FakeAudioContext,
  requestIdleCallback(run, options) { assert.ok(options.timeout > 0); idle = run; },
  localStorage: {
    getItem(key) { return stored.get(key) ?? null; },
    setItem(key, value) { stored.set(key, value); },
  },
});
globalThis.document = Object.assign(new EventTarget(), {
  hidden: false,
  querySelector(selector) {
    return (selector.includes('data-paper-active') && sessionPaper)
      || (selector.includes('data-view="videos"') && lecture)
      || (selector.includes('youtube') && youtube) ? {} : null;
  },
  getElementsByTagName(tag) { return tag === 'video' ? playingMedia : []; },
});
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userActivation: activation } });
const sound = await import('../../src/lib/ui-sound.js');
const { canPlayUiSound, getSoundPreferences, play, prepareUiSound, saveSoundPreferences, stopUiSounds, subscribeSoundPreferences } = sound;
const storage = (value, key = 'vmx-ui-sound') => {
  stored.clear();
  if (value !== null) stored.set('vmx-ui-sound', value);
  window.dispatchEvent(Object.assign(new Event('storage'), { key }));
};

test('sound defaults, clamps values, and follows storage changes across tabs', () => {
  assert.deepEqual(getSoundPreferences(), { on: true, volume: 0.5 });
  storage('{broken');
  assert.deepEqual(getSoundPreferences(), { on: true, volume: 0.5 });
  let notices = 0;
  const unsubscribe = subscribeSoundPreferences(() => notices++);
  storage('{"on":false,"volume":10}');
  assert.deepEqual(getSoundPreferences(), { on: false, volume: 1 });
  assert.equal(saveSoundPreferences({ volume: -1 }), true);
  assert.equal(JSON.parse(stored.get('vmx-ui-sound')).on, false);
  assert.equal(JSON.parse(stored.get('vmx-ui-sound-volume')), 0);
  storage('{"on":"false","volume":null}');
  assert.deepEqual(getSoundPreferences(), { on: true, volume: 0.5 });
  storage(null, null);
  assert.equal(notices, 4);
  unsubscribe();
});

test('a stale tab committing volume preserves a sound-off toggle in another tab', async () => {
  const otherTab = await import('../../src/lib/ui-sound.js?other-tab');
  assert.equal(getSoundPreferences().on, true);
  otherTab.saveSoundPreferences({ on: false });
  assert.equal(getSoundPreferences().on, true, 'the storage event has yet to arrive');
  saveSoundPreferences({ volume: 0.7 });
  assert.deepEqual(getSoundPreferences(), { on: false, volume: 0.7 });
  window.dispatchEvent(Object.assign(new Event('storage'), { key: 'vmx-ui-sound-volume' }));
  assert.deepEqual(otherTab.getSoundPreferences(), { on: false, volume: 0.7 });
  storage(null, null);
});

test('a refused sound-off write stays off in this tab through a later volume commit', () => {
  const setItem = window.localStorage.setItem;
  try {
    window.localStorage.setItem = (key, value) => {
      if (key === 'vmx-ui-sound-on') throw new Error('quota');
      setItem(key, value);
    };
    assert.equal(saveSoundPreferences({ on: false }), false);
    assert.equal(saveSoundPreferences({ volume: 0.7 }), true);
    assert.deepEqual(getSoundPreferences(), { on: false, volume: 0.7 });
    assert.equal(stored.has('vmx-ui-sound-on'), false);
  } finally {
    window.localStorage.setItem = setItem;
    storage(null, null);
  }
});

test('sound stays silent when off, hidden, in a paper, during other audio, or without Web Audio', () => {
  const silent = () => {
    play('correct');
    assert.equal(calls.construct, 0);
    assert.equal(calls.start, 0);
  };
  saveSoundPreferences({ on: false });
  silent();
  saveSoundPreferences({ on: true });
  document.hidden = true;
  silent();
  document.hidden = false;
  sessionPaper = true;
  silent();
  sessionPaper = false;
  readAloud.set({ status: 'playing' });
  silent();
  readAloud.reset();
  playingMedia.push({ paused: true }, { paused: false, ended: false });
  silent();
  playingMedia.length = 0;
  delete window.AudioContext;
  assert.equal(canPlayUiSound(), false);
  silent();
  window.AudioContext = FakeAudioContext;
});

test('one context builds its buffers only in idle and reuses them', () => {
  activation.hasBeenActive = false;
  play('correct');
  assert.equal(calls.construct, 0);
  activation.hasBeenActive = true;
  play('correct');
  assert.equal(calls.construct, 0);
  assert.equal(calls.start, 0);
  sessionPaper = true;
  flushIdle();
  assert.equal(calls.construct, 0);
  sessionPaper = false;
  saveSoundPreferences({ volume: 0 });
  prepareUiSound();
  flushIdle();
  assert.equal(calls.construct, 0);
  saveSoundPreferences({ volume: 0.5 });
  prepareUiSound();
  assert.equal(calls.construct, 0);
  flushIdle();
  assert.deepEqual(calls, { construct: 1, buffers: UI_SOUND_IDS.length, gains: 1, start: 0, resume: 0 });
  play('select');
  assert.deepEqual(calls, { construct: 1, buffers: UI_SOUND_IDS.length, gains: 1, start: 1, resume: 0 });

  storage('{"on":true,"volume":0.25}');
  assert.equal(context.gain.gain.value, 0.25);
});

test('only running audio starts a source, and explicit stop or page exit stops all sources', () => {
  const before = calls.start;
  for (const state of ['suspended', 'interrupted']) {
    context.state = state;
    activation.isActive = false;
    const resumes = calls.resume;
    play('correct');
    assert.equal(calls.resume, resumes);
    activation.isActive = true;
    play('correct');
    assert.equal(calls.resume, resumes + 1);
    assert.equal(calls.start, before);
  }

  context.state = 'running';
  play('correct');
  play('wrong');
  assert.ok(playing.length >= 2);
  stopUiSounds();
  assert.equal(playing.length, 0);
  play('correct');
  window.dispatchEvent(new Event('pagehide'));
  assert.equal(playing.length, 0);
  play('correct');
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  play('focus-end');
  assert.equal(playing.length, 0);
  document.hidden = false;
});

test('persisted restore and context closure leave rebuilding to the next idle callback', () => {
  const first = context;
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  play('correct');
  assert.equal(context, first);
  flushIdle();
  assert.notEqual(context, first);
  const restored = context;
  restored.state = 'closed';
  restored.dispatchEvent(new Event('statechange'));
  prepareUiSound();
  assert.equal(context, restored);
  flushIdle();
  assert.notEqual(context, restored);
});

test('loading speech takes priority, and lecture views and YouTube frames stay silent', () => {
  play('wrong');
  assert.ok(playing.length);
  const release = reserveReadAloud();
  assert.equal(playing.length, 0);
  play('correct');
  assert.equal(playing.length, 0);
  readAloud.set({ status: 'loading' });
  release();
  assert.equal(playing.length, 0);
  play('correct');
  assert.equal(playing.length, 0);
  readAloud.reset();
  lecture = true;
  play('correct');
  lecture = false;
  youtube = true;
  play('correct');
  youtube = false;
  assert.equal(playing.length, 0);
});

test('the combined latency budget covers all three answer cues and allows an unknown estimate', () => {
  const before = calls.start;
  context.outputLatency = 0.09;
  context.baseLatency = 0.04;
  for (const id of ['select', 'correct', 'wrong']) play(id);
  assert.equal(calls.start, before);
  delete context.outputLatency;
  delete context.baseLatency;
  play('correct');
  assert.equal(calls.start, before + 1);
  stopUiSounds();
});

test('a volume preview replaces only the previous preview', () => {
  play('wrong');
  play('correct', { preview: true });
  const last = playing.at(-1);
  play('correct', { preview: true });
  assert.equal(playing.length, 2);
  assert.equal(playing.includes(last), false);
  stopUiSounds();
});

test('throwing audio support never breaks a tap', () => {
  context.state = 'closed';
  window.AudioContext = class { constructor() { throw new Error('could not open audio device'); } };
  const before = calls.start;
  assert.doesNotThrow(() => play('correct'));
  assert.doesNotThrow(flushIdle);
  assert.equal(calls.start, before);
});

const source = (path) => readFileSync(new URL('../../src/' + path, import.meta.url), 'utf8');
const finishEffect = () => {
  const effect = source('views/ResultsView.jsx').match(/use(?:Layout)?Effect\(\(\) => \{\s*(const fresh = freshFinishRef[\s\S]*?)\n  \},/);
  assert.ok(effect);
  return effect[1];
};

test('a fresh matching timed result may ring after idle preparation, within 1.5 seconds', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 10 });
  window.AudioContext = FakeAudioContext;
  const body = finishEffect();
  const cold = () => {
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    const freshFinishRef = { current: { sessionId: 'paper', completedAt: Date.now() } };
    const microtasks = [];
    const show = (sessionId) => runInNewContext(`(() => {${body}})()`, {
      freshFinishRef, sessionId, completedAt: Date.now(), mode: 'exam', useTimer: true,
      playFinishSound: sound.playFinishSound,
      queueMicrotask: (fn) => microtasks.push(fn),
    });
    show('another-paper');
    assert.equal(idle, null, 'a different result does not even prepare the graph');
    show('paper')?.(); // React StrictMode setup and cleanup before its second setup.
    const cleanup = show('paper');
    for (const run of microtasks) run();
    return cleanup;
  };
  const before = calls.start;
  cold();
  assert.equal(calls.start, before, 'results return before preparing or playing audio');
  t.mock.timers.tick(1_499);
  flushIdle();
  assert.equal(calls.start, before + 1);
  assert.equal(playing.at(-1).buffer.getChannelData(0).length, renderSound('done', 48000).length);
  cold();
  t.mock.timers.tick(1_501);
  flushIdle();
  assert.equal(calls.start, before + 1, 'a delayed idle callback never plays an expired cue');
  const leave = cold();
  assert.equal(typeof leave, 'function');
  leave();
  flushIdle();
  assert.equal(calls.start, before + 1, 'leaving results cancels the cue');
  cold();
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  document.hidden = false;
  flushIdle();
  assert.equal(calls.start, before + 1, 'hiding cancels even when the tab returns before idle');
});

test('a cold matching timed result resumes its suspended context before playing', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 5_000 });
  stopUiSounds();
  flushIdle();
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  initialContextState = 'suspended';
  const resumes = calls.resume;
  const starts = calls.start;
  const freshFinishRef = { current: { sessionId: 'cold-paper', completedAt: Date.now() } };
  const cleanup = runInNewContext(`(() => {${finishEffect()}})()`, {
    freshFinishRef, sessionId: 'cold-paper', completedAt: freshFinishRef.current.completedAt,
    useTimer: true, playFinishSound: sound.playFinishSound, queueMicrotask: (fn) => fn(),
  });
  t.after(() => { cleanup?.(); initialContextState = 'running'; });
  assert.equal(calls.start, starts);
  flushIdle();
  assert.equal(calls.resume, resumes + 1, 'idle preparation requests resume');
  assert.equal(calls.start, starts, 'a suspended context starts no source');
  context.state = 'running';
  context.dispatchEvent(new Event('statechange'));
  await Promise.resolve();
  assert.equal(calls.start, starts + 1);
  assert.equal(playing.at(-1).buffer.getChannelData(0).length, renderSound('done', 48000).length);
});

test('resuming after the result deadline, navigation, or hide starts no source', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.now() + 10_000 });
  const starts = calls.start;
  for (const end of ['deadline', 'navigation', 'hide']) {
    context.state = 'suspended';
    let resolveResume;
    const resume = t.mock.method(context, 'resume', () => new Promise((resolve) => { resolveResume = resolve; }));
    t.mock.timers.tick(1);
    const cancel = sound.playFinishSound(Date.now());
    assert.equal(resume.mock.callCount(), 1);
    if (end === 'deadline') t.mock.timers.tick(1_500);
    if (end === 'navigation') cancel();
    if (end === 'hide') {
      document.hidden = true;
      document.dispatchEvent(new Event('visibilitychange'));
      document.hidden = false;
    }
    context.state = 'running';
    resolveResume();
    context.dispatchEvent(new Event('statechange'));
    await Promise.resolve();
    assert.equal(calls.start, starts, end);
    resume.mock.restore();
  }
});

test('hide or pagehide before Results mounts invalidates the matching finish cue', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 20_000 });
  const starts = calls.start;
  const show = () => {
    const completedAt = Date.now();
    const freshFinishRef = { current: { sessionId: 'paper', completedAt } };
    return () => runInNewContext(`(() => {${finishEffect()}})()`, {
      freshFinishRef, sessionId: 'paper', completedAt, playFinishSound: sound.playFinishSound,
      queueMicrotask: (fn) => fn(),
    });
  };
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  const afterHidden = show();
  t.mock.timers.tick(1);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  afterHidden();
  assert.equal(idle, null, 'a hide while no graph exists still prevents preparation');

  t.mock.timers.tick(1);
  const afterPagehide = show();
  t.mock.timers.tick(1);
  window.dispatchEvent(new Event('pagehide'));
  afterPagehide();
  assert.equal(idle, null);
  assert.equal(calls.start, starts);

  t.mock.timers.tick(1);
  show()();
  flushIdle();
  assert.equal(calls.start, starts + 1, 'a fresh result after returning can play');
});

test('untimed results and all Pomodoro cues can start once a cold graph resumes', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 30_000 });
  initialContextState = 'suspended';
  t.after(() => { initialContextState = 'running'; });
  for (const id of ['done', 'focus-start', 'focus-end', 'break-end']) {
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    const starts = calls.start;
    const resumes = calls.resume;
    const completedAt = Date.now();
    if (id === 'done') {
      runInNewContext(`(() => {${finishEffect()}})()`, {
        freshFinishRef: { current: { sessionId: 'mock', completedAt } },
        sessionId: 'mock', completedAt, useTimer: false,
        playFinishSound: sound.playFinishSound, queueMicrotask: (fn) => fn(),
      });
    } else sound.playBoundedUiSound(id, completedAt + 1_000);
    flushIdle();
    assert.equal(calls.resume, resumes + 1, id);
    assert.equal(calls.start, starts, id);
    context.state = 'running';
    await Promise.resolve(); // Resolve resume before the browser emits statechange.
    context.dispatchEvent(new Event('statechange'));
    assert.equal(calls.start, starts + 1, id);
    assert.equal(playing.at(-1).buffer.getChannelData(0).length, renderSound(id, 48000).length);
  }
});

test('a context interruption or suspension stops an active cue before it can resume', () => {
  stopUiSounds();
  for (const state of ['interrupted', 'suspended']) {
    context.state = 'running';
    play('correct');
    assert.equal(playing.length, 1);
    context.state = state;
    context.dispatchEvent(new Event('statechange'));
    assert.equal(playing.length, 0);
  }
});

test('entering a paper through the App layout transition cuts an active cue', () => {
  context.state = 'running';
  stopUiSounds();
  play('correct');
  assert.equal(playing.length, 1);
  const transition = source('App.jsx').match(/const paperActive = [\s\S]*?\}, \[paperActive, view\]\);/)?.[0];
  assert.ok(transition);
  sessionPaper = true;
  try {
    runInNewContext(transition, {
      view: 'exam', mode: 'exam', currentQ: {}, useTimer: true, freshFinishRef: { current: null },
      useLayoutEffect: (effect) => effect(), stopUiSounds,
    });
    assert.equal(playing.length, 0);
  } finally { sessionPaper = false; }
});
test('cold play, including a practice answer, only queues idle preparation', () => {
  const app = source('App.jsx');
  assert.doesNotMatch(app, /prepareUiSound/);
  assert.match(source('lib/ui-sound.js'), /requestIdleCallback/);
  assert.match(source('views/ExamView.jsx'), /if \(mode !== 'exam' && !useTimer\) prepareUiSound\(\)/);
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  const before = { ...calls };
  assert.deepEqual(choose('mcq', undefined, 0, 'exam', false, true, play), ['select', 'correct']);
  assert.deepEqual(calls, before, 'recording the first answer never constructs or plays audio');
  assert.equal(typeof idle, 'function');
  flushIdle();
  assert.equal(calls.construct, before.construct + 1);
  assert.equal(calls.start, before.start, 'the dropped answer cue never replays');
});

test('the paper flag follows the active set and its enabled countdown', () => {
  const app = source('App.jsx');
  const expression = app.match(/const paperActive = (.*);/)?.[1];
  assert.ok(expression);
  for (const [view, mode, useTimer, expected] of [
    ['exam', 'exam', false, true], ['exam', 'quick', true, true],
    ['exam', 'quick', false, false], ['results', 'exam', true, false],
  ]) assert.equal(runInNewContext(expression, { view, mode, useTimer, currentQ: {}, questionDeadline: 1 }), expected);
  assert.match(app, /data-paper-active=\{paperActive \?/);
  assert.match(app, /setMode\('quick'\);\s*setChallengeSender\(null\);\s*setUseTimer\(false\)/);
});

test('verdict cues belong to answer actions and the result cue consumes a finish mark', () => {
  const question = source('components/Question.jsx');
  assert.doesNotMatch(question.slice(question.indexOf('export function InstantFeedback')), /playUiSound/);
  for (const [action, ok, partial, expected] of [
    ['checkFill', true, false, ['correct']],
    ['checkFill', false, false, ['wrong']],
    ['checkFill', false, true, []],
    ['checkTfc', true, false, ['correct']],
    ['checkTfc', false, false, ['wrong']],
    ['checkTfc', false, true, []],
  ]) {
    const code = question.match(new RegExp('const ' + action + ' = \\(\\) => \\{[\\s\\S]*?\\n  \\};'))?.[0];
    assert.ok(code, action);
    const played = [];
    let checks = 0;
    const scope = {
      fillRow: true, fillComplete: true, tfcComplete: true,
      FILL_CHECKED: new Set(), checkKey: 'attempt|subject:7', compoundId: 'subject:7',
      currentQ: {}, currentAnswer: [], setFillCheckedNow() {}, onTypedCheck: () => checks++,
      fillBlankReport: () => [{ ok: ok || partial }, { ok }],
      isCorrect: () => ok, tfcOutcome: () => ({ correct: ok, verdict: ok || partial }),
      playUiSound: (id) => played.push(id),
    };
    const check = () => runInNewContext('{\n' + code + '\n' + action + '()\n}', scope);
    check();
    check();
    assert.deepEqual(played, expected);
    assert.equal(checks, 1);
    scope.checkKey = 'next-attempt|subject:7';
    check();
    assert.deepEqual(played, expected.concat(expected));
  }
  const app = source('App.jsx');
  assert.match(app, /if \(view === 'exam' && session.completedAt === null\) \{\s*freshFinishRef.current = \{ sessionId: examSessionId, completedAt \}/);
  assert.match(app, /const onPopState = \(event\) => \{\s*freshFinishRef.current = null/);
  const effect = finishEffect();
  const played = [];
  const freshFinishRef = { current: { sessionId: 'fresh', completedAt: 25 } };
  const show = (sessionId, completedAt) => runInNewContext(`(() => {${effect}})()`, {
    freshFinishRef, sessionId, completedAt, useTimer: false,
    playFinishSound: (at) => { assert.equal(at, 25); played.push('done'); },
    queueMicrotask: (fn) => fn(),
  });
  show('fresh', null);
  show('old', 25);
  assert.deepEqual(played, []);
  show('fresh', 25);
  show('fresh', 25);
  assert.deepEqual(played, ['done']);
  assert.equal(freshFinishRef.current, null);
});

test('all sound settings labels have English copy', () => {
  const en = source('data/ui-en.js');
  for (const label of ['เสียงตอบสนอง', 'ความดัง', 'เสียงสั้น ๆ ตอนเลือกคำตอบและตอนรู้ผล เงียบในโหมดสอบ', 'เบราว์เซอร์นี้เล่นเสียงนี้ไม่ได้']) {
    assert.ok(en.includes(`"${label}": "`), label);
  }
});
test('only the visible feedback paths trigger sound, and the slider commits on native change', () => {
  const timer = source('components/PomodoroTimer.jsx');
  assert.doesNotMatch(timer, /createOscillator|playTone|AudioContext/);
  assert.match(timer, /playBoundedUiSound\(id, latest \+ 1\)/);
  assert.match(timer, /playCue\('focus-start'\)/);
  assert.match(timer, /cue\('focus-end',/);
  assert.match(timer, /cue\('break-end',/);
  assert.match(source('App.jsx'), /if \(paperActive \|\| view === 'videos'\) stopUiSounds\(\)/);
  assert.match(source('hooks/useExamSession.js'), /answeredSinceMoveRef.current = true;\s*if \(view === 'exam'\)[\s\S]*?playUiSound\('select'\)/);
  assert.match(source('components/Question.jsx'), /if \(isFresh\) haptic\(/);
  assert.match(source('views/ResultsView.jsx'), /if \(!firstLook \|\| highPointDone.current\) return;[\s\S]*?haptic\('milestone', motionPrefs\)/);
  const settings = source('components/MotionSettings.jsx');
  assert.match(settings, /input\.addEventListener\('change', change\)/);
  assert.match(settings, /play\('correct', \{ preview: true \}\)/);
  assert.match(settings, /type="range" min="0" max="100" step="5"/);
  assert.match(settings, /role="switch".*disabled=\{!soundSupported\}/);
});

function choose(type, previousAnswer, value, view = 'exam', stale = false, feedback = false, playSound) {
  const hook = source('hooks/useExamSession.js').replaceAll('\r\n', '\n');
  const start = hook.indexOf('const answerCurrent = useCallback(');
  const end = hook.indexOf('\n\n  const nextQ', start);
  assert.ok(start >= 0 && end > start);
  const picking = { id: 7, type, answer: type === 'tf' ? true : 0 };
  const played = [];
  let answers = { 7: previousAnswer };
  const answerCurrent = runInNewContext(hook.slice(start, end) + '\nanswerCurrent', {
    useCallback: (fn) => fn,
    staleHandler: () => stale,
    currentIdx: 0,
    view,
    questions: [picking],
    answersRef: { current: { 7: previousAnswer } },
    answeredSinceMoveRef: {},
    instantFeedback: feedback,
    sessionBudget: false,
    isAnswered: (answer) => answer != null,
    playUiSound: (id) => { assert.equal(answers[7], value); played.push(id); playSound?.(id); },
    setAnswers: (next) => { answers = next(answers); },
  });
  answerCurrent(value);
  if (feedback) answerCurrent(value);
  assert.equal(answers[7], value);
  return played;
}

test('practice choices tick through the existing answer handler, including a matching pick', () => {
  assert.deepEqual(choose('mcq', undefined, 0), ['select']);
  assert.deepEqual(choose('tf', undefined, false), ['select']);
  assert.deepEqual(choose('mcq', 0, 0), []);
  assert.deepEqual(choose('tfc', undefined, ['F', '']), ['select']);
  assert.deepEqual(choose('tfc', ['F', ''], ['F', 'correction']), []);
  assert.deepEqual(choose('match', { 0: 'A' }, { 0: 'A', 1: 'B' }), ['select']);
  assert.deepEqual(choose('match', { 0: 'A', 1: 'B' }, { 0: 'A' }), []);
  assert.deepEqual(choose('fill', ['old'], ['new']), []);
  assert.deepEqual(choose('mcq', undefined, 1, 'home'), []);
  assert.deepEqual(choose('mcq', undefined, 1, 'exam', true), []);
  assert.deepEqual(choose('mcq', undefined, 0, 'exam', false, true), ['select', 'correct']);
  assert.deepEqual(choose('tf', undefined, false, 'exam', false, true), ['select', 'wrong']);
  assert.deepEqual(choose('mcq', 0, 0, 'exam', false, true), []);
});
