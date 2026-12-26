// "ชี้ชื่ออวัยวะ": one organ of a real specimen is lit and the rest steps back; the student picks its name. The
// pictures and the outlines come from the Atlas (scripts/atlas-figure.mjs --plates).
import { useEffect, useMemo, useState } from 'react';
import { PLATES } from '../data/name-plates.generated.js';
import { answer, askedPart, firstRight, nextPart, roundDone, roundScore, startRound } from '../lib/name-part.js';
import { isPlainObject, readStoredJson } from '../lib/stored-json.js';
import { useBackCloses } from '../hooks/useBackCloses.js';
import { useShownLang } from '../lib/ui-lang.js';
import NavIcon from './NavIcon.jsx';
import DrillShell from './DrillShell.jsx';
import OrganPlate from './OrganPlate.jsx';
import RingMeter from './charts/RingMeter.jsx';

const KEY = 'vmx-name-part';
const readBest = () => readStoredJson(KEY, {}, { accept: isPlainObject });
function keepBest(id, score) {
  const best = readBest();
  const kept = { ...best, [id]: Math.max(score, Number(best[id]) || 0) };
  try { window.localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* the best score is only a help; the round itself is on screen */ }
  return kept;
}

/** A part's names: Thai with the English under it, or the English alone on an English screen. */
function Name({ part, english }) {
  return english ? <strong lang="en">{part.en}</strong> : <><strong>{part.th}</strong><span lang="en">{part.en}</span></>;
}

