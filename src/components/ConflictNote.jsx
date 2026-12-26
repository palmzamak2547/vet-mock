// ============================================================
// ConflictNote — where the published evidence disagrees with the lecture
// ============================================================
// Lives here rather than inside a view because it now renders on more than
// one surface (the wiki article and the notes a student actually revises
// from). Two copies of this component would eventually describe the same
// disagreement in two different ways, which is the one thing a conflict note
// cannot afford to do.
//
// It deliberately shows BOTH sides and never collapses them into an answer.
// Deleting the lecturer's version would cost marks on a paper the lecturer
// marks, while looking like an improvement in the repo. See the reasoning at
// the top of src/lib/vetwiki/corrections.js.
// ============================================================

import React, { useState } from 'react';
import { RichText } from '../lib/richtext.jsx';
import NavIcon from './NavIcon.jsx';
import '../styles-conflict.css';

// About five lines in half a column. What a source says runs to 1,379 characters with its citation, beside a line
// or two from the lecture: whole, it pushed the advice for the exam off the screen.
const WHOLE = 260;

function Side({ icon, name, text }) {
  const [open, setOpen] = useState(text.length <= WHOLE);
  return (
    <div className={`vmx-conflict-half${open && text.length > WHOLE ? ' is-open' : ''}`}>
      <div className="vmx-conflict-side"><NavIcon name={icon} size={16} />{name}</div>
      <div className={open ? undefined : 'vmx-conflict-short'}><RichText text={text} /></div>
      {!open && <button type="button" className="vmx-conflict-more" onClick={() => setOpen(true)}>อ่านต่อ</button>}
    </div>
  );
}

/** @param {{ item: {severity: string, lectureSays: string, evidenceSays: string, examAdvice?: string, sourceRef?: string} }} props */
// Both sides as two sheets, side by side from 640 px, then what to do in the exam. Nothing is struck through.
export default function ConflictNote({ item }) {
  const strong = item.severity === 'contradicts';
  return (
    <div className={`vmx-conflict${strong ? '' : ' is-narrows'}`}>
      <div className="vmx-conflict-label">
        <NavIcon name="caution" size={18} />
        {strong ? 'ตรงนี้แหล่งอ้างอิงไม่ตรงกับที่สอน' : 'ตรงนี้ที่สอนกว้างกว่าที่แหล่งอ้างอิงยืนยัน'}
      </div>
      <div className="vmx-conflict-sides">
        <Side icon="said" name="ที่สอนในคาบ" text={item.lectureSays} />
        <Side icon="sheet" name="แหล่งอ้างอิงว่า" text={item.evidenceSays} />
      </div>
      {item.examAdvice && (
        <div className="vmx-conflict-exam">
          <div className="vmx-conflict-side"><NavIcon name="target" size={16} />ตอนสอบ</div>
          <RichText text={item.examAdvice} />
        </div>
      )}
    </div>
  );
}
