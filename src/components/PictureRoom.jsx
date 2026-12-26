// A picture on the whole screen, with what it shows beside it and its neighbours a stroke away. Opened from the tissue
// library, and from the slide pictures under a note or a VetWiki section.
import { useState } from 'react';
import { useShownLang } from '../lib/ui-lang.js';
import NavIcon from './NavIcon.jsx';
import DrillShell from './DrillShell.jsx';
import PictureStage from './PictureStage.jsx';
import PaperSource from './PaperSource.jsx';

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
          {picture.mark && <div className="vmx-pic-mark"><dt>เครื่องหมายบนภาพ</dt><dd>{say(picture.mark)}</dd></div>}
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
 * the words, { label, go }, or null.
 */
export default function PictureRoom({ items, start = 0, title, door, onClose }) {
  const [at, setAt] = useState(start);
  const english = useShownLang() === 'en';
  const item = items[at], { tissue } = item;
  const near = items.map((other, index) => ({ other, index })).filter(({ other }) => other.tissue === tissue);
  const place = near.findIndex(({ index }) => index === at);
  const turn = (by) => setAt((now) => Math.min(items.length - 1, Math.max(0, now + by)));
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
      <div className="vmx-drill-run vmx-pic-room">
        <PictureStage key={item.src} picture={item} label={`ภาพขยาย ${tissue ? (english ? tissue.en : tissue.th) : item.alt || ''}`.trim()} onTurn={turn}>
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
                  <button type="button" aria-label={`ภาพที่ ${i + 1}`} aria-current={index === at || undefined} onClick={() => setAt(index)}>
                    <img src={other.thumb || other.src} alt="" width="80" height="80" loading="lazy" decoding="async" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {way && <button type="button" className="vmx-btn vmx-btn-ghost vmx-pic-door" onClick={way.go}>{way.label}</button>}
        </section>
      </div>
    </DrillShell>
  );
}
