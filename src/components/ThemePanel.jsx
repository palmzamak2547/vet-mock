// What stands inside ThemePicker's panel: language, mode, design, season and palette. A download of its own, fetched
// when a pointer or the focus reaches the button, so no visit pays for it before the panel is opened.

import { Suspense, useEffect, useId, useLayoutEffect, useRef } from 'react';
import { chooseDesign } from '../lib/design-preference.js';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import NavIcon from './NavIcon.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';

// The motion settings (MotionSettings.jsx, with lib/haptics.js) load when the panel first opens, not with
// every visit. Until they arrive, and if they cannot, the panel shows the same closed row they open from,
// so nothing moves when they land. tests/unit/first-load-lazy.test.mjs holds the row to the component's.
const loadMotionSettings = () => import('./MotionSettings.jsx');
const MotionSettings = lazyWithRetry(loadMotionSettings);
const MOTION_SETTINGS_SUMMARY = 'Mochi และการเคลื่อนไหว';
function Ready({ onReady }) { useLayoutEffect(onReady, []); return null; }
// A tap on the row before the settings arrive opens them as soon as they do, and keyboard focus on the
// row moves to the real one (the placeholder leaves the page with the focus on it).
function MotionSettingsSlot() {
  const opened = useRef(false);
  const focused = useRef(false);
  const box = useRef(null);
  const row = (
    <details className="vmx-motion-settings" onToggle={(e) => { opened.current = e.currentTarget.open; }}>
      <summary onFocus={() => { focused.current = true; }} onBlur={() => { focused.current = false; }}>{MOTION_SETTINGS_SUMMARY}<span className="vmx-turn" aria-hidden="true" /></summary>
    </details>
  );
  const reopen = () => {
    const details = box.current?.querySelector('details');
    if (opened.current) details?.setAttribute('open', '');
    if (focused.current && (document.activeElement === document.body || !document.activeElement)) details?.querySelector('summary')?.focus();
  };
  return (
    <div className="vmx-theme-motion-settings" ref={box}>
      <ErrorBoundary fallback={row}><Suspense fallback={row}><MotionSettings /><Ready onReady={reopen} /></Suspense></ErrorBoundary>
    </div>
  );
}

const PALETTES = [
  { id: 'default', name: 'Sage + Gold', dot: '#4a6b4a' },
  { id: 'forest',  name: 'Forest',      dot: '#2d5a3d' },
  { id: 'ocean',   name: 'Ocean',       dot: '#3d6b82' },
  { id: 'plum',    name: 'Plum',        dot: '#7d4a7d' },
  { id: 'cherry',  name: 'Cherry',      dot: '#c26d6d' },
  { id: 'mono',    name: 'Mono',        dot: '#4a4a4a' },
];

// Each language is named in its own language and marked with it, so the page's translation leaves
// both names as they are and a reader of either finds theirs.
const LANGUAGES = [{ id: 'th', name: 'ไทย' }, { id: 'en', name: 'English' }];
const HEAD = { fontSize: 14, color: 'var(--clr-ink-soft)', fontFamily: 'var(--vmx-sans)', marginBottom: 6 };
const GLASS_HEAD = { fontSize: 14, fontWeight: 600, color: 'var(--clr-ink-soft)', lineHeight: 1.2, letterSpacing: 0, marginBottom: 6 };
const DESIGNS = [{ id: 'glass', label: 'ดีไซน์ใหม่' }, { id: 'classic', label: 'ดีไซน์เดิม' }];

function DesignPreview({ glass }) {
  if (glass) {
    return (
      <span aria-hidden="true" className="vmx-design-preview--glass">
        <span className="vmx-design-preview-head"><i /></span>
        <span className="vmx-design-preview-toggle" />
        <span className="vmx-design-preview-plate"><i /><i /></span>
        <span className="vmx-design-preview-tabs"><i /><i /><i /></span>
      </span>
    );
  }
  return (
    <span aria-hidden="true"
      style={{ position: 'relative', display: 'block', width: 92, maxWidth: '100%', height: 58, overflow: 'hidden', background: 'var(--clr-bg)', border: '1px solid var(--clr-border)', borderRadius: 'var(--r-sm)' }}>
      <span style={{ position: 'absolute', inset: '22px 7px 5px', background: 'var(--clr-sage-soft)', borderRadius: 4 }}>
        <span style={{ display: 'block', width: '62%', height: 3, margin: '5px 5px 3px', background: 'var(--clr-surface)' }} />
        <span style={{ display: 'block', width: '43%', height: 3, margin: '0 5px', background: 'var(--clr-surface)' }} />
      </span>
      <span style={{
        position: 'absolute', inset: '0 0 auto', height: 13, padding: '4px 6px',
        background: 'var(--clr-bg)', borderBottom: '1px dashed var(--clr-border)',
      }}>
        <span style={{ display: 'block', width: 22, height: 3, background: 'var(--clr-ink)', borderRadius: 2 }} />
      </span>
      <span style={{
        position: 'absolute', inset: 'auto 0 0', height: 12, display: 'grid', placeItems: 'center',
        background: 'var(--clr-surface)', borderTop: '1px solid var(--clr-border)',
      }}>
        <span style={{ width: 11, height: 3, borderRadius: 2, background: 'var(--clr-sage-text)',
          boxShadow: '-21px 0 var(--clr-border), 21px 0 var(--clr-border)' }} />
      </span>
    </span>
  );
}

