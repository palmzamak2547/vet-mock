// The scroll story's one layout function [M1-DESIGN.md 15.1]. Port of
// work/research-studio/design/story.js: rsLayoutValues(t) maps scroll progress t (0..1 over the
// pinned track) to every animated layer's opacity and transform; the WebGL scene reads the same t.
// JS mode writes these values each frame through refs; CSS mode samples the same function into
// @keyframes on a scroll view timeline (keyframes.js), so the two cannot drift apart.
// Only transform and opacity are animated. OWNER: landing role. Pure module (no DOM).

/** Smoothstep between a and b. */
export function smooth(a, b, t) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

/**
 * Geometry per artboard. Origins are CSS px from the stage centre, y down. pd: offset per panel still
 * ahead in the stack; pp: offset per panel already passed (x, y, z): the panel that has been read slides
 * out sideways past the board's right edge, still opaque, and leaves the one behind it clear. It used to
 * lift and fade in place over the next panel, so two tables interleaved (review rounds 2 and 3); a
 * shorter fade only made the double exposure briefer. `anchors` are the chapter starts in track px (the
 * design's #rs-how, #rs-acc, #rs-res, #rs-priv).
 */
export const VARIANTS = Object.freeze({
  desktop: Object.freeze({
    id: 'desktop', W: 1440, H: 900, trackH: 7200, pointPx: 7, ringPx: 74,
    layout: 'desktop',
    scatterOrigin: [0, 10], farmOrigin: [-230, 30], gridOrigin: [101.5, -127.5],
    heroLift: 60, stackEnter: 140, stackExit: 170, rot: 'rotateY(-20deg) rotateX(7deg)',
    pd: [54, -34, -170], pp: [-920, 40, -60], capShift: 26, cardShift: 48, wide: true, capRise: 24,
    halo: [0, -25, 480, 250],
    anchors: { how: 1071, acc: 3906, res: 5166, priv: 5985 },
  }),
  phone: Object.freeze({
    id: 'phone', W: 390, H: 844, trackH: 5800, pointPx: 4.5, ringPx: 40,
    layout: 'phone',
    scatterOrigin: [0, 30], farmOrigin: [0, -172], gridOrigin: [-94.5, 50.5],
    heroLift: 40, stackEnter: 90, stackExit: 110, rot: 'rotateY(-14deg) rotateX(8deg)',
    pd: [24, -20, -110], pp: [-440, 30, -40], capShift: 18, cardShift: 36, wide: false, capRise: 18,
    halo: [0, -92, 205, 225],
    anchors: { how: 843, acc: 3073, res: 4064, priv: 4708 },
  }),
});

/**
 * Hand-offs between layers that share a place on the board [review round 3: the crossfades were the
 * muddiest frames]. Each outgoing layer is gone (opacity 0) before the incoming one starts, with a
 * short gap, so no still of the story is a double exposure. Values are story progress t.
 */
export const HANDOFF = Object.freeze({
  heroOut: [0.03, 0.085],
  deckIn: [0.088, 0.15],
  // The front panel arrives first; the panels behind it only once it is opaque.
  deckFront: [0.088, 0.125],
  deckRear: [0.125, 0.15],
  deckOut: [0.38, 0.45],
  foldIn: [0.46, 0.53],
  foldOut: [0.665, 0.7],
  resIn: [0.71, 0.77],
  resOut: [0.835, 0.865],
  privIn: [0.87, 0.92],
});

/**
 * A panel that has been read fades only once it has slid clear of the board (0.85 of the way out), over
 * the last 0.15 of its way, so no part of it is ever half transparent over another panel.
 */
export const PANEL_FADE = Object.freeze({ start: 0.85, length: 0.15 });

/** A phone with the browser's text at 150% lays the page out about 260 px wide: the stage's layers ran into each other
 * there, so the page tells the story still, in the flow. */
export function storyFits(width) {
  return width >= 300;
}

/** Pick the artboard for a viewport: the phone board below 820 CSS px wide or on a portrait screen. */
export function pickVariant(width, height) {
  return width < 820 || height > width * 1.15 ? VARIANTS.phone : VARIANTS.desktop;
}

/**
 * Scale that fits the artboard inside the stage, never above 1.35 (so a large screen does not blow the
 * type up) and never below 0.5.
 */
export function stageScale(v, width, height) {
  return Math.max(0.5, Math.min(1.35, width / v.W, height / v.H));
}

