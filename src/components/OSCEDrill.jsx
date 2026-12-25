// The OSCE drill: a station with its bell. Alone, the student says each step before opening it and marks whether it
// came to mind; with a friend, the friend ticks what is done. Both ways end in one weighted score, kept for the
// last three rounds of a station on this device.
import { useEffect, useMemo, useRef, useState } from 'react';
import { reportFailure } from '../lib/report-failure.js';
import { isPlainObject, readStoredJson } from '../lib/stored-json.js';
import { useBackCloses } from '../hooks/useBackCloses.js';
import { useShownLang } from '../lib/ui-lang.js';
import { PLATES } from '../data/name-plates.generated.js';
import { OSCE_CHECKLISTS } from '../data/osce-checklists.js';
import RingMeter from './charts/RingMeter.jsx';
import DrillIcon from './drill-icons.jsx';
import DrillShell from './DrillShell.jsx';
import OrganPlate from './OrganPlate.jsx';
import NavIcon from './NavIcon.jsx';

const ATTEMPTS_KEY = 'vmx-osce-attempts';
const readAttempts = () => readStoredJson(ATTEMPTS_KEY, {}, { accept: isPlainObject });
const roundsOf = (all, id) => (Array.isArray(all[id]) ? all[id] : []);

// True when the attempt is kept; false when the browser refused, so the
// result screen can say this round is not in the history.
function saveAttempt(stationId, score, ms, missedCriticals) {
  try {
    const all = readAttempts();
    const list = [...roundsOf(all, stationId), { ts: Date.now(), score, ms, missedCriticals }].slice(-3);
    window.localStorage.setItem(ATTEMPTS_KEY, JSON.stringify({ ...all, [stationId]: list }));
    return true;
  } catch (error) {
    reportFailure('save', error);
    return false;
  }
}

const clock = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const scoreOf = (station, checked) => {
  const sum = (list) => list.reduce((total, item) => total + item.weight, 0);
  return Math.round((sum(station.items.filter((_, i) => checked[i])) / sum(station.items)) * 100);
};
/** Text of the station, in the language on screen. The English stands in the data, so it loads with the drill alone. */
function Said({ of, english }) {
  return english ? <span lang="en">{of.en}</span> : <span>{of.text || of.title}</span>;
}
/** The place a step is about, in the Atlas picture that shows it. */
function placeOf(item) {
  const [plateId, part] = item.look?.split('/') || [];
  const plate = PLATES.find((one) => one.id === plateId);
  return plate ? { plate, part } : null;
}
const Must = () => <em className="vmx-osce-must">สำคัญ</em>;

/** The last rounds of a station as small columns, the newest at the right. */
function Rounds({ rounds }) {
  if (rounds.length < 2) return null;
  return (
    <span className="vmx-osce-rounds" role="img" aria-label={`รอบที่ผ่านมา ${rounds.map((round) => `${round.score}%`).join(' ')}`}>
      {rounds.map((round, i) => <i key={i} className={round.score < 70 ? 'is-low' : ''} style={{ '--tall': round.score / 100 }} />)}
    </span>
  );
}

