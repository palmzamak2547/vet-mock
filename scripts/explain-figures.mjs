// Draws the figures that stand under an explanation: a table of findings on a dog, a score as a scale, a reflex as
// three traces; and the drawings of questions (scripts/lib/question-drawings.mjs). The dogs are drawn from the Atlas
// skeleton (scripts/atlas-figure.mjs); nothing here shows a patient.
//
//   node scripts/explain-figures.mjs           every figure
//   node scripts/explain-figures.mjs q890      one figure
//
// A figure is laid out 360 px wide, the width it has on a phone, and saved three times as sharp. Its words are the
// terms students write on the ward (UMN, LMN, Grave), so one picture serves Thai and English. After a change:
// npm run regen:media
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { ATLAS_CATALOG } from '../src/data/atlas-catalog.js';
import { openStudio } from './atlas-figure.mjs';
import { DRAWINGS } from './lib/question-drawings.mjs';

const UMN = '#2f6690', LMN = '#b04a34', BONE = '#d9cfba';
const font = (weight) => `@font-face{font-family:Sarabun;font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`public/fonts/sarabun-${weight}.woff2`).toString('base64')})}`;
const STYLE = `${[400, 600, 700].map(font).join('')}
*{box-sizing:border-box;margin:0}body{width:360px;font:600 15px/1.35 Sarabun;color:#2b2118;background:#fdf8ef}
main{padding:14px 12px}b{font-weight:700}svg{display:block}`;

const LIMBS = {
  front: ['scapula', 'humerus', 'antebrachium', 'carpus', 'forepaw'],
  hind: ['femur', 'crus', 'calx', 'hindpaw'],
};

/** Four dogs, one for each stretch of the spinal cord, with the legs in the colour of what they show. */
async function localization() {
  const dog = ATLAS_CATALOG.find((item) => item.id === 'canine-musculoskeletal-stark');
  const bones = dog.parts.filter((part) => !part.id.startsWith('path-')).map((part) => part.id);
  const studio = await openStudio();
  const tone = { UMN, LMN, Normal: BONE };
  const cells = [];
  try {
    for (const [segment, front, hind] of [['C1-C5', 'UMN', 'UMN'], ['C6-T2', 'LMN', 'UMN'], ['T3-L3', 'Normal', 'UMN'], ['L4-S3', 'Normal', 'LMN']]) {
      const paint = Object.fromEntries(bones.map((id) => [id, BONE]));
      for (const [limb, state] of [['front', front], ['hind', hind]]) for (const part of LIMBS[limb]) for (const side of ['left', 'right']) paint[`${side}-${part}`] = tone[state];
      const drawn = await studio.draw(dog, { parts: bones, from: [-0.12, 0.06, 1], width: 900, height: 660, paint });
      const picture = await sharp(drawn).trim({ background: '#00000000', threshold: 20 }).webp({ quality: 90 }).toBuffer();
      const line = (name, state) => `<p><span>${name}</span><b style="color:${state === 'Normal' ? '#2b2118' : tone[state]}">${state}</b></p>`;
      cells.push(`<section><img src="data:image/webp;base64,${picture.toString('base64')}"><h2>${segment}</h2>${line('Front', front)}${line('Hind', hind)}</section>`);
    }
  } finally { await studio.close(); }
  return `<style>main{display:grid;grid-template-columns:1fr 1fr;gap:10px}section{background:#fff;border-radius:12px;padding:10px 10px 8px}
img{display:block;width:100%}h2{font:700 20px/1.3 Sarabun;margin-top:6px}p{display:flex;justify-content:space-between;font-size:16px}</style>${cells.join('')}`;
}

