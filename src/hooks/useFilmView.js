// A film under the hand: one finger moves it, two fingers, the wheel or a
// double tap bring it closer. The place is written straight to the layer, not
// kept in React, so nothing is drawn again while a finger moves. The sums are
// in lib/film/view.js.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { fitView, pinchView, settleView, toFilm, viewOf, zoomAt } from '../lib/film/view.js';

const STILL = 8; // px a tap may wander
const TAP = 450; // ms
const TWICE = 320; // ms between the two taps of a double tap
const GLIDE = 260; // ms

/**
 * `stage`, `layer` and `marks` are refs: the window, the film that moves in it
 * (as large as its own pixels, its top left corner at the window's), and the
 * SVG group drawn over it in the film's pixels. `film` is { width, height } or
 * null while it loads. Spread `hand` on the window. The window carries
 * `data-near` while the film is larger than it.
 */
export function useFilmView({ stage, layer, marks, film, onTap }) {
  const view = useRef(null);
  const size = useRef({ width: 0, height: 0 });
  const down = useRef(new Map());
  const press = useRef(null);
  const lastTap = useRef(null);
  const glide = useRef(0);
  const lay = useRef(null);
  const shown = useRef(film);
  shown.current = film;

  const put = useCallback((next) => {
    view.current = next;
    if (!layer.current) return;
    layer.current.style.transform = `translate3d(${next.x}px, ${next.y}px, 0) scale(${next.k})`;
    marks.current?.setAttribute('transform', `translate(${next.x} ${next.y}) scale(${next.k})`);
    const box = stage.current;
    if (!box || !shown.current) return;
    box.style.setProperty('--film-k', String(next.k));
    box.toggleAttribute('data-near', next.k > fitView(size.current, shown.current).k * 1.02);
  }, [layer, marks, stage]);

  const goTo = useCallback((next) => {
    cancelAnimationFrame(glide.current);
    const from = view.current;
    if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) { put(next); return; }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / GLIDE);
      const e = 1 - (1 - t) ** 3;
      // The scale moves by equal shares, so near and far feel the same.
      const k = from.k * (next.k / from.k) ** e;
      put(t === 1 ? next : { k, x: from.x + (next.x - from.x) * e, y: from.y + (next.y - from.y) * e });
      if (t < 1) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  }, [put]);

  const act = useMemo(() => ({
    fit() {
      if (!shown.current) return;
      lay.current?.();
      goTo(fitView(size.current, shown.current));
    },
    zoom(factor, at = { x: size.current.width / 2, y: size.current.height / 2 }) {
      if (shown.current && view.current) goTo(zoomAt(view.current, factor, at, size.current, shown.current));
    },
    move(dx, dy) {
      if (!shown.current || !view.current) return;
      goTo(settleView({ ...view.current, x: view.current.x + dx, y: view.current.y + dy }, size.current, shown.current));
    },
    /** Bring one round part of the film to the middle. */
    show(spot, fill) {
      if (!shown.current) return;
      lay.current?.(); // the words beside the film may have just taken some of its room
      goTo(viewOf(spot, size.current, shown.current, fill));
    },
    /** Where a place on the window lies on the film, in the film's pixels. */
    under(at) { return view.current ? toFilm(view.current, at) : null; },
    get now() { return view.current; },
  }), [goTo]);

  // Before the first paint, and whenever the window or the film changes.
  useLayoutEffect(() => {
    const box = stage.current;
    if (!box || !film) return undefined;
    const fresh = () => {
      const before = size.current;
      const was = view.current;
      const now = { width: box.clientWidth, height: box.clientHeight };
      if (!now.width || !now.height || (was && now.width === before.width && now.height === before.height)) return;
      size.current = now;
      cancelAnimationFrame(glide.current);
      const whole = !was || !before.width || Math.abs(was.k - fitView(before, film).k) < 1e-6;
      if (whole) { put(fitView(size.current, film)); return; }
      const middle = toFilm(was, { x: before.width / 2, y: before.height / 2 });
      put(settleView({ k: was.k, x: size.current.width / 2 - middle.x * was.k, y: size.current.height / 2 - middle.y * was.k }, size.current, film));
    };
    view.current = null;
    lay.current = fresh;
    fresh();
    const watch = new ResizeObserver(fresh);
    watch.observe(box);
    return () => { watch.disconnect(); lay.current = null; cancelAnimationFrame(glide.current); };
  }, [film?.width, film?.height, put, stage]); // eslint-disable-line react-hooks/exhaustive-deps

  // React listens to the wheel without the right to stop it, and the page would scroll under the film.
  useEffect(() => {
    const box = stage.current;
    if (!box) return undefined;
    const onWheel = (event) => {
      if (!shown.current || !view.current) return;
      event.preventDefault();
      cancelAnimationFrame(glide.current);
      const rect = box.getBoundingClientRect();
      const share = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0022) * (event.deltaMode === 1 ? 16 : 1));
      put(zoomAt(view.current, share, { x: event.clientX - rect.left, y: event.clientY - rect.top }, size.current, shown.current));
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, [put, stage]);

  const place = (event) => {
    const rect = stage.current.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const lift = (event, tapped) => {
    const held = down.current;
    if (!held.delete(event.pointerId)) return;
    if (held.size === 0) stage.current?.removeAttribute('data-held');
    const p = press.current;
    if (held.size || !p) return;
    press.current = null;
    if (!tapped || p.wandered || event.timeStamp - p.at > TAP) return;
    const at = place(event);
    const before = lastTap.current;
    lastTap.current = { at: event.timeStamp, place: at };
    if (before && event.timeStamp - before.at < TWICE && Math.hypot(at.x - before.place.x, at.y - before.place.y) < 28) {
      lastTap.current = null;
      const least = fitView(size.current, shown.current).k;
      if (view.current.k > least * 1.2) act.fit(); else act.zoom(2.6, at);
      return;
    }
    const spot = toFilm(view.current, at);
    if (spot.x >= 0 && spot.y >= 0 && spot.x <= shown.current.width && spot.y <= shown.current.height) onTap?.(spot);
  };

  const hand = {
    onPointerDown: (event) => {
      if (!shown.current || event.button) return;
      cancelAnimationFrame(glide.current);
      try { stage.current.setPointerCapture(event.pointerId); } catch { /* the pointer has gone already */ }
      down.current.set(event.pointerId, place(event));
      stage.current.setAttribute('data-held', '');
      if (down.current.size === 1) press.current = { at: event.timeStamp, from: place(event), wandered: false };
      else if (press.current) press.current.wandered = true;
    },
    onPointerMove: (event) => {
      const held = down.current;
      const was = held.get(event.pointerId);
      if (!was || !shown.current || !view.current) return;
      const at = place(event);
      const p = press.current;
      if (p && !p.wandered && Math.hypot(at.x - p.from.x, at.y - p.from.y) > STILL) p.wandered = true;
      if (held.size === 1) {
        held.set(event.pointerId, at);
        if (!p || p.wandered) put(settleView({ ...view.current, x: view.current.x + at.x - was.x, y: view.current.y + at.y - was.y }, size.current, shown.current));
        return;
      }
      const pair = [...held.keys()].slice(0, 2);
      const before = pair.map((id) => held.get(id));
      held.set(event.pointerId, at);
      if (pair.includes(event.pointerId)) put(pinchView(view.current, before, pair.map((id) => held.get(id)), size.current, shown.current));
    },
    onPointerUp: (event) => lift(event, true),
    onPointerCancel: (event) => lift(event, false),
    onKeyDown: (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const far = 60;
      const keys = {
        // With no finger, the middle of the window is what one points at.
        Enter: () => { if (onTap && view.current) onTap(toFilm(view.current, { x: size.current.width / 2, y: size.current.height / 2 })); },
        '+': () => act.zoom(1.5), '=': () => act.zoom(1.5), '-': () => act.zoom(1 / 1.5), 0: () => act.fit(),
        ArrowLeft: () => act.move(far, 0), ArrowRight: () => act.move(-far, 0), ArrowUp: () => act.move(0, far), ArrowDown: () => act.move(0, -far),
      };
      if (event.target !== stage.current || !keys[event.key]) return;
      event.preventDefault();
      keys[event.key]();
    },
  };
  return { act, hand };
}
