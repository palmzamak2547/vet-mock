let engine;
let loading;

// Lazy screens can reach the engine before the first gesture warms it.
export function registerUiSoundEngine(handlers) {
  engine ??= handlers;
}

export function warmUiSound() {
  return loading ??= import('./ui-sound.js').catch(() => { loading = undefined; });
}

export function prepareUiSound() {
  if (engine) engine.prepareUiSound();
  else void warmUiSound().then(() => engine?.prepareUiSound());
}

export function playUiSound(id) {
  if (engine) return engine.play(id);
  // ponytail: a cue asked for before the engine lands still plays if it is under 200 ms late;
  // past that it would feel detached from the tap, so the engine only prepares.
  const asked = Date.now();
  void warmUiSound().then(() => {
    if (Date.now() - asked < 200) engine?.play(id);
    else engine?.prepareUiSound();
  });
}

// Results cancel the finish cue when they leave, so a cancel comes back even while the engine loads;
// the same 200 ms rule as a tap's cue keeps a late engine from playing it detached from the page.
export function playFinishSound(completedAt) {
  if (engine) return engine.playFinishSound(completedAt);
  const asked = Date.now();
  let cancel;
  let dropped = false;
  void warmUiSound().then(() => {
    if (!dropped && Date.now() - asked < 200) cancel = engine?.playFinishSound(completedAt);
  });
  return () => { dropped = true; cancel?.(); };
}

export function stopUiSounds() {
  engine?.stopUiSounds();
}

// A hide can invalidate the finish cue even while the engine is still loading.
export let lastHiddenAt = globalThis.document?.hidden ? Date.now() : -Infinity;
function onPageHidden() {
  lastHiddenAt = Date.now();
  stopUiSounds();
}
globalThis.window?.addEventListener?.('pagehide', onPageHidden);
globalThis.document?.addEventListener?.('visibilitychange', () => {
  if (document.hidden) onPageHidden();
});
