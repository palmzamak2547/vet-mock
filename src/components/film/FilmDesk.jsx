// A DICOM file on the light box: one film or two, their light, and what a
// student measures on them. It covers the page as the case room does; Back
// closes it (LabView.jsx). The file is read by a worker (lib/film/open-film.js)
// and drawn on a plain canvas, so it opens on any phone.
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useModalFocus } from '../../hooks/useModalFocus.js';
import { openFilm } from '../../lib/film/open-film.js';
import { KINDS, VHS_NORMAL, addPoint, angleAt, animalOf, apart, isWhole, lengthWords, markOf, movePoint, norbergClass, norbergOf, pointNear, vhsOf } from '../../lib/film/measure.js';
import { filmPicture, keepFile } from '../../lib/film/save-picture.js';
import { saveAttempt, reasonLabel } from '../../lib/dicom/save-attempt.js';
import { lazyWithRetry } from '../../lib/lazy-retry.js';
import { thaiError } from '../../lib/errors.js';
import CloseButton from '../CloseButton.jsx';
import NavIcon from '../NavIcon.jsx';
import FilmMarks from './FilmMarks.jsx';
import FilmStage from './FilmStage.jsx';
import FilmScale from './FilmScale.jsx';
import FilmToolIcon from './FilmToolIcon.jsx';
import '../../styles-film-desk.css';

const FileFacts = lazyWithRetry(() => import('./FileFacts.jsx'));

const TOOLS = [
  { id: 'light', key: 'w', name: 'แสง' },
  { id: 'length', key: 'l', name: 'ระยะ' },
  { id: 'angle', key: 'a', name: 'มุม' },
  { id: 'norberg', key: 'n', name: 'Norberg' },
  { id: 'vhs', key: 'v', name: 'VHS' },
];
const LIGHTS = [['auto', 'อัตโนมัติ'], ['file', 'ตามไฟล์'], ['soft', 'เนื้อเยื่ออ่อน'], ['bone', 'กระดูก'], ['lung', 'ปอด']];
const STEPS = {
  length: ['แตะปลายข้างหนึ่ง', 'แตะปลายอีกข้าง'],
  angle: ['แตะปลายเส้นแรก', 'แตะจุดที่สองเส้นมาพบกัน', 'แตะปลายเส้นที่สอง'],
  norberg: ['กลาง femoral head ข้างซ้ายของสัตว์', 'กลาง femoral head ข้างขวาของสัตว์', 'ขอบ craniolateral ของ acetabulum ข้างซ้าย', 'ขอบ craniolateral ของ acetabulum ข้างขวา'],
  vhs: ['แกนยาว: ขอบล่างของ left mainstem bronchus', 'แกนยาว: ปลายหัวใจ (apex)', 'แกนสั้น: ขอบหน้าของหัวใจ ตรงที่กว้างสุด', 'แกนสั้น: ขอบหลังของหัวใจ ตั้งฉากกับแกนยาว', 'ไม้บรรทัด: ขอบหน้าของ T4', 'ไม้บรรทัด: ขอบหลังของ T4'],
};
const REACH = { touch: 26, mouse: 14 }; // px round a point where a finger or the pointer takes hold of it
const GLASS = 120; // px across the magnifier
const fresh = () => ({ state: 'loading', info: null, light: null, negative: false, draft: false, marks: [], past: [], held: null, count: 1 });

