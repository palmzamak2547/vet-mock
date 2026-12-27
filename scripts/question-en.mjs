#!/usr/bin/env node
// ============================================================
// question-en: write the English version of a course's questions
// ============================================================
//   node scripts/question-en.mjs status                      how much of what students can open has English
//   node scripts/question-en.mjs print <course> [from-to]    the questions still without it, as a sheet to write from
//   node scripts/question-en.mjs write <course> <file>...    checks the written sheets and puts them in
//                                                            src/data/question-en/<course>.js
//   node scripts/question-en.mjs auto <course>...|all [--go] the same through a model, which costs money: without --go it
//                                                            only counts. A question whose meaning moved is held
// A sheet names each question and then its fields, each opened by @:
//   #202275
//   @q the stem          @A the first option          @explain the explanation, over as many lines as it needs
//   @P1 left => right    @K keyword | keyword         @D1 a distractor
// A field, or an option, whose Thai side holds no Thai is taken as it is and need not be written.
// A line that is only X in an explanation stands for the heading "❌ Why the others are wrong".
// The checks are scripts/lib/question-en.mjs, the same the unit test runs.
// ============================================================
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { englishFrom, faults, read, sheet, sourceHash, stillThai, thaiFields, withCourse } from './lib/question-en.mjs';
import { READER, WRITER, batches, everySoOften, translate } from './lib/question-en-auto.mjs';

const root = new URL('../', import.meta.url);
const fileOf = (course) => new URL(`src/data/question-en/${course}.js`, root);
const SOURCES = new URL('src/data/question-en/sources.json', root);
const WAITING = new URL('src/data/question-en/waiting.json', root);
const LIST = new URL('src/lib/question-language.js', root);
const HEAD = '// The English of this course\'s questions, by question id. Written with scripts/question-en.mjs, which checks it.\n';

const bankOf = async () => { const m = await import('../src/data/questions.js'); await m.loadQB(); return Array.isArray(m.QB) ? m.QB : Object.values(m.QB).flat(); };
const englishOf = async (course) => (existsSync(fileOf(course)) ? (await import(fileOf(course))).default : {});

/** Puts these versions into the course's file, beside the ones it holds, and names the Thai each was written from. */
async function save(course, entries, byId) {
  const en = { ...await englishOf(course), ...entries };
  const sources = existsSync(SOURCES) ? JSON.parse(readFileSync(SOURCES, 'utf8')) : {}; const mine = { ...sources[course] };
  for (const id of Object.keys(entries)) mine[id] = sourceHash(byId.get(id));
  const ids = Object.keys(en).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  writeFileSync(fileOf(course), `${HEAD}export default {\n${ids.map((id) => `  ${JSON.stringify(id)}: ${JSON.stringify(en[id])},`).join('\n')}\n};\n`);
  const list = readFileSync(LIST, 'utf8'); const named = withCourse(list, course); if (named !== list) writeFileSync(LIST, named);
  sources[course] = Object.fromEntries(ids.filter((id) => mine[id]).map((id) => [id, mine[id]]));
  writeFileSync(SOURCES, `${JSON.stringify(sources, null, 1)}\n`);
  const waiting = JSON.parse(readFileSync(WAITING, 'utf8')); const left = stillThai([...byId.values()], en);
  if (left.length) waiting[course] = left; else delete waiting[course];
  writeFileSync(WAITING, `${JSON.stringify(waiting, null, 1)}\n`);
  return ids.length;
}

