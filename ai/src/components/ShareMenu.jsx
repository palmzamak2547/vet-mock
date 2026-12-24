import { useEffect, useRef, useState } from 'react';
import { IN_APP } from '../lib/env.js';
import {
  shareText, lineShareUrl, markdownWithSources, htmlWithSources, ankiFile, reviewTimes,
  googleCalendarUrl, icsFile, giveFile, copyRich, attempt,
} from '../lib/share.js';

export const toast = (text) => window.dispatchEvent(new CustomEvent('vmai:toast', { detail: text }));

/** One answer, sent where the student keeps things. Order follows use: a Thai
 *  student's first move is LINE, then notes, then review. A file goes through
 *  the phone's share sheet to the app it is for and is a download on a
 *  computer; inside an in-app browser, which does neither, it is left out. */
export default function ShareMenu({ question, answer, sources, general = false, quiz, files = [], getHtml, onClose, anchor }) {
  const panel = useRef(null);
  const [placeAbove, setPlaceAbove] = useState(true);
  // A deck that took longer to make than the browser lets a tap last: the next press hands it over.
  const [deck, setDeck] = useState(null);

  useEffect(() => {
    const r = anchor?.getBoundingClientRect();
    if (r) setPlaceAbove(r.top > 360);
    const onDown = (e) => { if (!panel.current?.contains(e.target) && !anchor?.contains(e.target)) onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); anchor?.focus(); } };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => panel.current?.querySelector('a, button')?.focus());
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [anchor, onClose]);

  const title = `ทบทวน: ${question.length > 60 ? `${question.slice(0, 58)}…` : question}`;
  // a reminder note: the gist, the top sources, the way back (short: it rides in a URL)
  const details = shareText(question, answer, { sources, limit: 900, maxSources: 3, general });
  const times = reviewTimes();
  const done = (msg) => { toast(msg); onClose(); };
  const open = (url) => window.open(url, '_blank', 'noopener,noreferrer');

  const touch = window.matchMedia?.('(pointer: coarse)').matches;
  /** What is said once a file has left the page, or been saved. */
  const handed = (how, saved) => {
    if (how === 'closed') return;
    done(how === 'shared' ? 'ส่งแล้ว' : saved);
  };
  const reminders = (app) => ({
    act: 'เตือน 1, 3, 7 วัน',
    run: async () => handed(await giveFile(new File([icsFile(title, details, times)], 'vetmock-ai-review.ics', { type: 'text/calendar' })), `ดาวน์โหลดแล้ว เปิดไฟล์เพื่อเพิ่มลง ${app}`),
  });

  const items = [
    // LINE on a computer does not take the message from a link, so there it is copied for the chat.
    touch
      ? { id: 'line', name: 'LINE', act: 'ส่งข้อความ', href: lineShareUrl(question, answer, sources, { general }) }
      : {
        id: 'line', name: 'LINE', act: 'คัดลอกไปวางในแชต',
        run: async () => { await navigator.clipboard.writeText(shareText(question, answer, { sources, general })); done('คัดลอกแล้ว วางในแชต LINE ได้เลย'); },
      },
    {
      id: 'notion', name: 'Notion', act: 'วางในหน้าใหม่',
      run: async () => {
        await navigator.clipboard.writeText(markdownWithSources(question, answer, sources, files, { general }));
        open('https://www.notion.so/new');
        done('คัดลอกแล้ว วางในหน้า Notion ได้เลย');
      },
    },
    {
      id: 'google-docs', name: 'Google Docs', act: 'วางในเอกสารใหม่',
      run: async () => {
        await copyRich(htmlWithSources(question, getHtml(), sources, files, { general }), markdownWithSources(question, answer, sources, files, { general }));
        open('https://docs.new');
        done('คัดลอกแล้ว วางใน Google Docs ได้เลย');
      },
    },
    quiz?.length && !IN_APP && {
      id: 'anki', name: 'Anki', act: deck ? 'พร้อมแล้ว แตะอีกครั้ง' : `การ์ด ${quiz.length} ใบ`,
      run: async () => {
        const file = deck || await ankiFile(quiz);
        const how = await giveFile(file);
        if (how === 'tap') { setDeck(file); return; }
        handed(how, 'ดาวน์โหลดแล้ว เปิดไฟล์เพื่อเพิ่มลง Anki');
      },
    },
    { id: 'google-calendar', name: 'Google Calendar', act: 'เตือนพรุ่งนี้ 20:00', href: googleCalendarUrl(title, details, times[0]) },
    !IN_APP && {
      id: 'apple-calendar', name: 'Apple Calendar', ...reminders('ปฏิทิน'),
    },
    !IN_APP && {
      id: 'outlook', name: 'Outlook', ...reminders('Outlook'),
    },
  ].filter(Boolean);

  const canShare = typeof navigator !== 'undefined' && !!navigator.share;

  return (
    <div ref={panel} className={`share-menu${placeAbove ? ' is-above' : ''}`} role="dialog" aria-label="ส่งต่อ">
      <ul className="share-grid">
        {items.map((it) => (
          <li key={it.id}>
            {it.href ? (
              <a className="share-app" href={it.href} target="_blank" rel="noopener noreferrer" onClick={() => onClose()}>
                <img src={`/brand/${it.id}.svg`} alt="" width="36" height="36" />
                <span className="share-name">{it.name}</span>
                <span className="share-act">{it.act}</span>
              </a>
            ) : (
              <button type="button" className="share-app" onClick={() => attempt(it.run, () => toast('ทำไม่สำเร็จ ลองอีกครั้ง'))}>
                <img src={`/brand/${it.id}.svg`} alt="" width="36" height="36" />
                <span className="share-name">{it.name}</span>
                <span className="share-act">{it.act}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="share-more">
        {canShare && (
          <button type="button" className="link" onClick={() => navigator.share({ title: question, text: shareText(question, answer, { sources, general }) }).then(onClose, () => {})}>แอปอื่น</button>
        )}
        {!IN_APP && <button type="button" className="link" onClick={() => { onClose(); setTimeout(() => window.print(), 60); }}>พิมพ์หรือ PDF</button>}
      </div>
    </div>
  );
}

/** The one place every action reports what happened. */
export function Toasts() {
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    let t;
    const on = (e) => { setMsg(e.detail); clearTimeout(t); t = setTimeout(() => setMsg(null), 2600); };
    window.addEventListener('vmai:toast', on);
    return () => { window.removeEventListener('vmai:toast', on); clearTimeout(t); };
  }, []);
  return (
    <div className="toast-wrap" aria-live="polite" role="status">
      {msg && <p key={msg} className="toast">{msg}</p>}
    </div>
  );
}
