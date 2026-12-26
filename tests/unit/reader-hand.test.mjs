// Fingers, pen, trackpad and wheel over the pages of a document (src/lib/reader/hand.js): which of them is
// left to the browser, which one sizes the pages, and which one is only a hand resting on the glass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bindHand } from '../../src/lib/reader/hand.js';

function rig(how = {}) {
  const at = { now: 1000, timers: [], log: [] };
  const frame = new EventTarget();
  const attrs = new Set();
  Object.assign(frame, { style: {}, setAttribute: (n) => attrs.add(n), removeAttribute: (n) => attrs.delete(n) });
  const stage = {
    source: null, sizing: false, zoom: 1.5,
    down(points, source) { at.log.push(['down', points.length]); this.source = source; return true; },
    move(points) { at.log.push(['move', points.length]); },
    lift(left) { at.log.push(['lift', left]); if (!left) this.source = null; },
    rest() { at.log.push(['rest']); this.sizing = false; },
    flip: (x, y) => at.log.push(['flip', x, y]),
    wheel: (dy, x, y) => at.log.push(['wheel', dy, x, y]),
    size: (z) => at.log.push(['size', z]),
  };
  const env = {
    performance: { now: () => at.now },
    setTimeout: (fn, ms) => { at.timers.push({ fn, due: at.now + ms }); return at.timers.length; },
    clearTimeout: (id) => { if (at.timers[id - 1]) at.timers[id - 1].fn = null; },
  };
  const state = { reading: true, penMoves: false, ...how };
  const hand = bindHand(frame, stage, () => state, env);
  const send = (type, props = {}, cancelable = true) => {
    const e = new Event(type, { cancelable });
    const target = { classList: { contains: (c) => c === 'vmx-pdf-ink' && props.on !== 'button' }, closest: (s) => (props.on === 'button' && s.includes('button') ? {} : null) };
    for (const [k, v] of Object.entries({ target, ...props })) Object.defineProperty(e, k, { value: v });
    frame.dispatchEvent(e);
    return e;
  };
  const finger = (id, x, y, more = {}) => ({ identifier: id, clientX: x, clientY: y, ...more });
  const wait = (ms) => { at.now += ms; for (const t of at.timers) if (t.fn && t.due <= at.now) { const fn = t.fn; t.fn = null; fn(); } };
  return { at, frame, attrs, stage, state, hand, send, finger, wait, log: () => at.log.splice(0) };
}

test('one finger is the browser\'s: nothing stops its scroll, and a glide under way ends', () => {
  const r = rig();
  const a = r.finger(1, 100, 100);
  assert.equal(r.send('touchstart', { touches: [a], changedTouches: [a] }).defaultPrevented, false);
  assert.deepEqual(r.log(), [['rest']]);
  const b = r.finger(1, 100, 60);
  assert.equal(r.send('touchmove', { touches: [b], changedTouches: [b] }).defaultPrevented, false);
  assert.equal(r.send('touchend', { touches: [], changedTouches: [b] }).defaultPrevented, false);
  assert.deepEqual(r.log(), []);
});

test('two fingers are the stage\'s: the browser is stopped, and the last one to lift ends it', () => {
  const r = rig();
  const [a, b] = [r.finger(1, 100, 100), r.finger(2, 200, 100)];
  r.send('touchstart', { touches: [a], changedTouches: [a] });
  assert.equal(r.send('touchstart', { touches: [a, b], changedTouches: [b] }).defaultPrevented, true);
  assert.equal(r.send('touchmove', { touches: [a, b], changedTouches: [a, b] }).defaultPrevented, true);
  r.send('touchend', { touches: [a], changedTouches: [b] });
  assert.equal(r.send('touchmove', { touches: [a], changedTouches: [a] }).defaultPrevented, true, 'the finger left over scrolled the frame on top of the stage');
  r.send('touchend', { touches: [], changedTouches: [a] });
  assert.deepEqual(r.log(), [['rest'], ['down', 2], ['move', 2], ['lift', 1], ['move', 1], ['lift', 0]]);
});

test('a second finger that lands in the middle of a scroll takes the page from the browser', () => {
  const r = rig();
  const [a, b] = [r.finger(1, 100, 100), r.finger(2, 200, 100)];
  r.send('touchstart', { touches: [a], changedTouches: [a] });
  r.send('touchstart', { touches: [a, b], changedTouches: [b] }, false);
  assert.equal(r.frame.style.overflow, 'hidden', 'a scroll that cannot be stopped by asking went on under the pinch');
  r.send('touchend', { touches: [], changedTouches: [a, b] });
  assert.equal(r.frame.style.overflow, '', 'the frame could not be scrolled any more');
});

