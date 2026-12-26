// Pin presses say what happened; empty pinboard chips say why they are empty.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule, mount, findAll, textOf } from '../helpers/fake-react.mjs';

const stubs = [
  { match: '/hooks/useMotionPreferences\.js$', contents: 'export const useMotionPreferences = () => ({ reduced: true, preferences: { mode: "off", companion: false } });' },
  { match: '/components/Mochi\.jsx$', contents: 'export default () => null;' },
  { match: '/components/MotionFeedback\.jsx$', contents: 'export const useMotionFeedback = () => ({ current: null });' },
  { match: '/lib/dialog\.js$', contents: 'export const alertDialog = () => {}; export const confirmDialog = async () => true;' },
];

function browser(t) {
  const m = new Map();
  globalThis.localStorage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
  const nodes = [];
  const el = () => ({ style: {}, attrs: {}, textContent: '', setAttribute(k, v) { this.attrs[k] = v; } });
  globalThis.document = { body: { appendChild: n => nodes.push(n) }, createElement: el };
  const ls = new Set();
  globalThis.window = { localStorage, addEventListener: (_n, h) => ls.add(h), removeEventListener: (_n, h) => ls.delete(h), dispatchEvent: e => { ls.forEach(h => h(e)); return true; }, matchMedia: () => ({ matches: false }) };
  globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init?.detail; } };
  t.after(() => { delete globalThis.window; delete globalThis.localStorage; delete globalThis.document; delete globalThis.CustomEvent; });
  return nodes;
}

const { default: PinButton } = await loadModule('src/components/PinButton.jsx', { stubs });
const { default: PinboardView } = await loadModule('src/views/PinboardView.jsx', { stubs });

test('every pin and unpin press announces what happened, politely', t => {
  const nodes = browser(t);
  const view = mount(PinButton, { type: 'summary', payload: { videoId: 'v1', title: 'สรุปทดสอบ' }, label: 'สรุปทดสอบ' });
  const press = () => findAll(view.tree, n => n.type === 'button')[0].props.onClick({ stopPropagation() {}, preventDefault() {} });
  press(); view.flush();
  assert.equal(nodes.length, 1, 'one shared live region');
  assert.equal(nodes[0].attrs['aria-live'], 'polite');
  assert.equal(nodes[0].attrs.role, 'status');
  assert.match(nodes[0].textContent, /ปักหมุด.*สรุปทดสอบ/);
  view.flush(); press();
  assert.match(nodes[0].textContent, /เอาหมุดออก.*สรุปทดสอบ/);
  assert.equal(nodes.length, 1, 'the region is reused, not rebuilt');
});

test('the board offers only the kinds it holds, and says so when the chosen one runs out', t => {
  browser(t);
  localStorage.setItem('vmx-pinboard-v1', JSON.stringify([]));
  const view = mount(PinboardView, { selectedYear: 4 });
  // seed through the real store so the shape is the real one
  return import('../../src/lib/pinboard.js').then(({ addPin, loadPins, removePin }) => {
    addPin({ type: 'question', label: 'ข้อ 1', payload: { questionId: 'q1' } });
    addPin({ type: 'note', label: 'โน้ต 1', payload: { id: 'n1' } });
    view.unmount();
    const v = mount(PinboardView, { selectedYear: 4 });
    const chip = (name) => findAll(v.tree, n => n.type === 'button' && name.test(n.props['aria-label'] || ''))[0];
    assert.ok(!chip(/สรุปคลิป/), 'no chip for a kind the board does not hold');
    assert.match(chip(/โน้ตข้อ/).props['aria-label'], /โน้ตข้อ 1 รายการ/, 'count on the chip');
    assert.equal(chip(/โน้ตข้อ/).props['aria-pressed'], false);
    chip(/โน้ตข้อ/).props.onClick(); v.flush();
    removePin(loadPins().find((p) => p.type === 'note').id); v.flush();
    assert.equal(chip(/โน้ตข้อ/).props['aria-pressed'], true, 'the chosen chip stays when its last pin goes');
    const status = findAll(v.tree, n => n.props.role === 'status')[0];
    assert.ok(status, 'the empty answer is a status');
    assert.match(textOf(status), /ยังไม่มีโน้ตข้อ/);
  });
});