/** One film: its file, its canvas, the marks over it. What it knows lives in FilmDesk. */
function Pane({ file, at, film, label, shown, tool, change, stage, onLook, onPick }) {
  const canvas = useRef(null);
  const glass = useRef(null);
  const open = useRef(null);
  const [asked, setAsked] = useState(0);
  const { info, light, negative, draft, marks } = film;
  // Columns can stand wider than rows are tall: the film is measured in the size of a row.
  const size = useMemo(() => (info ? { width: info.width * info.spacing.wide, height: info.height } : null), [info]);

  useEffect(() => {
    let gone = false;
    const reader = openFilm(file);
    open.current = reader;
    change(at, fresh);
    reader.opened.then(
      (known) => { if (!gone) change(at, () => ({ state: 'ready', info: known, light: known.lights && { name: 'auto', ...known.lights.auto } })); },
      (error) => { if (!gone) change(at, () => ({ state: 'failed', why: /did not start/.test(error?.message) ? 'reader' : 'file' })); },
    );
    return () => { gone = true; reader.close(); };
  }, [file, asked, at, change]);

  useEffect(() => {
    if (!info) return;
    open.current.paint({ lo: light?.lo, hi: light?.hi, invert: negative, draft }).then((picture) => {
      const box = canvas.current;
      if (!picture || !box) return;
      box.width = picture.width;
      box.height = picture.height;
      box.getContext('2d').putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
      box.setAttribute('data-ready', '');
    }, () => { /* the film was closed */ });
  }, [info, light, negative, draft]);

  // The magnifier: what lies under the finger, twice as near, in a corner the finger is not in.
  const look = (spot, on, k) => {
    const lens = glass.current;
    const from = canvas.current;
    if (!lens || !from || !size) return;
    const dense = Math.min(3, window.devicePixelRatio || 1);
    lens.width = GLASS * dense;
    lens.height = GLASS * dense;
    lens.toggleAttribute('data-right', on.x < GLASS + 40 && on.y < GLASS + 60);
    const wide = GLASS / (k * 2.4);
    const share = from.width / size.width;
    const tall = from.height / size.height;
    const pen = lens.getContext('2d');
    pen.fillStyle = 'black';
    pen.fillRect(0, 0, lens.width, lens.height);
    pen.drawImage(from, (spot.x - wide / 2) * share, (spot.y - wide / 2) * tall, wide * share, wide * tall, 0, 0, lens.width, lens.height);
  };

  const keep = { x: (v) => Math.min(size.width, Math.max(0, v)), y: (v) => Math.min(size.height, Math.max(0, v)) };
  const onGrab = ({ spot, at: on, k, touch }) => {
    onPick(at);
    if (tool === 'light' && light) {
      const span = Math.max(1, info.lights.auto.hi - info.lights.auto.lo);
      const width = light.hi - light.lo;
      const middle = (light.hi + light.lo) / 2;
      return {
        move({ at: now }) {
          const wide = Math.max(span / 200, width * Math.exp((now.x - on.x) / 180));
          const level = middle + ((now.y - on.y) / 260) * span;
          change(at, () => ({ light: { name: 'own', lo: level - wide / 2, hi: level + wide / 2 }, draft: true }));
        },
        end() { change(at, () => ({ draft: false })); },
      };
    }
    const held = pointNear(marks, spot, (touch ? REACH.touch : REACH.mouse) / k, KINDS[tool] && tool);
    if (!held) return null;
    const start = marks[held.mark].points[held.point];
    change(at, () => ({ held, before: marks }));
    look(start, on, k);
    return {
      // A finger that only touched wants the next point here, not this one moved.
      taps: Boolean(KINDS[tool]),
      move({ spot: now, at: here }) {
        const to = { x: keep.x(start.x + now.x - spot.x), y: keep.y(start.y + now.y - spot.y) };
        change(at, (f) => ({ marks: movePoint(f.marks, held, to) }));
        look(to, here, k);
      },
      end() { change(at, (f) => ({ held: null, before: null, past: f.before === f.marks ? f.past : [...f.past, f.before] })); },
    };
  };
  const onTap = KINDS[tool] && ((spot) => change(at, (f) => {
    const next = addPoint(f.marks, tool, spot);
    return next === f.marks ? {} : { marks: next, past: [...f.past, f.marks] };
  }));

  return (
    <div className="vmx-desk-pane" data-shown={shown || undefined} data-tool={tool && tool !== 'case' ? (KINDS[tool] ? 'measure' : tool) : undefined}>
      <FilmStage
        ref={stage}
        film={size}
        label={label}
        onTap={onTap || undefined}
        onGrab={info ? onGrab : undefined}
        onLook={onLook}
        twice={!KINDS[tool]}
        over={<FilmMarks marks={marks} spacing={info?.spacing} held={film.held} kind={KINDS[tool] && tool} />}
        aside={<canvas ref={glass} className="vmx-desk-glass" data-on={Boolean(film.held) || undefined} aria-hidden="true" />}
      >
        <canvas ref={canvas} />
      </FilmStage>
      {film.state === 'loading' && <p className="vmx-desk-wait" role="status">กำลังเปิดฟิล์ม…</p>}
      {film.state === 'failed' && (
        <div className="vmx-film-failed" role="alert">
          {film.why === 'reader' ? <p>โหลดตัวเปิดไฟล์ไม่ได้ เช็กเน็ตแล้วลองอีกครั้ง</p> : <p>อ่านภาพในไฟล์นี้ไม่ได้</p>}
          {film.why === 'reader' && <button type="button" className="vmx-btn" onClick={() => setAsked((n) => n + 1)}>ลองอีกครั้ง</button>}
        </div>
      )}
    </div>
  );
}

