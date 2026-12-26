import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';

// The covers of the lectures are pictures of a slide. Twenty-nine of them had been taken off a tablet's screen with what
// stood around the slide: black bars beside it, the viewer's page counter, the battery.
const DIR = new URL('../../public/art/lecture-covers/', import.meta.url);

/** How many columns of the viewer's black stand at each side of a slide that is not itself dark there. */
async function bars(buffer) {
  const { data, info } = await sharp(buffer).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const column = (x) => { let dark = 0; let sum = 0; for (let y = 0; y < h; y += 4) { const v = data[y * w + x]; sum += v; if (v < 48) dark += 1; } const n = Math.ceil(h / 4); return { black: dark / n > 0.92, mean: sum / n }; };
  const side = (at) => { let n = 0; while (n < w / 5 && column(at(n)).black) n += 1; return n > 2 && column(at(n + 12)).mean > 90 ? n : 0; };
  return [side((n) => n), side((n) => w - 1 - n)];
}

test('no lecture cover carries the black bars of the screen it was taken from', async () => {
  const found = [];
  for (const f of fs.readdirSync(DIR)) { const b = await bars(fs.readFileSync(new URL(f, DIR))); if (b.some(Boolean)) found.push(`${f} ${b.join('/')}`); }
  assert.deepEqual(found, []);
});

test('the search for bars sees one, and lets a dark slide be', async () => {
  const slide = (background) => sharp({ create: { width: 600, height: 360, channels: 3, background } }).png().toBuffer();
  const framed = await sharp(await slide('#fff')).extend({ left: 14, right: 0, top: 0, bottom: 0, background: '#000' }).png().toBuffer();
  assert.deepEqual(await bars(framed), [14, 0]);
  assert.deepEqual(await bars(await slide('#000')), [0, 0]);
  assert.deepEqual(await bars(await slide('#fff')), [0, 0]);
});
