// คลังภาพแล็บ: pictures of the microscope, named and hung on shelves: the tissues by organ and the microbes by kind, both
// out of our own slides, the lesions out of openly licensed papers, and whole organs out of a museum of anatomy. The
// names, what to look for and the source of every picture are in the file of each shelf (SHELVES in src/lib/tissues.js).
import { useEffect, useMemo, useRef, useState } from 'react';
import { askable, countOf, findTissues, itemOf, noteOf, rowOf, shelfOf, SHELVES, thumbSrc } from '../lib/tissues.js';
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
const readKnown = () => readStoredJson(KEY, {}, { accept: isPlainObject });

const itemsOf = (tissues) => rowOf(tissues).map(({ tissue, picture }) => ({ ...itemOf(picture), tissue }));

function Tile({ tissue, english, known, onOpen }) {
  return (
    <li>
      <button type="button" onClick={() => onOpen(tissue.id)}>
        <span className="vmx-tis-frame"><img src={thumbSrc(tissue.pictures[0])} style={{ objectPosition: tissue.pictures[0].focus }} alt="" width="300" height="225" loading="lazy" decoding="async" /></span>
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
  const [shelfId, setShelf] = useEntryState('tissue-shelf', SHELVES[0].id);
  const shelf = SHELVES.find((one) => one.id === shelfId) || SHELVES[0], TISSUES = shelf.rows, GROUPS = shelf.groups;
  const [group, setGroup] = useEntryState('tissue-group', 'all');
  const [typed, setTyped] = useEntryState('tissue-typed', '');
  const [known, setKnown] = useState(readKnown);
  const [at, setAt] = useState(null);
  const room = useBackCloses(), drill = useBackCloses(), rail = useRef(null);

  const inGroup = useMemo(() => TISSUES.filter((tissue) => group === 'all' || tissue.group === group), [TISSUES, group]);
  const found = useMemo(() => findTissues(typed, inGroup), [typed, inGroup]);
  const items = useMemo(() => itemsOf(found.some((tissue) => tissue.id === at) ? found : TISSUES), [TISSUES, found, at]);
  // A small group has too few pictures without a printed name for a round of its own.
  const played = askable(group, shelf).length >= 4 ? group : 'all';
  const asked = askable(played, shelf), learned = asked.filter((tissue) => known[tissue.id]).length;

  const toShelf = (id) => { setShelf(id); setGroup('all'); setTyped(''); };
  const open = (id, how) => { setAt(id); room.show(how); };
  useEffect(() => {
    // /app/tissues#spleen, from a note or a shared link: that tissue opens over its shelf, once. #microbes opens the shelf.
    const id = decodeURIComponent(window.location.hash.slice(1));
    const own = shelfOf(id) || SHELVES.find((one) => one.id === id);
    if (!own) return;
    window.history.replaceState(window.history.state, '', window.location.pathname);
    if (own !== shelf) toShelf(own.id);
    // Tapped on another page (a volume of VetWiki, a note, a part of the Atlas, which can be a document of its own),
    // one Back leads to that page again.
    const linked = window.history.state?.vmxBack || (window.history.length > 1 && document.referrer.startsWith(`${window.location.origin}/`));
    if (own.id !== id) open(id, { entry: !linked });
  }, []);
  useEffect(() => {
    const chosen = rail.current?.querySelector('[aria-pressed="true"]');
    if (chosen) rail.current.scrollLeft = chosen.offsetLeft - (rail.current.clientWidth - chosen.offsetWidth) / 2;
  }, [shelf, group]);
  const learn = (id, right) => setKnown((now) => {
    const next = { ...now, [id]: right };
    try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* the marks are only a help; the round itself is on screen */ }
    return next;
  });
  const door = ({ tissue, picture }) => {
    const note = noteOf(tissue, picture);
    if (!note) return null;
    const { subject, topic, heading } = note;
    return { label: 'อ่านในสรุป', go: () => room.hide(() => onOpenNotes(subject, topic, sectionId(subject, topic, heading))) };
  };
  const chip = (id, name) => {
    const first = TISSUES.find((tissue) => tissue.group === id);
    return (
      <button key={id} type="button" aria-pressed={group === id} onClick={() => setGroup(id)}>
        {first && <img src={thumbSrc(first.pictures[0])} alt="" width="28" height="28" loading="lazy" decoding="async" />}{name}
      </button>
    );
  };
  const wall = (tissues) => (
    <ul className="vmx-tis-wall" data-shelf={shelf.id}>
      {tissues.map((tissue) => <Tile key={tissue.id} {...{ tissue, english }} known={known[tissue.id]} onOpen={open} />)}
    </ul>
  );
  return (
    <div className="vmx-tis">
      <BackBar onBack={goHome} label="หน้าแรก" mochi={false} />
      <header className="vmx-tis-head">
        <div>
          <h1>คลังภาพแล็บ</h1>
          <p>{shelf.from}</p>
        </div>
        <button type="button" className="vmx-tis-play" onClick={drill.show}>
          <RingMeter value={asked.length ? (learned / asked.length) * 100 : 0} size={52} stroke={6}><NavIcon name="target" size={22} /></RingMeter>
          <span><strong>ทายชื่อจากภาพ</strong><span>{`ทายถูกแล้ว ${learned} จาก ${asked.length}`}</span></span>
        </button>
      </header>
      <div className="vmx-tis-shelves" role="group" aria-label="เลือกชั้นภาพ">
        {SHELVES.map((one) => (
          <button key={one.id} type="button" aria-pressed={one === shelf} onClick={() => toShelf(one.id)}>
            <span className="vmx-tis-fan" aria-hidden="true">{one.cover.map((id) => <img key={id} src={thumbSrc(one.rows.find((row) => row.id === id).pictures[0])} alt="" width="300" height="225" decoding="async" />)}</span>
            <strong lang={english ? 'en' : undefined}>{say(one)}</strong><span>{`${countOf(one)} ภาพ`}</span>
          </button>
        ))}
      </div>
      <label className="vmx-tis-find">
        <NavIcon name="search" size={20} />
        <input type="search" value={typed} onChange={(event) => setTyped(event.target.value)} placeholder="ค้นชื่อหรือคำที่จำได้" aria-label="ค้นภาพแล็บ" enterKeyHint="search" autoComplete="off" />
      </label>
      <div className="vmx-tis-groups" role="group" aria-label="เลือกหมวด" ref={rail}>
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
      {drill.open && <TissueDrill shelf={shelf} group={played} known={known} onKnown={learn} onSee={(id) => drill.hide(() => open(id))} onClose={() => drill.hide()} />}
    </div>
  );
}
