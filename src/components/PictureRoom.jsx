// A picture on the whole screen, with what it shows beside it and its neighbours a stroke away. Opened from the tissue
// library, and from the slide pictures under a note or a VetWiki section.
import { useEffect, useMemo, useState } from 'react';
import { useShownLang } from '../lib/ui-lang.js';
import { itemsOf, kinOf, shelfOf } from '../lib/tissues.js';
import NavIcon from './NavIcon.jsx';
import DrillShell from './DrillShell.jsx';
import PictureStage from './PictureStage.jsx';
import PaperSource from './PaperSource.jsx';
import TissueTile from './TissueTile.jsx';

// The marks that authors draw on a picture, by their English names in the data. "Yellow arrows" is this arrow in yellow.
const MARKS = {
  arrow: <path d="M2 6h13V2l11 6-11 6v-4H2z" />,
  arrowhead: <path d="m5 2 19 6-19 6 5-6z" />,
  asterisk: <path className="is-line" d="M14 2v12M8.8 5l10.4 6m0-6L8.8 11" />,
  oval: <ellipse className="is-line" cx="14" cy="8" rx="11" ry="6" />,
  ring: <circle className="is-line" cx="14" cy="8" r="6.5" />,
  'dashed ring': <circle className="is-line" cx="14" cy="8" r="6.5" strokeDasharray="3.4 2" />,
  box: <path className="is-line" d="M5 2h18v12H5z" />,
  star: <path d="m14 .8 2.2 4.9 5.3.6-4 3.5 1.2 5.2-4.7-2.7L9.3 15l1.2-5.2-4-3.5 5.3-.6z" />,
  cast: <circle cx="14" cy="8" r="6" />,
  inset: <path className="is-line" d="M4 2h20v12H4zM15 2v6h9" />,
};
const MARK = new RegExp(`^(?:(yellow|red|orange|blue|black|white) )?(${Object.keys(MARKS).join('|')})s?$`, 'i');

/** What the marks on a picture point at, one to a row, each beside a drawing of itself. */
function Legend({ mark, say }) {
  const english = mark.en.split('\n');
  return (
    <ul className="vmx-pic-legend">
      {mark.th.split('\n').map((line, i) => {
        const [[key, means], [keyEn, meansEn]] = [line, english[i]].map((text) => { const at = text.indexOf(': '); return at < 0 ? [null, text] : [text.slice(0, at), text.slice(at + 2)]; });
        const [, colour, shape] = MARK.exec(keyEn) || [];
        const name = key && say({ th: key, en: keyEn });
        return (
          <li key={line}>
            {shape && <svg viewBox="0 0 28 16" aria-hidden="true" data-colour={colour?.toLowerCase()}>{MARKS[shape.toLowerCase()]}</svg>}
            {name && (shape ? <span className="vmx-sr-only">{name}</span> : <b>{name}</b>)}
            {say({ th: means, en: meansEn })}
          </li>
        );
      })}
    </ul>
  );
}

/** What a tissue's row says about one picture: what to look for, what its marks point at, and the slide or the paper it was taken from. */
export function PictureFacts({ tissue, picture, english }) {
  const say = (words) => <span lang={english ? 'en' : undefined}>{english ? words.en : words.th}</span>;
  return (
    <>
      <p className="vmx-pic-see" lang={english ? 'en' : undefined}>{english ? tissue.see.en : tissue.see.th}</p>
      {(picture.slide || picture.stain || picture.made || picture.animal || picture.mark) && (
        <dl className="vmx-pic-facts">
          {picture.slide && <div><dt>ชื่อสไลด์</dt><dd lang="en">{picture.slide}</dd></div>}
          {picture.animal && <div><dt>สัตว์</dt><dd>{say(picture.animal)}</dd></div>}
          {picture.stain && <div><dt>ย้อม</dt><dd lang="en">{picture.stain}</dd></div>}
          {picture.made && <div><dt>วิธีเตรียม</dt><dd>{say(picture.made)}</dd></div>}
          {picture.mark && <div className="vmx-pic-mark"><dt className="vmx-sr-only">เครื่องหมายบนภาพ</dt><dd><Legend mark={picture.mark} say={say} /></dd></div>}
        </dl>
      )}
      {picture.source && <PaperSource source={picture.source} className="vmx-pic-source" />}
    </>
  );
}

/** How many small pictures stand beside each other: all of them up to six, then rows as even as they come. */
const across = (count) => Math.ceil(count / Math.ceil(count / 6));

/**
 * `items`: { src, thumb, width, height, tissue?, picture? }, in the order a stroke turns them. Those that show one
 * tissue stand together on the strip; pictures without one stand on it all together. `door(item)`: the button under
 * the words, { label, go }, or null. Below them stand the tissues to compare with: a tap turns the room to that one.
 */
