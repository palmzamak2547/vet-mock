// ============================================================
// WikiShelves: the VetWiki index as a library, one shelf per year
// ============================================================
// Each subject is a volume on its year's shelf. Its thickness is its number
// of topics and its height its number of subsections, counted at build time
// (lib/vetwiki/shelf.generated.js), so the index still loads no article. A
// spine pulls its volume out: the contents card opens under the shelf, and
// Escape or "ปิดเล่ม" puts it back with focus on the spine. The cloth is the
// subject's bookplate paper turned into cloth, light or dark with the theme.
// Under the first shelf the picture books face the reader: one for each
// collection of real pictures.
// ============================================================

import { Fragment, useEffect, useState } from 'react';
import { SHELF_SUBJECTS } from '../lib/vetwiki/shelf.generated.js';
import { PICTURE_BOOKS, PLATE_COUNTS } from '../lib/vetwiki/shelf-more.generated.js';
import { SUBJECT_COVERS } from '../data/subject-covers.js';
import { motionIsReduced } from '../lib/motion-preferences.js';
import { keepWords } from '../lib/richtext.jsx';
import { thaiDay } from '../lib/vetwiki/thai-day.js';
import { uiText, useShownLang } from '../lib/ui-lang.js';
import '../styles-wiki-shelves.css';

// The open volume belongs to this history entry, so Back from a chapter finds
// it open where it was; a fresh visit to the index starts with every volume in.
const pulledInHistory = () => {
  try { return window.history?.state?.vetwikiPulled || null; } catch { return null; }
};
const rememberPulled = (id) => {
  try { window.history?.replaceState({ ...(window.history.state || {}), vetwikiPulled: id }, ''); } catch { /* kept for this view only */ }
};

/** Spine size in px: thickness reads as page count, height as depth. */
export function spineSize({ topics = 0, sections = 0 } = {}) {
  // 1.5 px a topic from three up, never under the 44 px touch floor.
  const width = 44 + 1.5 * Math.max(0, topics - 3);
  // Subsections run from 20 to 239: on a logarithm the deepest stays in reach.
  const height = Math.round(180 + 32.25 * Math.log(Math.max(20, sections) / 20));
  return { width, height };
}

