// One film to read: the light box, what is known of the animal, the answer,
// and what the film shows. It covers the page, so the film gets all the screen
// there is; Back closes it (LabView.jsx).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useModalFocus } from '../../hooks/useModalFocus.js';
import { onSpot } from '../../lib/film/reading.js';
import { PARTS, filmSrc, licenceUrl, marksOf, said, sourceUrl } from '../../lib/film/cases.js';
import { useShownLang } from '../../lib/ui-lang.js';
import CloseButton from '../CloseButton.jsx';
import NavIcon from '../NavIcon.jsx';
import FilmStage, { OnFilm } from './FilmStage.jsx';

const LIGHTS = [1, 1.45, 2];

function Ring({ spot, number, now }) {
  return (
    <g className="vmx-film-ring" data-now={now || undefined}>
      <circle cx={spot.x} cy={spot.y} r={spot.r} />
      <OnFilm at={{ x: spot.x + spot.r * 0.7071, y: spot.y - spot.r * 0.7071 }}>
        <circle r="12" />
        <text dy="0.36em" textAnchor="middle">{number}</text>
      </OnFilm>
    </g>
  );
}

export default function FilmRoom({ film: c, place, total, next, onRead, onNext, onClose }) {
  const lang = useShownLang();
  const t = (pair) => said(pair, lang);
  const box = useModalFocus({ onClose, ownBack: true });
  const stage = useRef(null);
  const verdict = useRef(null);
  const [pin, setPin] = useState(null);
  const [picked, setPicked] = useState(null); // the option tapped, 'spot', or 'shown' when it was only looked up
  const [right, setRight] = useState(false);
  const [mark, setMark] = useState(null);
  const [light, setLight] = useState(0);
  const [negative, setNegative] = useState(false);
  const [state, setState] = useState('loading');
  const [asked, setAsked] = useState(0); // how often the picture was asked for
  const done = picked !== null;
  const marks = useMemo(() => marksOf(c), [c]);
  const spots = marks.filter((m) => m.spot);

  const answer = (what, isRight) => {
    if (done) return;
    setPicked(what);
    setRight(isRight);
    setMark(0);
    onRead(c.id, isRight);
  };
  // The film comes to what the answer speaks of, once the panel has its new height.
  useEffect(() => {
    if (mark === null || !done) return undefined;
    const id = requestAnimationFrame(() => stage.current?.show(marks[mark]));
    return () => cancelAnimationFrame(id);
  }, [mark, done, marks]);
  useLayoutEffect(() => { if (done) verdict.current?.focus({ preventScroll: true }); }, [done]);
  // The next film is on its way while this one's answer is read.
  useEffect(() => { if (done && next) new Image().src = filmSrc(next); }, [done, next]);

  return createPortal(
    <div
      ref={box}
      className="vmx-film-room"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vmx-film-title"
      tabIndex={-1}
      data-vmx-modal="true"
      data-done={done || undefined}
    >
      <div className="vmx-film-bar">
        <CloseButton onClick={onClose} label="ปิดฟิล์ม" />
        <h2 id="vmx-film-title"><span>{t(c.animal)}</span><small>{t(PARTS[c.part])}</small></h2>
        <button type="button" className="vmx-film-tool" aria-pressed={negative} aria-label="กลับขาวเป็นดำ" onClick={() => setNegative((v) => !v)}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" /></svg>
        </button>
        <button type="button" className="vmx-film-tool" aria-pressed={light > 0} aria-label="เพิ่มความต่างของเงา" onClick={() => setLight((v) => (v + 1) % LIGHTS.length)}>
          <NavIcon name="sun" size={22} />
        </button>
      </div>

      <FilmStage
        ref={stage}
        film={{ width: c.film.w, height: c.film.h }}
        label={`${t(c.animal)} ${t(PARTS[c.part])}`}
        onTap={!done && spots.length ? setPin : undefined}
        over={<>
          {done && marks.map((m, i) => <Ring key={i} spot={m} number={i + 1} now={mark === i} />)}
          {pin && (
            <OnFilm at={pin}>
              <g className="vmx-film-pin" data-right={done ? right : undefined}><circle r="17" /><path d="M0-26v14M0 12v14M-26 0h14M12 0h14" /></g>
            </OnFilm>
          )}
        </>}
      >
        <img
          key={asked}
          src={filmSrc(c)}
          width={c.film.w}
          height={c.film.h}
          alt=""
          draggable="false"
          data-ready={state === 'ready' || undefined}
          style={{ filter: `${negative ? 'invert(1) ' : ''}${light ? `contrast(${LIGHTS[light]})` : ''}`.trim() || undefined }}
          onLoad={() => setState('ready')}
          onError={() => setState('failed')}
        />
      </FilmStage>
      {state === 'failed' && (
        <div className="vmx-film-failed" role="alert">
          <p>โหลดฟิล์มนี้ไม่ได้</p>
          <button type="button" className="vmx-btn" onClick={() => { setState('loading'); setAsked((n) => n + 1); }}>ลองอีกครั้ง</button>
        </div>
      )}

      <div className="vmx-film-panel">
        {!done && <p className="vmx-film-story">{t(c.story)}</p>}
        {!done && spots.length > 0 && (
          <div className="vmx-film-ask">
            <strong>แตะจุดที่ผิดปกติบนฟิล์ม</strong>
            <div className="vmx-film-go">
              <button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => answer('shown', false)}>ดูเฉลย</button>
              <button type="button" className="vmx-btn vmx-btn-primary" disabled={!pin} onClick={() => answer('spot', onSpot(pin, spots, { width: c.film.w, height: c.film.h }))}>ตรงนี้</button>
            </div>
          </div>
        )}
        {!done && !spots.length && (
          <div className="vmx-film-ask">
            <strong>{t(c.ask)}</strong>
            <div className="vmx-film-options">
              {c.options.map((o, i) => (
                <button key={i} type="button" onClick={() => answer(i, i === c.answer)}>{t(o)}</button>
              ))}
            </div>
          </div>
        )}
        {done && (
          <div className="vmx-film-found">
            <p ref={verdict} className="vmx-film-verdict" data-right={right} tabIndex={-1}>
              <NavIcon name={right ? 'check' : 'scan'} size={18} />
              {right ? <span>อ่านถูก</span> : picked === 'shown' ? <span>เฉลย</span> : <span>ยังไม่ใช่</span>}
            </p>
            {!right && c.options && <p className="vmx-film-mine">{`คำตอบของคุณ: ${t(c.options[picked])}`}</p>}
            <h3>{t(c.find)}</h3>
            <ol className="vmx-film-marks">
              {marks.map((m, i) => (
                <li key={i}><button type="button" aria-pressed={mark === i} onClick={() => { setMark(i); stage.current?.show(m); }}><b>{i + 1}</b><span>{t(m.say)}</span></button></li>
              ))}
            </ol>
            <p className="vmx-film-after">{t(c.after)}</p>
            <p className="vmx-film-source">
              <a href={sourceUrl(c.source)} target="_blank" rel="noopener noreferrer" translate="no">{c.source.by} {c.source.year}, <i>{c.source.journal}</i>, {c.source.fig}</a>
              {' '}
              <a href={licenceUrl(c.source.licence)} target="_blank" rel="noopener noreferrer" translate="no"><img src="/brand/creative-commons.svg" alt="" width="18" height="18" decoding="async" /> {c.source.licence}</a>
              {' '}
              <span>ตัดขอบและย่อภาพแล้ว</span>
            </p>
            <div className="vmx-film-foot">
              <button type="button" className="vmx-btn vmx-btn-primary" onClick={onNext}>
                {next ? <span>ฟิล์มต่อไป</span> : <span>อ่านครบทุกฟิล์มแล้ว</span>}
              </button>
            </div>
          </div>
        )}
        <span className="vmx-film-place" aria-hidden="true">{place}/{total}</span>
      </div>
    </div>,
    document.body,
  );
}