/** Three things are scored 1 to 6; the sum is read on a scale of 3 to 18. */
function comaScale() {
  const row = (name) => `<div class="r"><span>${name}</span><i>${[1, 2, 3, 4, 5, 6].map((n) => `<em>${n}</em>`).join('')}</i></div>`;
  const band = (from, to, name, colour) => `<div class="b" style="flex:${to - from + 1};--c:${colour}"><i>${Array.from({ length: to - from + 1 }, (_, i) => `<em>${from + i}</em>`).join('')}</i><b>${name}</b><span>${from}-${to}</span></div>`;
  return `<style>.r{background:#fff;border-radius:12px;padding:8px 10px 10px;margin-bottom:8px}.r span{font-size:16px}
.r i,.b i{display:flex;gap:3px;font-style:normal}.r i{margin-top:5px}.r em{flex:1;font-style:normal;text-align:center;border-radius:6px;background:#efe6d4;padding:2px 0}
.s{text-align:center;font-size:16px;padding:4px 0 8px}.bar{display:flex;gap:6px}.b em{flex:1;height:30px;border-radius:4px;background:var(--c);font-size:0}
.b b,.b span{display:block;text-align:center}.b b{font-size:17px;margin-top:5px}.b span{font-size:16px}</style>
${['Motor activity', 'Brainstem reflexes', 'Level of consciousness'].map(row).join('')}
<p class="s">Sum of the three = 3-18</p><div class="bar">${band(3, 8, 'Grave', LMN)}${band(9, 14, 'Guarded', '#c9973f')}${band(15, 18, 'Good', '#4a6b4a')}</div>`;
}

/** Pressure up, heart down, breaths uneven. The traces show the direction only and carry no numbers. */
function cushing() {
  const beat = (x) => `L${x} 40 l3 -4 3 4 3 0 3 6 4 -36 5 40 3 -10 6 0 5 -6 5 6`;
  const heart = `M0 40 ${[4, 48, 98, 158, 228].map(beat).join(' ')} L300 40`;
  const breaths = [[18, 26, 30], [50, 20, 14], [78, 30, 38], [150, 16, 12], [172, 34, 42], [214, 22, 20]];
  const breath = `M0 50 ${breaths.map(([x, w, h]) => `L${x} 50 C${x + w * 0.35} 50 ${x + w * 0.35} ${50 - h} ${x + w / 2} ${50 - h} S${x + w * 0.65} 50 ${x + w} 50`).join(' ')} L300 50`;
  let pressure = 'M0 52';
  for (let i = 0; i < 10; i += 1) { const x = i * 30, base = 52 - i * 2.6, tall = 14 + i * 1.6; pressure += ` L${x + 4} ${base} C${x + 9} ${base - tall} ${x + 11} ${base - tall} ${x + 14} ${base - tall * 0.55} S${x + 22} ${base - 3} ${x + 30} ${base - 2.6}`; }
  const row = (name, sign, d, colour) => `<section><p><b>${name}</b><span>${sign}</span></p><svg viewBox="0 0 300 58" width="316" height="61" fill="none" stroke="${colour}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg></section>`;
  return `<style>section{background:#fff;border-radius:12px;padding:8px 10px 6px;margin-bottom:8px;overflow:hidden}section:last-child{margin-bottom:0}section p{display:flex;justify-content:space-between;font-size:17px}</style>
${row('Hypertension', 'BP up', pressure, LMN)}${row('Bradycardia', 'HR down', heart, UMN)}${row('Irregular breathing', 'RR uneven', breath, '#4a6b4a')}`;
}

const FIGURES = { q821: comaScale, q822: cushing, q890: localization, ...DRAWINGS };

const asked = process.argv.slice(2);
for (const name of asked) if (!FIGURES[name]) throw new Error(`No figure "${name}". Figures: ${Object.keys(FIGURES).join(', ')}`);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 400 }, deviceScaleFactor: 3 });
  for (const name of asked.length ? asked : Object.keys(FIGURES)) {
    await page.setContent(`<style>${STYLE}</style><main>${await FIGURES[name]()}</main>`);
    await page.evaluate(() => document.fonts.ready);
    const out = `public/figures/questions/${name}.webp`;
    const bytes = await sharp(await page.locator('main').screenshot()).webp({ quality: 86, effort: 6 }).toBuffer();
    writeFileSync(out, bytes);
    console.log(`${out} ${(bytes.length / 1024).toFixed(1)} KB`);
  }
} finally { await browser.close(); }
