// ============================================================
// IgCardStudioView — generate IG-ready Q cards for daily posts.
//
// Hidden route (no link from UI). Reach via:
//   • CommandPalette → "ig card studio"
//   • Or manually setView('ig-cards')
//
// Picks a random sample of questions and draws each as a 1080×1350 feed
// post (lib/share-card/ig-card.js), in the same type and colour system as
// the app's share cards, light or dark. Each card downloads on its own; a
// zip library would be heavy for an occasional admin task.
// ============================================================

import { useState, useMemo, useEffect, useRef } from 'react';
import { QB, loadQB } from '../data/questions.js';
import { isQuestionDeliverable } from '../data/question-delivery.generated.js';
import { SUBJECTS } from '../data/curriculum.js';
import { subjectShelves } from '../lib/subject-shelves.js';
import BackBar from '../components/BackBar.jsx';
import { shuffle } from '../hooks/utils.js';
import { IG_BACKGROUNDS } from '../data/art.js';
import { drawIgCard } from '../lib/share-card/ig-card.js';
import { ensureCardFonts } from '../lib/share-card/fonts.js';
import { toBlob } from '../lib/share-card/kit.js';
import { triggerDownload } from '../lib/share-card/share.js';
import { isTextOnlyQuestion } from '../lib/question-surfaces.js';