function LightPart({ film, set }) {
  const { info, light, negative } = film;
  const auto = info.lights.auto;
  const span = Math.max(1, auto.hi - auto.lo);
  const centre = (auto.hi + auto.lo) / 2;
  const width = light.hi - light.lo;
  const middle = (light.hi + light.lo) / 2;
  const own = (level, wide, draft) => set({ light: { name: 'own', lo: level - wide / 2, hi: level + wide / 2 }, draft });
  const done = () => set({ draft: false });
  const slide = { type: 'range', min: 0, max: 100, step: 1, onPointerUp: done, onPointerCancel: done, onKeyUp: done, onBlur: done };
  return (
    <>
      <div className="vmx-desk-chips" role="group" aria-label="แสงของฟิล์ม">
        {LIGHTS.filter(([name]) => info.lights[name]).map(([name, words]) => (
          <button key={name} type="button" aria-pressed={light.name === name} onClick={() => set({ light: { name, ...info.lights[name] }, draft: false })}>{words}</button>
        ))}
      </div>
      <div className="vmx-desk-slides">
        <label><span>ความสว่าง</span><input {...slide} value={Math.round(50 - ((middle - centre) / span) * 50)} onChange={(e) => own(centre + ((50 - Number(e.target.value)) / 50) * span, width, true)} /></label>
        <label><span>ความต่าง</span><input {...slide} value={Math.round(50 - (Math.log2(width / span) / 3) * 50)} onChange={(e) => own(middle, span * 2 ** (((50 - Number(e.target.value)) / 50) * 3), true)} /></label>
        <button type="button" aria-label="กลับขาวเป็นดำ" title="กลับขาวเป็นดำ" aria-pressed={negative} onClick={() => set({ negative: !negative })}><FilmToolIcon name="negative" /></button>
      </div>
    </>
  );
}

/** The one number a student measured, large. The other two kinds stand on a line of their own. */
function headline(kind, mark, spacing) {
  const p = mark.points;
  if (kind === 'angle') return `${angleAt(p[1], p[0], p[2]).toFixed(0)}°`;
  if (kind !== 'length') return null;
  const { value, unit } = lengthWords(apart(p[0], p[1]), spacing.mm);
  return `${value} ${unit}`;
}

