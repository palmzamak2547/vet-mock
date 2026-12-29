// What the site says of one word (src/lib/words.js): its picture first, then each meaning with the field it belongs to,
// then where to go on: the questions that use it, and the chapter that tells of it.
import { Suspense, useEffect, useState } from 'react';
import { importFresh } from '../lib/chunk-error.js';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import { itemsOf, noteOf } from '../lib/tissues.js';
import { useShownLang } from '../lib/ui-lang.js';
import { sectionId } from '../lib/vetwiki/schema.js';
import { useWords } from '../lib/words-english.js';
import { useBackCloses } from '../hooks/useBackCloses.js';
import NavIcon from './NavIcon.jsx';
import WordMeaning from './WordMeaning.jsx';

const PictureRoom = lazyWithRetry(() => import('./PictureRoom.jsx'));

/** What stands over a meaning: whose word it is, or what a line about a picture tells. */
const headOf = ({ see, field, topic }) => (see ? { th: 'จุดสังเกต', en: 'What to look for' } : field || (topic ? { th: 'โรคสัตว์สู่คน', en: 'Zoonoses' } : { th: 'ทั่วไป', en: 'General' }));

let related = null;
const loadRelated = () => importFresh(() => import('../data/glossary-related.generated.js')).then((m) => { related = m.GLOSSARY_RELATED; return related; });

/** `leave(then)`: what closes the sheet that holds the card before the page changes; beside the list there is none. */
export default function WordCard({ word, leave, onOpenNotes }) {
  const english = useShownLang() === 'en';
  const words = useWords(word.meanings.filter(({ see }) => !see).map(({ key }) => key));
  const [index, setIndex] = useState(related);
  const asks = word.meanings.some(({ from }) => from === 'card');
  useEffect(() => {
    if (!asks || index) return undefined;
    let alive = true;
    loadRelated().then((all) => { if (alive) setIndex(all); }, () => {}); // without it the card has its meaning and no such button
    return () => { alive = false; };
  }, [asks, index]);
  const room = useBackCloses(), [at, setAt] = useState(0);
  const items = itemsOf(word.rows);
  const ids = index ? [...new Set(word.meanings.flatMap(({ from, key }) => (from === 'card' && index[key]) || []))] : [];
  const chapters = [...new Map([
    ...word.meanings.filter(({ topic }) => topic).map(({ topic }) => [topic, { subject: 'zoonoses', topic }]),
    ...word.rows.map((row) => noteOf(row, row.pictures[0])).filter(Boolean).map((note) => [note.topic, note]),
  ]).values()];
  return (
    <>
      {items.length > 0 && (
        <ul className="vmx-word-pics" data-many={items.length > 1 || undefined}>
          {items.slice(0, 3).map((item, i) => (
            <li key={item.src}>
              <button type="button" aria-label={`เปิดภาพ ${english ? item.tissue.en : item.tissue.th}`} onClick={() => { setAt(i); room.show(); }}>
                <img src={i || items.length > 1 ? item.thumb : item.src} alt="" width={item.width} height={item.height} style={{ objectPosition: item.picture.focus }} decoding="async" />
                {i === 2 && items.length > 3 && <span aria-hidden="true">+{items.length - 3}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <dl className="vmx-word-means">
        {word.meanings.map((meaning) => (
          <div key={meaning.key}>
            {(meaning.field || meaning.see || word.meanings.length > 1) && <dt lang={english ? 'en' : undefined}>{headOf(meaning)[english ? 'en' : 'th']}</dt>}
            {meaning.see
              ? <dd lang={english ? 'en' : 'th'}>{english ? meaning.see.en : meaning.see.th}</dd>
              : <dd><WordMeaning words={words} id={meaning.key} short={meaning.short} long={meaning.long} /></dd>}
          </div>
        ))}
      </dl>
      <div className="vmx-word-doors">
        {ids.length > 0 && (
          <button type="button" className="vmx-btn vmx-btn-primary" onClick={() => leave(() => window.dispatchEvent(new CustomEvent('vmx:open-related-qs', { detail: { ids } })))}>
            {`ฝึก ${ids.length} ข้อที่ใช้คำนี้`}
          </button>
        )}
        {chapters.slice(0, 2).map(({ subject, topic, heading }) => (
          <button key={topic} type="button" className="vmx-btn vmx-btn-ghost" onClick={() => leave(() => onOpenNotes(subject, topic, heading && sectionId(subject, topic, heading)))}><NavIcon name="note" size={18} />อ่านในสรุป</button>
        ))}
      </div>
      {room.open && <Suspense fallback={null}><PictureRoom items={items} start={at} onClose={() => room.hide()} /></Suspense>}
    </>
  );
}