// A decoded 1080x1350 plate from IG_BACKGROUNDS. Every plate leaves its
// middle as flat paper, so the question that lands there stays readable.
// A failed load returns null and the card falls back to plain paper.
function loadBackdrop(src) {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

const appTheme = () => (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

export default function IgCardStudioView({ goHome, selectedYear }) {
  const [subject, setSubject] = useState('all');
  const [count, setCount] = useState(7);
  const [bgId, setBgId] = useState('none');
  const [theme, setTheme] = useState(appTheme);
  const [cards, setCards] = useState([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const urls = useRef([]);
  // QB is lazy-loaded and mutated in place. Without this tick, opening the
  // studio before the bank finished loading froze the pool at 0 questions
  // and the generate button stayed dead forever.
  const [qbTick, setQbTick] = useState(QB.length);
  // A swallowed load failure left the bank at 0 forever, and the line below
  // kept saying it was being prepared. Track the outcome so the three states
  // (loading, failed, loaded-but-nothing-matches) can be told apart.
  const [qbFailed, setQbFailed] = useState(false);
  // Count what is here now, then the whole bank: the subject picker lists
  // every year, and a load already done answers at once. Skipping the load
  // when QB had questions read the bank twice: a render that saw none and an
  // effect that saw the year's banks merged in between left the pool at 0 for
  // good (WebKit, CI).
  useEffect(() => {
    setQbTick(QB.length);
    let alive = true;
    loadQB()
      .then(() => { if (alive) setQbTick(QB.length); })
      .catch((err) => { console.warn('[ig-studio] question bank failed to load:', err?.message); if (alive) setQbFailed(true); });
    return () => { alive = false; };
  }, []);
  useEffect(() => () => { for (const u of urls.current) URL.revokeObjectURL(u); }, []);

  const pool = useMemo(() => {
    const deliverable = QB.filter(isQuestionDeliverable);
    const filtered = subject === 'all' ? deliverable : deliverable.filter((q) => q.subject === subject);
    // The card carries the stem and up to five lettered options, nothing else.
    return filtered.filter((q) => isTextOnlyQuestion(q)
      && (q.type === 'tf' || (q.type === 'mcq' && q.options?.length >= 2 && q.options.length <= 5)));
  }, [subject, qbTick]);

  // The newest request wins: a course changed while cards are being drawn drops the drawing under way.
  const turn = useRef(0), asked = useRef(null);
  const make = async (questions, want) => {
    const mine = turn.current += 1;
    asked.current = [questions, want];
    setBusy(true);
    setFailed(false);
    const made = [], drop = (list) => list.forEach((u) => URL.revokeObjectURL(u));
    // A card that throws must not leave the button saying it is still busy.
    try {
      await ensureCardFonts();
      const backdrop = theme === 'light' ? await loadBackdrop(IG_BACKGROUNDS.find((b) => b.id === bgId)?.src || null) : null;
      for (const q of questions) {
        if (made.length >= want) break;
        const subjectName = SUBJECTS.find((s) => s.id === q.subject)?.name || '';
        const { card, problems } = drawIgCard(q, { theme, subjectName, backdrop });
        // Too long for one post even at the smallest type: draw another instead.
        if (problems.length) continue;
        const blob = await toBlob(card.canvas, 'image/png');
        if (mine !== turn.current) { drop(made.map((c) => c.url)); return; }
        made.push({ q, url: URL.createObjectURL(blob), blob, subjectName, theme });
      }
      drop(urls.current); // the cards on show stay until the new ones stand in their place
      urls.current = made.map((c) => c.url);
      setCards(made);
    } catch (err) {
      drop(made.map((c) => c.url));
      if (mine !== turn.current) return;
      console.warn('[ig-studio] a card could not be drawn:', err?.message);
      setFailed(true);
    }
    setBusy(false);
  };

  // The page opens on a card already made, and shows every choice on the cards at once: another course draws as many
  // cards from it, another theme or paper draws what was asked for last again, on show or still being drawn.
  useEffect(() => {
    if (pool.length && !(cards.length && cards.every((c) => pool.includes(c.q)))) make(shuffle([...pool]), cards.length || 1);
  }, [pool]);
  useEffect(() => { if (asked.current) make(...asked.current); }, [theme, bgId]);
  useEffect(() => () => { turn.current += 1; }, []);

  const fileName = (card, i) => `vetmock-q${card.q.id}-${i + 1}-${card.theme}.png`;
  const downloadAll = () => cards.forEach((c, i) => setTimeout(() => triggerDownload(c.blob, fileName(c, i)), i * 200));

  return (
    <>
      <BackBar onBack={goHome} label="หน้าแรก" />
      <div className="vmx-hero">
        <h1>สร้างการ์ด <em>Instagram</em></h1>
        <p>ขนาด 4:5 พร้อมโพสต์ เฉลยใส่ในแคปชัน</p>
      </div>

      {/* The choices and the cards in one grid: the first card stands beside what makes it, its place held from the start. */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))', gap: 16, alignItems: 'start' }}>
      <div className="vmx-dash-card">
        <div role="group" aria-label="ธีมของการ์ด" className="vmx-share-seg" style={{ display: 'flex', marginBottom: 12 }}>
          {[['light', 'สว่าง'], ['dark', 'มืด']].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={theme === id} onClick={() => setTheme(id)} style={{ flex: 1 }}>{label}</button>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(max(110px, calc(50% - 6px)), 1fr))', gap: '0 12px', alignItems: 'end' }}>
          <div className="vmx-form-group" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="vmx-ig-subject">วิชา</label>
            <select id="vmx-ig-subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="all">ทุกวิชา</option>
              {subjectShelves(selectedYear, { withQuestions: true }).map((shelf) => <optgroup key={shelf.year} label={shelf.label}>{shelf.items.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}
            </select>
          </div>
          <div className="vmx-form-group">
            <label htmlFor="vmx-ig-count">จำนวนการ์ด</label>
            <input id="vmx-ig-count" type="number" inputMode="numeric" min="1" max="30" value={count} onChange={(e) => setCount(Math.max(1, Math.min(30, parseInt(e.target.value, 10) || 7)))} />
          </div>
          <div className="vmx-form-group">
            <label htmlFor="vmx-ig-back">ลายพื้น {theme === 'dark' && <small>การ์ดสว่างเท่านั้น</small>}</label>
            <select id="vmx-ig-back" value={bgId} onChange={(e) => setBgId(e.target.value)} disabled={theme === 'dark'}>
              {IG_BACKGROUNDS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
            </select>
          </div>
        </div>
        <div className="vmx-btn-row is-stack">
          <button type="button" className="vmx-btn vmx-btn-primary" style={{ flex: 1 }} onClick={() => make(shuffle([...pool]), count)} disabled={busy || pool.length === 0}>
            {busy ? 'กำลังสร้าง' : `สร้างการ์ด ${count} ใบ`}
          </button>
          {cards.length > 1 && <button type="button" className="vmx-btn vmx-btn-ghost" onClick={downloadAll}>{`บันทึกทั้งหมด ${cards.length} ใบ`}</button>}
        </div>
        <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginTop: 8 }} role="status">
          {failed
            ? 'สร้างการ์ดไม่สำเร็จ ลองกดสร้างอีกครั้ง'
            : pool.length > 0
              ? `สุ่มจากข้อสอบ ${pool.length.toLocaleString()} ข้อ`
              : qbFailed
                ? 'โหลดคลังข้อสอบไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วเปิดหน้านี้ใหม่'
                : qbTick === 0
                  ? 'กำลังเตรียมคลังข้อสอบ…'
                  : subject === 'all'
                    ? 'ยังไม่มีข้อสอบแบบตัวเลือกหรือถูก/ผิดให้ทำการ์ด'
                    : 'วิชานี้ยังไม่มีข้อสอบแบบตัวเลือกหรือถูก/ผิด ลองเลือกวิชาอื่นหรือเลือกทุกวิชา'}
        </div>
      </div>
        {cards.length === 0 && !failed && !qbFailed && (qbTick === 0 || pool.length > 0) && (
          <div className="vmx-dash-card" aria-hidden="true" style={{ padding: 12 }}><div style={{ aspectRatio: '4 / 5', borderRadius: 8, background: 'var(--clr-surface-2)' }} /></div>
        )}
        {cards.map((card, i) => (
          <div key={card.q.id} className="vmx-dash-card" style={{ padding: 12 }}>
            <img src={card.url} alt={`การ์ดคำถามข้อ ${i + 1}: ${card.subjectName}`} width={1080} height={1350} style={{ width: '100%', height: 'auto', borderRadius: 8, display: 'block' }} />
            <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginTop: 8 }}>
              ข้อ {card.q.id}, {card.subjectName || card.q.subject}
            </div>
            <button className="vmx-btn vmx-btn-ghost" onClick={() => triggerDownload(card.blob, fileName(card, i))} style={{ marginTop: 8, width: '100%', minHeight: 44 }}>
              บันทึกรูป
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
