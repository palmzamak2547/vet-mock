// ============================================================
// AnswerDesk: a written answer, by keyboard, by hand, by voice or from a photo
// ============================================================
// One sheet with four ways in. They used to lie one under the other: a box of twelve lines, a paragraph of advice, a
// paper as tall again and six buttons, so a phone never showed the answer and its tools together. Typing and writing
// now take turns on the same sheet, and whatever is spoken, written or photographed is added to the one text that is
// graded, for the student to correct.
//
// The caller keys it by the question: a microphone, a photo or a reading that is still under way when the clock
// moves on belongs to the question it was begun for, and is dropped with it.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import NavIcon from './NavIcon.jsx';
import VoiceInputButton from './VoiceInputButton.jsx';
import HandwritingInput, { prefetchInk } from './HandwritingInput.jsx';
import { inkDraft } from '../lib/ink-drafts.js';
import { photoToDataUrl, readHandwriting } from '../lib/read-handwriting.js';

/**
 * @param {{ id: string, draftKey: string, value: string, onChange: (text: string) => void, max: number,
 *   placeholder: string, lang?: string, tall?: boolean, count: any }} props
 */
export default function AnswerDesk({ id, draftKey, value, onChange, max, placeholder, lang = 'th-TH', tall = false, count }) {
  // A question whose ink is still waiting opens on its paper, or the ink would seem lost.
  const [writing, setWriting] = useState(() => Boolean(inkDraft(draftKey)));
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState(null); // { text, words?: the student's own }
  const boxRef = useRef(null);
  const fileRef = useRef(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // Two sentences can end before the page is drawn again: each is added to the newest text, not to the one drawn.
  const text = useRef(value);
  text.current = value;

  // Where the browser cannot size a text box by its words, it is sized here.
  useEffect(() => {
    const box = boxRef.current;
    if (!box?.style || globalThis.CSS?.supports?.('field-sizing', 'content')) return;
    box.style.height = 'auto';
    box.style.height = `${box.scrollHeight + 2}px`;
  }, [value, writing]);

  const set = (next) => { text.current = next.slice(0, max); onChange(text.current); };
  const add = (more, joint) => {
    const now = text.current;
    set(now + (now && !/\s$/.test(now) ? joint : '') + more);
  };

  const read = async (picture) => {
    if (!alive.current) return false;
    setBusy(true);
    setSay({ text: 'กำลังอ่านลายมือ' });
    const got = await readHandwriting(await picture).catch(() => ({ failed: 'เปิดรูปไม่ได้' }));
    if (!alive.current) return false;
    setBusy(false);
    if (got.failed) { setSay({ text: got.failed }); return false; }
    add(got.text, '\n');
    setSay({ text: 'เพิ่มแล้ว ตรวจคำที่อ่านผิดก่อนส่ง', words: got.text });
    return true;
  };
  const onFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) read(photoToDataUrl(file)).then((ok) => { if (ok) setWriting(false); });
  };
  const type = () => { setWriting(false); setSay(null); };
  const write = () => { setWriting(true); setSay(null); };

  return (
    <div className={`vmx-desk${tall ? ' is-tall' : ''}`}>
      <label className="vmx-desk-name" htmlFor={id}>คำตอบของคุณ</label>
      <div className="vmx-desk-ways" role="group" aria-label="วิธีตอบ">
        <button type="button" className="vmx-desk-way" aria-pressed={!writing} onClick={type}><NavIcon name="text" size={20} />พิมพ์ตอบ</button>
        <button type="button" className="vmx-desk-way" aria-pressed={writing} onPointerDown={prefetchInk} onFocus={prefetchInk} onClick={write}><NavIcon name="pen" size={20} />เขียนมือ</button>
        <VoiceInputButton lang={lang} onAppend={(more) => add(more, ' ')} onHearing={(now) => setSay(now && { text: now.failed || 'กำลังฟัง', words: now.hearing })} />
        <button type="button" className="vmx-desk-way" disabled={busy} onClick={() => fileRef.current?.click()}><NavIcon name="camera" size={20} />ถ่ายรูป</button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="vmx-sr-only" tabIndex={-1} aria-hidden="true" disabled={busy} onChange={onFile} />
      </div>
      {writing && <HandwritingInput draftKey={draftKey} busy={busy} say={say} onRead={read} onWrite={() => { if (say) setSay(null); }} />}
      <textarea
        ref={boxRef}
        id={id}
        className="vmx-desk-text"
        hidden={writing}
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
        maxLength={max}
      />
      <div className="vmx-desk-foot">
        <p className="vmx-desk-say" role="status">{say && <>{say.text}{say.words && <> <q translate="no">{say.words}</q></>}</>}</p>
        <div className="vmx-desk-count">{count}</div>
      </div>
    </div>
  );
}
