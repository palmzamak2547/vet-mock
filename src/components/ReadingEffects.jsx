import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createScope } from '../lib/motion-kit/core.js';
import { selectReadingItem } from '../lib/motion-kit/reading.js';
import { useMotionPreferences } from '../hooks/useMotionPreferences.js';
import NavIcon, { CloseButton } from './NavIcon.jsx';
import { resolveReadingPointer, saveMotionPreferences } from '../lib/motion-preferences.js';
import '../styles-motion-kit.css';
import '../styles-reading.css';

const POINTERS = [
  ['auto', 'อัตโนมัติ (แสงเบา ๆ)'],
  ['none', 'ปิดตัวชี้'], ['spotlight', 'แสงตามสายตา'], ['halo', 'วงแหวน'],
  ['ink', 'หมึกชั่วคราว'], ['paw', 'รอยอุ้งเท้า'], ['comet', 'ดาวหาง'],
  ['orbit', 'ดาวโคจร'], ['leaf', 'ใบไม้'], ['mochi', 'Mochi ตามตัวชี้'],
];

const FINE_POINTER = '(hover: hover) and (pointer: fine)';
const finePointerSnapshot = () => typeof window !== 'undefined' && window.matchMedia(FINE_POINTER).matches;
const noFinePointer = () => false;
function subscribeFinePointer(callback) {
  const media = window.matchMedia(FINE_POINTER);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

/** One tool of the row over a text: an icon with its word under it. */
export function ReadTool({ icon, label, ...button }) {
  return <button type="button" className="vmx-read-tool" {...button}><NavIcon name={icon} size={20} /><span>{label}</span></button>;
}

/** The same, opening the platform's own list. */
export function ReadPicker({ icon, label, children, ...select }) {
  return <label className="vmx-read-tool"><NavIcon name={icon} size={20} /><span>{label}</span><select {...select}>{children}</select></label>;
}

// `lead` and `trail`: a page's own tools, before and after the two of this piece.
export default function ReadingEffects({ children, contentKey, lead = null, trail = null }) {
  const content = useRef(null), stage = useRef(null), scope = useRef(null), tools = useRef(null), bar = useRef(null);
  const marked = useRef([]), position = useRef(0);
  const [notice, setNotice] = useState('');
  const [focus, setFocus] = useState(false);
  const [place, setPlace] = useState({ index: 0, total: 0 });
  const { reduced, preferences } = useMotionPreferences();
  const finePointer = useSyncExternalStore(subscribeFinePointer, finePointerSnapshot, noFinePointer);
  const pointer = preferences.readingPointer;
  const effectivePointer = resolveReadingPointer(pointer, { finePointer, reduced });
  const setPointer = value => setNotice(saveMotionPreferences({ readingPointer: value }) ? '' : 'ใช้ตัวชี้ที่เลือกได้ในครั้งนี้ แต่เบราว์เซอร์จำค่าไว้ไม่ได้');
  const clearMarks = () => { marked.current.forEach(node => node.classList.remove('vm-reading-selected', 'vm-reading-rest')); marked.current = []; };
  const collect = () => Array.from(content.current?.querySelectorAll('p, li, dl > div, blockquote, pre, table') || [])
    .filter(node => node.getClientRects().length && !node.closest('.vmx-feature-tip') && node.textContent.trim().length > 15 && !node.parentElement?.closest('li, blockquote, pre, table, dl > div'));
  const select = (index, scroll = false) => {
    clearMarks();
    const items = collect();
    position.current = Math.max(0, Math.min(index, items.length - 1));
    const selected = selectReadingItem(items, position.current);
    items.forEach(node => node.classList.toggle('vm-reading-rest', node !== selected));
    marked.current = items;
    setPlace({ index: selected ? position.current + 1 : 0, total: items.length });
    if (scroll) selected?.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
  };
  useEffect(() => {
    if (focus) select(0);
    else clearMarks();
    return clearMarks;
    // A new topic/search must never keep highlighting a removed paragraph.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, contentKey]);
  useEffect(() => { if (focus) bar.current?.focus({ preventScroll: true }); }, [focus]);
  useEffect(() => {
    if (effectivePointer === 'none') return undefined;
    let left = false, owner = null, fx = null;
    // Drawn only where there is a pointer to follow: a phone never fetches it. Without a signal the text reads the same.
    import('../lib/motion-kit/particles.js').then(({ createParticles }) => {
      if (left || !stage.current) return;
      owner = createScope(stage.current, { quiet: reduced });
      scope.current = owner;
      fx = createParticles(stage.current, { scope: owner, preset: effectivePointer, kind: 'cursor', eventTarget: content.current, pointerBursts: false, idleTimeout: .7, maxDpr: 1.25, intensity: .4, assetBase: '/motion/assets' });
    }).catch(() => {});
    return () => { left = true; fx?.destroy(); owner?.destroy(); scope.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectivePointer]);
  useEffect(() => { scope.current?.setQuiet(reduced); }, [reduced]);
  return <div className={`vmx-reading-effects${focus ? ' is-focused' : ''}`}>
    <div ref={tools} className="vmx-reading-bar"><div className="vmx-reading-tools" role="group" aria-label="ช่วยโฟกัสการอ่าน">
      {lead}
      <ReadTool icon="target" label="โฟกัส" aria-label="โฟกัสทีละย่อหน้า" aria-pressed={focus} onClick={() => setFocus(value => !value)} />
      {/* The marks a pointer draws are gone in a moment and never saved. "ปิดตัวชี้" is one of the choices. */}
      <ReadPicker icon="spark" label="ตัวชี้" aria-label="ตัวชี้ขณะอ่าน" value={pointer} onChange={event => setPointer(event.target.value)}>
        {POINTERS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </ReadPicker>
      {trail}
    </div></div>
    {/* A chosen pointer that resolves to none is not broken — reduced motion
        turns it off on purpose. Saying nothing made the picker look dead. */}
    {pointer !== 'auto' && pointer !== 'none' && effectivePointer === 'none'
      && <p className="vmx-reading-effect-hint">ปิดตัวชี้ไว้ตามการตั้งค่าลดการเคลื่อนไหว เปลี่ยนได้ที่เมนูธีม</p>}
    {notice && <p className="vmx-reading-effect-hint" role="status">{notice}</p>}
    <div className="vmx-reading-effect-anchor" aria-hidden="true"><div ref={stage} className="vmx-reading-effect-stage" data-reading-pointer={effectivePointer} /></div>
    <div ref={content} data-reading-content="true">{children}</div>
    {/* At the thumb, in the middle of the text it moves through: the row of tools has scrolled away by the second
        paragraph. It stands after the text, so the keyboard is brought to it and, at the end, back to its tool. */}
    {focus && <div ref={bar} className="vmx-reading-focus-controls" role="group" aria-label="โฟกัสทีละย่อหน้า" tabIndex={-1}>
      <button type="button" aria-label="ย่อหน้าก่อนหน้า" disabled={place.index <= 1} onClick={() => select(position.current - 1, true)}>ก่อนหน้า</button>
      <span role="status">{place.total ? `${place.index} / ${place.total}` : 'เปิดเนื้อหาเพื่อเริ่มโฟกัส'}</span>
      <button type="button" aria-label="ย่อหน้าถัดไป" disabled={!place.total || place.index >= place.total} onClick={() => select(position.current + 1, true)}>ถัดไป</button>
      <CloseButton onClick={() => { setFocus(false); tools.current?.querySelector('[aria-pressed]')?.focus({ preventScroll: true }); }} label="เลิกโฟกัส" />
    </div>}
  </div>;
}