test('a pen on the ink never scrolls; the hand that holds it is not a finger', () => {
  const r = rig();
  r.send('pointerdown', { pointerType: 'pen' });
  assert.ok(r.attrs.has('data-pen'));
  const pen = r.finger(9, 100, 100);
  assert.equal(r.send('touchstart', { touches: [pen], changedTouches: [pen] }).defaultPrevented, true);
  r.wait(100);
  const [p1, p2] = [r.finger(1, 300, 300), r.finger(2, 330, 300)];
  assert.equal(r.send('touchstart', { touches: [pen, p1], changedTouches: [p1] }).defaultPrevented, true);
  r.send('touchstart', { touches: [pen, p1, p2], changedTouches: [p2] });
  assert.equal(r.hand.ignores({ pointerType: 'touch' }), true);
  r.send('touchmove', { touches: [pen, p1, p2], changedTouches: [p1, p2] });
  assert.deepEqual(r.log(), [], 'the resting hand moved or sized the page');
  // The pen has gone. The hand that was down before is still no finger; one that lands now is.
  r.send('pointerup', { pointerType: 'pen' });
  r.wait(500);
  assert.equal(r.attrs.has('data-pen'), false, 'fingers could not scroll any more after the pen had gone');
  assert.equal(r.hand.ignores({ pointerType: 'touch' }), false);
  const c = r.finger(3, 50, 50);
  assert.equal(r.send('touchstart', { touches: [p1, p2, c], changedTouches: [c] }).defaultPrevented, false);
  assert.deepEqual(r.log(), [['rest']]);
});

test('an Apple Pencil is told by its touch, and a pen that was given the hand scrolls', () => {
  const r = rig();
  const pencil = r.finger(1, 100, 100, { touchType: 'stylus' });
  assert.equal(r.send('touchstart', { touches: [pencil], changedTouches: [pencil] }).defaultPrevented, true);
  assert.equal(r.send('touchstart', { touches: [pencil], changedTouches: [pencil], on: 'button' }).defaultPrevented, false, 'a tape or a button under the pen could not be pressed');
  r.state.penMoves = true;
  r.send('pointerdown', { pointerType: 'pen' });
  assert.equal(r.attrs.has('data-pen'), false);
  assert.equal(r.send('touchstart', { touches: [pencil], changedTouches: [pencil] }).defaultPrevented, false);
});

test('two taps at one place go closer, and two taps at two places do not', () => {
  const r = rig();
  const tap = (x, y) => { const a = r.finger(1, x, y); r.send('touchstart', { touches: [a], changedTouches: [a] }); r.wait(60); const e = r.send('touchend', { touches: [], changedTouches: [a] }); r.wait(100); return e; };
  tap(100, 100);
  assert.equal(tap(104, 98).defaultPrevented, true, 'a double click follows and zooms back out');
  assert.deepEqual(r.log(), [['rest'], ['rest'], ['flip', 104, 98]]);
  tap(100, 100); tap(260, 100);
  assert.deepEqual(r.log(), [['rest'], ['rest']]);
  // With a tool in the hand a tap is a mark, not a zoom.
  r.state.reading = false;
  r.wait(1000); tap(100, 100); tap(100, 100);
  assert.deepEqual(r.log(), [['rest'], ['rest']]);
});

test('the wheel scrolls; with Ctrl or a trackpad pinch it sizes the pages', () => {
  const r = rig();
  assert.equal(r.send('wheel', { deltaY: 100, deltaMode: 0, ctrlKey: false, metaKey: false }).defaultPrevented, false);
  assert.deepEqual(r.log(), []);
  assert.equal(r.send('wheel', { deltaY: -4, deltaMode: 0, ctrlKey: true, clientX: 10, clientY: 20 }).defaultPrevented, true);
  assert.equal(r.send('wheel', { deltaY: -3, deltaMode: 1, metaKey: true, clientX: 10, clientY: 20 }).defaultPrevented, true);
  assert.deepEqual(r.log(), [['wheel', -4, 10, 20], ['wheel', -99, 10, 20]]);
  // Safari on a Mac speaks of its trackpad in gesture events.
  r.send('gesturestart', {}); r.send('gesturechange', { scale: 1.2, clientX: 5, clientY: 5 });
  assert.equal(r.log()[0][1].toFixed(2), '1.80');
});

test('closing the reader leaves no listener and no attribute behind', () => {
  const r = rig();
  r.send('pointerdown', { pointerType: 'pen' });
  r.hand.off();
  assert.equal(r.attrs.size, 0);
  const a = r.finger(1, 1, 1);
  r.send('touchstart', { touches: [a], changedTouches: [a] });
  assert.deepEqual(r.log(), []);
});
