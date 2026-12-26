// Where a button or a link leads is drawn by one icon, <Way /> (src/components/NavIcon.jsx). A typed arrow (→ ← ↗ ›)
// took its shape, weight and height from whichever font a phone had for it, stood off the line of the Thai words
// beside it, and was part of the button's name in the English dictionary and to a screen reader.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const ROOT = new URL('../../', import.meta.url);
const jsx = (dir) => readdirSync(new URL(dir, ROOT), { withFileTypes: true }).flatMap((e) => {
  const rel = `${dir}/${e.name}`;
  return e.isDirectory() ? jsx(rel) : /\.jsx$/.test(e.name) ? [rel] : [];
});

// The keys of a keyboard are named by what is printed on them.
const KEYS = /<kbd>[←→]<\/kbd>|keys: \['[JK]', '[←→]'\]|title="[^"]* \([←→]\)"|← →, \/, Esc/g;
// A run of text that opens or closes with an arrow is a label; an arrow between two words is a sentence's own.
const LABEL = /(?:^\s*|>\s*|['"`])[←→↗›‹](?=[\s<'"`{]|$)|[←→↗›‹](?:\s*<|['"`]|\s*$)/;

export function typedArrows(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, (m) => '\n'.repeat(m.split('\n').length - 1)).replace(/(^|[^:'"`])\/\/[^\n]*/gm, '$1');
  return code.split('\n').flatMap((line, i) => (LABEL.test(line.replace(KEYS, '').replace(/\/-->\/g, '→'/, '')) ? [`${i + 1}: ${line.trim().slice(0, 90)}`] : []));
}

test('no button or link types its arrow', () => {
  const found = jsx('src').flatMap((file) => typedArrows(readFileSync(new URL(file, ROOT), 'utf8')).map((at) => `${file}:${at}`));
  assert.deepEqual(found, [], 'use <Way />, <Way to="back" /> or <Way to="external" /> from src/components/NavIcon.jsx');
});

test('the reader knows a label from a sentence, a key and a comment', () => {
  for (const label of ['<button>ข้อถัดไป →</button>', '<button>← หน้าแรก</button>', '<span aria-hidden="true">›</span>', "{done ? 'ดูผลลัพธ์ →' : 'ข้อถัดไป →'}", '        ← สารบัญ VetWiki', '<a href="/x">เปิด ↗</a>', '{count} ข้อ →']) {
    assert.equal(typedArrows(label).length, 1, label);
  }
  for (const fine of ['<kbd>←</kbd><kbd>→</kbd> เลื่อนใบ', '<p>แยกตามวิชา → หัวข้อ</p>', '// home → exam', '{/* back → */}', '`${a} → ${b}`']) {
    assert.deepEqual(typedArrows(fine), [], fine);
  }
});