function Picker({ best, english, onPick }) {
  return (
    <ul className="vmx-drill-shelf">
      {PLATES.map((plate) => (
        <li key={plate.id}>
          <button type="button" onClick={() => onPick(plate)}>
            <img src={plate.src} alt="" width="1000" height={plate.height} loading="lazy" />
            {english ? <strong lang="en">{plate.titleEn}</strong> : <strong>{plate.title}</strong>}
            <span>{plate.parts.length} ชื่อ</span>
            {best[plate.id] != null && <RingMeter value={best[plate.id]} size={44} stroke={5} className={best[plate.id] < 70 ? 'is-low' : ''}><b>{best[plate.id]}</b></RingMeter>}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Credit({ plate }) {
  return (
    <p className="vmx-drill-credit">
      <span>ภาพจากโมเดลใน Atlas</span>{' '}
      <a href={plate.source} target="_blank" rel="noopener noreferrer" lang="en">{plate.credit}</a>{' '}
      <a href={plate.licenseUrl} target="_blank" rel="noopener noreferrer">{plate.license}</a>
    </p>
  );
}

function Runner({ plate, english, round, setRound }) {
  const wanted = askedPart(round), part = plate.parts.find((item) => item.id === wanted);
  const right = round.picked === wanted;
  const said = english ? (right ? 'Correct' : `Not that one. This is the ${part?.en}`) : (right ? 'ถูกต้อง' : `ไม่ใช่ ส่วนนี้คือ ${part?.th}`);
  const onward = () => setRound((now) => nextPart(now, plate));
  // A right answer moves on by itself; a wrong one waits, so its name can be read.
  useEffect(() => {
    if (!right) return undefined;
    const timer = setTimeout(onward, 1100);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);
  useEffect(() => {
    const onKey = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const option = round.options[Number(event.key) - 1];
      if (option && !round.picked) { event.preventDefault(); setRound((now) => answer(now, option)); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [round, setRound]);
  return (
    <div className="vmx-drill-run">
      <OrganPlate plate={plate} lit={wanted} state={round.picked ? (right ? 'right' : 'wrong') : ''} />
      <section className="vmx-drill-ask">
        <h3>ส่วนที่สว่างคืออะไร</h3>
        <div className="vmx-drill-options">
          {round.options.map((id, i) => {
            const option = plate.parts.find((item) => item.id === id);
            const state = !round.picked ? '' : id === wanted ? 'is-right' : id === round.picked ? 'is-wrong' : 'is-out';
            return (
              <button key={`${wanted}-${id}`} type="button" className={state} aria-disabled={round.picked ? true : undefined} aria-keyshortcuts={String(i + 1)} onClick={() => setRound((now) => answer(now, id))}>
                <Name part={option} english={english} />
                {state === 'is-right' && <NavIcon name="check" size={20} />}
                {state === 'is-wrong' && <NavIcon name="close" size={20} />}
              </button>
            );
          })}
        </div>
        <p className="vmx-sr-only" role="status" lang={english ? 'en' : undefined}>{round.picked ? said : ''}</p>
        <button type="button" className="vmx-btn vmx-btn-primary vmx-drill-next" onClick={onward} disabled={!round.picked}>ต่อไป</button>
        <Credit plate={plate} />
      </section>
    </div>
  );
}

function Result({ plate, english, round, onAgain, onOther }) {
  const score = roundScore(round), order = [...plate.parts].sort((a, b) => round.missed.includes(b.id) - round.missed.includes(a.id));
  const played = order.filter((part) => round.right.includes(part.id));
  return (
    <div className="vmx-drill-run is-done">
      <OrganPlate plate={plate} marks={round} />
      <section className="vmx-drill-ask">
        <div className="vmx-drill-score">
          <RingMeter value={score} size={104} stroke={10} className={score < 70 ? 'is-low' : ''}><strong>{score}%</strong></RingMeter>
          <p><strong>{firstRight(round)} จาก {round.size}</strong><span>ถูกตั้งแต่ครั้งแรก</span></p>
        </div>
        <div className="vmx-drill-again">
          {round.missed.length > 0 && <button type="button" className="vmx-btn vmx-btn-primary" onClick={() => onAgain(round.missed)}>ฝึกที่พลาด {round.missed.length} ชื่อ</button>}
          <button type="button" className={`vmx-btn ${round.missed.length ? 'vmx-btn-ghost' : 'vmx-btn-primary'}`} onClick={() => onAgain()}>เริ่มใหม่ทั้งภาพ</button>
          <button type="button" className="vmx-btn vmx-btn-ghost" onClick={onOther}>เลือกภาพอื่น</button>
        </div>
        <ul className="vmx-drill-names">
          {played.map((part) => {
            const missed = round.missed.includes(part.id);
            return (
              <li key={part.id} className={missed ? 'is-missed' : ''}>
                <NavIcon name={missed ? 'close' : 'check'} size={18} />
                <a href={`/app/atlas#specimen=${plate.specimen}&part=${part.id}`}><Name part={part} english={english} /></a>
              </li>
            );
          })}
        </ul>
        <Credit plate={plate} />
      </section>
    </div>
  );
}

export default function NamePartDrill({ onClose }) {
  // The picture stands on a history entry of its own over the drill's: Back leads from it to the shelf.
  const page = useBackCloses();
  const [picked, setPlate] = useState(null);
  const plate = page.open ? picked : null;
  const [round, setRound] = useState(null);
  const [best, setBest] = useState(readBest);
  const english = useShownLang() === 'en';
  const done = Boolean(plate && round && roundDone(round));
  const whole = useMemo(() => plate?.parts.length, [plate]);
  useEffect(() => {
    // A round of only what was missed is practice, not a score for the picture.
    if (done && round.size === whole) setBest(keepBest(plate.id, roundScore(round)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);
  const start = (next, only) => { setPlate(next); setRound(startRound(next, { only })); page.show(); };
  const leave = () => page.hide();
  return (
    <DrillShell
      title={plate ? (english ? <span lang="en">{plate.titleEn}</span> : plate.title) : 'ชี้ชื่ออวัยวะ'} at={plate ? `${plate.id}${done}` : 'shelf'} onClose={() => (plate ? page.hide(onClose) : onClose())}
      onBack={plate ? leave : undefined} backLabel="กลับไปเลือกภาพ" way={plate ? round.right.length / round.size : null}
      aside={plate && <output className="vmx-drill-count">{round.right.length} / {round.size}</output>}
    >
      {!plate && <Picker best={best} english={english} onPick={(next) => start(next)} />}
      {plate && !done && <Runner key={plate.id} {...{ plate, english, round, setRound }} />}
      {plate && done && <Result {...{ plate, english, round }} onAgain={(only) => start(plate, only)} onOther={leave} />}
    </DrillShell>
  );
}
