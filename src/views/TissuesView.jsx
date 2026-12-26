// คลังภาพเนื้อเยื่อ: the histology pictures of our own slides, named and hung by organ. The names, what to look for and
// the slide of every picture are in src/data/tissues.js.
import { useEffect, useMemo, useRef, useState } from 'react';
import { GROUPS, TISSUES } from '../data/tissues.js';
import { slideImageSize } from '../data/slide-image-sizes.generated.js';
import { askable, findTissues, pictureSrc, rowOf, thumbSrc } from '../lib/tissues.js';
import { sectionId } from '../lib/vetwiki/schema.js';
import { isPlainObject, readStoredJson } from '../lib/stored-json.js';
import { useBackCloses } from '../hooks/useBackCloses.js';
import { useEntryState } from '../hooks/useEntryState.js';
import { useShownLang } from '../lib/ui-lang.js';
import BackBar from '../components/BackBar.jsx';
import NavIcon from '../components/NavIcon.jsx';
import PictureRoom from '../components/PictureRoom.jsx';
import TissueDrill from '../components/TissueDrill.jsx';
import RingMeter from '../components/charts/RingMeter.jsx';

const KEY = 'vmx-tissues-known';
const PICTURES = TISSUES.reduce((n, tissue) => n + tissue.pictures.length, 0);
const readKnown = () => readStoredJson(KEY, {}, { accept: isPlainObject });

function itemsOf(tissues) {
  return rowOf(tissues).map(({ tissue, picture }) => {
    const src = pictureSrc(picture), [width, height] = slideImageSize(src) || [1400, 730];
    return { src, thumb: thumbSrc(picture), width, height, tissue, picture };
  });
}

function Tile({ tissue, english, known, onOpen }) {
  return (
    <li>
      <button type="button" onClick={() => onOpen(tissue.id)}>
        <span className="vmx-tis-frame"><img src={thumbSrc(tissue.pictures[0])} alt="" width="300" height="225" loading="lazy" decoding="async" /></span>
        {tissue.pictures.length > 1 && <span className="vmx-tis-many" role="img" aria-label={`${tissue.pictures.length} ภาพ`}>{tissue.pictures.length}</span>}
        {known && <span className="vmx-tis-known" role="img" aria-label="ทายถูกแล้ว"><NavIcon name="check" size={16} /></span>}
        {english ? <strong lang="en">{tissue.en}</strong> : <strong>{tissue.th}</strong>}
        {!english && tissue.en !== tissue.th && <em lang="en">{tissue.en}</em>}
      </button>
    </li>
  );
}

export default function TissuesView({ goHome, onOpenNotes }) {
  const english = useShownLang() === 'en';
  const say = (item) => (english ? item.en : item.th);
  const [group, setGroup] = useEntryState('tissue-group', 'all');
  const [typed, setTyped] = useEntryState('tissue-typed', '');
  const [known, setKnown] = useState(readKnown);
  const [at, setAt] = useState(null);
  const room = useBackCloses(), drill = useBackCloses(), rail = useRef(null);

  const inGroup = useMemo(() => TISSUES.filter((tissue) => group === 'all' || tissue.group === group), [group]);
  const found = useMemo(() => findTissues(typed, inGroup), [typed, inGroup]);
  const items = useMemo(() => itemsOf(found.some((tissue) => tissue.id === at) ? found : TISSUES), [found, at]);
  // A small group has too few pictures without a printed name for a round of its own.
  const played = askable(group).length >= 4 ? group : 'all';
  const asked = askable(played), learned = asked.filter((tissue) => known[tissue.id]).length;

  const open = (id) => { setAt(id); room.show(); };
  useEffect(() => {
    // /app/tissues#spleen, from a note or a shared link: that tissue opens over the wall, once.
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!TISSUES.some((tissue) => tissue.id === id)) return;
    window.history.replaceState(window.history.state, '', window.location.pathname);
    open(id);
  }, []);
  useEffect(() => {
    const chosen = rail.current?.querySelector('[aria-pressed="true"]');
    if (chosen) rail.current.scrollLeft = chosen.offsetLeft - (rail.current.clientWidth - chosen.offsetWidth) / 2;
  }, [group]);
  const learn = (id, right) => setKnown((now) => {
    const next = { ...now, [id]: right };
    try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* the marks are only a help; the round itself is on screen */ }
    return next;
  });
  const door = ({ tissue, picture }) => {
    const [deck, heading] = picture.under || tissue.note;
    return { label: 'อ่านในสรุป', go: () => room.hide(() => onOpenNotes('vet-histo', `histo--${deck}`, sectionId('vet-histo', `histo--${deck}`, heading))) };
  };
  const chip = (id, name) => <button key={id} type="button" aria-pressed={group === id} onClick={() => setGroup(id)}>{name}</button>;
  const wall = (tissues) => (
    <ul className="vmx-tis-wall">
      {tissues.map((tissue) => <Tile key={tissue.id} {...{ tissue, english }} known={known[tissue.id]} onOpen={open} />)}
    </ul>
  );
  return (
    <div className="vmx-tis">
      <BackBar onBack={goHome} label="หน้าแรก" mochi={false} />
      <header className="vmx-tis-head">
        <div>
          <h1>คลังภาพเนื้อเยื่อ</h1>
          <p>{`${PICTURES} ภาพจากสไลด์ Histology ที่ใช้เรียนจริง`}</p>
        </div>
        <button type="button" className="vmx-tis-play" onClick={drill.show}>
          <RingMeter value={asked.length ? (learned / asked.length) * 100 : 0} size={52} stroke={6}><NavIcon name="target" size={22} /></RingMeter>
          <span><strong>ทายชื่อเนื้อเยื่อ</strong><span>{`ทายถูกแล้ว ${learned} จาก ${asked.length}`}</span></span>
        </button>
      </header>
      <label className="vmx-tis-find">
        <NavIcon name="search" size={20} />
        <input type="search" value={typed} onChange={(event) => setTyped(event.target.value)} placeholder="ค้นชื่อเนื้อเยื่อหรือชื่อสไลด์" aria-label="ค้นภาพเนื้อเยื่อ" enterKeyHint="search" autoComplete="off" />
      </label>
      <div className="vmx-tis-groups" role="group" aria-label="เลือกระบบ" ref={rail}>
        {chip('all', 'ทั้งหมด')}
        {GROUPS.map((item) => chip(item.id, say(item)))}
      </div>
      {found.length === 0 && <p className="vmx-tis-none" role="status">ไม่พบชื่อนี้ ลองพิมพ์ให้สั้นลง</p>}
      {group === 'all' && !typed ? GROUPS.map((item) => (
        <section key={item.id} aria-labelledby={`vmx-tis-${item.id}`}>
          <h2 id={`vmx-tis-${item.id}`} lang={english ? 'en' : undefined}>{say(item)}</h2>
          {wall(TISSUES.filter((tissue) => tissue.group === item.id))}
        </section>
      )) : wall(found)}
      {room.open && at && <PictureRoom items={items} start={items.findIndex((item) => item.tissue.id === at)} door={door} onClose={() => room.hide()} />}
      {drill.open && <TissueDrill group={played} known={known} onKnown={learn} onSee={(id) => drill.hide(() => open(id))} onClose={() => drill.hide()} />}
    </div>
  );
}
