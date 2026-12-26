// The sentence under each quick calculator, as a student pastes it into a report. It read
// "2.91 เท่า (95% CI: 2.91 (1.55 ถึง 5.44), p = < 0.001)": the estimate twice, and two signs in a row before p.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import dict from '../../src/i18n/openepi.js';
import { formatP } from '../../src/lib/stats/format.js';
import { pText } from '../../src/workspace/lib/result-model.js';

const page = fs.readFileSync(new URL('../../src/workspace/screens/tools/OpenEpiTool.jsx', import.meta.url), 'utf8');

test('p brings its own sign', () => {
  assert.equal(pText({ formatP }, 0.0004), 'p < 0.001');
  assert.equal(pText({ formatP }, 0.032), 'p = 0.032');
  for (const [lang, words] of Object.entries(dict)) {
    for (const [key, text] of Object.entries(words)) if (key.startsWith('tools.openepi.interp.')) assert.doesNotMatch(text, /p\s*=\s*\{p\}/, `${lang} ${key}`);
  }
});

test('the interval in a sentence does not repeat the estimate', () => {
  const sentences = [...page.matchAll(/t\('tools\.openepi\.interp\.\w+', \{[\s\S]*?\n\s*\}\)/g)].map((m) => m[0]);
  assert.ok(sentences.length >= 6, `${sentences.length} sentences`);
  for (const s of sentences) assert.doesNotMatch(s, /[cC]i: formatCi\(/, s.slice(0, 60));
});
