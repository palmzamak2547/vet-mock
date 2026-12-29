// One picture under the hand, the same on every site and every device. Framework-free: hooks/useZoom.js is its React
// side, and the sums are in view.js. The place is written straight to the layer, so nothing is drawn again while a
// finger moves.
//
//   one finger            moves the picture; thrown it glides on, past an edge it gives and comes back
//   two fingers           bring it closer about the spot between them, and move it in the same stroke
//   two quick taps        nearer at that spot, or whole again; the second held and drawn up or down sizes it with one
//                         finger, for the hand that also holds the phone
//   whole, sideways       turns to the next picture (`onTurn`)
//   whole, down           puts the picture away (`onLeave`)
//   a mouse wheel         closer and further at the pointer
//   a trackpad            a pinch sizes (Ctrl + wheel, or Safari's own gesture events), two fingers move
//
// `get()` answers for the moment it is asked:
//   onTap(spot)       a tap on the picture, in its own pixels. With `patient` it waits until no second tap can come
//   onBeside()        a tap beside the picture while it stands whole
//   onGrab({ spot, at, k, touch })  may take the first finger for itself by answering { move({ spot, at }), end(), taps }
//   onLook(look)      where one looks, each time a hand moved the picture
//   onTurn(1 | -1), turns: { on, back }   whether there is a picture that way
//   onLeave()
//   twice             false: two quick taps are two taps
import { between, bounds, drift, fitView, giving, limits, lookAt, lookOf, middleOf, nearer, pairOf, pulled, scaleAt, settleView, toFilm, ungiving, unpulled, viewOf, zoomAt } from './view.js';
import { bindWheel } from './wheel.js';

const STILL = 8; // px a tap may wander
const TAP = 450; // ms
const TWICE = 320; // ms between the two taps of a double tap
const NEXT_TO = 28; // px between them
const GLIDE = 260; // ms
const NOTCH = 140; // ms for one notch of a wheel
const FRESH = 60; // ms a finger may rest before it lifts and still have thrown the picture
const TURN = 0.2; // share of the stage that turns the picture without a flick
const AWAY = 96; // px downward that put it away

