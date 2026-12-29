// Every character the site ships must be one a phone can draw. Until 5.386.0 the clips' cards carried letters of
// their decks' own fonts: an empty box before a heading, "ปัญหาทัŌงหมดทีŉอาจพบ", "ÿุกรมาถึงก่อนฆ่า".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGlyphs } from '../../scripts/lib/slide-glyphs.mjs';
import { saysWhat, tidyHeading, tidyText } from '../../scripts/video-registry.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PLACES = ['src', 'public', 'wiki', 'api', 'vca/src', 'vca/public', 'ai/src', 'ai/public', 'research/src', 'research/public'];
// Private-use characters, control characters of the second table, and a Latin letter glued to a Thai one where a
// deck's font swapped them.
const UNREADABLE = /[\uE000-\uF8FF\u0080-\u009F]|[\u0E01-\u0E5B][ĀÿüýŌŉ]|[ĀÿüýŌŉ][\u0E01-\u0E5B]/;

function* texts(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const file = path.join(dir, e.name);
    if (e.isDirectory()) yield* texts(file);
    else if (/\.(?:jsx?|mjs|json|md|html|txt)$/.test(e.name)) yield file;
  }
}

test('nothing the four sites ship holds a character no font can draw', () => {
  const found = [];
  let read = 0;
  for (const place of PLACES) {
    const dir = path.join(ROOT, place);
    if (!fs.existsSync(dir)) continue;
    for (const file of texts(dir)) {
      read++;
      const text = fs.readFileSync(file, 'utf8');
      const at = text.search(UNREADABLE);
      if (at >= 0) found.push(`${path.relative(ROOT, file)}: ${JSON.stringify(text.slice(Math.max(0, at - 20), at + 20))}`);
    }
  }
  assert.ok(read > 1000, `read ${read} files`);
  assert.deepEqual(found, []);
});

test("a deck's own font is read back into words", () => {
  assert.equal(readGlyphs('ÿุกรมาถึงก\uF70Aอนฆ\uF70Aา ≥2 h & ต\uF70Bองไม\uF70AอดอาĀาร'), 'สุกรมาถึงก่อนฆ่า ≥2 h & ต้องไม่อดอาหาร');
  assert.equal(readGlyphs('เก็บในĀ\uF70Bองแช\uF70Aเย็นคüบคุมใĀ\uF70BอุณĀภูมิýูนย\uF70Eกลาง'), 'เก็บในห้องแช่เย็นควบคุมให้อุณหภูมิศูนย์กลาง');
  assert.equal(readGlyphs('ปัญหาทัŌงหมดทีŉอาจพบได้ในการเลีŌยงปลา'), 'ปัญหาทั้งหมดที่อาจพบได้ในการเลี้ยงปลา');
  assert.equal(readGlyphs('PGF2\uF061: Cloprostenol'), 'PGF2α: Cloprostenol');
  assert.equal(readGlyphs('35 – 37 \uF0B0C'), '35 – 37 °C');
  assert.equal(readGlyphs('good for freezing \uF0E070%'), 'good for freezing → 70%');
  assert.equal(readGlyphs('Antibiotic 3-4 weeks\uF034cultures'), 'Antibiotic 3-4 weeks, cultures');
  assert.equal(readGlyphs('แหล่งก ำเนิดจากน ้ำ'), 'แหล่งกำเนิดจากน้ำ');
  // Words of other languages keep their letters.
  assert.equal(readGlyphs('Tänzer, naïve, Müller กับ über'), 'Tänzer, naïve, Müller กับ über');
  assert.equal(tidyHeading('\uF06EAspergillosis'), 'Aspergillosis');
  assert.equal(tidyHeading('\uF0A1Step 1 Prepare for field work'), 'Step 1 Prepare for field work');
  assert.equal(tidyText('\uF0A8Every 4-6 h'), 'Every 4-6 h');
});

test("a slide's sentence is no chapter title", () => {
  assert.equal(tidyHeading('\uF0A7a trait-associated region from a genome-wide association study (GWAS) is analysed'), null);
  assert.equal(tidyHeading('Early assessment is critical – evaluate location, depth, contamination, and tissue viability'), null);
  assert.equal(tidyHeading('Complications after foaling'), 'Complications after foaling');
});

test('a row of the numbers panel says what its number is of', async () => {
  for (const bare of ['95%', '= 70%', '14 g', '0.25 mg/kg q48h IV', '10 mg/kg q24h PO', '(0-40 Days)', '4 – 5 months', 'แค่ 35%', '> 3.0 %', '= 800g protein']) assert.equal(saysWhat(bare), false, bare);
  for (const whole of ['Fenbendazole 5 mg/kg PO', 'ICF 66%', '4 kg hay', 'อัตราการตาย น้อยกว่า 1%', 'BW 400 kg = 6 kg hay', '48-72 h storage', 'CO2 ≥82% stunning', '14 of 27 (51.9%) PCV2d', 'Temp (45-50 °C) and']) assert.equal(saysWhat(whole), true, whole);
  const { VIDEO_CARD_LOADERS } = await import('../../src/data/video-cards.generated.js');
  const bare = [];
  for (const [id, load] of Object.entries(VIDEO_CARD_LOADERS)) for (const x of (await load()).default.index) if (x.number && !saysWhat(x.number)) bare.push(`${id}: ${x.number}`);
  assert.deepEqual(bare, []);
});
