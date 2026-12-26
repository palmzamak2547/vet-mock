// ============================================================
// AnkiButton: questions into Anki, from wherever they stand
// ============================================================
// One tap makes the deck in the page (lib/anki-export.js, loaded on that tap)
// and hands it over: a phone's share sheet lists Anki, a computer downloads a
// file that opens in it. What happened, and what is left to do, is said in
// one line under the button.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import '../styles-review.css';
import { SUBJECTS } from '../data/curriculum.js';
import { isQuestionDeliverable } from '../data/question-delivery.generated.js';
import { handFile } from '../lib/family/hand-file.js';
import { APP_NAMES, inAppBrowser } from '../lib/inapp.js';
import { historyKey } from '../lib/wrong-pool.js';
import { useShownLang } from '../lib/ui-lang.js';

const NAMES = new Map(SUBJECTS.map((s) => [s.id, s.name]));
const touch = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** The questions these `subject:id` keys name, from the whole bank. */
async function fromBank(keys) {
  const { loadQB, QB } = await import('../data/questions.js');
  await loadQB();
  return QB.filter((q) => keys.has(historyKey(q.subject, q.id)) && isQuestionDeliverable(q));
}

/** The same questions in English where they have it, as every other screen shows them (lib/question-language.js). */
async function inEnglish(list) {
  const { englishOf, loadEnglish } = await import('../lib/question-language.js');
  await loadEnglish(list);
  return list.map((q) => englishOf(q) || q);
}

/**
 * @param {object} p
 * @param {any[]} [p.questions] the questions themselves, where the page holds them
 * @param {Set<string>} [p.keys] or their keys (historyKey), looked up in the bank on the tap
 * @param {string} p.label what the button says before anything happened
 * @param {string} [p.file] the file's name, without its ending
 */
export default function AnkiButton({ questions, keys, label, file = 'vetmock', className = 'vmx-btn vmx-btn-ghost vmx-btn-sm' }) {
  const lang = useShownLang();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  const [left, setLeft] = useState('');
  // A deck that took longer to make than a tap lasts waits here for the next one.
  const [ready, setReady] = useState(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // Another choice of questions, or of the language, is another deck. A choice is told by what it holds: a page may build it on every draw.
  const choice = questions ? questions.map((q) => historyKey(q.subject, q.id)).join() : [...keys].join();
  useEffect(() => { setReady(null); setSaid(''); setLeft(''); }, [choice, lang]);

  const give = async (deck) => {
    const app = inAppBrowser(navigator.userAgent);
    const how = await handFile(deck.file, { inApp: Boolean(app) });
    if (!alive.current) return;
    setReady(how === 'tap' ? deck : null);
    setLeft(deck.noFigure && how !== 'leave' ? `ไม่ได้ส่ง ${deck.noFigure} ข้อที่ภาพประกอบอยู่ในเครื่องนี้เท่านั้น` : '');
    setSaid({
      shared: `ส่งแล้ว ${deck.count} การ์ด เปิดเด็ค VetMock ใน Anki ได้เลย`,
      saved: touch() ? `บันทึกแล้ว ${deck.count} การ์ด แตะไฟล์ที่ดาวน์โหลดเพื่อเปิดใน Anki` : `ดาวน์โหลดแล้ว ${deck.count} การ์ด เปิดไฟล์นี้เพื่อเพิ่มลง Anki`,
      leave: `เบราว์เซอร์ของ ${APP_NAMES[app] || 'แอปนี้'} ส่งไฟล์ออกไม่ได้ เปิด vetmock.com ใน Safari หรือ Chrome แล้วลองอีกครั้ง`,
    }[how] || '');
  };

  const press = async () => {
    if (busy) return;
    if (ready) { give(ready); return; }
    setBusy(true); setSaid(''); setLeft('');
    try {
      const [{ ankiDeck }, bank] = await Promise.all([
        import('../lib/anki-export.js'),
        questions?.map((q) => q.original || q) || fromBank(keys),
      ]);
      const deck = await ankiDeck(lang === 'en' ? await inEnglish(bank) : bank, { subjectName: (id) => NAMES.get(id), lang, name: file });
      if (!alive.current) return;
      if (deck.file) await give(deck);
      else setSaid('ไม่มีข้อที่ส่งเข้า Anki ได้ในชุดนี้');
    } catch {
      if (alive.current) setSaid('เตรียมไฟล์ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง');
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  return (
    <div className="vmx-anki">
      <button type="button" className={`${className} vmx-anki-go`} aria-busy={busy} onClick={press}>
        <img src="/brand/anki.svg" alt="" width="20" height="20" decoding="async" />
        {busy ? 'กำลังทำการ์ด…' : ready ? 'พร้อมแล้ว แตะเพื่อเปิดใน Anki' : label}
      </button>
      <p className="vmx-anki-said" role="status"><span>{said}</span>{left && <> <span>{left}</span></>}</p>
    </div>
  );
}