export default function PictureRoom({ items: given, start = 0, title, door, onClose }) {
  const [group, setGroup] = useState(null); // the group that a tap on one of its tissues led to
  const items = group || given;
  const [at, setAt] = useState(start);
  const english = useShownLang() === 'en';
  const item = items[at], { tissue } = item;
  const near = items.map((other, index) => ({ other, index })).filter(({ other }) => other.tissue === tissue);
  const kin = useMemo(() => (tissue ? kinOf(tissue.id) : []), [tissue]);
  const place = near.findIndex(({ index }) => index === at);
  const [came, setCame] = useState(0);
  const [bare, setBare] = useState(false); // a tap on the picture gives it the whole screen, and another the words again
  const [ready, setReady] = useState('');
  const turn = (by) => { setCame(by); setAt((now) => Math.min(items.length - 1, Math.max(0, now + by))); };
  const toKin = (id) => {
    const at = (list) => list.findIndex((one) => one.tissue?.id === id);
    const next = at(items) < 0 ? itemsOf(shelfOf(id).rows.filter((row) => row.group === kin.find((one) => one.id === id).group)) : items;
    if (next !== items) setGroup(next);
    setCame(0);
    setAt(at(next));
  };
  // Its neighbours are fetched once this one stands, so a stroke turns to a picture and not to a wait.
  useEffect(() => {
    if (ready !== item.src || navigator.connection?.saveData) return;
    for (const other of [items[at + 1], items[at - 1]]) if (other) new Image().src = other.src;
  }, [ready, item, items, at]);
  const name = tissue ? (english ? <span lang="en">{tissue.en}</span> : tissue.th) : title;
  const way = door?.(item);
  const onKeyDown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    // On a picture that was brought closer the arrows move the picture itself.
    if (event.target.hasAttribute?.('data-near')) return;
    event.preventDefault();
    turn(event.key === 'ArrowRight' ? 1 : -1);
  };
  return (
    <DrillShell title={name} at={tissue?.id} onClose={onClose} onKeyDown={onKeyDown} aside={near.length > 1 && <output className="vmx-drill-count">{place + 1} / {near.length}</output>}>
      <div className="vmx-drill-run vmx-pic-room" data-bare={bare || undefined}>
        <PictureStage key={item.src} picture={item} label={`ภาพขยาย ${tissue ? (english ? tissue.en : tissue.th) : item.alt || ''}`.trim()} onTurn={turn} turns={{ on: at < items.length - 1, back: at > 0 }} came={came || undefined} onLeave={onClose} onTap={() => setBare((now) => !now)} onReady={() => setReady(item.src)}>
          <button type="button" className="vmx-pic-turn is-back" aria-label="ภาพก่อนหน้า" disabled={at === 0} onClick={() => turn(-1)}><NavIcon name="back" size={22} /></button>
          <button type="button" className="vmx-pic-turn is-on" aria-label="ภาพถัดไป" disabled={at === items.length - 1} onClick={() => turn(1)}><NavIcon name="back" size={22} /></button>
        </PictureStage>
        <section className="vmx-drill-ask">
          {tissue && !english && tissue.en !== tissue.th && <h3 lang="en">{tissue.en}</h3>}
          {tissue ? <PictureFacts tissue={tissue} picture={item.picture} english={english} /> : <p className="vmx-pic-see">{item.alt}</p>}
          {near.length > 1 && (
            <ul className="vmx-pic-strip" style={{ gridTemplateColumns: `repeat(${across(near.length)}, minmax(0, 80px))` }}>
              {near.map(({ other, index }, i) => (
                <li key={other.src}>
                  <button type="button" aria-label={`ภาพที่ ${i + 1}`} aria-current={index === at || undefined} onClick={() => { setCame(0); setAt(index); }}>
                    <img src={other.thumb || other.src} style={{ objectPosition: other.picture?.focus }} alt="" width="80" height="80" loading="lazy" decoding="async" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {way && <button type="button" className="vmx-btn vmx-btn-ghost vmx-pic-door" onClick={way.go}>{way.label}</button>}
          {kin.length > 0 && (
            <section className="vmx-pic-kin" aria-labelledby="vmx-pic-kin">
              <h4 id="vmx-pic-kin">เทียบกับ</h4>
              <ul className="vmx-tis-wall" data-shelf={shelfOf(tissue.id).id}>{kin.map((one) => <TissueTile key={one.id} {...{ tissue: one, english }} onOpen={toKin} />)}</ul>
            </section>
          )}
        </section>
      </div>
    </DrillShell>
  );
}
