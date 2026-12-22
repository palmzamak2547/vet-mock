import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchDocs } from '../../src/lib/search.js';
import { exportRows, toAnki, toQuizlet, toCsv } from '../../src/lib/connect.js';
import { PAGES, parseRoute } from '../../src/router.js';

test('library searches match the displayed Buddhist year as well as the title and years inside a span', () => {
  const item = { title: 'VCA exams - 2024', years: { from: 2567, to: 2567 } };
  const span = { title: 'รวม', years: { from: 2566, to: 2568 } };
  const docs = [item, span, { title: 'คู่มือ' }];
  assert.deepEqual(searchDocs(docs, '2567'), [item, span]);
  assert.deepEqual(searchDocs(docs, '2024 VCA'), [item]);
  assert.deepEqual(searchDocs(docs, '2568 VCA'), []);
});

for (const serialize of [toAnki, toQuizlet, toCsv]) {
  test(serialize.name + ' puts the original question address beside a stem that needs a figure', () => {
    const q = { domain: 'pathology', id: 693032, q: 'ภาพนี้', answer: 0, options: ['A', 'B'] };
    const file = (question) => serialize(exportRows([{ q: question, domainName: 'Pathology' }]));
    assert.doesNotMatch(file(q), /https:/);
    assert.ok(file({ ...q, domain: undefined, image: '/q/a.jpg' }).includes('ดูภาพที่ https://vca.vetmock.com/q/a.jpg'));
    assert.ok(file({ ...q, image: '/q/a.jpg' }).includes('ดูภาพที่ https://vca.vetmock.com/d/pathology/693032'));
  });
}

test('only recognized page paths receive the VCA shell, including callbacks and shared questions', () => {
  const { rewrites } = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url)));
  const patterns = rewrites.filter(r => r.destination === '/').map(r => new RegExp('^' + r.source + '$'));
  const shell = path => patterns.some(re => re.test(path));
  for (const path of ['/no-such-page-vca-audit', '/practice/extra', '/auth/missing', '/d/avian/no', '/assets/lost.js']) {
    assert.equal(shell(path), false, path);
  }
  for (const path of [...Object.keys(PAGES).filter(p => p !== '/'), '/d/avian', '/d/pathology/693032',
    '/auth/line', '/auth/callback', '/chat/room-1', '/result/abc123', '/community/p/12345678', '/community/p/12345678/edit']) {
    assert.notEqual(parseRoute(path).name, 'notFound');
    assert.ok(shell(path), path);
  }
  assert.ok(rewrites.some(r => r.source === '/u/:handle' && r.destination === '/api/u?handle=:handle'));
});
