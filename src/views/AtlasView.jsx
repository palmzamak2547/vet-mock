import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Camera,
  ChevronDown,
  Columns2,
  Download,
  Eye,
  Focus,
  GraduationCap,
  Image,
  Layers,
  Maximize2,
  Moon,
  RotateCcw,
  RotateCw,
  Share2,
  Sliders,
  Sun,
  Tag,
  Target,
  Undo,
  WifiOff,
  X,
  ZoomIn,
  ZoomOut,
  Box,
} from '../components/atlas-icons.jsx';
import { ATLAS_CATALOG, getAtlasSpecimen } from '../data/atlas-catalog.js';
import { partTint, peelAt, peelOf, peeledLayers, PHOTOS } from '../data/atlas-tints.js';
import {
  readAtlasLocation,
  atlasSharePath,
  filterAtlasParts,
  visibleAtlasParts,
  atlasGroupVisibility,
} from '../lib/atlas-workspace.js';
import { askable, findDone, showsAnswer, startFind, tapFind, wantedPart } from '../lib/atlas-find.js';
import '../styles-atlas.css';
import AtlasPartDirectory from '../components/AtlasPartDirectory.jsx';
import { useAtlasOffline } from '../lib/atlas-offline.js';
import { useShownLang } from '../lib/ui-lang.js';
const AtlasScene = lazyWithRetry(() => import('../components/AtlasScene.jsx'));
const AtlasSheets = lazyWithRetry(() => import('../components/AtlasSheets.jsx'));
const formatBytes = (value) =>
  value < 1000000 ? `${Math.round(value / 1000)} KB` : `${(value / 1000000).toFixed(1)} MB`;
