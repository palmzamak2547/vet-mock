// The sums behind a film under the hand (src/lib/zoom/view.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fitView, holdsOf, lookAt, lookOf, pinchView, settleView, toFilm, toStage, viewOf, zoomAt } from '../../src/lib/zoom/view.js';

const stage = { width: 390, height: 300 };
const film = { width: 1000, height: 500 };
const near = (a, b, words) => assert.ok(Math.abs(a - b) < 0.001, `${words}: ${a} is not ${b}`);

test('the whole film stands in the middle of its window', () => {
  const v = fitView(stage, film);
  near(v.k, 0.39, 'scale');
  near(v.x, 0, 'left');
  near(v.y, (300 - 195) / 2, 'top');
});

test('brought closer, the spot under the finger stays under it', () => {
  const at = { x: 120, y: 140 };
  let v = fitView(stage, film);
  v = zoomAt(v, 4, { x: 195, y: 150 }, stage, film);
  const spot = toFilm(v, at);
  const closer = zoomAt(v, 1.7, at, stage, film);
  const back = toStage(closer, spot);
  near(back.x, at.x, 'x');
  near(back.y, at.y, 'y');
});

test('a film is never lost off its window nor made smaller than whole', () => {
  const whole = fitView(stage, film);
  assert.deepEqual(zoomAt(whole, 0.2, { x: 10, y: 10 }, stage, film), settleView(whole, stage, film));
  for (const [x, y] of [[5000, 5000], [-5000, -5000]]) {
    const v = settleView({ k: 1, x, y }, stage, film);
    assert.ok(v.x <= 0 && v.x + film.width * v.k >= stage.width, `x ${v.x}`);
    assert.ok(v.y <= 0 && v.y + film.height * v.k >= stage.height, `y ${v.y}`);
  }
  assert.ok(zoomAt(whole, 1e6, { x: 0, y: 0 }, stage, film).k <= whole.k * 12);
});

test('a mark is brought into the window whole, and a small picture is not blown up', () => {
  for (const spot of [{ x: 500, y: 250, r: 60 }, { x: 40, y: 40, r: 30 }, { x: 990, y: 480, r: 25 }]) {
    const v = viewOf(spot, stage, film);
    const c = toStage(v, spot);
    // At the film's edge part of the ring may lie off the film, but its middle is in sight.
    assert.ok(c.x >= 0 && c.x <= stage.width && c.y >= 0 && c.y <= stage.height, `${JSON.stringify(spot)} at ${JSON.stringify(c)}`);
    assert.ok(v.k <= fitView(stage, film).k * 4 + 1e-9);
  }
  const small = { width: 380, height: 366 };
  assert.ok(viewOf({ x: 190, y: 180, r: 5 }, { width: 1200, height: 900 }, small).k <= 2.46);
});

test('a picture comes only as near as its sharpest file has something to show', () => {
  const phone = { width: 480, height: 900 }, whole = fitView(phone, film);
  const nearest = (holds) => zoomAt(whole, 1e6, { x: 240, y: 300 }, phone, { ...film, holds }).k;
  // Two of the screen's units to one point of the file, whether the layer is as wide as the file or not.
  assert.equal(nearest(film.width), 2);
  assert.ok(nearest(film.width * 2) > 2 && nearest(film.width * 2) <= Math.max(whole.k * 12, 1));
  // A small one still comes three times nearer; one whose sharpness is not known goes as far as before.
  assert.ok(Math.abs(nearest(100) - whole.k * 3) < 1e-9);
  assert.equal(nearest(undefined), zoomAt(whole, 1e6, { x: 240, y: 300 }, phone, film).k);
  assert.deepEqual([holdsOf('/a.webp', 700), holdsOf('/a.svg?v=2', 700), holdsOf('data:image/svg+xml;utf8,<svg/>', 700), holdsOf('/a.png', 0)], [700, undefined, undefined, undefined]);
});

test('two fingers bring closer and move in one step', () => {
  const v = zoomAt(fitView(stage, film), 5, { x: 195, y: 150 }, stage, film);
  const before = [{ x: 150, y: 150 }, { x: 250, y: 150 }];
  const after = [{ x: 140, y: 160 }, { x: 260, y: 160 }];
  const spot = toFilm(v, { x: 200, y: 150 });
  const now = pinchView(v, before, after, stage, film);
  near(now.k, v.k * 1.2, 'scale');
  const back = toStage(now, spot);
  near(back.x, 200, 'x');
  near(back.y, 160, 'y');
});

test('a second film follows: the same share of it stands in the middle, as many times nearer', () => {
  const other = { stage: { width: 200, height: 260 }, film: { width: 800, height: 900 } };
  const view = zoomAt(fitView(stage, film), 3, { x: 195, y: 150 }, stage, film);
  const look = lookOf(view, stage, film);
  near(look.near, 3, 'nearer');
  const there = lookAt(look, other.stage, other.film);
  near(there.k, fitView(other.stage, other.film).k * 3, 'scale');
  const again = lookOf(there, other.stage, other.film);
  near(again.x, look.x, 'x');
  near(again.y, look.y, 'y');
  const whole = lookAt({ near: 1, x: 0.5, y: 0.5 }, other.stage, other.film);
  assert.deepEqual(whole, fitView(other.stage, other.film));
});