/**
 * Heavy layers never go below opacity 0.002 so they rasterise during load and stay rasterised: a layer
 * at opacity 0 is not drawn, and its first raster stalls a frame when it appears (77 ms for the
 * panels, 97 ms for the device, traced 2026-09-25).
 */
export const HEAVY = Object.freeze({ p0: 1, p1: 1, p2: 1, p3: 1, fold: 1, rcard: 1, device: 1 });
export const MIN_OPACITY = 0.002;

/** Every key the layout writes. */
export const LAYER_KEYS = Object.freeze(['hero', 'heroNote', 'cue', 'stack', 'p0', 'c0', 'p1', 'c1', 'p2', 'c2', 'p3', 'c3', 'fold', 'ciBar', 'ciRow2', 'n1', 'n2', 'rcap', 'rcard', 'provWin', 'prov', 'dcap', 'device']);

/**
 * @param {number} t          scroll progress 0..1
 * @param {typeof VARIANTS.desktop} v
 * @param {boolean} reduce    no transforms (the still layout does not use this; kept for parity)
 * @param {number} widen      sqrt(DEFF) from the herd: the adjusted CI bar is this many times wider
 * @returns {Record<string, { opacity?: number, visibility?: string, transform?: string }>}
 */
export function layoutValues(t, v, reduce, widen) {
  const S = smooth;
  const H = HANDOFF;
  const out = {};
  const m = reduce ? 0 : 1;
  function put(key, op, tf) {
    const r = { opacity: Math.round(op * 1000) / 1000 };
    if (HEAVY[key]) r.opacity = Math.max(MIN_OPACITY, r.opacity);
    else if (key === 'hero' || key === 'cue') r.visibility = op < 0.01 ? 'hidden' : 'visible';
    if (tf !== undefined) r.transform = tf;
    out[key] = r;
  }
  const hero = 1 - S(H.heroOut[0], H.heroOut[1], t);
  put('hero', hero, `translateY(${(-v.heroLift * (1 - hero) * m).toFixed(1)}px)`);
  put('heroNote', hero);
  put('cue', 1 - S(0, 0.04, t));

  const enter = S(H.deckIn[0], H.deckIn[1], t);
  const exit = S(H.deckOut[0], H.deckOut[1], t);
  const vis = enter * (1 - exit);
  // The deck arrives front panel first: a see-through front panel showed the tables behind it through
  // its cells while the whole deck faded in together (review round 3).
  const front = S(H.deckFront[0], H.deckFront[1], t) * (1 - exit);
  const rear = S(H.deckRear[0], H.deckRear[1], t) * (1 - exit);
  const a = 3 * S(0.15, 0.37, t);
  out.stack = {
    transform: reduce ? 'none' : `translateY(${((1 - enter) * v.stackEnter - exit * v.stackExit).toFixed(1)}px) ${v.rot}`,
  };
  for (let i = 0; i < 4; i++) {
    const d = i - a;
    let x = 0;
    let y = 0;
    let z = 0;
    let op;
    if (reduce) op = Math.max(0, 1 - Math.abs(d) * 1.8);
    else if (d >= 0) {
      x = d * v.pd[0];
      y = d * v.pd[1];
      z = d * v.pd[2];
      op = 1 - Math.max(0, d - 2.2) * 0.8;
    } else {
      x = d * v.pp[0];
      y = d * v.pp[1];
      z = d * v.pp[2];
      // The panel being read stays fully opaque while it slides out (review round 1: at 0.96 the panels
      // behind showed through its cells) and fades only past the board's edge (PANEL_FADE).
      op = Math.max(0, 1 + Math.min(0, d + PANEL_FADE.start) / PANEL_FADE.length);
    }
    put(`p${i}`, Math.max(0, op) * (d < 0.5 ? front : rear), `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px)`);
    // Captions cross over a shorter window (review round 2: two headings double-exposed for ~100 px).
    put(`c${i}`, Math.max(0, 1 - Math.abs(a - i) * 2.6) * vis, `translateY(${((i - a) * v.capShift * m).toFixed(1)}px)`);
  }

  const foldIn = S(H.foldIn[0], H.foldIn[1], t);
  const shift = ((1 - foldIn) * v.cardShift * m).toFixed(1);
  put('fold', foldIn * (1 - S(H.foldOut[0], H.foldOut[1], t)), v.wide ? `translateX(${shift}px)` : `translateY(${shift}px)`);
  const w = S(0.5, 0.6, t);
  out.ciBar = { transform: `scaleX(${(1 + (widen - 1) * w).toFixed(4)})` };
  put('ciRow2', 0.35 + 0.65 * w);
  put('n1', 1 - w);
  put('n2', w);

  // The result chapter starts only once the accuracy card has gone, and ends before the privacy
  // chapter starts (review round 3: a triple exposure at 4500 px and two headings at 5400 px).
  const resIn = S(H.resIn[0], H.resIn[1], t);
  const resOut = S(H.resOut[0], H.resOut[1], t);
  const settle = (1 - S(H.resIn[0], H.resIn[1] + 0.01, t)) * m;
  put('rcap', resIn * (1 - resOut), `translateY(${((1 - resIn) * v.capRise * m).toFixed(1)}px)`);
  // 2D slide: a rotateY settling to 0 re-rasterised the card (49 ms in the traces).
  put('rcard', resIn * (1 - resOut), v.wide ? `translateX(${(settle * 60).toFixed(1)}px)` : `translateY(${(settle * 30).toFixed(1)}px)`);
  // The source line fades in at its full width (review round 2: the counter-translated wipe showed a
  // narrow sliver with its Thai text cut off for about 400 px of scroll). Opacity only, no clip-path.
  const reveal = S(0.75, 0.81, t);
  put('provWin', reveal, `translateY(${((1 - reveal) * 8 * m).toFixed(1)}px)`);
  out.prov = { transform: 'translateX(0)' };

  const dev = S(H.privIn[0], H.privIn[1], t);
  put('dcap', dev, `translateY(${((1 - dev) * v.capRise * m).toFixed(1)}px)`);
  put('device', dev * (0.3 + 0.7 * S(H.privIn[0] + 0.02, 0.97, t)));
  return out;
}

