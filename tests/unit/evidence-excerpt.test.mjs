import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { loadExcerpt, forgetExcerptLinks } from '../../src/lib/evidence-excerpt.js';
import { evidenceFor, prefetchEvidence, resetEvidence } from '../../src/lib/evidence.js';
import { EXCERPTS } from '../../src/data/evidence/epidemiology.excerpts.js';
import { bankFiles, readBank } from '../../scripts/lib/bank-file.mjs';

test('reviewed Epidemiology forecast citations resolve against their individual stems and keys', async () => {
  resetEvidence();
  await prefetchEvidence('epidemiology');
  const { questions } = await readBank('src/data/questions-y5-epidem-final-predict.js');
  for (const q of questions) {
    const rec = evidenceFor(q);
    assert.ok(rec?.clip || rec?.boxes?.length || rec?.quote, `missing evidence for ${q.id}`);
    assert.equal(evidenceFor({ ...q, q: 'different stem', say: undefined }), null);
  }
});

test('each reviewed archive question resolves and any changed matching key loses its citation', async () => {
  resetEvidence();
  await prefetchEvidence('epidemiology');
  const bank = new Map();
  for (const file of bankFiles('src/data').filter((name) => name.includes('epid'))) {
    for (const q of (await readBank(file)).questions) bank.set(q.id, q);
  }
  const resolved = [...bank.values()].filter((q) => evidenceFor(q));
  // 482 since the Dec 2026 answer-key fixes: a corrected key drops the citation reviewed for the old one.
  assert.ok(resolved.length >= 482, `only ${resolved.length} active Epidemiology questions still have reviewed evidence`);
  for (const id of Object.keys(EXCERPTS.questions)) {
    const q = bank.get(Number(id));
    assert.ok(q && evidenceFor(q), id);
    if (q.type === 'match') {
      assert.equal(evidenceFor({ ...q, pairs: q.pairs.map((pair) => ({ ...pair, right: 'changed' })) }), null);
      assert.equal(evidenceFor({ ...q, pairs: q.pairs.map((pair) => ({ ...pair, left: 'changed' })) }), null);
      assert.equal(evidenceFor({ ...q, pairs: [null] }), null);
    }
  }
});

test('only the verified image range of the approved edition is returned', async () => {
  forgetExcerptLinks();
  const bytes = Buffer.from([255, 216, 255, 217]);
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  const clip = { book: { slug: 'test-book', size: 100 }, offset: 20, length: 4, hash };
  let mints = 0;
  let status = 206;
  const fetchImpl = async (url, init) => {
    if (url.startsWith('/api/library-file')) {
      mints++;
      return Response.json({ url: '/api/library-blob?fixture', mime: 'application/pdf', byteSize: 100, expiresIn: 3600 });
    }
    assert.equal(init.headers.Range, 'bytes=20-23');
    return new Response(bytes, { status });
  };
  assert.deepEqual(Buffer.from(await (await loadExcerpt(clip, undefined, fetchImpl)).arrayBuffer()), bytes);
  await assert.rejects(loadExcerpt({ ...clip, hash: '1111111111111111' }, undefined, fetchImpl), /edition/);
  status = 200;
  await assert.rejects(loadExcerpt(clip, undefined, fetchImpl), /range/);
  assert.equal(mints, 1);
  forgetExcerptLinks();
  await assert.rejects(loadExcerpt({ ...clip, book: { ...clip.book, size: 99 } }, undefined, fetchImpl), /edition/);
});

test('a course text pointer only exposes the reviewed range of the same edition', async () => {
  const { verifiedText } = await import('../../src/lib/evidence-text.js');
  const snippet = 'ตัวอย่าง';
  const ref = { start: 2, length: snippet.length, hash: createHash('sha256').update(snippet).digest('hex').slice(0, 16) };
  const controller = new AbortController();
  assert.equal(await verifiedText('  ' + snippet + ' text', ref, controller.signal), snippet);
  assert.equal(await verifiedText('  different edition', ref, controller.signal), null);
  controller.abort();
  assert.equal(await verifiedText('  ' + snippet, ref, controller.signal), null);
});
