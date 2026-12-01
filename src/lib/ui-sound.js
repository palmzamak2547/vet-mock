import { audioContextClass } from './audio-unlock.js';
import { readAloud, readAloudHasAudio } from './read-aloud-store.js';
import { readStoredJson } from './stored-json.js';
import { renderSound, UI_SOUND_IDS } from './ui-sound-synth.js';

const KEY = 'vmx-ui-sound';
const preferenceKeys = { on: KEY + '-on', volume: KEY + '-volume' };
const CUE_WAIT_MS = 1_500;
const listeners = new Set();
const unsavedPrefs = {};
let prefs;
let graph;
let idlePending = false;
let pendingCue;
let lastHiddenAt = globalThis.document?.hidden ? Date.now() : -Infinity;
const sources = new Set();
let previewSource;

// Live collections follow media mounts without a fresh query list on each tap.
const pageAudio = globalThis.document?.getElementsByTagName?.('audio');
const pageVideo = globalThis.document?.getElementsByTagName?.('video');

function hasPlayingMedia(media) {
  for (let i = 0; media && i < media.length; i++) {
    if (!media[i].paused && !media[i].ended) return true;
  }
  return false;
}

function sanitize(value) {
  return {
    on: typeof value?.on === 'boolean' ? value.on : true,
    volume: Number.isFinite(value?.volume) ? Math.max(0, Math.min(1, value.volume)) : 0.5,
  };
}

export function getSoundPreferences() {
  return prefs ??= readPreferences();
}

function readPreferences() {
  const legacy = sanitize(readStoredJson(KEY, null));
  return sanitize({
    on: readStoredJson(preferenceKeys.on, legacy.on),
    volume: readStoredJson(preferenceKeys.volume, legacy.volume),
    ...unsavedPrefs,
  });
}

function update(next) {
  prefs = next;
  if (graph) graph.gain.gain.value = next.on ? next.volume : 0;
  if (!next.on || !next.volume) stopUiSounds();
  for (const f of listeners) f();
}

export function saveSoundPreferences(patch) {
  const next = sanitize({ ...getSoundPreferences(), ...patch });
  let saved = true;
  // Each commit owns only the field the student changed, including before
  // storage events from another tab have arrived.
  for (const [field, key] of Object.entries(preferenceKeys)) {
    if (!Object.hasOwn(patch, field)) continue;
    try {
      window.localStorage.setItem(key, JSON.stringify(next[field]));
      delete unsavedPrefs[field];
    } catch {
      unsavedPrefs[field] = next[field];
      saved = false;
    }
  }
  update(readPreferences());
  return saved;
}

export function subscribeSoundPreferences(f) {
  listeners.add(f);
  return () => listeners.delete(f);
}

globalThis.window?.addEventListener?.('storage', (event) => {
  if (event.key === KEY || event.key === null) {
    delete unsavedPrefs.on;
    delete unsavedPrefs.volume;
  } else if (event.key === preferenceKeys.on) delete unsavedPrefs.on;
  else if (event.key === preferenceKeys.volume) delete unsavedPrefs.volume;
  else return;
  update(readPreferences());
});

export const canPlayUiSound = () => Boolean(audioContextClass());

function stopSource(source) {
  try { source.stop(); } catch { /* already ended */ }
  sources.delete(source);
  if (previewSource === source) previewSource = undefined;
}

function stopSources() {
  for (const source of sources) stopSource(source);
}

export function stopUiSounds() {
  pendingCue?.cancel();
  stopSources();
}

function dropGraph() {
  const previous = graph;
  graph = undefined;
  stopUiSounds();
  window.removeEventListener?.('pageshow', onPageShow);
  if (previous) {
    const { context, onStateChange } = previous;
    context.removeEventListener('statechange', onStateChange);
    if (context.state !== 'closed') context.close()?.catch(() => {});
  }
}

function onPageShow(event) {
  if (event.persisted) dropGraph();
}

function onPageHidden() {
  lastHiddenAt = Date.now();
  stopUiSounds();
}

// Track hides even before Results mounts or audio has built a graph.
globalThis.window?.addEventListener?.('pagehide', onPageHidden);
globalThis.document?.addEventListener?.('visibilitychange', () => {
  if (document.hidden) onPageHidden();
});

readAloud.subscribe(() => {
  if (sources.size && readAloudHasAudio()) stopUiSounds();
});