function Result({ kind, mark, film, animal, set }) {
  const { info } = film;
  if (kind === 'length') return <p className="vmx-desk-note">{info.spacing.at === 'plate' ? 'วัดที่แผ่นรับภาพ ตัวจริงเล็กกว่านี้เล็กน้อย' : info.spacing.at === 'animal' ? 'วัดตามขนาดจริงที่ไฟล์บอก' : 'ไฟล์นี้ไม่บอกขนาดจริง จึงนับเป็นจุดภาพ'}</p>;
  if (kind === 'angle') return <p className="vmx-desk-note">แตะบนฟิล์มเพื่อวัดมุมต่อไป</p>;
  if (kind === 'norberg') {
    const { left, right } = norbergOf(mark.points);
    return (
      <>
        <FilmScale from={80} to={125} line={{ at: 105, words: '105°' }} rows={[{ name: 'ซ้าย', at: left, words: `${left.toFixed(0)}°` }, { name: 'ขวา', at: right, words: `${right.toFixed(0)}°` }]} />
        <p className="vmx-desk-note">105° คือเส้นแบ่งที่ใช้กันมา แต่เลขเดียวตัดสินไม่ได้ สุนัข 350 ตัวที่ตรวจแล้วปกติเฉลี่ย 99.4° <a href="https://doi.org/10.1111/j.1532-950X.2006.00174.x" target="_blank" rel="noopener noreferrer" translate="no">Culp et al. 2006</a></p>
      </>
    );
  }
  const sum = vhsOf(mark.points, film.count);
  if (!sum) return <p className="vmx-desk-note">ไม้บรรทัดสั้นเกินไป ลากจุดที่ 6 ออกไป</p>;
  const normal = VHS_NORMAL[animal];
  const cat = animal === 'cat';
  return (
    <>
      <FilmScale
        from={cat ? 5 : 7}
        to={cat ? 11 : 13}
        band={{ from: normal.mean - 2 * normal.sd, to: normal.mean + 2 * normal.sd }}
        line={{ at: normal.mean, words: String(normal.mean) }}
        rows={[{ name: 'VHS', at: sum.vhs, words: sum.vhs.toFixed(1) }]}
      />
      <div className="vmx-desk-choice">
        <span className="vmx-desk-chips" role="group" aria-label="เทียบกับสัตว์ชนิดไหน">
          <button type="button" aria-pressed={!cat} onClick={() => set({ animal: 'dog' })}>สุนัข</button>
          <button type="button" aria-pressed={cat} onClick={() => set({ animal: 'cat' })}>แมว</button>
        </span>
        <span className="vmx-desk-count" role="group" aria-label="ไม้บรรทัดยาวกี่ท่อนกระดูก">
          <button type="button" aria-label="ลดหนึ่งท่อน" disabled={film.count < 2} onClick={() => set({ count: film.count - 1 })}>−</button>
          <b>{`${film.count} ท่อน`}</b>
          <button type="button" aria-label="เพิ่มหนึ่งท่อน" disabled={film.count > 9} onClick={() => set({ count: film.count + 1 })}>+</button>
        </span>
      </div>
      {sum.lean < 80 && <p className="vmx-desk-note" data-care>{`สองแกนควรตั้งฉากกัน ตอนนี้ ${sum.lean.toFixed(0)}°`}</p>}
      <p className="vmx-desk-note">
        {`แกนยาว ${sum.long.toFixed(1)} + แกนสั้น ${sum.short.toFixed(1)}`}<br />
        {cat ? `แถบ: แมวปกติ ${normal.animals} ตัว เฉลี่ย ${normal.mean} ± ${(2 * normal.sd).toFixed(1)} (2 SD)` : `แถบ: สุนัขปกติ ${normal.animals} ตัว เฉลี่ย ${normal.mean} ± ${(2 * normal.sd).toFixed(1)} (2 SD) บางพันธุ์สูงกว่านี้`} <a href={normal.source.url} target="_blank" rel="noopener noreferrer" translate="no">{normal.source.by} {normal.source.year}</a>
      </p>
    </>
  );
}

/** What is kept of a whole Norberg or VHS measurement: the row in the database, and the numbers in a file. */
function recordOf(kind, points, count) {
  const worldPoints = points.map((p) => [p.x, p.y, 0]);
  if (kind === 'norberg') {
    const { left, right } = norbergOf(points);
    return { tool: kind, measurement_json: { worldPoints, left, right }, numeric_result: left, secondary_result: right, classification: norbergClass({ left, right }) };
  }
  const { long, short, vhs } = vhsOf(points, count);
  return { tool: kind, measurement_json: { worldPoints, Lv: long, Sv: short, vhs, vertebrae: count }, numeric_result: vhs, secondary_result: long, classification: null };
}

function MeasurePart({ kind, film, animal, caseId, set }) {
  const mark = markOf(film.marks, kind);
  const whole = isWhole(mark);
  const steps = STEPS[kind];
  const next = mark && !whole ? mark.points.length : 0;
  const big = whole && headline(kind, mark, film.info.spacing);
  const [kept, setKept] = useState({ state: 'idle' });
  useEffect(() => { setKept({ state: 'idle' }); }, [film.marks, film.count, kind]);
  const undo = () => set((f) => (f.past.length ? { marks: f.past[f.past.length - 1], past: f.past.slice(0, -1) } : {}));
  const wipe = () => set((f) => ({ marks: f.marks.filter((m) => m.kind !== kind), past: [...f.past, f.marks] }));
  const keeps = whole && (kind === 'norberg' || (kind === 'vhs' && vhsOf(mark.points, film.count)));
  const keep = async () => {
    setKept({ state: 'saving' });
    const answer = await saveAttempt({ ...recordOf(kind, mark.points, film.count), caseId });
    setKept(answer.ok ? { state: 'saved' } : { state: 'failed', why: reasonLabel(answer.reason) });
  };
  return (
    <>
      <div className="vmx-desk-steps">
        {!whole && <span className="vmx-desk-dots" aria-hidden="true">{steps.map((_, i) => <i key={i} data-on={i < next ? 'done' : i === next ? 'now' : undefined}>{i + 1}</i>)}</span>}
        {big && <b className="vmx-desk-big" role="status" translate="no">{big}</b>}
        {whole && !big && (
          <span className="vmx-desk-keep">
            {keeps && (
              <button type="button" disabled={kept.state === 'saving' || kept.state === 'saved'} onClick={keep}>
                {kept.state === 'saved' ? <span>บันทึกผลแล้ว</span> : kept.state === 'saving' ? <span>กำลังบันทึก…</span> : <span>บันทึกผล</span>}
              </button>
            )}
          </span>
        )}
        <button type="button" aria-label="ย้อนหนึ่งจุด" disabled={!film.past.length} onClick={undo}><NavIcon name="undo" size={22} /></button>
        <button type="button" aria-label="ล้างที่วัดไว้" disabled={!mark} onClick={wipe}><NavIcon name="trash" size={22} /></button>
      </div>
      {kept.state === 'failed' && <p className="vmx-desk-problem" role="alert">{kept.why}</p>}
      {!whole && <p className="vmx-desk-step" role="status">{steps[next]}</p>}
      {whole && <Result kind={kind} mark={mark} film={film} animal={animal} set={set} />}
    </>
  );
}

