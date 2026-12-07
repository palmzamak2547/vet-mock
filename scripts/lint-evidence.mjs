#!/usr/bin/env node
// ============================================================
// lint-evidence.mjs — the filed slides point at real questions (docs/ANSWER-EVIDENCE.md)
// ============================================================
// src/data/evidence/<subject>.generated.js files which page of which library
// document a question's answer rests on. This checks what a machine can: every
// row names a question of that subject, a document of the file, a page, boxes
// inside the page and a hash; and loaders.generated.js lists every file.
//
// A question edited after its slide was matched no longer hashes the same,
// and a question removed or moved leaves its row behind. Both are counted,
// not failed: the card hides such a slide by itself (src/lib/evidence.js),
// and only the matching pipeline, which needs the library's files, can
// rebuild the index. Failing here would block whoever fixed a typo in a
// stem or retired a question.
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { bankFiles, readBank } from './lib/bank-file.mjs';
import { evidenceHash } from '../src/lib/evidence-hash.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIR = path.join(ROOT, 'src/data/evidence');
const KINDS = new Set(['slide', 'handout', 'guideline', 'other', 'summary']);

export async function lintEvidence(dir = DIR, dataDir = path.join(ROOT, 'src/data')) {
  const problems = [];
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.generated.js') && f !== 'loaders.generated.js').sort() : [];
  const loaders = fs.existsSync(path.join(dir, 'loaders.generated.js')) ? fs.readFileSync(path.join(dir, 'loaders.generated.js'), 'utf8') : '';
  const listed = [...loaders.matchAll(/import\('\.\/([^']+)'\)/g)].map((m) => m[1]).sort();
  if (JSON.stringify(listed) !== JSON.stringify(files)) problems.push(`loaders.generated.js lists ${listed.length} files, the folder holds ${files.length}: run node scripts/evidence/build.mjs index`);

  const bank = new Map();   // "subject:id" → question
  if (files.length) {
    for (const file of bankFiles(dataDir)) for (const q of (await readBank(file)).questions) bank.set(`${q.subject}:${q.id}`, q);
  }
  let total = 0; let stale = 0; let gone = 0;
  for (const f of files) {
    const subject = f.replace('.generated.js', '');
    const { EVIDENCE, EXCERPTS } = await import(pathToFileURL(path.join(dir, f)).href);
    const docs = EVIDENCE?.docs;
    if (!Array.isArray(docs) || typeof EVIDENCE.q !== 'object') { problems.push(`${f}: not { docs, q }`); continue; }
    docs.forEach((d, i) => {
      if (!Array.isArray(d) || !/^[0-9a-f]{16}$/.test(d[0]) || typeof d[1] !== 'string' || !d[1] || typeof d[2] !== 'string' || !d[2] || !KINDS.has(d[3])) problems.push(`${f}: document ${i} is malformed`);
    });
    if (EXCERPTS) {
      const { books, titles, clips, quotes, questions, pages = {}, notes = {}, indexed = {}, methods = [] } = EXCERPTS;
      const groups = [clips, pages, quotes, notes, indexed];
      const refs = groups.flatMap((group) => Object.keys(group));
      if (new Set(refs).size !== refs.length) problems.push(`${subject}: ambiguous evidence keys`);
      if (!methods.every((id) => Number.isSafeInteger(id) && (Object.hasOwn(questions, id) || Object.hasOwn(EVIDENCE.q, id)))) problems.push(`${subject}: unknown method citation`);
      for (const [key, [b, page, w, h, boxes, edge]] of Object.entries(pages)) {
        if (!books[b]?.slug || !/^[0-9a-f]{16}$/.test(books[b]?.sha16)
          || ![page, w, h, books[b]?.size].every((n) => Number.isSafeInteger(n) && n > 0)
          || ![0, 1].includes(edge) || !Array.isArray(boxes) || !boxes.length
          || !boxes.every((box) => Array.isArray(box) && box.length === 4 && box.every(Number.isInteger)
            && box[0] >= 0 && box[1] >= 0 && box[2] > 0 && box[3] > 0 && box[0] + box[2] <= 1000 && box[1] + box[3] <= 1000)) problems.push(`${subject}: invalid original page ${key}`);
      }
      for (const [key, note] of Object.entries(notes)) {
        if (!note.title || !note.pages || !note.text) problems.push(`${subject}: incomplete lecture note ${key}`);
      }
      for (const [key, [docId, slug, title, pg, start, length, hash]] of Object.entries(indexed)) {
        if (!/^[a-f0-9-]{36}$/.test(docId) || !slug || !title || !Number.isSafeInteger(pg) || pg < 1
          || !Number.isSafeInteger(start) || start < 0 || !Number.isSafeInteger(length) || length < 1
          || !/^[a-f0-9]{16}$/.test(hash)) problems.push(`${subject}: invalid text pointer ${key}`);
      }
      for (const [key, clip] of Object.entries(clips)) {
        const [b, title, page, bookPage, w, h, offset, length, hash] = clip;
        if (!books[b]?.slug || !titles[title] || !/^[0-9a-f]{16}$/.test(hash)
          || ![page, bookPage, w, h, length, books[b]?.size].every((n) => Number.isSafeInteger(n) && n > 0)
          || !Number.isSafeInteger(offset) || offset < 0 || offset + length > books[b]?.size) problems.push(`${subject}: invalid clip ${key}`);
      }
      for (const [id, item] of Object.entries(quotes)) {
        if (!item.title || !item.text || !item.publisher || !item.url?.startsWith('https://')) problems.push(`${subject}: incomplete external citation ${id}`);
      }
      for (const [id, [hash, ...refs]] of Object.entries(questions)) {
        const q = bank.get(`${subject}:${id}`);
        if (Object.hasOwn(EVIDENCE.q, id)) problems.push(`${subject}:${id}: two competing evidence records`);
        if (!refs.length || new Set(refs).size !== refs.length || !refs.every((key) => groups.some((group) => Object.hasOwn(group, key)))) problems.push(`${subject}:${id}: incomplete excerpts`);
        total++;
        if (!q) gone++;
        else if (hash !== evidenceHash(q)) stale++;
      }
    }
    for (const [id, row] of Object.entries(EVIDENCE.q)) {
      total++;
      const q = bank.get(`${subject}:${id}`);
      if (!q) { gone++; continue; }   // a question removed or moved since: its row is dead weight, not a fault
      const r = Array.isArray(row) ? row : [];
      const [doc, page, w, h, boxes, hash, more] = r;
      if (!/^[0-9a-f]{8}$/.test(String(hash))) problems.push(`${subject}:${id}: hash ${hash}`);
      // A further page the answer rests on is filed after the hash as [document, page, width, height, boxes].
      if (!(r.length === 6 || (r.length === 7 && Array.isArray(more) && more.length))) problems.push(`${subject}:${id}: a row is six fields, or seven ending in a list of further pages`);
      const seen = new Set();
      for (const [n, p] of [[doc, page, w, h, boxes], ...(Array.isArray(more) ? more : [])].entries()) {
        const at = n ? `${subject}:${id} (page ${n + 1})` : `${subject}:${id}`;
        if (n && !(Array.isArray(p) && p.length === 5)) problems.push(`${at}: not [document, page, width, height, boxes]`);
        const [d, pg, pw, ph, b] = Array.isArray(p) ? p : [];
        if (!Number.isInteger(d) || !docs[d]) problems.push(`${at}: document ${d} is not in the file`);
        if (seen.has(`${d}:${pg}`)) problems.push(`${at}: page ${pg} of document ${d} is filed twice`);
        seen.add(`${d}:${pg}`);
        if (!Number.isInteger(pg) || pg < 1) problems.push(`${at}: page ${pg}`);
        if (!(pw > 0 && ph > 0)) problems.push(`${at}: page size ${pw}x${ph}`);
        const inside = Array.isArray(b) && b.every((x) => Array.isArray(x) && x.length === 4
          && x.every((v) => Number.isInteger(v) && v >= 0 && v <= 1000) && x[0] + x[2] <= 1003 && x[1] + x[3] <= 1003 && x[2] > 0 && x[3] > 0);
        if (!inside) problems.push(`${at}: a highlight box lies outside the page`);
      }
      if (hash !== evidenceHash(q)) stale++;
    }
  }
  return { problems, files: files.length, total, stale, gone };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { problems, files, total, stale, gone } = await lintEvidence();
  for (const p of problems.slice(0, 40)) console.error(`✗ ${p}`);
  if (problems.length > 40) console.error(`… and ${problems.length - 40} more`);
  console.log(`${problems.length ? '✗' : '✓'} answer evidence: ${total} slides in ${files} subjects`
    + (stale ? `; ${stale} wait to be matched again (their question changed; the card hides them)` : '')
    + (gone ? `; ${gone} name a question the bank no longer holds (dropped at the next index run)` : ''));
  if (problems.length) process.exit(1);
}
