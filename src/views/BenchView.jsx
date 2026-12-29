// ============================================================
// BenchView — Module 5 as something you work through, not read
// ============================================================
// The deck is 19 slides that a student scrolls past in four minutes and
// keeps nothing from. The content here is the same deck (data in
// src/data/epi-module5.js, grounded slide by slide), but every place the
// lecture asks a question, the question is asked — you answer before the
// answer appears, and what you cleared is remembered.
//
// The screening bench sits inside sections 3 and 4, where the lecture puts
// its two worked numbers, rather than being a separate toy.
//
// One part at a time since 5.385.0: all ten under each other were 18,476 px on an iPad on its side. The
// lesson opens on the first part that still has a question to answer; Back and a reload find the part left.
import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { MODULE5, ALL_CHECKS } from '../data/epi-module5.js';
import NavIcon from '../components/NavIcon.jsx';
import ScreeningBench from '../components/ScreeningBench.jsx';
import { useEntryState } from '../hooks/useEntryState.js';

const PROGRESS_KEY = 'vmx-epi-m5-progress-v1';
const GROUPS = [
  { id: 'core', label: 'บทเรียนหลัก' },
  { id: 'extended', label: 'ช่วงขยาย' },
];

function readProgress() {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? new Set(parsed.filter((v) => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function writeProgress(set) {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify([...set]));
  } catch {
    // Out of room, or storage disabled. The lesson still works for this
    // sitting; only the memory of it is lost, which is not worth an error.
  }
}

/** A column count that the items actually fill, so the last row is never a
 *  single stranded card. Five in three columns is 3 + 2, which reads as a
 *  list; four in three is 3 + 1, which reads as a bug. */
function columnsFor(n) {
  if (n <= 3) return n;
  if (n % 3 === 0) return 3;
  if (n % 2 === 0) return 2;
  return 3;
}

// ── blocks ───────────────────────────────────────────────────────
function Block({ block }) {
  switch (block.t) {
    case 'p':
      return <p className="vmx-lesson-p">{block.text}</p>;
    case 'quote':
      return <blockquote className="vmx-lesson-quote">{block.text}</blockquote>;
    case 'note':
      return <p className="vmx-lesson-note">{block.text}</p>;
    case 'key':
      return (
        <div className="vmx-lesson-key">
          {block.title && <p className="vmx-lesson-key__title">{block.title}</p>}
          <p className="vmx-lesson-key__text">{block.text}</p>
        </div>
      );
    case 'warn':
      return (
        <div className="vmx-lesson-warn">
          {block.title && <p className="vmx-lesson-key__title">{block.title}</p>}
          <p className="vmx-lesson-key__text">{block.text}</p>
        </div>
      );
    case 'prompt':
      return <p className="vmx-lesson-prompt">{block.text}</p>;
    case 'table':
      return (
        <div className="vmx-lesson-tablewrap">
          <table className="vmx-lesson-table">
            <thead>
              <tr>{block.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, i) => (i === 0
                    ? <th key={i} scope="row">{cell}</th>
                    : <td key={i}>{cell}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'cards':
      return (
        <div className="vmx-lesson-cards">
          {block.title && <p className="vmx-lesson-cards__title">{block.title}</p>}
          {/* An explicit column count, not auto-fit: four items in a
              three-column track leaves one card alone on its own row, which
              reads as a mistake rather than a list. */}
          <ul
            className={`vmx-lesson-cards__grid${block.numbered ? ' is-numbered' : block.items.some((it) => it.text) ? '' : ' is-names'}`}
            style={{ '--cols': columnsFor(block.items.length) }}
          >
            {block.items.map((it, i) => (
              <li key={it.label} className="vmx-lesson-card">
                {block.numbered && <span className="vmx-lesson-card__n">{i + 1}</span>}
                <span className="vmx-lesson-card__label">{it.label}</span>
                {it.text && <span className="vmx-lesson-card__text">{it.text}</span>}
              </li>
            ))}
          </ul>
        </div>
      );
    case 'cycle':
      return (
        <div className="vmx-lesson-cycle">
          {block.title && <p className="vmx-lesson-cards__title">{block.title}</p>}
          <ol className={`vmx-lesson-cycle__steps ${block.linear ? 'is-linear' : ''}`}>
            {block.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          {block.note && <p className="vmx-lesson-note">{block.note}</p>}
          {!block.linear && <p className="vmx-lesson-cycle__loop">แล้ววนกลับไปที่ข้อแรก</p>}
        </div>
      );
    case 'compare':
      return (
        <div className="vmx-lesson-compare">
          {block.title && <p className="vmx-lesson-cards__title">{block.title}</p>}
          <div className="vmx-lesson-compare__grid">
            {[block.left, block.right].map((side) => (
              <div key={side.label} className={`vmx-lesson-compare__side is-${side.tone}`}>
                <p className="vmx-lesson-compare__label">{side.label}</p>
                <table className="vmx-lesson-table">
                  <thead>
                    <tr>{block.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {side.rows.map(([label, before, after, tone]) => (
                      <tr key={label}>
                        <th scope="row">{label}</th>
                        <td>{before}</td>
                        <td className={`vmx-lesson-compare__after ${tone ? `is-${tone}` : ''}`}>
                          {after}
                          {tone === 'alarm' && <span className="vmx-sr-only"> (แย่ลง)</span>}
                          {tone === 'good' && <span className="vmx-sr-only"> (ดีขึ้น)</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
          {block.note && <p className="vmx-lesson-note">{block.note}</p>}
        </div>
      );
    case 'reading':
      return (
        <div className="vmx-lesson-cards">
          {block.title && <p className="vmx-lesson-cards__title">{block.title}</p>}
          <ul className="vmx-lesson-reading">
            {block.items.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </div>
      );
    case 'bench':
      return (
        <div className="vmx-lesson-bench">
          {block.note && <p className="vmx-lesson-note">{block.note}</p>}
          <ScreeningBench />
        </div>
      );
    default:
      return null;
  }
}

// ── a check ──────────────────────────────────────────────────────
// The pick is the lesson's, so a part opened again shows what was answered in it.
function Check({ check, picked = null, onPick, cleared }) {
  const answered = picked !== null;
  const correct = answered && picked === check.answer;

  const choose = (i) => {
    if (!answered) onPick(check, i);
  };

  return (
    <div className={`vmx-check ${answered ? 'is-answered' : ''} ${cleared && !answered ? 'is-cleared' : ''}`}>
      <p className="vmx-check__q">
        {check.q}
        {cleared && !answered && <span className="vmx-check__done">ตอบถูกแล้ว</span>}
      </p>
      <ul className="vmx-check__options">
        {check.options.map((opt, i) => {
          const isAnswer = i === check.answer;
          const state = !answered ? '' : (isAnswer ? 'is-right' : (i === picked ? 'is-wrong' : ''));
          return (
            <li key={opt}>
              <button
                type="button"
                className={`vmx-check__option ${state}`}
                onClick={() => choose(i)}
                disabled={answered}
                aria-pressed={picked === i}
              >
                <span className="vmx-check__mark" aria-hidden="true">{state === 'is-right' ? <NavIcon name="check" size={14} /> : state === 'is-wrong' ? <NavIcon name="close" size={14} /> : String.fromCharCode(97 + i)}</span>
                <span>{opt}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {answered && (
        <div className={`vmx-check__why ${correct ? 'is-right' : 'is-wrong'}`}>
          <p className="vmx-check__verdict">{correct ? 'ถูกต้อง' : 'ยังไม่ใช่'}</p>
          <p>{check.why}</p>
          {/* A check locks after one pick, and "เริ่มนับใหม่" only appears once
              something is cleared. Without this a student whose answers were
              all wrong had no way to try again short of reloading. */}
          {!correct && (
            <button
              type="button"
              className="vmx-btn vmx-btn-ghost vmx-btn-sm"
              style={{ marginTop: 10 }}
              onClick={() => onPick(check, null)}
            >
              ลองอีกครั้ง
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ── the view ─────────────────────────────────────────────────────
const { sections } = MODULE5;

/** How many of a part's questions are answered: the ring beside its name fills with them. */
function PartRing({ done, of }) {
  if (done === of) return <span className="vmx-lesson__ring is-full" aria-hidden="true"><NavIcon name="check" size={14} /></span>;
  return (
    <svg className="vmx-lesson__ring" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      {done > 0 && <circle className="is-done" cx="12" cy="12" r="10" pathLength={of} strokeDasharray={`${done} ${of}`} transform="rotate(-90 12 12)" />}
    </svg>
  );
}

export default function BenchView({ goHome }) {
  const [cleared, setCleared] = useState(() => (typeof window === 'undefined' ? new Set() : readProgress()));
  const [picks, setPicks] = useState({});
  const [partId, setPartId] = useEntryState('lessonPart', null);
  // The list of parts on a phone, folded under the part that is open; a wide screen always shows it.
  const [listOpen, setListOpen] = useState(false);
  const [first] = useState(() => sections.find((s) => s.checks.some((c) => !cleared.has(c.id))) || sections[0]);
  const part = sections.find((s) => s.id === partId) || first;
  // The part the page chose is kept with the entry as well: once its questions are answered, `first` would name
  // the next one, and a reload would open that part at this part's place.
  useEffect(() => { if (!partId) setPartId(first.id); }, [partId, setPartId, first]);
  const at = sections.indexOf(part);
  const before = sections[at - 1];
  const after = sections[at + 1];
  const doneIn = (s) => s.checks.filter((c) => cleared.has(c.id)).length;

  const onPick = useCallback((check, i) => {
    setPicks((all) => ({ ...all, [check.id]: i }));
    if (i !== check.answer) return;
    setCleared((prev) => {
      if (prev.has(check.id)) return prev;
      const next = new Set(prev);
      next.add(check.id);
      writeProgress(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setCleared(new Set());
    writeProgress(new Set());
    setPicks({});
  }, []);

  const total = ALL_CHECKS.length;
  const done = useMemo(() => ALL_CHECKS.filter((c) => cleared.has(c.id)).length, [cleared]);

  // A part opened from the list or from the foot of another starts at its top, and a screen reader hears its name.
  const body = useRef(null);
  const title = useRef(null);
  const moved = useRef(false);
  const open = (s) => {
    setListOpen(false);
    if (s.id === part.id) return;
    moved.current = true;
    setPartId(s.id);
  };
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    body.current?.scrollIntoView({ block: 'start' });
    title.current?.focus({ preventScroll: true });
  }, [part]);

  // The minutes come from the sections themselves, so the contents list can
  // never disagree with the times printed beside each section.
  const groups = GROUPS.map((g) => ({
    ...g,
    minutes: sections
      .filter((s) => s.group === g.id)
      .reduce((sum, s) => sum + (s.minutes || 0), 0),
  }));

  // The lesson is Module 5 as the lecture gave it, in Thai: marked so an English interface leaves it
  // as written (src/lib/ui-translate.js); the progress line and its button are interface.
  return (
    <div className="vmx-lesson">
      <header className="vmx-lesson__head">
        <div className="vmx-lesson__headmain" lang="th">
          <p className="vmx-lesson__eyebrow">{MODULE5.module} &nbsp;&#124;&nbsp; {MODULE5.course}</p>
          <h1 className="vmx-lesson__title">{MODULE5.title}</h1>
          <p className="vmx-lesson__sub">{MODULE5.subtitle}</p>
          <p className="vmx-lesson__by">{MODULE5.lecturer}</p>
        </div>
        <div className="vmx-lesson__progress">
          <p className="vmx-lesson__progresslabel">
            ตอบถูกแล้ว <b>{done}</b> จาก {total} ข้อ
          </p>
          <div
            className="vmx-lesson__bar"
            role="progressbar"
            aria-valuenow={done}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-label="ความคืบหน้าของบทเรียน"
          >
            <span className="vmx-fill-scaled" style={{ '--g-fill-ratio': done / total }} />
          </div>
          {done > 0 && (
            <button type="button" className="vmx-lesson__reset" onClick={reset}>
              เริ่มนับใหม่
            </button>
          )}
        </div>
      </header>

      <div className="vmx-lesson__body" ref={body}>
        <nav className={`vmx-lesson__toc${listOpen ? ' is-open' : ''}`} aria-label="สารบัญบทเรียน">
          <button type="button" className="vmx-lesson__where" aria-expanded={listOpen} onClick={() => setListOpen((v) => !v)}>
            <span>{`ตอนที่ ${at + 1} จาก ${sections.length}`}</span>
            <span className="vmx-lesson__steps" aria-hidden="true">
              {sections.map((s) => <i key={s.id} className={s === part ? 'is-here' : doneIn(s) === s.checks.length ? 'is-done' : undefined} />)}
            </span>
            <span className="vmx-turn" aria-hidden="true" />
          </button>
          {groups.map((g) => (
            <div key={g.id} className="vmx-lesson__tocgroup">
              <p className="vmx-lesson__tochead" lang="th">{g.label} ({g.minutes} นาที)</p>
              <ol className="vmx-lesson__toclist">
                {sections.filter((s) => s.group === g.id).map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className={`vmx-lesson__tocitem ${s === part ? 'is-active' : ''}`}
                      aria-current={s === part ? 'step' : undefined}
                      onClick={() => open(s)}
                    >
                      <PartRing done={doneIn(s)} of={s.checks.length} />
                      <span className="vmx-lesson__toclabel" lang="th">{s.title}</span>
                      <span className="vmx-sr-only">{`ตอบถูกแล้ว ${doneIn(s)} จาก ${s.checks.length} ข้อ`}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </nav>

        <div className="vmx-lesson__main">
          <section key={part.id} lang="th" className="vmx-lesson__section" data-section={part.id} aria-labelledby={`h-${part.id}`}>
            <div className="vmx-lesson__sectionhead">
              <span className="vmx-lesson__sectionn">{String(at + 1).padStart(2, '0')}</span>
              <h2 className="vmx-lesson__sectiontitle" id={`h-${part.id}`} ref={title} tabIndex={-1}>{part.title}</h2>
              <span className="vmx-lesson__sectionmin">{part.minutes} นาที</span>
            </div>
            {part.blocks.map((b, bi) => <Block key={bi} block={b} />)}
            {part.checks.length > 0 && (
              <div className="vmx-lesson__checks">
                <p className="vmx-lesson__checkshead">ลองตอบดู</p>
                {part.checks.map((c) => (
                  <Check key={c.id} check={c} picked={picks[c.id] ?? null} onPick={onPick} cleared={cleared.has(c.id)} />
                ))}
              </div>
            )}
          </section>

          <div className="vmx-lesson__turn">
            {before && (
              <button type="button" className="vmx-lesson__go is-back" onClick={() => open(before)}>
                <NavIcon name="back" size={18} />
                <span><small>ตอนก่อนหน้า</small><b lang="th">{before.title}</b></span>
              </button>
            )}
            {after ? (
              <button type="button" className="vmx-lesson__go is-next" onClick={() => open(after)}>
                <span><small>ตอนต่อไป</small><b lang="th">{after.title}</b></span>
                <NavIcon name="forward" size={18} />
              </button>
            ) : goHome && (
              <button type="button" className="vmx-lesson__go is-next" onClick={goHome}>
                <span><small>จบบทเรียนแล้ว</small><b>กลับหน้าแรก</b></span>
                <NavIcon name="home" size={18} />
              </button>
            )}
          </div>

          <footer className="vmx-lesson__foot" lang="th">
            <p>{MODULE5.disclaimer}</p>
            <p>
              เนื้อหาทั้งหมดมาจากสไลด์ {MODULE5.module} วิชา{MODULE5.course} ({MODULE5.courseNo}) โดย{MODULE5.lecturer}
              ซึ่งอยู่ในคลังเอกสารของแอป ตัวเลขในโต๊ะทดลองคำนวณสดจากค่าที่ตั้ง ไม่ได้พิมพ์ค้างไว้
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
