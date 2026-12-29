// Fingers on a picture, for the specs. On Chromium they are the browser's own touches, so what the page allows a finger
// to do (touch-action, the browser's own zoom) is tested with it. The other engines have no such door for two fingers:
// there the same pointer events are told to the element.
//
// Places are CSS px on the screen. `ms` is how long a stroke takes, `rest` how long the finger stands before it lifts.

const frames = (ms) => Math.max(2, Math.round(ms / 16));

async function byTouch(page) {
  const cdp = await page.context().newCDPSession(page);
  return (type, points) => cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: points.map(({ id, x, y }) => ({ id, x, y })) });
}
async function byEvents(page, target) {
  const held = new Map();
  const tell = (type, { id, x, y }, first) => target.evaluate((el, [t, pointerId, clientX, clientY, isPrimary]) => {
    el.dispatchEvent(new PointerEvent(t, { pointerId, pointerType: 'touch', isPrimary, clientX, clientY, button: t === 'pointermove' ? -1 : 0, buttons: t === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true }));
  }, [type, id + 10, x, y, first]);
  return async (type, points) => {
    const now = new Map(points.map((p) => [p.id, p]));
    for (const [id, p] of held) if (!now.has(id)) { held.delete(id); await tell('pointerup', p, id === 0); }
    for (const [id, p] of now) { const fresh = !held.has(id); held.set(id, p); await tell(fresh ? 'pointerdown' : 'pointermove', p, id === 0); }
  };
}

/** `told`: by events on every engine. The browser's own touches can only lift all fingers at once. */
export async function fingersOn(page, target, { told = false } = {}) {
  const say = !told && page.context().browser().browserType().name() === 'chromium' ? await byTouch(page) : await byEvents(page, target);
  const wait = (ms) => page.waitForTimeout(ms);
  const still = (points, ids) => points.map(([x, y], id) => ({ id: ids?.[id] ?? id, x, y }));
  /** Every finger goes from its place in `from` to its place in `to`; all lift together. */
  async function stroke(from, to, { ms = 240, rest = 0, lift = true } = {}) {
    const n = frames(ms);
    for (let i = 1; i <= from.length; i++) await say('down', still(from.slice(0, i)));
    for (let i = 1; i <= n; i++) {
      await say('move', still(from.map(([x, y], f) => [x + ((to[f][0] - x) * i) / n, y + ((to[f][1] - y) * i) / n])));
      await wait(8);
    }
    if (rest) await wait(rest);
    if (lift) await say('up', []);
  }
  const apart = ([x, y], d) => [[x - d / 2, y], [x + d / 2, y]];
  return {
    say, stroke, still,
    drag: (from, to, how) => stroke([from], [to], how),
    /** Two fingers `d0` px apart about a spot, to `d1` px apart about `to` (the same spot unless told). */
    pinch: (at, d0, d1, { to = at, ...how } = {}) => stroke(apart(at, d0), apart(to, d1), how),
    async tap([x, y]) { await say('down', [{ id: 0, x, y }]); await wait(30); await say('up', []); },
    async twice(at) { await this.tap(at); await wait(70); await this.tap(at); },
  };
}

/** Where the picture stands: its box on the screen, and how many times larger than whole. */
export const standing = (picture) => picture.evaluate((el) => {
  const box = el.getBoundingClientRect();
  return { x: box.x, y: box.y, w: box.width, h: box.height };
});
/** Waits until it stands still. */
export async function settled(picture) {
  await picture.evaluate((el) => new Promise((done) => {
    let last = '', same = 0;
    const look = () => {
      const { x, y, width } = el.getBoundingClientRect(), now = [x, y, width].map((v) => v.toFixed(2)).join();
      same = now === last ? same + 1 : 0;
      last = now;
      if (same > 6) done(); else requestAnimationFrame(look);
    };
    look();
  }));
  return standing(picture);
}
