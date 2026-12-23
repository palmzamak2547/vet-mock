// ============================================================
// reader/hand.js — fingers, trackpad and wheel over the pages
// ============================================================
// Who does what:
//   one finger that is not drawing   the browser scrolls the frame, with its
//                                    own momentum (touch-action in the CSS)
//   two fingers                      the stage moves and sizes the pages
//   a trackpad pinch, Ctrl + wheel   the stage sizes them
//   a pen                            writes, and never scrolls, unless it was
//                                    given the hand tool
//   a hand resting beside the pen    nothing at all
//
// Touch events and not pointer events, because only a touch event can stop the
// browser from scrolling with two fingers, and because the fingers of a pinch
// that begins in the middle of a scroll are still reported there.
//
// `get()` answers for the moment it is asked:
//   reading    a finger or the mouse moves the page
//   penMoves   the pen was given the hand tool

/** How long after the pen was last seen a touch is still the hand that holds it. */
const REST_MS = 400;
const TAP_MS = 260;
const TAP_GAP_MS = 320;
const TAP_SLOP = 10;
const TAP_NEAR = 32;

export function bindHand(frame, stage, get, env = globalThis) {
  const now = () => env.performance.now();
  const resting = new Set(); // touches that landed beside the pen, by identifier
  let penSeen = -1e9;
  let penOn = false;
  let penTimer = 0;
  let down = { type: '', at: -1e9 };
  let touching = 0;
  let tap = null;
  let lastTap = null;
  let squeeze = 0;
  const offs = [];
  const on = (type, fn, options) => { frame.addEventListener(type, fn, options); offs.push(() => frame.removeEventListener(type, fn, options)); };

  const penBusy = () => now() - penSeen < (penOn ? 10 * REST_MS : REST_MS);
  const stop = (e) => { if (e.cancelable) e.preventDefault(); };
  const onInk = (e) => !!e.target?.classList?.contains('vmx-pdf-ink');
  const onControl = (e) => !!e.target?.closest?.('button, a, input, textarea, [role="button"]');
  const fingers = (e) => [...e.touches].filter((t) => !resting.has(t.identifier)).map((t) => ({ x: t.clientX, y: t.clientY }));

  // ── the pen ────────────────────────────────────────────────
  // A pen that hovers is seen before it lands, and the frame lets go of it
  // then: what may scroll is settled the moment something touches the glass.
  function watchPen() {
    penTimer = 0;
    const rest = REST_MS - (now() - penSeen);
    if (rest > 0 || penOn) { penTimer = env.setTimeout(watchPen, Math.max(60, rest)); return; }
    frame.removeAttribute('data-pen');
  }
  function onPointer(e) {
    if (e.type === 'pointerdown') down = { type: e.pointerType, at: now() };
    if (e.pointerType !== 'pen') return;
    penSeen = now();
    if (e.type === 'pointerdown') penOn = true;
    if (e.type === 'pointerup' || e.type === 'pointercancel') penOn = false;
    if (get().penMoves) { frame.removeAttribute('data-pen'); return; }
    if (!penTimer) { frame.setAttribute('data-pen', ''); penTimer = env.setTimeout(watchPen, REST_MS); }
  }
  for (const type of ['pointerover', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel']) on(type, onPointer, { passive: true, capture: true });

  // ── fingers ────────────────────────────────────────────────
  function onTouchStart(e) {
    touching = e.touches.length;
    const first = e.changedTouches[0];
    if (first.touchType === 'stylus' || (down.type === 'pen' && now() - down.at < 60)) {
      if (!get().penMoves && onInk(e)) stop(e);
      return;
    }
    if (penBusy() && !get().penMoves) {
      for (const t of e.changedTouches) resting.add(t.identifier);
      if (onInk(e)) stop(e);
      return;
    }
    const points = fingers(e);
    if (points.length > 1) {
      tap = null;
      lastTap = null;
      stop(e);
      if (points.length > 2 && stage.source === 'touch') return;
      // The browser was scrolling with the first finger already, and will not be stopped by asking.
      if (stage.down(points, 'touch') && !e.cancelable) frame.style.overflow = 'hidden';
      return;
    }
    if (!stage.source) stage.rest();
    tap = get().reading && !onControl(e) ? { x: first.clientX, y: first.clientY, at: now() } : null;
  }

  function onTouchMove(e) {
    if (stage.source === 'touch') { stop(e); stage.move(fingers(e), 'touch'); return; }
    const t = e.touches[0];
    if (tap && Math.hypot(t.clientX - tap.x, t.clientY - tap.y) > TAP_SLOP) tap = null;
  }

  function onTouchEnd(e) {
    touching = e.touches.length;
    const down_ = new Set([...e.touches].map((t) => t.identifier));
    for (const id of resting) if (!down_.has(id)) resting.delete(id);
    if (stage.source === 'touch') {
      const left = fingers(e);
      stage.lift(left.length, 'touch');
      if (!left.length) frame.style.overflow = '';
      return;
    }
    const done = tap;
    tap = null;
    if (!done || e.type === 'touchcancel' || now() - done.at > TAP_MS) return;
    if (lastTap && done.at - lastTap.at < TAP_GAP_MS + TAP_MS && Math.hypot(done.x - lastTap.x, done.y - lastTap.y) < TAP_NEAR) {
      lastTap = null;
      stop(e); // no double click after it
      stage.flip(done.x, done.y);
      return;
    }
    lastTap = done;
  }
  on('touchstart', onTouchStart, { passive: false });
  on('touchmove', onTouchMove, { passive: false });
  on('touchend', onTouchEnd, { passive: false });
  on('touchcancel', onTouchEnd, { passive: false });

  // ── mouse and trackpad ─────────────────────────────────────
  on('dblclick', (e) => { if (get().reading && !onControl(e)) stage.flip(e.clientX, e.clientY); });
  // Not passive: the browser's own zoom must not run beside this one.
  on('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) { if (stage.sizing) stage.rest(); return; }
    e.preventDefault();
    stage.wheel(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY, e.clientX, e.clientY);
  }, { passive: false });
  // Safari tells of a trackpad pinch in events of its own. On an iPhone they come with the touches, which rule.
  on('gesturestart', (e) => { stop(e); squeeze = touching ? 0 : stage.zoom; }, { passive: false });
  on('gesturechange', (e) => { stop(e); if (squeeze) stage.size(squeeze * e.scale, e.clientX, e.clientY); }, { passive: false });
  on('gestureend', (e) => { stop(e); squeeze = 0; }, { passive: false });

  return {
    /** A touch that belongs to the hand holding the pen. */
    ignores: (e) => e.pointerType === 'touch' && penBusy() && !get().penMoves,
    off() {
      env.clearTimeout(penTimer);
      frame.removeAttribute('data-pen');
      frame.style.overflow = '';
      for (const undo of offs) undo();
    },
  };
}