/** What a spine can carry: the name before a comma or a bracket. */
export function spineLabel(name) {
  return String(name || '').split(/,\s|\s\(/)[0].replace(/^Veterinary (?=[A-Z])/, '');
}

/**
 * The spine title's size: 15 px, or smaller until the label fits the spine
 * (56 px are kept for the bands and the count), never under 14 px for Thai
 * or 13 px for Latin. Widths in em per base character, marks taking none.
 */
/** The label's size on its spine, and whether it takes two lines of it: names in English are up to twice as long. */
export function spineType(label, height) {
  const bases = [...String(label).replace(/\p{M}/gu, '')];
  const em = bases.reduce((w, ch) => w + (/\p{Script=Thai}/u.test(ch) ? 0.62 : 0.55), 0) || 1;
  const thai = bases.some((ch) => /\p{Script=Thai}/u.test(ch));
  const size = Math.max(thai ? 14 : 13, Math.min(15, Math.floor((height - 56) / em)));
  return { size, long: size * em > height - 56 };
}

const n = (v) => Number(v || 0).toLocaleString('en-US');


/** The library's pictures of a pulled-out volume (shelf-plates.generated.js), in places kept for them until they are here. */
function usePlates(id) {
  const count = PLATE_COUNTS[id] || 0;
  const [got, setGot] = useState(null); // with the volume they are of: the next one pulled out takes the same place on the page
  useEffect(() => {
    if (!count) return undefined;
    let live = true;
    import('../lib/vetwiki/shelf-plates.generated.js').then(({ PLATES }) => PLATES[id] || [], () => []).then((all) => { if (live) setGot({ id, all }); });
    return () => { live = false; };
  }, [id, count]);
  return got?.id === id ? got.all : Array.from({ length: count }, () => null);
}

/** A link into another page of the site that Back leads out of, and that opens in a tab of its own when asked. */
function toPage(view, path) {
  return {
    href: path,
    onClick: (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      window.dispatchEvent(new CustomEvent('vmx-open-library', { detail: { view, path: view === 'tissues' ? path : undefined } }));
    },
  };
}

function Volume({ id, name, topics, onOpenTopic, onClose, isRead, isListed }) {
  const s = SHELF_SUBJECTS[id];
  const plates = usePlates(id);
  // Out of the topics the reading list holds: a VetWiki-only page cannot be
  // marked, and "6 of 7" could never become 7.
  const listed = topics.filter(isListed);
  const read = listed.filter(isRead).length;
  const cover = SUBJECT_COVERS[id];
  return (
    <div className="vw-volume" id={`vw-volume-${id}`} role="region" aria-label={`สารบัญเล่ม ${name}`}
      style={{ '--vw-cloth': s.cloth.light, '--vw-cloth-dark': s.cloth.dark }}>
      <div className="vw-volume-cover" aria-hidden="true">
        {cover?.src && <span className="vw-volume-plate" style={{ '--vw-plate': `url(${cover.src})` }} />}
        <span className="vw-volume-cover-title">{spineLabel(name)}</span>
      </div>
      <div className="vw-volume-body">
        <h3 className="vw-volume-title">{name}</h3>
        <ul className="vw-volume-facts">
          <li><b>{n(s.topics)}</b> หัวข้อ</li>
          {s.newestReview && <li>ตรวจทานล่าสุด {thaiDay(s.newestReview)}</li>}
          {read > 0 && <li className="is-read">อ่านแล้ว <b>{n(read)}</b> จาก {n(listed.length)}</li>}
        </ul>
        {plates.length > 0 && (
          <ul className="vw-volume-plates" aria-label="ภาพจริงของวิชานี้ในคลังภาพ">
            {plates.map((plate, i) => (plate ? (
              <li key={plate[0]}><a {...toPage('tissues', `/app/tissues#${plate[0]}`)} title={plate[1]}><img src={`/figures/tissues/${plate[2]}`} alt={plate[1]} width="84" height="84" decoding="async" /></a></li>
            ) : <li key={i} />))}
          </ul>
        )}
        <ol className="vw-volume-chapters">
          {topics.map((t, i) => (
            <li key={t.id}>
              <button type="button" onClick={() => onOpenTopic(t.id)}>
                <span className="vw-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <span>{keepWords(t.title)}</span>
                {isRead(t) && <span className="vw-read-mark">อ่านแล้ว</span>}
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={onClose}>ปิดเล่ม</button>
      </div>
    </div>
  );
}

/**
 * @param {{ years: Array<[number, string[]]>, ownYear: number|null,
 *   topicsBySubject: Map<string, Array<{id,title}>>, subjectInfo: (id) => {name, code},
 *   onOpenTopic: (id) => void }} props
 */
export default function WikiShelves({ years, ownYear, topicsBySubject, subjectInfo, onOpenTopic, isRead = () => false, isListed = () => true }) {
  useShownLang(); // the spines are set anew for names in English
  const anyRead = years.some(([, ids]) => ids.some((id) => (topicsBySubject.get(id) || []).some(isRead)));
  const [pulled, setPulled] = useState(() => {
    const id = typeof window === 'undefined' ? null : pulledInHistory();
    return id && SHELF_SUBJECTS[id] && years.some(([, ids]) => ids.includes(id)) ? id : null;
  });
  const [said, setSaid] = useState('');
  const spineOf = (id) => (typeof document === 'undefined' ? null : document.getElementById(`vw-spine-${id}`));
  const pull = (id) => {
    const next = pulled === id ? null : id;
    setPulled(next);
    rememberPulled(next);
    setSaid(next ? `เปิดเล่ม ${subjectInfo(next).name} มี ${SHELF_SUBJECTS[next]?.topics || 0} หัวข้อ` : 'ปิดเล่มแล้ว');
  };
  const putBack = () => {
    const id = pulled;
    setPulled(null);
    rememberPulled(null);
    setSaid('ปิดเล่มแล้ว');
    spineOf(id)?.focus();
  };
  // A volume out of sight (opened below the fold, where a phone's shelf takes
  // up to three boards, or found open on the way Back) is brought up to its
  // top, smoothly unless motion is reduced, by the system or in the app.
  useEffect(() => {
    if (!pulled || typeof document === 'undefined') return;
    const el = document.getElementById(`vw-volume-${pulled}`);
    const r = el?.getBoundingClientRect();
    if (!r || (r.top < window.innerHeight - 120 && r.bottom > 88)) return;
    el.scrollIntoView({ block: 'start', behavior: motionIsReduced() ? 'auto' : 'smooth' });
  }, [pulled]);
  // Escape puts the open volume back from anywhere on the page: Safari does
  // not focus a button it clicks, so a key event never reached the shelves.
  useEffect(() => {
    if (!pulled || typeof document === 'undefined') return undefined;
    const esc = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) putBack(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  });

  // Arrow keys walk the spines (each shelf is one Tab stop).
  const onKeyDown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const row = [...e.currentTarget.querySelectorAll('.vw-spine')];
    const at = row.indexOf(document.activeElement);
    if (at < 0) return;
    e.preventDefault();
    row[Math.max(0, Math.min(row.length - 1, at + (e.key === 'ArrowRight' ? 1 : -1)))]?.focus();
  };

  return (
    <div className="vw-library" onKeyDown={onKeyDown}>
      <p className="vmx-sr-only" role="status" aria-live="polite">{said}</p>
      {years.map(([year, ids], shelfIndex) => {
        // One Tab stop a shelf (its open volume's spine, or its first), so
        // Tab reaches an open volume's chapters next instead of after every
        // spine left on the shelf; the arrow keys walk the spines.
        const stop = ids.includes(pulled) ? pulled : ids.find((id) => SHELF_SUBJECTS[id]);
        return (
        <Fragment key={year}>
        <section className="vw-shelf" aria-labelledby={`vw-shelf-${year}`}>
          <h2 className="vw-year" id={`vw-shelf-${year}`}>
            {year ? `ปี ${year}` : 'วิชาอื่น'}
            {year && year === ownYear ? <small>ปีของคุณ</small> : null}
            <small>{ids.length} เล่ม</small>
          </h2>
          <ul className="vw-spines" style={{ '--vw-row-h': `${Math.max(0, ...ids.map((id) => (SHELF_SUBJECTS[id] ? spineSize(SHELF_SUBJECTS[id]).height : 0)))}px` }}>
            {ids.map((id) => {
              const s = SHELF_SUBJECTS[id];
              if (!s) return null;
              const { width, height } = spineSize(s);
              const { name } = subjectInfo(id);
              const label = spineLabel(uiText(name)), type = spineType(label, height);
              // A ribbon in a volume with a topic marked read in รายการอ่าน.
              const read = (topicsBySubject.get(id) || []).filter(isRead).length;
              return (
                <li key={id} style={{
                  '--vw-spine-w': `${width}px`, '--vw-spine-h': `${height}px`, '--vw-spine-type': `${type.size}px`,
                  '--vw-cloth': s.cloth.light, '--vw-cloth-dark': s.cloth.dark,
                }}>
                  <button
                    type="button"
                    id={`vw-spine-${id}`}
                    className={`vw-spine${type.long ? ' is-long' : ''}`}
                    aria-expanded={pulled === id}
                    aria-controls={pulled === id ? `vw-volume-${id}` : undefined}
                    aria-label={`${name}, ${s.topics} หัวข้อ${read ? `, อ่านแล้ว ${read} หัวข้อ` : ''}`}
                    tabIndex={id === stop ? 0 : -1}
                    onClick={() => pull(id)}
                  >
                    {read > 0 && <span className="vw-spine-ribbon" aria-hidden="true" />}
                    <span className="vw-spine-title" aria-hidden="true">{label}</span>
                    <span className="vw-spine-count" aria-hidden="true">{s.topics}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {pulled && ids.includes(pulled) && (
            <Volume
              id={pulled}
              {...subjectInfo(pulled)}
              topics={topicsBySubject.get(pulled) || []}
              onOpenTopic={onOpenTopic}
              onClose={putBack}
              isRead={isRead}
              isListed={isListed}
            />
          )}
        </section>
        {shelfIndex === 0 && <PictureBooks />}
        </Fragment>
        );
      })}
      {anyRead && <p className="vw-shelf-legend">มีหัวข้อที่อ่านแล้ว</p>}
    </div>
  );
}

/** The collections of real pictures as books that face the reader, each with one of its own pictures on the cover. */
export function PictureBooks() {
  return (
    <section className="vw-shelf vw-plates" aria-labelledby="vw-plates-head">
      <h2 className="vw-year" id="vw-plates-head">สมุดภาพ<small>{PICTURE_BOOKS.length} เล่ม</small></h2>
      <ul>
        {PICTURE_BOOKS.map(({ id, view, path, th, count, unit, cover }) => (
          <li key={id}>
            <a {...toPage(view, path)}>
              <span className="vw-plates-cover">
                <img src={`/${cover}`} alt="" width="240" height="312" loading="lazy" decoding="async" />
                <span className="vw-plates-title">{th}</span>
              </span>
              <span className="vw-plates-count">{`${n(count)} ${unit}`}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