// The appearance picker lives outside papers.
function DesignChoices({ design }) {
  const labelId = useId();
  const move = (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const next = DESIGNS.find(({ id }) => id !== event.target.value);
    if (!next) return;
    event.currentTarget.querySelector(`[value="${next.id}"]`)?.focus({ preventScroll: true });
    chooseDesign(next.id);
  };
  return (
    <>
      <div id={labelId} style={GLASS_HEAD}>หน้าตาแอป</div>
      <div role="radiogroup" aria-labelledby={labelId} onKeyDown={move}
        style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6, marginBottom: 12 }}>
        {DESIGNS.map(({ id, label }) => {
          const active = id === design;
          return (
            <button key={id} type="button" role="radio" aria-checked={active} tabIndex={active ? 0 : -1}
              className="vmx-chip" value={id} onClick={() => chooseDesign(id)}
              style={{ display: 'grid', justifyItems: 'center', gap: 4, minHeight: 'var(--touch-min)', padding: '2px 0 4px', borderRadius: 'var(--r-md)',
                boxShadow: active ? 'inset 0 0 0 2px var(--clr-sage-text)' : undefined }}>
              <DesignPreview glass={id === 'glass'} />
              <span style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                {label}
                <span aria-hidden="true" style={{ display: 'inline-flex', width: 14, height: 14 }}>{active && <NavIcon name="check" size={14} />}</span>
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

/** `choose(apply)` is ThemePicker's: it applies the pick, closes the panel and hands the focus back. */
export default function ThemePanel({ design, picked, choose, setTheme, palette, setPalette, season, setSeasonPref, uiLang, setUiLang, onReady }) {
  const heading = design === 'glass' ? GLASS_HEAD : HEAD;
  // An effect, not a layout effect: ThemePicker's own ref to the box is set by then, on a second opening too.
  useEffect(onReady, []);
  return (
    <>
      {setUiLang && (
        <>
          <div style={heading}>ภาษา</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 12 }}>
            {LANGUAGES.map((l) => (
              <button
                key={l.id}
                type="button"
                lang={l.id}
                onClick={() => choose(() => setUiLang(l.id))}
                className={`vmx-chip ${(uiLang === 'en' ? 'en' : 'th') === l.id ? 'active' : ''}`}
                aria-pressed={(uiLang === 'en' ? 'en' : 'th') === l.id}
              >{l.name}</button>
            ))}
          </div>
        </>
      )}
      <div style={heading}>
        โหมด
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 12 }}>
        <button
          type="button"
          onClick={() => choose(() => setTheme('light'))}
          className={`vmx-chip ${picked === 'light' ? 'active' : ''}`}
          aria-pressed={picked === 'light'}
          style={{ gap: 6 }}
        ><NavIcon name="sun" size={15} /> สว่าง</button>
        <button
          type="button"
          onClick={() => choose(() => setTheme('dark'))}
          className={`vmx-chip ${picked === 'dark' ? 'active' : ''}`}
          aria-pressed={picked === 'dark'}
          style={{ gap: 6 }}
        ><NavIcon name="moon" size={15} /> มืด</button>
        <button
          type="button"
          onClick={() => choose(() => setTheme('system'))}
          className={`vmx-chip ${picked === 'system' ? 'active' : ''}`}
          aria-pressed={picked === 'system'}
          style={{ gap: 6, gridColumn: '1 / -1' }}
        ><NavIcon name="settings" size={15} /> ตามเครื่อง</button>
      </div>
      <DesignChoices design={design} />
      {setSeasonPref && (
        <>
          <div style={heading}>เทศกาล</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 12 }}>
            <button
              type="button"
              onClick={() => choose(() => setSeasonPref('christmas'))}
              className={`vmx-chip ${season === 'christmas' ? 'active' : ''}`}
              aria-pressed={season === 'christmas'}
              style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, padding: '5px 10px' }}
            >
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: 'var(--xmas-swatch-dot, var(--clr-rose))', border: '1px solid var(--clr-border)' }} />
              คริสต์มาส
            </button>
            <button
              type="button"
              onClick={() => choose(() => setSeasonPref('off'))}
              className={`vmx-chip ${season !== 'christmas' ? 'active' : ''}`}
              aria-pressed={season !== 'christmas'}
              style={{ fontSize: 14, padding: '5px 10px' }}
            >
              ธีมปกติ
            </button>
          </div>
        </>
      )}
      <div style={heading}>
        จานสี
      </div>
      {/* Christmas tokens cover every palette token, so a pick here waits until the season is off. */}
      {season === 'christmas' && (
        <p style={{ margin: '0 0 8px', fontSize: 14, lineHeight: 1.5, color: 'var(--clr-ink-soft)' }}>
          ช่วงธีมคริสต์มาสใช้สีของเทศกาล จานสีที่เลือกจะกลับมาเมื่อกดธีมปกติ
        </p>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
        {PALETTES.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => choose(() => setPalette(p.id))}
            className={`vmx-chip ${palette === p.id ? 'active' : ''}`}
            aria-pressed={palette === p.id}
            style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, padding: '5px 10px' }}
          >
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: p.dot, border: '1px solid var(--clr-border)' }} />
            {p.name}
          </button>
        ))}
      </div>
      <MotionSettingsSlot />
    </>
  );
}
