// "ทายชื่อเนื้อเยื่อ": a real slide without its name, four names beside it. What to look for is said after the answer.
import { useEffect, useMemo, useState } from 'react';
import { slideImageSize } from '../data/slide-image-sizes.generated.js';
import { answer, askedPart, firstRight, nextPart, roundDone, roundScore, startRound } from '../lib/name-part.js';
import { askable, canAsk, pictureSrc, rivals, thumbSrc } from '../lib/tissues.js';
import { useShownLang } from '../lib/ui-lang.js';
import NavIcon from './NavIcon.jsx';
import DrillShell from './DrillShell.jsx';
import PictureStage from './PictureStage.jsx';
import { PictureFacts } from './PictureRoom.jsx';
import RingMeter from './charts/RingMeter.jsx';
import { TISSUES } from '../data/tissues.js';

const LONG = 10; // questions in a round
const byId = (id) => TISSUES.find((tissue) => tissue.id === id);

/** The tissues of a round: those not yet known first. */
function newRound(group, known, only) {
  const all = only || askable(group).map((tissue) => tissue.id);
  const mixed = all.map((id) => [known[id] ? 1 : 0, Math.random(), id]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , id]) => id);
  const parts = mixed.slice(0, LONG).map((id) => ({ id }));
  return { plate: { parts, rivals }, state: startRound({ parts, rivals }), seed: Math.floor(Math.random() * 100), turn: 0 };
}

export default function TissueDrill({ group, known, onKnown, onSee, onClose }) {
  const [{ plate, state: round, seed, turn }, setRound] = useState(() => newRound(group, known));
  const english = useShownLang() === 'en';
  const nameOf = (tissue) => (english || tissue.en === tissue.th
    ? <strong lang="en">{tissue.en}</strong> : <><strong>{tissue.th}</strong><span lang="en">{tissue.en}</span></>);
  const wanted = askedPart(round), tissue = wanted && byId(wanted), right = round.picked === wanted;
  // `turn` counts the questions: a tissue that comes back after a miss comes in another picture, if it has one.
  const shown = useMemo(() => {
    const fit = tissue?.pictures.filter(canAsk) || [];
    if (!fit.length) return null;
    const picture = fit[(seed + turn) % fit.length], src = pictureSrc(picture), [width, height] = slideImageSize(src) || [1400, 730];
    return { picture, src, thumb: thumbSrc(picture), width, height };
  }, [tissue, seed, turn]);
  const pick = (id) => {
    if (round.picked) return;
    onKnown(wanted, id === wanted && !round.missed.includes(wanted));
    setRound((now) => ({ ...now, state: answer(now.state, id) }));
  };
  const onward = () => setRound((now) => ({ ...now, state: nextPart(now.state, now.plate), turn: now.turn + 1 }));
  useEffect(() => {
    const onKey = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const option = round.options[Number(event.key) - 1];
      if (option && !round.picked) { event.preventDefault(); pick(option); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const again = (only) => setRound(newRound(group, known, only));

  if (roundDone(round)) {
    const score = roundScore(round);
    const played = [...plate.parts].sort((a, b) => round.missed.includes(b.id) - round.missed.includes(a.id));
    return (
      <DrillShell title="ทายชื่อเนื้อเยื่อ" at="done" onClose={onClose}>
        <section className="vmx-drill-ask vmx-tis-done">
          <div className="vmx-drill-score">
            <RingMeter value={score} size={104} stroke={10} className={score < 70 ? 'is-low' : ''}><strong>{score}%</strong></RingMeter>
            <p><strong>{firstRight(round)} จาก {round.size}</strong><span>ถูกตั้งแต่ครั้งแรก</span></p>
          </div>
          <div className="vmx-drill-again">
            {round.missed.length > 0 && <button type="button" className="vmx-btn vmx-btn-primary" onClick={() => again(round.missed)}>ฝึกที่พลาด {round.missed.length} ชื่อ</button>}
            <button type="button" className={`vmx-btn ${round.missed.length ? 'vmx-btn-ghost' : 'vmx-btn-primary'}`} onClick={() => again()}>เล่นอีกรอบ</button>
          </div>
          <ul className="vmx-tis-played">
            {played.map(({ id }) => {
              const missed = round.missed.includes(id);
              const one = byId(id);
              return (
                <li key={id}>
                  <button type="button" onClick={() => onSee(id)}>
                    <span className="vmx-tis-frame"><img src={thumbSrc(one.pictures.find(canAsk) || one.pictures[0])} alt="" width="300" height="225" loading="lazy" decoding="async" /></span>
                    <span className={missed ? 'is-missed' : 'is-known'}><NavIcon name={missed ? 'close' : 'check'} size={18} /></span>
                    {nameOf(one)}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </DrillShell>
    );
  }
  return (
    <DrillShell title="ทายชื่อเนื้อเยื่อ" at={turn} onClose={onClose} way={round.right.length / round.size}
      aside={<output className="vmx-drill-count">{round.right.length} / {round.size}</output>}>
      <div className="vmx-drill-run vmx-pic-room">
        <PictureStage key={turn} picture={shown} label="ภาพเนื้อเยื่อที่ให้ทาย" />
        <section className="vmx-drill-ask">
          <h3>ภาพนี้คืออะไร</h3>
          <div className="vmx-drill-options">
            {round.options.map((id, i) => {
              const state = !round.picked ? '' : id === wanted ? 'is-right' : id === round.picked ? 'is-wrong' : 'is-out';
              return (
                <button key={`${wanted}-${id}`} type="button" className={state} aria-disabled={round.picked ? true : undefined} aria-keyshortcuts={String(i + 1)} onClick={() => pick(id)}>
                  {nameOf(byId(id))}
                  {state === 'is-right' && <NavIcon name="check" size={20} />}
                  {state === 'is-wrong' && <NavIcon name="close" size={20} />}
                </button>
              );
            })}
          </div>
          <p className="vmx-sr-only" role="status">{round.picked ? (right ? 'ถูกต้อง' : `ไม่ใช่ ภาพนี้คือ ${english ? tissue.en : tissue.th}`) : ''}</p>
          {round.picked && (
            <div className="vmx-tis-why">
              <PictureFacts tissue={tissue} picture={shown.picture} english={english} />
              <button type="button" className="vmx-btn vmx-btn-primary vmx-drill-next" onClick={onward}>ต่อไป</button>
            </div>
          )}
        </section>
      </div>
    </DrillShell>
  );
}