export function bindZoom(stage, { draw, pad, get }, env = globalThis) {
  const now = () => env.performance.now();
  const calm = () => env.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let film = null;
  let size = { width: 0, height: 0 };
  let view = null;
  let corner = { left: 0, top: 0 };
  let run = 0; // the animation under way
  let held = null; // the stroke under way: { kind: 'wait' | 'pan' | 'pinch' | 'lean' | 'quick' | 'grip', ... }
  let press = null;
  let lastTap = null;
  let tapLater = 0;
  let trail = [];
  let aim = null; // where the wheel is taking the picture
  let squeeze = 0;
  let quiet = 0;
  const fingers = new Map();

  const least = () => fitView(size, film).k;
  const isNear = () => view.k > least() * 1.02;
  const put = (next, follows = false) => {
    view = next;
    stage.toggleAttribute('data-near', isNear());
    draw(next);
    if (!follows) get().onLook?.(lookOf(next, size, film));
  };
  // While it moves, the layer is the graphics card's alone; at rest the browser draws it again, sharp.
  const moving = (on) => {
    env.clearTimeout(quiet);
    if (on) stage.setAttribute('data-moving', '');
    else quiet = env.setTimeout(() => stage.removeAttribute('data-moving'), 80);
  };
  const halt = () => { env.cancelAnimationFrame(run); run = 0; aim = null; };

  function goTo(next, ms = GLIDE, done) {
    halt();
    if (!view || calm()) { put(next); moving(false); done?.(); return; }
    const from = view, start = now();
    moving(true);
    const step = () => {
      const t = Math.min(1, (now() - start) / ms);
      put(t === 1 ? next : between(from, next, 1 - (1 - t) ** 3));
      if (t < 1) { run = env.requestAnimationFrame(step); return; }
      run = 0;
      aim = null;
      moving(false);
      done?.();
    };
    run = env.requestAnimationFrame(step);
  }

  /** Let go: what is past a limit comes back, and a picture that was thrown glides on. */
  function rest(vx = 0, vy = 0, about = middleOf(size)) {
    halt();
    const { least: low, most } = limits(size, film);
    const k = view.k < low * 1.04 ? low : Math.min(view.k, most);
    if (Math.abs(k - view.k) > view.k * 1e-4) { goTo(settleView(scaleAt(view, k, about), size, film)); return; }
    const settled = settleView(view, size, film);
    if (calm()) { put(settled); moving(false); return; }
    const side = bounds(view.k, size, film);
    let x = { at: view.x, v: vx }, y = { at: view.y, v: vy }, last = now();
    const over = (one, { from, to }) => Math.abs(one.v) < 0.02 && one.at > from - 0.4 && one.at < to + 0.4;
    const step = () => {
      const t = now(), dt = Math.min(34, t - last);
      last = t;
      x = drift(x, side.x, dt);
      y = drift(y, side.y, dt);
      const done = over(x, side.x) && over(y, side.y);
      const next = { k: view.k, x: x.at, y: y.at };
      put(done ? settleView(next, size, film) : next);
      run = done ? 0 : env.requestAnimationFrame(step);
      if (done) moving(false);
    };
    if (over(x, side.x) && over(y, side.y)) {
      if (settled.x !== view.x || settled.y !== view.y) put(settled);
      moving(false);
      return;
    }
    moving(true);
    run = env.requestAnimationFrame(step);
  }

  const act = {
    fit() { if (film) { measure(); goTo(fitView(size, film)); } },
    zoom(factor, at = middleOf(size)) { if (film && view) goTo(zoomAt(view, factor, at, size, film)); },
    move(dx, dy) { if (film && view) goTo(settleView({ ...view, x: view.x + dx, y: view.y + dy }, size, film)); },
    /** Bring one round part of the picture to the middle. */
    show(spot, fill, ms) {
      if (!film) return;
      measure(); // the words beside the picture may have just taken some of its room
      goTo(viewOf(spot, size, film, fill), ms);
    },
    /** Look where another picture is looked at, without telling it back. */
    follow(look) {
      if (!film || !size.width) return;
      halt();
      put(lookAt(look, size, film), true);
    },
    /** Where a place on the window lies on the picture, in the picture's pixels. */
    under(at) { return view ? toFilm(view, at) : null; },
    get now() { return view; },
  };

  // ── the window's size ──────────────────────────────────────
  function measure() {
    if (!film) return;
    const { top = 0, right = 0, bottom = 0, left = 0 } = pad?.() || {};
    const fresh = { width: stage.clientWidth - left - right, height: stage.clientHeight - top - bottom, left, top };
    if (fresh.width <= 0 || fresh.height <= 0) return;
    if (view && ['width', 'height', 'left', 'top'].every((side) => fresh[side] === size[side])) return;
    const was = view && size.width ? { whole: !isNear(), middle: toFilm(view, middleOf(size)), k: view.k } : null;
    size = fresh;
    halt();
    if (!was || was.whole) { put(fitView(size, film), true); return; }
    const middle = middleOf(size);
    put(settleView({ k: was.k, x: middle.x - was.middle.x * was.k, y: middle.y - was.middle.y * was.k }, size, film), true);
  }
  function setFilm(next) {
    // The same picture, now known to hold more or less detail: only how near it may come changes.
    if (film && next && film.width === next.width && film.height === next.height) { film = next; return; }
    film = next;
    view = null;
    letGo();
    halt();
    measure();
  }

  // ── fingers ────────────────────────────────────────────────
  const place = (event) => ({ x: event.clientX - corner.left, y: event.clientY - corner.top });
  const look = () => { const box = stage.getBoundingClientRect(); corner = { left: box.left, top: box.top }; };
  const track = (at) => {
    const t = now();
    trail.push({ t, x: at.x, y: at.y });
    while (trail.length > 2 && t - trail[0].t > 100) trail.shift();
  };
  const speed = () => {
    const a = trail[0], b = trail[trail.length - 1];
    const dt = a && b ? b.t - a.t : 0;
    return b && now() - b.t < FRESH && dt > 12 ? { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt } : { x: 0, y: 0 };
  };
  function letGo() {
    fingers.clear();
    held = null;
    press = null;
    stage.removeAttribute('data-held');
  }

  /** The number of fingers changed: the stroke goes on from where the picture is now. */
  function take(kind) {
    trail = [];
    const points = [...fingers.values()].slice(0, 2);
    if (points.length === 2) {
      held = { kind: 'pinch', from: view, k: ungiving(view.k, size, film), pair: pairOf(points), last: pairOf(points) };
      return;
    }
    held = { kind, at: points[0], from: unpulled(view, size, film) };
  }

  function down(event) {
    if (!film || !view || event.button) return;
    // A first finger while others are still counted: those have gone without a word (a system gesture, a call).
    if (event.isPrimary && fingers.size) letGo();
    look();
    try { stage.setPointerCapture(event.pointerId); } catch { /* the pointer has gone already */ }
    halt();
    const at = place(event), touch = event.pointerType !== 'mouse', t = now();
    fingers.set(event.pointerId, at);
    stage.setAttribute('data-held', '');
    if (fingers.size > 1) {
      held?.grip?.end?.();
      if (press) press.wandered = true;
      env.clearTimeout(tapLater);
      if (fingers.size === 2) { moving(true); take(); }
      return;
    }
    const again = get().twice !== false && lastTap && t - lastTap.t < TWICE && Math.hypot(at.x - lastTap.x, at.y - lastTap.y) < NEXT_TO;
    if (again) env.clearTimeout(tapLater);
    press = { t, at, wandered: false, again };
    const grip = get().onGrab?.({ spot: toFilm(view, at), at, k: view.k, touch }) || null;
    if (grip) { held = { kind: 'grip', grip, at }; if (grip.taps === false) press.wandered = true; return; }
    take('wait');
    held.touch = touch;
  }

  function move(event) {
    if (!fingers.has(event.pointerId) || !held) return;
    // The button went up outside the window.
    if (event.pointerType === 'mouse' && event.buttons === 0) { up(event, false); return; }
    const at = place(event);
    fingers.set(event.pointerId, at);
    if (held.kind === 'pinch') {
      const pair = pairOf([...fingers.values()].slice(0, 2));
      held.last = pair;
      track(pair);
      const wanted = held.k * (pair.apart / held.pair.apart);
      const next = scaleAt(held.from, giving(wanted, size, film), held.pair);
      put({ ...next, x: next.x + pair.x - held.pair.x, y: next.y + pair.y - held.pair.y });
      return;
    }
    if (press && !press.wandered && Math.hypot(at.x - press.at.x, at.y - press.at.y) > STILL) {
      press.wandered = true;
      env.clearTimeout(tapLater);
      if (held.kind === 'wait') begin(at);
    }
    if (press && !press.wandered) return;
    track(at);
    if (held.kind === 'grip') { held.grip.move({ spot: toFilm(view, at), at }); return; }
    if (held.kind === 'quick') { put(scaleAt(held.view, giving(held.k * Math.exp((at.y - held.at.y) / 130), size, film), press.at)); return; }
    const dx = at.x - held.at.x, dy = at.y - held.at.y;
    if (held.kind === 'lean') {
      const whole = fitView(size, film);
      if (held.across) {
        const free = dx < 0 ? get().turns?.on : get().turns?.back;
        put({ ...whole, x: whole.x + (free === false ? dx / 4 : dx) });
      } else {
        put({ ...whole, y: whole.y + dy });
        stage.style.setProperty('--away', String(Math.min(1, Math.abs(dy) / (size.height * 0.6))));
      }
      return;
    }
    put(pulled({ k: held.from.k, x: held.from.x + dx, y: held.from.y + dy }, size, film));
  }
  /** The finger has wandered: what it does is settled now, from where it is, so nothing jumps after it. A mouse has the very spot it took hold of. */
  function begin(at) {
    const dx = at.x - press.at.x, dy = at.y - press.at.y, touch = held.touch;
    moving(true);
    if (press.again && touch && Math.abs(dy) >= Math.abs(dx)) { held = { kind: 'quick', at, view, k: view.k }; return; }
    const across = Math.abs(dx) > Math.abs(dy);
    const leans = !isNear() && (across ? get().onTurn : get().onLeave && dy > 0);
    held = { kind: leans ? 'lean' : 'pan', across, at: touch ? at : press.at, from: held.from };
  }

  function up(event, tapped) {
    if (!fingers.delete(event.pointerId)) return;
    const was = held;
    if (fingers.size) {
      if (fingers.size === 1) take('pan'); else if (held?.kind === 'pinch') take();
      return;
    }
    held = null;
    stage.removeAttribute('data-held');
    was?.grip?.end?.();
    const p = press;
    press = null;
    if (!film || !view || !was) return;
    if (p && !p.wandered) {
      if (tapped && now() - p.t < TAP) tap(p);
      else rest();
      return;
    }
    const v = tapped && event.pointerType !== 'mouse' ? speed() : { x: 0, y: 0 }; // a mouse puts it where it lets go
    if (was.kind === 'pinch') rest(v.x, v.y, was.last);
    else if (was.kind === 'quick') rest(0, 0, p.at);
    else if (was.kind === 'lean') lean(was, v);
    else if (was.kind !== 'grip') rest(v.x, v.y);
  }

  function lean(was, v) {
    const whole = fitView(size, film);
    const dx = view.x - whole.x, dy = view.y - whole.y;
    const by = dx < 0 ? 1 : -1;
    const free = by === 1 ? get().turns?.on : get().turns?.back;
    if (was.across && free !== false && (Math.abs(dx) > size.width * TURN || v.x * -by > 0.3)) {
      goTo({ ...whole, x: whole.x - by * (stage.clientWidth + 24) }, 160, () => get().onTurn?.(by));
      return;
    }
    if (!was.across && (dy > AWAY || (dy > 12 && v.y > 0.45))) { get().onLeave?.(); return; }
    stage.style.removeProperty('--away');
    rest();
  }

  function tap(p) {
    const at = p.at, t = now();
    if (p.again) {
      lastTap = null;
      goTo(isNear() ? fitView(size, film) : zoomAt(view, nearer(size, film) / view.k, at, size, film));
      return;
    }
    lastTap = { t, x: at.x, y: at.y };
    rest(); // a tap may have caught the picture on its way back
    const spot = toFilm(view, at);
    const on = spot.x >= 0 && spot.y >= 0 && spot.x <= film.width && spot.y <= film.height;
    const { onTap, onBeside, patient } = get();
    if (!on) { if (!isNear()) onBeside?.(); return; }
    if (patient) tapLater = env.setTimeout(() => get().onTap?.(spot), TWICE);
    else onTap?.(spot);
  }

  // ── wheel, trackpad, keys ──────────────────────────────────
  const turned = {
    near: () => Boolean(film && view) && isNear(),
    size(factor, event, notch) {
      if (!film || !view) return;
      look();
      const next = zoomAt((notch && aim) || view, factor, place(event), size, film);
      if (notch) { goTo(next, NOTCH); aim = run ? next : null; return; }
      halt();
      moving(true);
      put(next);
      moving(false);
    },
    move(dx, dy) {
      look();
      halt();
      moving(true);
      put(settleView({ ...view, x: view.x - dx, y: view.y - dy }, size, film));
      moving(false);
    },
    // On an iPhone Safari's gesture comes with the touches, which rule.
    squeeze(type, scale, event) {
      if (!film || !view || fingers.size) { squeeze = 0; return; }
      if (type === 'start') { look(); halt(); squeeze = view.k; moving(true); return; }
      if (!squeeze) return;
      if (type === 'change') put(scaleAt(view, giving(squeeze * scale, size, film), place(event)));
      else { squeeze = 0; rest(0, 0, place(event)); }
    },
  };

  function key(event) {
    if (event.target !== stage || event.altKey || event.ctrlKey || event.metaKey || !film || !view) return;
    const far = 60;
    const keys = {
      // With no finger, the middle of the window is what one points at.
      Enter: () => get().onTap?.(toFilm(view, middleOf(size))),
      '+': () => act.zoom(1.5), '=': () => act.zoom(1.5), '-': () => act.zoom(1 / 1.5), 0: () => act.fit(),
      ArrowLeft: () => act.move(far, 0), ArrowRight: () => act.move(-far, 0), ArrowUp: () => act.move(0, far), ArrowDown: () => act.move(0, -far),
    };
    if (!keys[event.key]) return;
    event.preventDefault();
    keys[event.key]();
  }
  // The touch itself is refused: Safari would show its magnifying glass on a second tap that is held, and its menu for
  // a picture on a long press. The pointer events above come all the same.
  const touch = (event) => { if (event.cancelable) event.preventDefault(); };

  const offs = [];
  const on = (type, fn, options) => { stage.addEventListener(type, fn, options); offs.push(() => stage.removeEventListener(type, fn, options)); };
  on('pointerdown', down);
  on('pointermove', move);
  on('pointerup', (event) => up(event, true));
  on('pointercancel', (event) => up(event, false));
  on('touchstart', touch, { passive: false });
  offs.push(bindWheel(stage, turned, env));
  on('keydown', key);
  const watch = new env.ResizeObserver(measure);
  watch.observe(stage);

  return {
    act, setFilm, measure,
    off() {
      watch.disconnect();
      halt();
      env.clearTimeout(quiet);
      env.clearTimeout(tapLater);
      for (const undo of offs) undo();
    },
  };
}