function Shelf({ attempts, english, onPick }) {
  return (
    <ul className="vmx-osce-shelf">
      {OSCE_CHECKLISTS.map((station) => {
        const rounds = roundsOf(attempts, station.id), last = rounds.at(-1);
        return (
          <li key={station.id}>
            <button type="button" onClick={() => onPick(station.id)}>
              <span className="vmx-osce-mark"><DrillIcon name={station.icon} /></span>
              <strong><Said of={station} english={english} /></strong>
              <span className="vmx-osce-size"><span>{station.minutes} นาที</span><span>{station.items.length} ขั้น</span></span>
              {last && <span className="vmx-osce-last"><Rounds rounds={rounds} /><b>{last.score}%</b></span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Before the bell: what waits, and the two ways to go through it. */
function Door({ station, english, rounds, onStart }) {
  return (
    <div className="vmx-osce-door">
      <span className="vmx-osce-mark is-large"><DrillIcon name={station.icon} size={44} /></span>
      <h3><Said of={station} english={english} /></h3>
      {!english && <p lang="en">{station.en}</p>}
      <dl>
        <div><dt>เวลา</dt><dd>{station.minutes} นาที</dd></div>
        <div><dt>ขั้นตอน</dt><dd>{station.items.length}</dd></div>
        <div><dt>ขั้นสำคัญ</dt><dd>{station.items.filter((item) => item.weight >= 2).length}</dd></div>
        {rounds.length > 0 && <div><dt>รอบที่ผ่านมา</dt><dd><Rounds rounds={rounds} /> {rounds.at(-1).score}%</dd></div>}
      </dl>
      <div className="vmx-osce-ways">
        <button type="button" onClick={() => onStart('alone')}><NavIcon name="user" size={24} /><strong>ซ้อมคนเดียว</strong><span>นึกก่อน แล้วเปิดดูทีละขั้น</span></button>
        <button type="button" onClick={() => onStart('friend')}><NavIcon name="users" size={24} /><strong>มีเพื่อนตรวจ</strong><span>เพื่อนติ๊กตามที่เราทำ</span></button>
      </div>
      {station.source && <p className="vmx-drill-credit"><span>ตัวเลขอ้างอิงจาก</span>{' '}<a href={station.source.url} target="_blank" rel="noopener noreferrer" lang="en">{station.source.label}</a></p>}
    </div>
  );
}

/** Alone: one step at a time, said first and opened after. */
function Alone({ station, english, at, onMark }) {
  const [open, setOpen] = useState(false);
  const item = station.items[at], phase = station.phases[item.phase];
  const before = station.items.slice(0, at).filter((other) => other.phase === item.phase).length;
  useEffect(() => { setOpen(false); }, [at]);
  const place = open ? placeOf(item) : null;
  return (
    <div className="vmx-osce-alone">
      <p className="vmx-osce-phase"><strong><Said of={phase} english={english} /></strong><span>ขั้นที่ {before + 1} จาก {phase.items.length}</span></p>
      <div className={`vmx-osce-card${open ? ' is-open' : ''}`} aria-live="polite">
        {place && <OrganPlate plate={place.plate} lit={place.part} />}
        {open ? <><p><Said of={item} english={english} /></p>{item.weight >= 2 && <Must />}</> : <p className="is-ask">ขั้นต่อไปคืออะไร</p>}
      </div>
      <div className="vmx-osce-say">
        {open
          ? <><button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => onMark(false)}>ลืม</button><button type="button" className="vmx-btn vmx-btn-primary" onClick={() => onMark(true)}>นึกออก</button></>
          : <button type="button" className="vmx-btn vmx-btn-primary" onClick={() => setOpen(true)}>เปิดดู</button>}
      </div>
    </div>
  );
}

/** The steps by phase: ticked by a friend during a round, read as an answer sheet after it. */
function Steps({ station, english, checked, onTick }) {
  let i = -1;
  return station.phases.map((phase) => (
    <section key={phase.title} className="vmx-osce-steps">
      <h3><Said of={phase} english={english} /></h3>
      <ul>
        {phase.items.map((item) => {
          i += 1;
          const at = i, on = !!checked[at];
          return (
            <li key={at} className={onTick ? '' : on ? 'is-done' : 'is-missed'}>
              {onTick
                ? <label><input type="checkbox" checked={on} onChange={(event) => onTick(at, event.target.checked)} /><Said of={item} english={english} />{item.weight >= 2 && <Must />}</label>
                : <p><NavIcon name={on ? 'check' : 'close'} size={18} /><Said of={item} english={english} />{item.weight >= 2 && <Must />}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  ));
}

function Result({ station, english, checked, elapsed, timedOut, notKept, rounds, onAgain, onOther }) {
  const score = scoreOf(station, checked), missed = station.items.filter((item, i) => item.weight >= 2 && !checked[i]).length;
  return (
    <div className="vmx-osce-result">
      <div className="vmx-drill-score">
        <RingMeter value={score} size={112} stroke={11} className={score < 70 ? 'is-low' : ''}><strong>{score}%</strong></RingMeter>
        <p>
          <strong>{missed ? `ขาดขั้นสำคัญ ${missed} ขั้น` : 'ขั้นสำคัญครบ'}</strong>
          {timedOut ? <span role="status">หมดเวลา ให้คะแนนจากขั้นที่ทำแล้ว</span> : <span>ใช้เวลา {clock(elapsed)} นาที</span>}
          <Rounds rounds={rounds} />
        </p>
      </div>
      {notKept && <p role="alert" className="vmx-osce-lost">รอบนี้ไม่ได้บันทึกไว้ในเครื่อง เบราว์เซอร์ไม่ให้เก็บข้อมูลเพิ่ม</p>}
      <div className="vmx-drill-again">
        <button type="button" className="vmx-btn vmx-btn-primary" onClick={onAgain}>ทำอีกรอบ</button>
        <button type="button" className="vmx-btn vmx-btn-ghost" onClick={onOther}>เลือกสถานีอื่น</button>
      </div>
      <Steps station={station} english={english} checked={checked} />
    </div>
  );
}

export default function OSCEDrill({ onClose }) {
  const [stationId, setStationId] = useState(null);
  // The station and the round in it stand on history entries of their own: Back leads from the round to the door,
  // from the door to the shelf, and only then out of the drill.
  const room = useBackCloses(), turn = useBackCloses();
  const station = useMemo(() => (room.open ? OSCE_CHECKLISTS.find((item) => item.id === stationId) : null), [room.open, stationId]);
  const english = useShownLang() === 'en';
  const [chosen, setWay] = useState('alone');
  const way = turn.open ? chosen : null; // 'alone' or 'friend' while a round is on
  const [at, setAt] = useState(0);
  const [checked, setChecked] = useState({});
  const [ended, setDone] = useState(false);
  const done = Boolean(way) && ended;
  const [elapsed, setElapsed] = useState(0);
  // True once the bell ended the attempt, as opposed to the student ending it.
  const [timedOut, setTimedOut] = useState(false);
  const [attempts, setAttempts] = useState(readAttempts);
  const [notKept, setNotKept] = useState(false);
  // One attempt is graded once, whichever of the bell and a tap comes first. A tap handed to React just before
  // the bell still runs afterwards.
  const gradedRef = useRef(false);
  const running = Boolean(way) && !done;
  const limitMs = station ? station.minutes * 60_000 : 0;

  // A station lasts station.minutes and no longer. The clock stops there, however late a tick arrives.
  useEffect(() => {
    if (!running) return undefined;
    const from = Date.now();
    const timer = setInterval(() => setElapsed(Math.min(Date.now() - from, limitMs)), 250);
    return () => clearInterval(timer);
  }, [running, limitMs]);

  // The bell: the attempt is graded with what is done by now, as at a real station.
  useEffect(() => {
    if (!running || elapsed < limitMs) return;
    setTimedOut(true);
    finish(checked, limitMs);
    // finish is handed this render's marks, so it is fresh each time the effect runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, elapsed, limitMs]);

  function clear() {
    gradedRef.current = false;
    setChecked({}); setAt(0); setDone(false); setTimedOut(false); setElapsed(0); setNotKept(false);
  }
  function pick(id) { setStationId(id); room.show(); }
  function start(next) { clear(); setWay(next); turn.show(); }
  /** Back to the shelf, or out of the drill, from wherever the student stands. */
  function leave(then) { if (turn.open) turn.hide(() => room.hide(then)); else if (room.open) room.hide(then); else then?.(); }
  function finish(marks, ms = elapsed) {
    if (gradedRef.current) return;
    gradedRef.current = true;
    setChecked(marks);
    setDone(true);
    setNotKept(!saveAttempt(station.id, scoreOf(station, marks), ms, station.items.filter((item, i) => item.weight >= 2 && !marks[i]).map((item) => item.text)));
    setAttempts(readAttempts());
  }
  function mark(came) {
    const marks = { ...checked, [at]: came };
    if (at + 1 < station.items.length) { setChecked(marks); setAt(at + 1); } else finish(marks);
  }

  const rounds = station ? roundsOf(attempts, station.id) : [], left = Math.max(0, limitMs - elapsed);
  const seen = way === 'alone' ? at : Object.values(checked).filter(Boolean).length;
  return (
    <DrillShell
      title={station ? <Said of={station} english={english} /> : 'ฝึก OSCE'} at={`${stationId}${way}${done}`} onClose={() => leave(onClose)}
      onBack={station ? () => (way ? turn : room).hide() : undefined} backLabel={way ? 'ออกจากรอบนี้' : 'กลับไปเลือกสถานี'}
      way={running ? seen / station.items.length : null}
      aside={running && (
        <span className={`vmx-osce-clock${left <= 30_000 ? ' is-last' : ''}`}>
          <RingMeter value={(left / limitMs) * 100} size={34} stroke={4}><NavIcon name="clock" size={16} /></RingMeter>
          <time role="timer">{clock(left)}</time>
        </span>
      )}
    >
      {!station && <Shelf attempts={attempts} english={english} onPick={pick} />}
      {station && !way && <Door station={station} english={english} rounds={rounds} onStart={start} />}
      {running && way === 'alone' && <Alone station={station} english={english} at={at} onMark={mark} />}
      {running && way === 'friend' && (
        <>
          <Steps station={station} english={english} checked={checked} onTick={(i, on) => setChecked((now) => ({ ...now, [i]: on }))} />
          <div className="vmx-osce-end"><button type="button" className="vmx-btn vmx-btn-primary" onClick={() => finish(checked)}>จบและให้คะแนน</button></div>
        </>
      )}
      {done && <Result {...{ station, english, checked, elapsed, timedOut, notKept, rounds }} onAgain={() => start(way)} onOther={() => leave()} />}
    </DrillShell>
  );
}