/** The course through a model, group by group, each group saved as it passes: a run that stops goes on from there. */
async function auto(course, flags) {
  const flag = (name, otherwise) => flags.find((f) => f.startsWith(`--${name}=`))?.split('=')[1] ?? otherwise;
  const old = await englishOf(course); const own = bank.filter((q) => q.subject === course); const byId = new Map(own.map((q) => [String(q.id), q]));
  const todo = own.filter((q) => isQuestionDeliverable(q) && thaiFields(q).length && faults(q, old[q.id]).length).slice(0, Number(flag('limit', 0)) || undefined);
  const groups = batches(todo);
  console.log(`${course}: ${todo.length} questions without their whole English, ${todo.reduce((n, q) => n + sheet(q).length, 0).toLocaleString('en')} characters, ${groups.length} groups`);
  if (!todo.length) return;
  if (!flags.includes('--go')) { console.log('Nothing was asked and nothing was paid. Add --go to run it, or --limit=8 --go to try eight and see what they cost.'); return; }
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) throw new Error('set DEEPSEEK_API_KEY');
  // The account is the one the live site's own features draw on: the evidence pipeline's floor holds here too.
  const { balance } = await import('./evidence/build.mjs');
  const spent = { calls: 0, in: 0, out: 0 }; const before = await balance(key);
  if (!before.ok) throw new Error(`the provider's balance is ${before.cny ?? 'unknown'} CNY, under the floor left for the live site: top up first`);
  const watch = everySoOften(50, async () => { if (!(await balance(key)).ok) throw new Error('the balance has come down to the floor left for the live site: stopped'); });
  const ask = async (model, system, user, json) => {
    await watch();
    for (let attempt = 0; ; attempt += 1) {
      const res = await fetch('https://api.deepseek.com/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, temperature: 0, max_tokens: 8000, thinking: { type: 'disabled' }, ...(json ? { response_format: { type: 'json_object' } } : {}), messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) });
      if (res.ok) { const data = await res.json(); spent.calls += 1; spent.in += data.usage?.prompt_tokens || 0; spent.out += data.usage?.completion_tokens || 0; return data.choices?.[0]?.message?.content || ''; }
      if (res.status === 402 || attempt === 3) throw new Error(`the provider answered ${res.status}`);
      await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
    }
  };
  const model = {
    write: (user) => ask(flag('writer', 'deepseek-v4-pro'), WRITER, user),
    compare: async (user) => { try { return JSON.parse(await ask(flag('reader', 'deepseek-v4-pro'), READER, user, true)); } catch (e) { if (e instanceof SyntaxError) return null; throw e; } },
  };
  const put = {}; const held = []; let next = 0; let stopped = null;
  await Promise.all(Array.from({ length: Number(flag('at-once', 4)) }, async () => {
    while (next < groups.length && !stopped) {
      const mine = groups[next]; next += 1;
      try { const got = await translate(mine, model); Object.assign(put, got.put); held.push(...got.held); } catch (e) { stopped = e; return; }
      if (Object.keys(put).length) await save(course, put, byId);
      console.log(`  ${Object.keys(put).length} put in, ${held.length} held, of ${todo.length}`);
    }
  }));
  if (held.length) {
    const file = new URL(`work/question-en/${course}.held.txt`, root); mkdirSync(new URL('.', file), { recursive: true });
    writeFileSync(file, `${held.map((h) => `# ${h.id}: ${h.why}\n${sheet(byId.get(h.id))}`).join('\n\n')}\n`);
    console.log(`held for a person: work/question-en/${course}.held.txt`);
  }
  const { thaiSourceLines } = await import('./lib/question-en-sources.mjs');
  const lines = thaiSourceLines(Object.keys(put).map((id) => byId.get(id)));
  if (lines.length) console.log(`${lines.length} lines on where these questions come from have no English yet; the unit tests ask for it in src/data/ui-en.js:\n${lines.map((l) => `  ${l}`).join('\n')}`);
  const after = await balance(key);
  console.log(`${spent.calls} calls, tokens in ${spent.in}, out ${spent.out}; balance ${before.cny} CNY before, ${after.cny} after (the live site draws on it too)`);
  if (stopped) throw stopped;
}

const [cmd, course, ...rest] = process.argv.slice(2);
const bank = await bankOf();
// A question held back from students (its key is being checked again) waits for its English too: nobody can open it.
const { isQuestionDeliverable } = await import('../src/data/question-delivery.generated.js');
if (cmd === 'status') {
  const by = Map.groupBy(bank.filter((q) => isQuestionDeliverable(q) && thaiFields(q).length), (q) => q.subject); let done = 0; let all = 0;
  for (const [id, qs] of [...by].sort((a, b) => b[1].length - a[1].length)) {
    const en = await englishOf(id); const whole = qs.filter((q) => !faults(q, en[q.id]).length).length; const held = bank.filter((q) => q.subject === id && !isQuestionDeliverable(q)).length;
    done += whole; all += qs.length; const written = qs.filter((q) => en[q.id]).length;
    console.log(`${id.padEnd(24)} ${String(whole).padStart(5)} / ${qs.length}${written > whole ? `  (${written - whole} in part)` : ''}${held ? `  ${held} held back` : ''}`);
  }
  console.log(`${'every course'.padEnd(24)} ${String(done).padStart(5)} / ${all}`);
} else if (cmd === 'print') {
  const en = await englishOf(course); const todo = bank.filter((q) => q.subject === course && isQuestionDeliverable(q) && thaiFields(q).length && faults(q, en[q.id]).length);
  const [from, to] = (rest[0] || `1-${todo.length}`).split('-').map(Number);
  console.log(todo.slice(from - 1, to).map(sheet).join('\n'));
} else if (cmd === 'write') {
  const entries = {}; let refused = 0;
  const byId = new Map(bank.filter((q) => q.subject === course).map((q) => [String(q.id), q]));
  for (const path of rest) for (const [id, w] of Object.entries(read(readFileSync(path, 'utf8')))) {
    const q = byId.get(id);
    if (!q) { console.log(`${id}: no such question in ${course}`); refused += 1; continue; }
    const next = englishFrom(q, w); const wrong = faults(q, next);
    if (wrong.length) { console.log(`${id}: ${wrong.join('; ')}`); refused += 1; continue; }
    entries[id] = next;
  }
  const all = await save(course, entries, byId);
  console.log(`${course}: ${Object.keys(entries).length} put in, ${refused} refused, ${all} in all`);
  process.exitCode = refused ? 1 : 0;
} else if (cmd === 'auto') {
  const flags = rest.filter((a) => a.startsWith('--')); let courses = [course, ...rest.filter((a) => !a.startsWith('--'))];
  const known = [...new Set(bank.map((q) => q.subject))]; const open = (id) => bank.filter((q) => q.subject === id && thaiFields(q).length).length;
  if (course === 'all') courses = known.filter(open).sort((a, b) => open(a) - open(b)); // the small ones first: more courses are whole sooner
  const strange = courses.filter((id) => !known.includes(id));
  if (strange.length) throw new Error(`no such course: ${strange.join(', ')} (status lists them)`);
  for (const id of courses) await auto(id, flags);
} else console.log('question-en.mjs status | print <course> [from-to] | write <course> <file>... | auto <course>...|all [--limit=8] [--go]');