// A link that names a part opens on it; without one, nothing is picked yet and the whole animal is lit.
const namesPart = (hash, { selected }) => new URLSearchParams(hash.replace(/^#/, '')).get('part') === selected;
// The list stands open beside the model where the screen is wider than it is high. An iPad held upright gives the
// width to the animal, and the list is one tap away.
const wideScreen = () => window.matchMedia?.('(min-width: 760px) and (orientation: landscape)').matches ?? true;
const NO_NAMES = Object.freeze([]);
const lessMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const MODES = [['explore', 'สำรวจ', Box], ['compare', 'เปรียบเทียบ', Columns2], ['recall', 'ทบทวนชื่อ', GraduationCap], ['find', 'หาให้เจอ', Target]];
// Every standing animal has its head at -x, its back at +y and its right side at -z (atlas-catalog.js).
const AXES = [['z', 'ซ้าย–ขวา'], ['x', 'หัว–หาง'], ['y', 'หลัง–ท้อง']];

/** One button over the stage: a sign, and its name for the pointer and the screen reader. */
function Tool({ icon: Icon, label, ...rest }) {
  return <button type="button" aria-label={label} title={label} {...rest}><Icon size={20} aria-hidden="true" /></button>;
}

export default function AtlasView({ goHome, theme, onToggleTheme }) {
  const shellReady = useAtlasOffline();
  const [location, setLocation] = useState(() => readAtlasLocation(window.location.hash));
  const [picked, setPicked] = useState(() => namesPart(window.location.hash, location));
  const [mode, setMode] = useState(location.compareId ? 'compare' : 'explore');
  const [query, setQuery] = useState('');
  const [hidden, setHidden] = useState([]),
    [isolated, setIsolated] = useState(false);
  // How far the layer on its way off has gone (0 to 1). Which layer that is follows from what is hidden.
  const [rub, setRub] = useState(0);
  // A labeled specimen opens organs-first (its authored defaultHidden), until
  // the user touches the layer controls themselves.
  const visibilityTouched = useRef(false);
  const [exploded, setExploded] = useState(0),
    [coloured, setColoured] = useState(true),
    [ghost, setGhost] = useState(false),
    [cut, setCut] = useState(0),
    [cutAxis, setCutAxis] = useState('z'),
    [cutSide, setCutSide] = useState(1),
    [clinicView, setClinicView] = useState('');
  const [quality, setQuality] = useState('quick'),
    [staticMode, setStaticMode] = useState(false),
    [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState({ kind: 'loading', views: [] });
  const [revealed, setRevealed] = useState(false),
    [round, setRound] = useState(0);
  const [game, setGame] = useState(null);
  // Which set of parts the two games ask about, where a specimen has more than one: its bones, its organs.
  const [topic, setTopic] = useState(0);
  const [notice, setNotice] = useState(''),
    [shareFallback, setShareFallback] = useState('');
  const [command, setCommand] = useState({ kind: 'reset', seq: 0 });
  const [labelsVisible, setLabelsVisible] = useState(true);
  // The list of parts stands open beside the model on a wide screen; on a phone it waits under the card.
  const [listOpen, setListOpen] = useState(wideScreen);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [sheet, setSheet] = useState(null);
  // The label chunk is the only route to the label registry; AtlasView learns
  // "labeled or not" from the loaded module, and the chunk no-ops when the
  // registry is empty. Session-only state (owner decision 10): it survives
  // clearView and specimen changes and is never persisted.
  const [labelsModule, setLabelsModule] = useState(null);
  const sequence = useRef(0),
    search = useRef(null),
    root = useRef(null),
    panel = useRef(null),
    peeling = useRef(0),
    grip = useRef(null),
    downloadUrl = useRef(null),
    openedHidden = useRef(() => []);
  openedHidden.current = (id) => labelsModule?.defaultHiddenFor(id) ?? [];
  const specimen = getAtlasSpecimen(location.specimenId);
  const comparison = mode === 'compare' && location.compareId ? getAtlasSpecimen(location.compareId) : null;
  // Owner decision 11 phase 2: the drafted Latin rides the label chunk, so the
  // inspector and the directory search see it through a runtime merge — the
  // static graph (and the atlas budget row) stay byte-identical.
  const latinByPart = labelsModule?.latinFor?.(specimen.id) ?? null;
  const specimenParts = useMemo(() => {
    if (!latinByPart) return specimen.parts;
    return specimen.parts.map((item) => {
      const latin = latinByPart.get(item.id);
      return latin && !item.latin ? { ...item, latin } : item;
    });
  }, [latinByPart, specimen]);
  const mergedSpecimen = useMemo(
    () => (specimenParts === specimen.parts ? specimen : { ...specimen, parts: specimenParts }),
    [specimen, specimenParts],
  );
  const partOf = (id) => mergedSpecimen.parts.find((item) => item.id === id);
  const part = partOf(location.selected) || mergedSpecimen.parts[0];
  const segmented = specimen.kind === 'segmented',
    recall = mode === 'recall',
    finding = mode === 'find' && Boolean(game),
    hideAnswer = recall && !revealed;
  const ready = status.kind === 'ready' && !staticMode;
  const labelsAvailable = labelsModule ? labelsModule.hasLabels(specimen.id) : false;
  const AtlasLabelsDynamic = labelsModule?.default;
  const labelsActive = labelsAvailable && AtlasLabelsDynamic && mode === 'explore' && !staticMode;
  const { layers, stops, covers, sets } = useMemo(() => {
    const peeling = peelOf(specimen);
    return { ...peeling, covers: peeling.layers.flat(), sets: askable(specimen, peeling) };
  }, [specimen]);
  const asked = sets[topic] || sets[0];
  const topics = sets.length > 1 && (recall || finding);
  const off = peeledLayers(layers, hidden);
  // The names follow the slider: those of the layer on top, and of the organs once every layer is off.
  const plate = specimen.plate && off < layers.length ? (layers[off].length > 1 ? specimen.plate : NO_NAMES) : null;
  const peel = Math.min(layers.length, off + (off < layers.length ? rub : 0));
  const canPeel = layers.length > 0 && !isolated && (mode === 'explore' || (finding && !topics));
  const canFind = segmented && sets[0].find.length >= 5;
  const wanted = finding ? partOf(wantedPart(game)) : null;
  const inEnglish = useShownLang() === 'en';
  const named = (item) => (inEnglish ? item.en : item.th);
  // What the model lights up: the part picked, the one asked about, or the last one tapped in the game.
  const lit = finding ? (wanted && showsAnswer(game) ? wanted.id : game.last?.id ?? null) : recall || picked ? part.id : null;
  const visibleIds = useMemo(
    () => visibleAtlasParts(mergedSpecimen, part.id, hidden, isolated),
    [mergedSpecimen, part.id, hidden, isolated],
  );
  const parts = useMemo(() => filterAtlasParts(mergedSpecimen, query), [mergedSpecimen, query]);
  const run = useCallback((kind) => setCommand({ kind, seq: ++sequence.current }), []);
  // The scene pushes one payload per render; the overlay registers its
  // per-render updater here so neither component imports the other. The last
  // payload is kept so a late-registering overlay can replay it immediately —
  // an idle scene renders no second frame to wait for.
  const labelsFrame = useRef(null);
  const scenePayload = useRef(null);
  const registerLabelsFrame = useCallback((fn) => { labelsFrame.current = fn; }, []);
  const onSceneFrame = useCallback((payload) => {
    scenePayload.current = payload;
    labelsFrame.current?.(payload);
  }, []);
  useEffect(() => {
    let live = true;
    import('../components/AtlasLabels.jsx')
      .then((mod) => { if (live) setLabelsModule(mod); })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!labelsModule || visibilityTouched.current) return;
    const asked = readAtlasLocation(window.location.hash).selected;
    setHidden(labelsModule.defaultHiddenFor(specimen.id).filter((id) => !(picked && id === asked)));
    // Only the arrival of the module or another specimen sets the opening layers, never a pick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labelsModule, specimen.id]);
  const runClinic = (id) => {
    setClinicView(id);
    setCommand({ kind: 'clinic', preset: id, seq: ++sequence.current });
  };
  /** Everything about how the model is shown, back to how it was made. */
  const plainView = useCallback(() => {
    cancelAnimationFrame(peeling.current);
    setRub(0);
    setExploded(0);
    setCut(0);
    setCutAxis('z');
    setCutSide(1);
    setClinicView('');
    setGhost(false);
  }, []);
  // What a mode starts without, and what "คืนมุมมองเริ่มต้น" goes back to: while things are looked for, whatever lies over
  // them, and the muscle paths, which would catch the finger meant for the bone under them.
  const hiddenIn = useCallback((next, over) => (next !== 'find' ? openedHidden.current(specimen.id)
    : [...(over.length ? over : openedHidden.current(specimen.id)), ...specimen.parts.filter((item) => item.representation === 'muscle-path').map((item) => item.id)]), [specimen]);
  const reset = useCallback(() => {
    plainView();
    setHidden(hiddenIn(mode, asked.over));
    setIsolated(recall);
    if (!recall) setPicked(false);
    run('reset');
  }, [plainView, recall, run, hiddenIn, mode, asked]);
  useEffect(() => {
    const previous = document.title;
    document.title = recall
      ? 'ทบทวนชื่อโครงสร้าง | VetMock Atlas'
      : `${specimen.titleEn}${comparison ? ` × ${comparison.titleEn}` : ''} | VetMock Atlas`;
    return () => {
      document.title = previous;
    };
  }, [specimen.titleEn, comparison?.titleEn, recall]);
  useEffect(() => {
    if (mode === 'recall' || mode === 'find') return;
    window.history.replaceState(window.history.state, '', atlasSharePath(picked ? location : { ...location, selected: null }));
  }, [location, mode, picked]);
  useEffect(() => {
    const restore = () => {
      if (
        window.location.pathname !== '/app/atlas' ||
        (window.location.hash && !/^#(?:specimen|part|compare)=/.test(window.location.hash))
      )
        return;
      const next = readAtlasLocation(window.location.hash);
      const named = namesPart(window.location.hash, next);
      setLocation(next);
      setPicked(named);
      setMode(next.compareId ? 'compare' : 'explore');
      setGame(null);
      setHidden(openedHidden.current(next.specimenId).filter((id) => !(named && id === next.selected)));
      setIsolated(false);
      plainView();
    };
    window.addEventListener('popstate', restore);
    window.addEventListener('hashchange', restore);
    return () => {
      window.removeEventListener('popstate', restore);
      window.removeEventListener('hashchange', restore);
    };
  }, [plainView]);
  useEffect(
    () => () => {
      cancelAnimationFrame(peeling.current);
      if (downloadUrl.current) URL.revokeObjectURL(downloadUrl.current);
    },
    [],
  );
  useEffect(() => {
    const keyboard = (event) => {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        sheet ||
        /INPUT|TEXTAREA|SELECT/.test(event.target?.tagName) ||
        event.target?.isContentEditable
      )
        return;
      if (event.key === '/' && segmented && mode === 'explore') {
        event.preventDefault();
        setListOpen(true);
        requestAnimationFrame(() => search.current?.focus());
        return;
      }
      // The page is the model: the keys turn it from anywhere but the list, which they scroll.
      if (!ready || panel.current?.contains(event.target)) return;
      const actions = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'up',
        ArrowDown: 'down',
        '+': 'zoom-in',
        '=': 'zoom-in',
        '-': 'zoom-out',
        f: 'fit',
        r: 'reset',
      };
      if (actions[event.key]) {
        event.preventDefault();
        if (event.key === 'r') reset();
        else run(actions[event.key]);
      }
    };
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  }, [ready, segmented, mode, sheet, run, reset]);
  // What was done says so and goes; what did not work stays until it is put away.
  useEffect(() => {
    if (!notice.endsWith('แล้ว')) return undefined;
    const gone = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(gone);
  }, [notice]);
  const clearView = () => {
    plainView();
    setHidden([]);
    setIsolated(false);
    setQuery('');
    setNotice('');
    setShareFallback('');
  };
  const chooseSpecimen = (id) => {
    const next = getAtlasSpecimen(id);
    setSheet(null);
    if (next.id === specimen.id) {
      reset();
      return;
    }
    visibilityTouched.current = false;
    clearView();
    setPicked(false);
    setGame(null);
    setRevealed(false);
    setRound(0);
    setTopic(0);
    setStatus({ kind: 'loading', views: [] });
    const nextCompare =
      mode === 'compare'
        ? location.compareId !== next.id
          ? location.compareId
          : ATLAS_CATALOG.find((item) => item.id !== next.id)?.id
        : null;
    setLocation({ specimenId: next.id, selected: next.parts[0].id, compareId: nextCompare });
    if (mode !== 'compare') setMode('explore');
    run('reset');
  };
  const enterMode = (next, set = recall || finding ? topic : off < layers.length ? 0 : sets.length - 1) => {
    const { find, name, over } = sets[set];
    setTopic(set);
    visibilityTouched.current = false;
    clearView();
    setMode(next);
    setPicked(false);
    setRevealed(false);
    setRound(0);
    setGame(next === 'find' ? startFind(find) : null);
    if (next === 'compare') {
      const other =
        ATLAS_CATALOG.find((item) => item.speciesId !== specimen.speciesId) ||
        ATLAS_CATALOG.find((item) => item.id !== specimen.id);
      setLocation((current) => ({ ...current, compareId: current.compareId || other?.id }));
    } else {
      setLocation((current) => ({
        ...current,
        compareId: null,
        selected: next === 'recall' ? name[0].id : current.selected,
      }));
      setIsolated(next === 'recall');
      if (next !== 'recall') setHidden(hiddenIn(next, over));
    }
    run('reset');
  };
  const selectPart = useCallback((id) => {
    setLocation((current) =>
      getAtlasSpecimen(current.specimenId).parts.some((item) => item.id === id)
        ? { ...current, selected: id }
        : current,
    );
    setPicked(true);
    setHidden((current) => (current.includes(id) ? current.filter((item) => item !== id) : current));
    setNotice('');
    setShareFallback('');
  }, []);
  const uncover = () => {
    setRub(0);
    setHidden((current) => [...new Set([...current, ...(topics ? asked.over : covers)])]);
  };
  const tap = (id) => {
    if (finding) {
      const next = tapFind(game, id);
      setGame(next);
      // The answer is shown where it lies: nothing may cover it.
      if (showsAnswer(next)) uncover();
    } else if (!recall) selectPart(id);
  };
  const letGo = () => {
    if (mode !== 'explore' || !picked) return;
    setPicked(false);
    if (isolated) { setIsolated(false); run('fit'); }
  };
  const changeVisibility = (ids, action) => {
    visibilityTouched.current = true;
    const next = new Set(atlasGroupVisibility(specimen, visibleIds, ids, action));
    setIsolated(false);
    setRub(0);
    setHidden(specimen.parts.filter((item) => !next.has(item.id)).map((item) => item.id));
  };
  const peelTo = (at) => {
    visibilityTouched.current = true;
    const { gone, going, left } = peelAt(layers, at);
    setRub(going ? 1 - left : 0);
    setHidden((current) => (covers.every((id) => current.includes(id) === gone.includes(id))
      ? current
      : [...current.filter((id) => !covers.includes(id)), ...gone]));
    setPicked((now) => now && !gone.includes(location.selected));
  };
  // A stop on the scale is walked to, one layer fading after the other.
  const glideTo = (to) => {
    cancelAnimationFrame(peeling.current);
    if (lessMotion()) { peelTo(to); return; }
    const from = peel, began = performance.now(), lasts = 260 + Math.abs(to - from) * 240;
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - began) / lasts));
      peelTo(from + (to - from) * (1 - (1 - t) ** 3));
      if (t < 1) peeling.current = requestAnimationFrame(step);
    };
    peeling.current = requestAnimationFrame(step);
  };
  const retry = () => {
    setStaticMode(false);
    setStatus({ kind: 'loading', views: [] });
    setAttempt((value) => value + 1);
  };
  // The panel of sliders covers most of a phone's model: it closes for Escape, and for the picture it saves.
  const closeSight = (event) => {
    const box = event.currentTarget.closest('details');
    box.open = false;
    box.firstElementChild.focus();
  };
  const share = async () => {
    const url = new URL(atlasSharePath(picked ? location : { ...location, selected: null }), window.location.origin).href;
    try {
      if (!navigator.clipboard?.writeText) throw new Error();
      await navigator.clipboard.writeText(url);
      setNotice(picked ? 'คัดลอกลิงก์ของชิ้นนี้แล้ว' : 'คัดลอกลิงก์ของตัวอย่างนี้แล้ว');
    } catch {
      setShareFallback(url);
      setNotice('คัดลอกอัตโนมัติไม่ได้ เลือกลิงก์เพื่อคัดลอก');
    }
  };
  const exportImage = useCallback(
    (blob) => {
      if (!blob) {
        setNotice('บันทึกภาพไม่ได้ ลองใหม่อีกครั้ง');
        return;
      }
      if (downloadUrl.current) URL.revokeObjectURL(downloadUrl.current);
      downloadUrl.current = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl.current;
      link.download = `vetmock-atlas-${specimen.id}${comparison ? `-vs-${comparison.id}` : ''}.png`;
      link.click();
      setNotice('เตรียมภาพพร้อมแหล่งอ้างอิงให้ดาวน์โหลดแล้ว');
    },
    [specimen.id, comparison?.id],
  );
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (root.current?.requestFullscreen) await root.current.requestFullscreen();
      else setNotice('เบราว์เซอร์นี้ไม่รองรับเต็มจอ ใช้การหมุนจอเป็นแนวนอนได้');
    } catch {
      setNotice('เปิดเต็มจอไม่ได้ ใช้การหมุนจอเป็นแนวนอนได้');
    }
  };
  // The head of the card follows a flick: up brings the list, down puts it away.
  const gripMoves = {
    onPointerDown: (event) => { grip.current = event.target.closest('button, a') ? null : event.clientY; },
    onPointerUp: (event) => {
      const moved = grip.current === null ? 0 : event.clientY - grip.current;
      grip.current = null;
      if (mode === 'explore' && segmented && Math.abs(moved) > 24) setListOpen(moved < 0);
    },
    onPointerCancel: () => { grip.current = null; },
  };
  const hasList = segmented && mode === 'explore';
  const hasPanel = mode !== 'compare';
  const first = finding ? game.marks.filter((mark) => mark === 'first').length : 0;
  const viewClass = [
    'vmx-atlas-view vmx-atlas-v2',
    `is-${mode}`,
    hasList && listOpen && 'is-listed',
    hasList ? 'has-list' : hasPanel && 'has-card',
    (canPeel || topics || comparison || (specimen.clinicViews && mode === 'explore')) && 'has-dock',
  ].filter(Boolean).join(' ');

  return (
    <div className={viewClass} ref={root}>
      <section className="vmx-atlas-stage" aria-label="พื้นที่สำรวจโมเดล">
        <div
          className={`vmx-atlas-render${comparison ? ' is-comparing' : ''}`}
          data-atlas-state={staticMode ? 'static' : status.kind}
          data-model-stored={status.views?.[0]?.stored ? 'true' : 'false'}
          data-comparison-state={
            comparison ? (staticMode ? 'static' : status.views?.[1]?.kind || 'loading') : 'none'
          }
          data-cut-axis={specimen.standing && cut > 0 ? cutAxis : undefined}
          data-cut-side={specimen.standing && cut > 0 && cutSide === -1 ? 'flipped' : undefined}
          data-camera-view={clinicView || undefined}
          data-parts-shown={visibleIds.length}
        >
          <div className={`vmx-atlas-posters${comparison ? ' is-comparing' : ''}`}>
            {[specimen, comparison].filter(Boolean).map((item, index) => (
              <div
                key={item.id}
                aria-hidden={!staticMode && status.views?.[index]?.kind === 'ready'}
                style={{
                  visibility: !staticMode && status.views?.[index]?.kind === 'ready' ? 'hidden' : 'visible',
                }}
              >
                <img src={item.poster} alt={`ภาพตัวอย่างจากโมเดล ${item.title}`} width="600" height="600" />
                {(staticMode || status.views?.[index]?.kind === 'error') && (
                  <span>ภาพนิ่งจากโมเดล</span>
                )}
              </div>
            ))}
          </div>
          {!staticMode && (
            <Suspense fallback={null}>
              <AtlasScene
                key={attempt}
                {...{ specimen, comparison, quality, exploded, coloured, ghost, cut, cutAxis, cutSide, command, visibleIds }}
                selected={lit}
                fading={canPeel && rub > 0 && off < layers.length ? { ids: layers[off], left: 1 - rub } : null}
                dimOthers={Boolean(lit) && !recall && !isolated}
                onSelect={tap}
                onMiss={letGo}
                onStatus={setStatus}
                onExport={exportImage}
                onSceneFrame={onSceneFrame}
              />
            </Suspense>
          )}
          {labelsActive && (
            <Suspense fallback={null}>
              <AtlasLabelsDynamic
                specimenId={specimen.id}
                parts={specimen.parts}
                mode={mode}
                labelsVisible={labelsVisible}
                plate={plate}
                exploded={exploded}
                sceneReady={status.kind === 'ready'}
                selected={lit}
                visibleIds={visibleIds}
                registerFrame={registerLabelsFrame}
                lastPayload={scenePayload}
                english={inEnglish}
              />
            </Suspense>
          )}
          {comparison && (
            <div className="vmx-atlas-pane-names">
              <span>{specimen.title}</span>
              <span>{comparison.title}</span>
            </div>
          )}
        </div>
      </section>

      <header className="vmx-atlas-bar">
        <button type="button" onClick={goHome} aria-label="กลับ VetMock" title="กลับ VetMock">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <h1>Atlas</h1>
        <button type="button" className="vmx-atlas-now" aria-haspopup="dialog" onClick={() => setSheet('specimens')}
          aria-label={`เปลี่ยนตัวอย่าง ตอนนี้เปิด ${specimen.title}`}>
          <img src={specimen.poster} alt="" width="40" height="40" />
          <span><strong>{specimen.title}</strong><small>{segmented ? `${specimen.parts.length} ชิ้น` : specimen.scientificName}</small></span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        <div className="vmx-atlas-modes" role="group" aria-label="โหมด Atlas">
          {MODES.map(([id, label, Icon]) => (id === 'recall' && !segmented) || (id === 'find' && !canFind) ? null : (
            <button type="button" key={id} aria-pressed={mode === id} onClick={() => enterMode(id)}
              disabled={!ready && (id === 'recall' || id === 'find')}>
              <Icon size={18} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <div className="vmx-atlas-bar-end">
          {onToggleTheme && (
            <Tool icon={theme === 'dark' ? Sun : Moon} onClick={onToggleTheme}
              label={theme === 'dark' ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'} />
          )}
          <Tool icon={Share2} label="แชร์ตัวอย่าง Atlas" onClick={share} />
          <Tool icon={BookOpen} label="แหล่งที่มา" aria-haspopup="dialog" onClick={() => setSheet('sources')} />
          <Tool icon={Maximize2} label="สลับเต็มจอ" className="vmx-atlas-fullscreen" onClick={fullscreen} />
        </div>
      </header>

      <div className="vmx-atlas-says">
        {status.kind === 'loading' && !staticMode && (
          <div className="vmx-atlas-progress" role="status">
            <progress max="100" value={status.views?.[0]?.progress || 0} />
            <span>กำลังเปิด 3D {status.views?.[0]?.progress || 0}%</span>
          </div>
        )}
        {status.kind === 'error' && !staticMode && (
          <div role="alert">
            <p>{status.message || 'ยังแสดงโมเดลไม่ได้'}</p>
            <button type="button" onClick={retry}>
              <RotateCcw size={16} aria-hidden="true" />
              ลองใหม่
            </button>
          </div>
        )}
        {comparison && status.views?.[1]?.kind === 'error' && !staticMode && (
          <div role="alert">
            <p>ภาพเปรียบเทียบเปิดไม่ได้: {status.views[1].message}</p>
            <button type="button" onClick={retry}>
              <RotateCcw size={16} aria-hidden="true" />
              ลองใหม่ทั้งสองภาพ
            </button>
          </div>
        )}
        {ready && visibleIds.length === 0 && (
          <div role="status">
            <p>ซ่อนชิ้นส่วนทั้งหมดแล้ว</p>
            <button
              type="button"
              onClick={() => {
                visibilityTouched.current = true;
                setHidden([]);
                setIsolated(false);
                run('fit');
              }}
            >
              <Eye size={16} aria-hidden="true" />
              แสดงทั้งหมด
            </button>
          </div>
        )}
      </div>
      {notice && (
        <div className="vmx-atlas-says is-said">
          <div className="vmx-atlas-notice" role="status">
            <p>{notice}</p>
            <button type="button" onClick={() => { setNotice(''); setShareFallback(''); }} aria-label="ปิดข้อความ">
              <X size={16} aria-hidden="true" />
            </button>
            {shareFallback && (
              <input
                className="vmx-atlas-share-url"
                aria-label="ลิงก์ชิ้นส่วนสำหรับคัดลอก"
                readOnly
                value={shareFallback}
                onFocus={(e) => e.target.select()}
              />
            )}
          </div>
        </div>
      )}

      <div className={`vmx-atlas-tools${cameraOpen ? ' is-open' : ''}`}>
        <button type="button" className="vmx-atlas-camera-key" aria-expanded={cameraOpen} aria-label="ปุ่มมุมกล้อง"
          title="ปุ่มมุมกล้อง" onClick={() => setCameraOpen(!cameraOpen)}>
          <Camera size={20} aria-hidden="true" />
        </button>
        <div className="vmx-atlas-camera" role="group" aria-label="ควบคุมมุมมอง">
          <Tool icon={RotateCcw} label="หมุนโมเดลไปทางซ้าย" disabled={!ready} onClick={() => run('left')} />
          <Tool icon={RotateCw} label="หมุนโมเดลไปทางขวา" disabled={!ready} onClick={() => run('right')} />
          <Tool icon={ZoomIn} label="ขยายโมเดล" disabled={!ready} onClick={() => run('zoom-in')} />
          <Tool icon={ZoomOut} label="ย่อโมเดล" disabled={!ready} onClick={() => run('zoom-out')} />
          <Tool icon={Focus} label="จัดทุกชิ้นให้พอดีจอ" disabled={!ready} onClick={() => run('fit')} />
        </div>
        <Tool icon={Undo} label="คืนมุมมองเริ่มต้น" disabled={!ready} onClick={reset} />
        {/* Its place is held while the names load: the row of tools grew by a button under the finger. */}
        {(labelsAvailable || !labelsModule) && mode === 'explore' && (
          <Tool icon={Tag} label="แสดงป้ายชื่อบนโมเดล" aria-pressed={labelsVisible} disabled={!ready || !labelsAvailable}
            onClick={() => setLabelsVisible(!labelsVisible)} />
        )}
        <details className="vmx-atlas-visibility"
          onKeyDown={(event) => {
            if (event.key === 'Escape') closeSight(event);
          }}>
          <summary aria-label="การมองเห็น" title="การมองเห็น" data-cut={cut > 0 || undefined}>
            <Sliders size={20} aria-hidden="true" />
          </summary>
          <div>
            {segmented && (
              <label className="vmx-atlas-range">
                <span>แยกชิ้นส่วน <output>{exploded}%</output></span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={exploded}
                  disabled={!ready || recall}
                  onChange={(e) => setExploded(Number(e.target.value))}
                  onPointerUp={() => run('fit')}
                  onKeyUp={() => run('fit')}
                  aria-label="ระยะแยกชิ้นส่วน"
                />
              </label>
            )}
            <label className="vmx-atlas-range">
              <span>ผ่าดูข้างใน <output>{cut}%</output></span>
              <input
                type="range"
                min="0"
                max="90"
                step="5"
                value={cut}
                disabled={!ready || recall}
                onChange={(e) => setCut(Number(e.target.value))}
                aria-label="ระดับการเปิดผิวโมเดล"
              />
            </label>
            {specimen.standing && cut > 0 && (
              <div className="vmx-atlas-cut-axis" role="group" aria-label="แนวหน้าตัด">
                {AXES.map(([axis, label]) => (
                  <button
                    key={axis}
                    type="button"
                    disabled={!ready || recall}
                    aria-pressed={cutAxis === axis}
                    onClick={() => setCutAxis(axis)}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={!ready || recall}
                  aria-pressed={cutSide === -1}
                  onClick={() => setCutSide((side) => -side)}
                >
                  สลับด้าน
                </button>
              </div>
            )}
            {segmented && (
              <>
                <label className="vmx-atlas-check">
                  <input type="checkbox" checked={coloured} disabled={!ready} onChange={(e) => setColoured(e.target.checked)} />
                  แยกสีแต่ละชิ้น
                </label>
                <label className="vmx-atlas-check">
                  <input type="checkbox" checked={ghost} disabled={!ready || recall} onChange={(e) => setGhost(e.target.checked)} />
                  ทำชิ้นรอบข้างโปร่งใส
                </label>
              </>
            )}
            <label className="vmx-atlas-quality">
              <span>คุณภาพ</span>
              <select
                value={quality}
                disabled={staticMode}
                onChange={(e) => {
                  setQuality(e.target.value);
                  setStatus({ kind: 'loading', views: [] });
                }}
              >
                <option value="quick">ภาพเร็ว ({formatBytes(specimen.profiles.quick.bytes)})</option>
                <option value="detail">รายละเอียด ({formatBytes(specimen.profiles.detail.bytes)})</option>
              </select>
            </label>
            <div className="vmx-atlas-pair">
              <button
                type="button"
                aria-pressed={staticMode}
                disabled={recall || finding}
                onClick={() => {
                  if (!staticMode) reset();
                  setStaticMode(!staticMode);
                  if (staticMode) setStatus({ kind: 'loading', views: [] });
                }}
                aria-label="สลับภาพนิ่ง"
              >
                <Image size={18} aria-hidden="true" />
                ภาพนิ่ง
              </button>
              <button type="button" disabled={!ready || recall} onClick={(event) => {
                closeSight(event);
                run('export');
              }} aria-label="บันทึกภาพพร้อมอ้างอิง">
                <Download size={18} aria-hidden="true" />
                บันทึกภาพ
              </button>
            </div>
            <p>สีช่วยแยกชิ้น ไม่ใช่สีเนื้อเยื่อจริง และการเปิดผิวไม่ใช่ภาพ CT ตัดขวาง</p>
            {shellReady &&
              status.views?.length > 0 &&
              status.views.every((view) => view.kind === 'ready' && view.stored) && (
                <p>
                  <WifiOff size={14} aria-hidden="true" />
                  <span>โมเดลพร้อมเปิดซ้ำแบบออฟไลน์</span>
                </p>
              )}
          </div>
        </details>
      </div>

      {canPeel && (
        <div className="vmx-atlas-dock vmx-atlas-peel">
          <input type="range" min="0" max={layers.length} step="0.05" value={peel} disabled={!ready}
            aria-label="ลอกชั้น" aria-valuetext={stops[Math.round(peel)]}
            onChange={(e) => { cancelAnimationFrame(peeling.current); peelTo(Number(e.target.value)); }} />
          <div role="group" aria-label="ชั้นที่อยู่บนสุด">
            {stops.map((label, index) => (
              <button type="button" key={label} disabled={!ready} aria-pressed={Math.round(peel) === index} onClick={() => glideTo(index)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      {topics && (
        <div className="vmx-atlas-dock vmx-atlas-clinic" role="group" aria-label="ชุดที่ถาม">
          {sets.map((set, index) => (
            <button type="button" key={set.label} disabled={!ready} aria-pressed={set === asked} onClick={() => enterMode(mode, index)}>
              {set.label}
            </button>
          ))}
        </div>
      )}
      {specimen.clinicViews && mode === 'explore' && (
        <div className="vmx-atlas-dock vmx-atlas-clinic" role="group" aria-label="มุมมองคลินิก">
          {specimen.clinicViews.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={!ready}
              aria-pressed={clinicView === preset.id}
              onClick={() => runClinic(preset.id)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}
      {comparison && (
        <div className="vmx-atlas-dock vmx-atlas-compare">
          <ArrowLeftRight size={18} aria-hidden="true" />
          <span>เทียบกับ</span>
          <select
            aria-label="ตัวอย่างที่เปรียบเทียบ"
            value={comparison.id}
            // The scene reports the new comparison itself; the primary model
            // stays ready while it loads.
            onChange={(e) => setLocation((current) => ({ ...current, compareId: e.target.value }))}
          >
            {ATLAS_CATALOG.filter((item) => item.id !== specimen.id).map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
          <small>ปรับขนาดให้พอดีจอ ไม่ใช่มาตราส่วนจริง</small>
        </div>
      )}

      {hasPanel && (
        <aside className="vmx-atlas-panel" aria-label="รายละเอียดชิ้นส่วน" ref={panel}>
          <div className="vmx-atlas-card" {...gripMoves}>
            {recall && (
              <div className="vmx-atlas-ask">
                <span className="vmx-atlas-eyebrow">ทบทวนชื่อ ({round + 1}/{asked.name.length})</span>
                {hideAnswer && <h2>ชิ้นนี้ชื่ออะไร?</h2>}
              </div>
            )}
            {finding && (
              <div className="vmx-atlas-ask" role="status">
                <span className="vmx-atlas-marks" role="img" aria-label={`เจอแล้ว ${game.at} จาก ${game.ids.length} ชิ้น`}>
                  {game.ids.map((id, index) => <i key={id} data-mark={game.marks[index] || (index === game.at ? 'now' : undefined)} />)}
                </span>
                {findDone(game) ? (
                  <>
                    <h2>เจอในครั้งแรก {first} จาก {game.ids.length}</h2>
                    <p>{first === game.ids.length ? 'ครบทุกชิ้นโดยไม่พลาดเลย' : 'เล่นอีกรอบ ชิ้นจะสลับใหม่'}</p>
                  </>
                ) : (
                  <>
                    <h2><small>แตะที่</small> {named(wanted)}</h2>
                    <p>
                      {showsAnswer(game) ? 'ชิ้นที่สว่างอยู่ แตะเพื่อไปต่อ'
                        : !game.last ? (inEnglish ? wanted.latin : wanted.en)
                          : game.last.right ? `ใช่แล้ว นั่นคือ${named(partOf(game.last.id))}` : `นั่นคือ${named(partOf(game.last.id))} ลองอีกครั้ง`}
                    </p>
                  </>
                )}
              </div>
            )}
            {!hideAnswer && !finding && (
              <div className="vmx-atlas-detail-title">
                {segmented && (picked || recall) && <i className="vmx-atlas-dot" style={{ background: partTint(part) }} />}
                <div>
                  <h2>{segmented && (picked || recall) ? part.en : specimen.titleEn}</h2>
                  <p lang={segmented && (picked || recall) ? 'th' : undefined}>
                    {segmented && (picked || recall)
                      ? `${part.th}${part.side ? ` (${part.side}ของสัตว์)` : ''}`
                      : segmented ? 'แตะที่โมเดลเพื่อดูชื่อ ลากเพื่อหมุน' : 'ลากเพื่อหมุน กางนิ้วเพื่อซูม'}
                  </p>
                  {segmented ? (picked || recall) && part.latin && <em lang="la">{part.latin}</em> : <em>{specimen.scientificName}</em>}
                </div>
              </div>
            )}
            <div className="vmx-atlas-part-actions">
              {recall && (hideAnswer ? (
                <button type="button" className="is-main" onClick={() => setRevealed(true)}>
                  <Eye size={18} aria-hidden="true" />
                  แสดงคำตอบ
                </button>
              ) : (
                <button
                  type="button"
                  className="is-main"
                  onClick={() => {
                    const next = (round + 1) % asked.name.length;
                    setRound(next);
                    selectPart(asked.name[next].id);
                    setRevealed(false);
                    run('focus');
                  }}
                >
                  {round === asked.name.length - 1 ? 'เริ่มรอบใหม่' : 'ชิ้นถัดไป'}
                </button>
              ))}
              {finding && (findDone(game) ? (
                <button type="button" className="is-main" onClick={() => enterMode('find')}>เล่นอีกรอบ</button>
              ) : (
                <button type="button" disabled={showsAnswer(game)}
                  onClick={() => { setGame({ ...game, tries: 3, last: null }); uncover(); run('show'); }}>
                  <Eye size={18} aria-hidden="true" />
                  ดูเฉลย
                </button>
              ))}
              {hasList && picked && (
                <>
                  <button type="button" disabled={!ready} aria-label="โฟกัสชิ้นนี้" title="โฟกัสชิ้นนี้" onClick={() => run('focus')}>
                    <Focus size={18} aria-hidden="true" />
                    <span>โฟกัส</span>
                  </button>
                  <button
                    type="button"
                    disabled={!ready}
                    aria-pressed={isolated}
                    aria-label={isolated ? 'กลับไปดูร่วมกัน' : 'ดูเฉพาะชิ้นนี้'}
                    title={isolated ? 'กลับไปดูร่วมกัน' : 'ดูเฉพาะชิ้นนี้'}
                    onClick={() => {
                      setIsolated(!isolated);
                      run(isolated ? 'fit' : 'focus');
                    }}
                  >
                    <Eye size={18} aria-hidden="true" />
                    <span>{isolated ? 'ดูร่วมกัน' : 'ดูเดี่ยว'}</span>
                  </button>
                  {PHOTOS[part.id] && (
                    <button type="button" aria-label="ดูภาพจริง" title="ดูภาพจริง"
                      onClick={() => window.dispatchEvent(new CustomEvent('vmx-open-library', { detail: { view: 'tissues', path: `/app/tissues#real-${PHOTOS[part.id]}` } }))}
                    >
                      <Image size={18} aria-hidden="true" />
                      <span>ภาพจริง</span>
                    </button>
                  )}
                  {part.pair && (
                    <button type="button" aria-label="เทียบกับอีกข้าง" title="เทียบกับอีกข้าง"
                      onClick={() => {
                        selectPart(part.pair);
                        setIsolated(false);
                        run('face');
                      }}
                    >
                      <ArrowLeftRight size={18} aria-hidden="true" />
                      <span>อีกข้าง</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
          {hasList && (
            <div className="vmx-atlas-parts-head">
              <button type="button" aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)}>
                <Layers size={18} aria-hidden="true" />
                ชิ้นส่วน
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              <span>{visibleIds.length} / {specimen.parts.length} ชิ้นที่แสดง</span>
            </div>
          )}
          {hasList && listOpen && (
            <div className="vmx-atlas-list">
              <AtlasPartDirectory
                key={specimen.id}
                parts={parts}
                selected={picked ? part.id : null}
                visibleIds={visibleIds}
                query={query}
                onQuery={setQuery}
                searchRef={search}
                searchLabel={specimen.partSearchLabel}
                onSelect={(id) => { selectPart(id); run('show'); }}
                onReset={reset}
                onToggle={(id) => {
                  changeVisibility([id], visibleIds.includes(id) ? 'hide' : 'show');
                }}
                onGroupVisibility={(ids, action) => {
                  changeVisibility(ids, action);
                  run('fit');
                }}
              />
            </div>
          )}
        </aside>
      )}

      {sheet && (
        <Suspense fallback={null}>
          <AtlasSheets {...{ sheet, specimen, comparison }} part={picked && !recall ? part : null}
            onClose={() => setSheet(null)} onChoose={chooseSpecimen} />
        </Suspense>
      )}
    </div>
  );
}
