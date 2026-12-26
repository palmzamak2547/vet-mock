#!/usr/bin/env node
// ============================================================
// question-en: write the English version of a course's questions
// ============================================================
//   node scripts/question-en.mjs status                      how much of each course has English
//   node scripts/question-en.mjs print <course> [from-to]    the questions still without it, as a sheet to write from
//   node scripts/question-en.mjs write <course> <file>...    checks the written sheets and puts them in
//                                                            src/data/question-en/<course>.js
// A sheet names each question and then its fields, each opened by @:
//   #202275
//   @q the stem          @A the first option          @explain the explanation, over as many lines as it needs
//   @P1 left => right    @K keyword | keyword         @D1 a distractor
// A field, or an option, whose Thai side holds no Thai is taken as it is and need not be written.
// A line that is only X in an explanation stands for the heading "❌ Why the others are wrong".
// The checks are scripts/lib/question-en.mjs, the same the unit test runs.
// ============================================================
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { faults, sourceHash, thaiFields, THAI } from './lib/question-en.mjs';

const root = new URL('../', import.meta.url);
const fileOf = (course) => new URL(`src/data/question-en/${course}.js`, root);
const SOURCES = new URL('src/data/question-en/sources.json', root);
const HEAD = '// The English of this course\'s questions, by question id. Written with scripts/question-en.mjs, which checks it.\n';
const LETTERS = 'ABCDEFGHIJ';

const bankOf = async () => { const m = await import('../src/data/questions.js'); await m.loadQB(); return Array.isArray(m.QB) ? m.QB : Object.values(m.QB).flat(); };
const englishOf = async (course) => (existsSync(fileOf(course)) ? (await import(fileOf(course))).default : {});

function sheet(q) {
  const lines = [`#${q.id} ${q.type}${q.type === 'tf' ? ` ${q.answer}` : Number.isInteger(q.answer) ? ` key ${LETTERS[q.answer]}` : ''}`];
  lines.push(`@q ${q.q}`);
  // Options that hold no Thai are taken as they are: one line names them, for the sense of the question only.
  const kept = q.options?.map((o, i) => (THAI.test(o) ? null : `${LETTERS[i]} ${o}`)).filter(Boolean) || [];
  if (kept.length) lines.push(`(as they are: ${kept.join(' | ')})`);
  q.options?.forEach((o, i) => { if (THAI.test(o)) lines.push(`@${LETTERS[i]} ${o}`); });
  q.pairs?.forEach((p, i) => lines.push(`@P${i + 1} ${p.left} => ${p.right}`));
  q.distractors?.forEach((d, i) => lines.push(`@D${i + 1} ${d}`));
  if (q.keywords) lines.push(`@K ${q.keywords.join(' | ')}`);
  for (const f of ['passage_title', 'passage', 'imageAlt', 'model_answer', 'explain']) if (THAI.test(q[f] || '')) lines.push(`@${f} ${q[f]}`);
  if (THAI.test(q.flag?.note || '')) lines.push(`@flag ${q.flag.note}`);
  return lines.join('\n').replaceAll('❌ ทำไมข้ออื่นผิด', 'X');
}

/** A written sheet as { id: { field: text } }, options and pairs still by their letter or number. */
function read(text) {
  const out = {}; let q = null; let key = null;
  for (const line of text.split('\n')) {
    const id = line.match(/^#(\S+)/); const field = line.match(/^@(\w+) ?(.*)$/);
    if (id) { q = out[id[1]] = {}; key = null; } else if (field && q) { key = field[1]; q[key] = field[2]; } else if (key) q[key] += `\n${line === 'X' ? '❌ Why the others are wrong' : line}`;
  }
  for (const w of Object.values(out)) for (const k of Object.keys(w)) w[k] = w[k].trim();
  return out;
}

function englishFrom(q, w) {
  const en = {}; const kept = (written, own) => written ?? (THAI.test(own) ? '' : own);
  for (const f of thaiFields(q)) {
    if (f === 'options') en.options = q.options.map((o, i) => kept(w[LETTERS[i]], String(o)));
    else if (f === 'pairs') en.pairs = q.pairs.map((p, i) => { const [l, r] = (w[`P${i + 1}`] || '=>').split('=>').map((s) => s.trim()); return [kept(l || undefined, p.left), kept(r || undefined, p.right)]; });
    else if (f === 'distractors') en.distractors = q.distractors.map((d, i) => kept(w[`D${i + 1}`], d));
    else if (f === 'keywords') en.keywords = (w.K || '').split('|').map((s) => s.trim());
    else if (f === 'flag') { if (w.flag) en.flag = { ...q.flag, note: w.flag }; } else if (w[f]) en[f] = w[f];
  }
  return en;
}

const [cmd, course, ...rest] = process.argv.slice(2);
const bank = await bankOf();
if (cmd === 'status') {
  const by = Map.groupBy(bank.filter((q) => thaiFields(q).length), (q) => q.subject);
  for (const [id, qs] of [...by].sort((a, b) => b[1].length - a[1].length)) {
    const en = await englishOf(id); const whole = qs.filter((q) => !faults(q, en[q.id]).length).length;
    console.log(`${id.padEnd(24)} ${String(whole).padStart(5)} / ${qs.length}${Object.keys(en).length > whole ? `  (${Object.keys(en).length - whole} in part)` : ''}`);
  }
} else if (cmd === 'print') {
  const en = await englishOf(course); const todo = bank.filter((q) => q.subject === course && thaiFields(q).length && faults(q, en[q.id]).length);
  const [from, to] = (rest[0] || `1-${todo.length}`).split('-').map(Number);
  console.log(todo.slice(from - 1, to).map(sheet).join('\n'));
} else if (cmd === 'write') {
  const en = { ...await englishOf(course) }; const byId = new Map(bank.filter((q) => q.subject === course).map((q) => [String(q.id), q]));
  const sources = existsSync(SOURCES) ? JSON.parse(readFileSync(SOURCES, 'utf8')) : {}; const mine = { ...sources[course] };
  let put = 0; let refused = 0;
  for (const path of rest) for (const [id, w] of Object.entries(read(readFileSync(path, 'utf8')))) {
    const q = byId.get(id);
    if (!q) { console.log(`${id}: no such question in ${course}`); refused += 1; continue; }
    const next = englishFrom(q, w); const wrong = faults(q, next);
    if (wrong.length) { console.log(`${id}: ${wrong.join('; ')}`); refused += 1; continue; }
    en[id] = next; mine[id] = sourceHash(q); put += 1;
  }
  const ids = Object.keys(en).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  writeFileSync(fileOf(course), `${HEAD}export default {\n${ids.map((id) => `  ${JSON.stringify(id)}: ${JSON.stringify(en[id])},`).join('\n')}\n};\n`);
  sources[course] = Object.fromEntries(ids.filter((id) => mine[id]).map((id) => [id, mine[id]]));
  writeFileSync(SOURCES, `${JSON.stringify(sources, null, 1)}\n`);
  console.log(`${course}: ${put} put in, ${refused} refused, ${ids.length} in all`);
  process.exitCode = refused ? 1 : 0;
} else console.log('question-en.mjs status | print <course> [from-to] | write <course> <file>...');