/** Scroll progress t -> what the particle layer does. */
export function scene(t) {
  const panelsIn = smooth(0.08, 0.14, t) * (1 - smooth(0.38, 0.46, t));
  // The herd steps back before a caption rises over it (review round 1: the farm rings sat on the
  // results and privacy captions at full strength). Results: dimmed from 0.66, before rcap at 0.71.
  // Privacy: rings gone by 0.84 and the moving dots dimmed from 0.82 until they settle into the device
  // at 0.97, while dcap rises from 0.85.
  const resultIn = smooth(0.66, 0.71, t) * (1 - smooth(0.84, 0.9, t));
  const crossing = smooth(0.82, 0.86, t) * (1 - smooth(0.93, 0.975, t));
  // While the scattered animals travel into their farms they cross the DEFF card as it slides in
  // (review round 2): dimmed on the way, full strength once they have settled into the rings.
  const transit = smooth(0.44, 0.47, t) * (1 - smooth(0.55, 0.58, t));
  return {
    fold: smooth(0.44, 0.58, t),
    grid: smooth(0.86, 0.97, t),
    halo: 1 - smooth(0.03, 0.1, t),
    dim: ((1 - 0.72 * panelsIn) * (1 - 0.6 * resultIn) * (1 - 0.8 * crossing) * (1 - 0.55 * transit)) ** 2,
    posMix: 0.35 + 0.65 * smooth(0.46, 0.56, t),
    ringAlpha: 0.55 * smooth(0.5, 0.62, t) * (1 - smooth(0.79, 0.84, t)) * (1 - 0.9 * resultIn),
  };
}

/** Which chapter the nav highlights: 0 hero, 1 how, 2 accuracy, 3 results, 4 anywhere. Each switch
 * falls in the gap between one chapter's layers leaving and the next one's arriving (HANDOFF). */
export function chapterAt(t) {
  if (t < 0.08) return 0;
  if (t < 0.44) return 1;
  if (t < (HANDOFF.foldOut[1] + HANDOFF.resIn[0]) / 2) return 2;
  if (t < (HANDOFF.resOut[1] + HANDOFF.privIn[0]) / 2) return 3;
  return 4;
}

/**
 * Write layout values into elements. Discrete to the keys given; never touches layout properties.
 * @param {ReturnType<typeof layoutValues>} vals
 * @param {(key: string) => HTMLElement | null | undefined} get
 */
export function applyValues(vals, get) {
  for (const k of Object.keys(vals)) {
    const e = get(k);
    if (!e) continue;
    const r = vals[k];
    const s = e.style;
    if (r.opacity !== undefined) s.opacity = String(r.opacity);
    if (r.visibility) s.visibility = r.visibility;
    if (r.transform) s.transform = r.transform;
  }
}