function quiet() {
  const { on, volume } = getSoundPreferences();
  const doc = globalThis.document;
  return !on || !volume || !doc || doc.hidden || readAloudHasAudio()
    || doc.querySelector('#main[data-paper-active], #main[data-view="videos"], iframe[src*="youtube.com/embed/"], iframe[src*="youtube-nocookie.com/embed/"]')
    || hasPlayingMedia(pageAudio) || hasPlayingMedia(pageVideo);
}

function buildGraph() {
  const Context = audioContextClass();
  if (!Context || quiet() || graph) return;
  let context;
  try {
    context = new Context({ latencyHint: 'interactive' });
    const buffers = new Map();
    for (const id of UI_SOUND_IDS) {
      const samples = renderSound(id, context.sampleRate);
      const buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.getChannelData(0).set(samples);
      buffers.set(id, buffer);
    }
    const gain = context.createGain();
    gain.gain.value = getSoundPreferences().volume;
    gain.connect(context.destination);
    const onStateChange = () => {
      if (graph?.context !== context) return;
      if (context.state === 'closed') dropGraph();
      else if (context.state === 'interrupted' || context.state === 'suspended') stopSources();
      else if (context.state === 'running') pendingCue?.tryPlay();
    };
    graph = { context, gain, buffers, onStateChange };
    context.addEventListener('statechange', onStateChange);
    window.addEventListener?.('pageshow', onPageShow);
  } catch {
    if (graph?.context === context) graph = undefined;
    context?.close()?.catch(() => {});
  }
}

// Opening the audio device and making samples can take a frame or more.
export function prepareUiSound() {
  if (idlePending || graph || !canPlayUiSound() || quiet()) return;
  idlePending = true;
  const build = () => {
    idlePending = false;
    buildGraph();
    pendingCue?.tryPlay();
  };
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(build, { timeout: 2000 });
  else setTimeout(build, 600);
}

export function playFinishSound(completedAt) {
  if (completedAt <= lastHiddenAt) return;
  return playBoundedUiSound('done');
}

// Results and Pomodoro phase changes may wait briefly for a running graph.
// The caller owns cancellation, and all waiting stays inside audio.
export function playBoundedUiSound(id, until = Infinity) {
  if (!canPlayUiSound() || quiet() || globalThis.navigator?.userActivation?.hasBeenActive === false) return;
  const now = Date.now();
  const deadline = Math.min(now + CUE_WAIT_MS, until);
  if (now >= deadline) return;
  if (graph?.context.state === 'closed') dropGraph();
  pendingCue?.cancel();
  let resuming;
  const cancel = () => {
    if (pendingCue === cue) pendingCue = undefined;
    clearTimeout(timer);
  };
  const tryPlay = () => {
    if (pendingCue !== cue) return;
    if (Date.now() >= deadline || quiet()) { cancel(); return; }
    const context = graph?.context;
    if (context?.state === 'running') {
      cancel();
      play(id, { resume: false });
    } else if (context && context !== resuming
      && (context.state === 'suspended' || context.state === 'interrupted')) {
      resuming = context;
      try { context.resume().then(tryPlay, () => {}); } catch { /* feedback is optional */ }
    }
  };
  const cue = { tryPlay, cancel };
  const timer = setTimeout(cancel, deadline - now);
  pendingCue = cue;
  if (graph) tryPlay();
  else prepareUiSound();
  return cancel;
}

export function play(id, { preview = false, resume = true } = {}) {
  try {
    if (preview && previewSource) stopSource(previewSource);
    if (quiet()) return;
    if (graph?.context.state === 'closed') dropGraph();
    if (!graph) { prepareUiSound(); return; }
    const { context, gain, buffers } = graph;
    if (context.state !== 'running') {
      if (resume && (context.state === 'suspended' || context.state === 'interrupted')
        && globalThis.navigator?.userActivation?.isActive !== false) context.resume().catch(() => {});
      return;
    }
    if (globalThis.navigator?.userActivation?.hasBeenActive === false) return;
    const latency = (context.outputLatency || 0) + (context.baseLatency || 0);
    if ((id === 'select' || id === 'correct' || id === 'wrong') && latency > 0.12) return;
    const buffer = buffers.get(id);
    if (!buffer) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    source.onended = () => {
      sources.delete(source);
      if (previewSource === source) previewSource = undefined;
    };
    source.start();
    sources.add(source);
    if (preview) previewSource = source;
  } catch { /* feedback is optional */ }
}
