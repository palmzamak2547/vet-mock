// The wall of films: today's one large, the rest hung below. A film that was
// read keeps a ring; no diagnosis stands on the wall, so none is given away.
import { GROUPS, PARTS, filmSrc, said, thumbSrc } from '../../lib/film/cases.js';
import { useEntryState } from '../../hooks/useEntryState.js';
import { useShownLang } from '../../lib/ui-lang.js';
import NavIcon from '../NavIcon.jsx';

const FIRST = 12; // full rows of two, three, four and six

export default function FilmWall({ cases, readings, today, onOpen }) {
  const lang = useShownLang();
  const t = (pair) => said(pair, lang);
  const [group, setGroup] = useEntryState('film-group', 'all');
  const [every, setEvery] = useEntryState('film-every', false);
  const read = cases.filter((c) => readings[c.id]);
  const right = read.filter((c) => readings[c.id].right).length;
  const chosen = group === 'all' ? cases : cases.filter((c) => c.group === group);
  const shown = every || chosen.length <= FIRST + 2 ? chosen : chosen.slice(0, FIRST);
  const chip = (key, name) => (
    <button key={key} type="button" aria-pressed={group === key} onClick={() => setGroup(key)}>{name}</button>
  );
  return (
    <section className="vmx-film-wall" aria-labelledby="vmx-film-today">
      <button type="button" className="vmx-film-today" onClick={() => onOpen(today.id)}>
        <img src={filmSrc(today)} width={today.film.w} height={today.film.h} alt="" fetchPriority="high" />
        <span className="vmx-film-words">
          <span id="vmx-film-today">ฟิล์มวันนี้</span>
          <strong>{t(today.animal)}</strong>
          <span className="vmx-film-tease">{t(today.story)}</span>
          <span className="vmx-film-start">{readings[today.id] ? <span>ดูอีกครั้ง</span> : <span>อ่านฟิล์มนี้</span>}</span>
        </span>
      </button>

      <div className="vmx-film-count" role="img" aria-label={`อ่านแล้ว ${read.length} จาก ${cases.length} ฟิล์ม ถูก ${right}`}>
        {cases.map((c) => <i key={c.id} data-read={readings[c.id] ? (readings[c.id].right ? 'right' : 'wrong') : undefined} />)}
      </div>
      <p className="vmx-film-sum"><span>{`อ่านแล้ว ${read.length} จาก ${cases.length} ฟิล์ม`}</span>{read.length > 0 && <span>{`ถูก ${right}`}</span>}</p>

      <div className="vmx-film-groups" role="group" aria-label="เลือกกลุ่มสัตว์">
        {chip('all', 'ทั้งหมด')}
        {Object.keys(GROUPS).map((key) => chip(key, t(GROUPS[key])))}
      </div>

      <ul className="vmx-film-hung">
        {shown.map((c) => {
          const got = readings[c.id];
          return (
            <li key={c.id}>
              <button type="button" onClick={() => onOpen(c.id)}>
                <img src={thumbSrc(c)} width="320" height="320" alt="" loading="lazy" decoding="async" />
                <span><strong>{t(c.animal)}</strong>{t(PARTS[c.part])}</span>
                {got && <em data-right={got.right} role="img" aria-label={got.right ? 'อ่านถูกแล้ว' : 'อ่านแล้ว'}><NavIcon name={got.right ? 'check' : 'repeat'} size={14} /></em>}
              </button>
            </li>
          );
        })}
      </ul>
      {shown.length < chosen.length && (
        <button type="button" className="vmx-film-rest" onClick={() => setEvery(true)}>{`ดูอีก ${chosen.length - shown.length} ฟิล์ม`}</button>
      )}
    </section>
  );
}