function CasePart({ about }) {
  return (
    <>
      {about.who && <p className="vmx-desk-who" translate="no">{about.who}</p>}
      {about.history && <p className="vmx-film-story">{about.history}</p>}
      {about.goals?.length > 0 && <ul className="vmx-desk-goals">{about.goals.map((g, i) => <li key={i}>{g}</li>)}</ul>}
      {(about.licence || about.source || about.credit) && (
        <p className="vmx-film-source">
          {about.credit && <span>{about.credit}</span>}{' '}
          {about.licence && <span>{about.licence}</span>}{' '}
          {about.source && <a href={about.source} target="_blank" rel="noopener noreferrer">ที่มา</a>}
        </p>
      )}
    </>
  );
}

/**
 * `files` (one or two DICOM files), `views` (a short name for each), `title`,
 * and for a case of the library `about` (lib/dicom/case-about.js).
 */
export default function FilmDesk({ files, views, title: caseTitle, about = null, onClose }) {
  const box = useModalFocus({ onClose, ownBack: true });
  const stages = [useRef(null), useRef(null)];
  const [films, setFilms] = useState(() => files.map(fresh));
  const [now, setNow] = useState(0);
  const title = caseTitle || files[now].name;
  const hasCase = Boolean(about && (about.who || about.history || about.goals?.length || about.credit || about.licence || about.source));
  // Beside the film the panel has a place of its own and would stand empty; under it, the film has the room first.
  const [tool, setTool] = useState(() => (hasCase ? 'case' : matchMedia('(min-width: 900px), (orientation: landscape) and (max-height: 480px)').matches ? 'light' : null));
  const [linked, setLinked] = useState(false);
  const [facts, setFacts] = useState(false);
  const [problem, setProblem] = useState(null);
  const change = useCallback((at, how) => setFilms((all) => all.map((f, i) => (i === at ? { ...f, ...how(f) } : f))), []);
  const film = films[now];
  const { info } = film;
  const animal = film.animal || animalOf(info?.species, about?.species) || 'dog';
  const set = useCallback((next) => {
    const how = typeof next === 'function' ? next : () => next;
    change(now, how);
    // Two films that move together stand in the same light too, as far as both know it.
    if (linked && typeof next !== 'function' && (next.light || 'negative' in next)) {
      const name = next.light?.name;
      change(1 - now, (f) => ({ ...('negative' in next && { negative: next.negative }), ...(f.info?.lights?.[name] && { light: { name, ...f.info.lights[name] } }) }));
    }
  }, [change, now, linked]);
  const tools = TOOLS.filter((t) => t.id !== 'light' || !info || info.lights);

  const save = async () => {
    setProblem(null);
    try {
      const stage = box.current.querySelectorAll('.vmx-film-stage')[now];
      const picture = await filmPicture({
        stage, film: stage.querySelector('canvas'), view: stages[now].current.now, size: { width: info.width * info.spacing.wide, height: info.height },
        credit: about ? [title, about.credit, about.licence].filter(Boolean).join(', ') : '',
      });
      keepFile(picture, `${(files[now].name || 'film').replace(/\.(dcm|dicom)$/i, '')}.png`);
    } catch (error) {
      setProblem(thaiError(error, 'บันทึกภาพไม่สำเร็จ ลองอีกครั้ง'));
    }
  };
  const onKeyDown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input, textarea, select') || !box.current.contains(event.target)) return;
    const key = event.key.toLowerCase();
    const wanted = tools.find((t) => t.key === key);
    const light = info?.lights && LIGHTS[Number(key) - 1]?.[0];
    if (wanted) setTool((t) => (t === wanted.id ? null : wanted.id));
    else if (key === 'u') set((f) => (f.past.length ? { marks: f.past[f.past.length - 1], past: f.past.slice(0, -1) } : {}));
    else if (key === 'f') stages[now].current?.fit();
    else if (light && info.lights[light]) set({ light: { name: light, ...info.lights[light] }, draft: false });
    else return;
    event.preventDefault();
  };

  return createPortal(
    <div
      ref={box}
      className="vmx-film-room vmx-film-desk"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vmx-desk-title"
      tabIndex={-1}
      data-vmx-modal="true"
      data-two={files.length > 1 || undefined}
      onKeyDown={onKeyDown}
    >
      <div className="vmx-film-bar">
        <CloseButton onClick={onClose} label="ปิดฟิล์ม" />
        <h2 id="vmx-desk-title"><span translate="no">{title}</span><small>{info ? `${info.width} × ${info.height} พิกเซล` : 'กำลังเปิดฟิล์ม…'}</small></h2>
        <button type="button" className="vmx-film-tool" aria-label="บันทึกเป็นภาพ" disabled={!info} onClick={save}><NavIcon name="image" size={22} /></button>
        <button type="button" className="vmx-film-tool" aria-label="ข้อมูลในไฟล์" onClick={() => setFacts(true)}><NavIcon name="info" size={22} /></button>
      </div>

      <div className="vmx-film-box vmx-desk-films">
        {files.length > 1 && (
          <div className="vmx-desk-switch" role="group" aria-label="เลือกฟิล์ม">
            {files.map((f, i) => <button key={i} type="button" aria-pressed={now === i} onClick={() => setNow(i)} translate="no">{views[i]}</button>)}
            <button type="button" className="vmx-desk-link" aria-pressed={linked} aria-label="ให้สองฟิล์มเลื่อนไปด้วยกัน" onClick={() => setLinked((v) => !v)}><NavIcon name="link" size={20} /></button>
          </div>
        )}
        {files.map((file, i) => (
          <Pane
            key={`${file.name}-${i}`}
            file={file}
            at={i}
            film={films[i]}
            label={`${caseTitle || file.name} ${views[i]}`}
            shown={now === i}
            tool={tool}
            change={change}
            stage={stages[i]}
            onPick={setNow}
            onLook={linked ? (look) => stages[1 - i].current?.follow(look) : undefined}
          />
        ))}
      </div>

      <div className="vmx-film-panel vmx-desk-panel" data-open={tool ? '' : undefined}>
        {tool && (
          <div className="vmx-desk-part" key={tool}>
            {tool === 'case' && <CasePart about={about} />}
            {tool === 'light' && info?.lights && <LightPart film={film} set={set} />}
            {KINDS[tool] && <MeasurePart kind={tool} film={film} animal={animal} caseId={about?.id || null} set={set} />}
          </div>
        )}
        {problem && <p className="vmx-desk-problem" role="alert">{problem}</p>}
        <div className="vmx-desk-tools" role="group" aria-label="เครื่องมือ">
          {hasCase && <button type="button" aria-pressed={tool === 'case'} onClick={() => setTool((t) => (t === 'case' ? null : 'case'))}><FilmToolIcon name="case" /><span>ประวัติ</span></button>}
          {tools.map((t) => (
            <button key={t.id} type="button" aria-pressed={tool === t.id} aria-keyshortcuts={t.key.toUpperCase()} title={`${t.name} (${t.key.toUpperCase()})`} onClick={() => setTool((v) => (v === t.id ? null : t.id))}>
              <FilmToolIcon name={t.id} /><span>{t.name}</span>
            </button>
          ))}
        </div>
      </div>
      {facts && <Suspense fallback={null}><FileFacts file={files[now]} onClose={() => setFacts(false)} /></Suspense>}
    </div>,
    document.body,
  );
}
