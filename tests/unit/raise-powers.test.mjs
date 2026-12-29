// A power written with a caret is raised on screen (5.390.0), and copied as it was written.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from '../helpers/fake-react.mjs';

const lib = await loadModule('src/lib/richtext.jsx');
const raisePowers = (text) => lib.raisePowers(text, (s) => s, 'p');
const flat = (n) => (n == null || n === false ? '' : typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(flat).join('') : flat(n.props?.children));
const sups = (n) => (Array.isArray(n) ? n.flatMap(sups) : n && typeof n === 'object' ? (n.type === 'sup' ? [flat(n)] : sups(n.props?.children)) : []);

test('numbers, a decimal power, a power below one and the prion forms are raised', () => {
  assert.deepEqual(sups(raisePowers('cellularity 0.4-10.0 x 10^9 cells/L')), ['^9']);
  assert.deepEqual(sups(raisePowers('ระหว่าง 10^5 ถึง 10^6. แล้ว 70 x W^0.75')), ['^5', '^6', '^0.75']);
  assert.deepEqual(sups(raisePowers('10^-3')), ['^\u22123']);
  assert.deepEqual(sups(raisePowers('PrP^C เปลี่ยนเป็น PrP^Sc')), ['^C', '^Sc']);
});

test('the words around a power and the caret stay in the page', () => {
  const s = 'พบ 3.0 x 10^9 cells/L ใน 10^5 CFU/ml';
  assert.equal(flat(raisePowers(s)), s);
});

test('a caret that is no power stays as written', () => {
  for (const s of ['ไม่มีเลขยกกำลัง', '^9 ขึ้นต้นบรรทัด', 'ดู ^2 ท้ายหน้า', '(BW in g^⅔)/100', 'g^Control']) assert.equal(flat(raisePowers(s)), s);
  assert.equal(sups(raisePowers('ดู ^2 ท้ายหน้า')).length, 0);
  assert.equal(sups(raisePowers('g^Control')).length, 0);
});
