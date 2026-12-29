// A small photograph brought near is a blur, though its edges are in the file: the camera, the slide and the enlarging
// each spread every point over its neighbours. This takes that spreading back out (Richardson 1972, Lucy 1974) on the
// picture's own points. It is arithmetic on what the file holds: nothing is guessed, no cell appears that was not there,
// and no edge goes past the brightest and darkest point beside it by more than HOLD, so none gets a halo.
//
// SPREAD and ROUNDS are measured, not chosen by eye (tests/unit/crisp.test.mjs): 22 large pictures of the library were
// made small and brought back. Plain enlarging keeps 72% of their edges, this 90%, and it stood nearer to the original
// in all 22. A wider spread or more rounds look sharper still and are further from the truth: past 100% the edges are ours.
const HOLD = 8, SPREAD = 0.55, ROUNDS = 3, FLAT = 8;

const lanczos = (x) => { const a = Math.abs(x); if (a < 1e-6) return 1; if (a >= 3) return 0; const p = Math.PI * a; return (3 * Math.sin(p) * Math.sin(p / 3)) / (p * p); };

/** `from` points stretched to `to`: which six stand nearest each new one, and how much each says. */
function stretch(from, to) {
  const at = new Int32Array(to * 6), say = new Float32Array(to * 6);
  for (let i = 0; i < to; i += 1) {
    const x = ((i + 0.5) * from) / to - 0.5, first = Math.floor(x) - 2;
    let sum = 0;
    for (let k = 0; k < 6; k += 1) { const w = lanczos(x - first - k); say[i * 6 + k] = w; sum += w; at[i * 6 + k] = Math.min(from - 1, Math.max(0, first + k)); }
    for (let k = 0; k < 6; k += 1) say[i * 6 + k] /= sum;
  }
  return { at, say };
}

function enlarge(plane, w, h, W, H) {
  const across = stretch(w, W), down = stretch(h, H), half = new Float32Array(W * h), out = new Float32Array(W * H);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < W; x += 1) { let v = 0; for (let k = x * 6, e = k + 6; k < e; k += 1) v += plane[y * w + across.at[k]] * across.say[k]; half[y * W + x] = v; }
  for (let y = 0; y < H; y += 1) for (let k = y * 6, e = k + 6; k < e; k += 1) { const s = down.say[k], row = down.at[k] * W, to = y * W; for (let x = 0; x < W; x += 1) out[to + x] += half[row + x] * s; }
  return out;
}

/** Each point spread over its neighbours by `reach` points, as a blur does. */
function spread(plane, W, H, reach, scratch, out) {
  const r = Math.ceil(reach * 2.6), say = new Float32Array(r + 1);
  let sum = 0;
  for (let i = 0; i <= r; i += 1) { say[i] = Math.exp(-(i * i) / (2 * reach * reach)); sum += i ? 2 * say[i] : say[i]; }
  for (let i = 0; i <= r; i += 1) say[i] /= sum;
  for (let y = 0; y < H; y += 1) {
    const row = y * W;
    for (let x = 0; x < W; x += 1) {
      let v = plane[row + x] * say[0];
      for (let i = 1; i <= r; i += 1) v += (plane[row + (x < i ? 0 : x - i)] + plane[row + (x + i < W ? x + i : W - 1)]) * say[i];
      scratch[row + x] = v;
    }
  }
  for (let y = 0; y < H; y += 1) {
    const to = y * W;
    for (let x = 0; x < W; x += 1) out[to + x] = scratch[to + x] * say[0];
    for (let i = 1; i <= r; i += 1) {
      const up = Math.max(0, y - i) * W, low = Math.min(H - 1, y + i) * W, s = say[i];
      for (let x = 0; x < W; x += 1) out[to + x] += (scratch[up + x] + scratch[low + x]) * s;
    }
  }
  return out;
}

/** The darkest and the brightest of the points around each, `r` to every side. */
function around(plane, W, H, r) {
  const pass = (from, better) => {
    const mid = new Float32Array(W * H), out = new Float32Array(W * H);
    for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { let v = from[y * W + x]; for (let i = Math.max(0, x - r); i <= Math.min(W - 1, x + r); i += 1) v = better(v, from[y * W + i]); mid[y * W + x] = v; }
    for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { let v = mid[y * W + x]; for (let i = Math.max(0, y - r); i <= Math.min(H - 1, y + r); i += 1) v = better(v, mid[i * W + x]); out[y * W + x] = v; }
    return out;
  };
  return [pass(plane, Math.min), pass(plane, Math.max)];
}

/** Has the picture colours? A radiograph or an ultrasound has none, and stays as the file has it: there a line of light
 *  along an edge, which every sharpening risks, is read as a finding. */
export function coloured(data) {
  let sum = 0, seen = 0;
  for (let p = 0; p < data.length; p += 4 * 37) { sum += Math.max(data[p], data[p + 1], data[p + 2]) - Math.min(data[p], data[p + 1], data[p + 2]); seen += 1; }
  return sum / seen > 4;
}

/** `data`: the picture's points as a canvas gives them (RGBA). Answers the same, `scale` times as many to each side. */
export function crisp({ data, width: w, height: h }, scale = 2) {
  const W = Math.round(w * scale), H = Math.round(h * scale), n = w * h;
  const seen = new Float32Array(n), blue = new Float32Array(n), red = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i += 1, p += 4) {
    const r = data[p], g = data[p + 1], b = data[p + 2], y = Math.max(1, 0.299 * r + 0.587 * g + 0.114 * b);
    seen[i] = y; blue[i] = b - y; red[i] = r - y;
  }
  // The sums are done on the points the file has, and only then are there more of them: a quarter of the work.
  const [low, high] = around(seen, w, h, 1), now = Float32Array.from(seen);
  const scratch = new Float32Array(n), ratio = new Float32Array(n), change = new Float32Array(n);
  for (let round = 0; round < ROUNDS; round += 1) {
    spread(now, w, h, SPREAD, scratch, ratio);
    for (let i = 0; i < n; i += 1) ratio[i] = seen[i] / Math.max(1, ratio[i]);
    spread(ratio, w, h, SPREAD, scratch, change);
    for (let i = 0; i < n; i += 1) now[i] = Math.min(high[i] + HOLD, Math.max(low[i] - HOLD, now[i] * change[i]));
  }
  // On a flat ground there is nothing to bring out but the squares a small file was packed in: it stays as it is.
  for (let i = 0; i < n; i += 1) {
    const share = Math.min(1, Math.max(0, (high[i] - low[i] - FLAT) / FLAT));
    now[i] = seen[i] + (now[i] - seen[i]) * share;
  }
  const light = enlarge(now, w, h, W, H);
  for (let y = 0; y < H; y += 1) {
    const row = Math.min(h - 1, Math.floor(y / scale)) * w;
    for (let x = 0; x < W; x += 1) {
      const from = row + Math.min(w - 1, Math.floor(x / scale)), i = y * W + x;
      light[i] = Math.min(high[from] + HOLD, Math.max(low[from] - HOLD, light[i]));
    }
  }
  const cb = enlarge(blue, w, h, W, H), cr = enlarge(red, w, h, W, H), out = new Uint8ClampedArray(W * H * 4);
  for (let i = 0, p = 0; i < light.length; i += 1, p += 4) {
    const y = light[i], r = y + cr[i], b = y + cb[i];
    out[p] = r; out[p + 1] = (y - 0.299 * r - 0.114 * b) / 0.587; out[p + 2] = b; out[p + 3] = 255;
  }
  return { data: out, width: W, height: H };
}
