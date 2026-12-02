// ============================================================
// ThemePicker — theme/palette popover (extracted from App.jsx)
// ============================================================
// Click → opens a small popover with light/dark toggle + 6 palette
// swatches. Closes on outside click (pointerdown on document).
//
// Mobile-clipping fix history: see STABILITY.md rule 11 + the
// useDropdownAnchor hook docstring. Hardcoded `right: 0` clipped
// the 220px dropdown 160px off-screen-left on mobile (button at
// x=16). The hook flips anchor side based on viewport room.
// ============================================================

import { Suspense, useState, useEffect, useLayoutEffect, useRef } from 'react';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import { useDropdownAnchor } from '../hooks/useDropdownAnchor.js';
import NavIcon from './NavIcon.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';

// The motion settings (MotionSettings.jsx, with lib/haptics.js) load when the panel first opens, not with
// every visit. Until they arrive, and if they cannot, the panel shows the same closed row they open from,
// so nothing moves when they land. tests/unit/first-load-lazy.test.mjs holds the row to the component's.
const loadMotionSettings = () => import('./MotionSettings.jsx');
const MotionSettings = lazyWithRetry(loadMotionSettings);
const MOTION_SETTINGS_SUMMARY = 'ตั้งค่า Mochi และการเคลื่อนไหว';
function Ready({ onReady }) { useLayoutEffect(onReady, []); return null; }
// A tap on the row before the settings arrive opens them as soon as they do, and keyboard focus on the
// row moves to the real one (the placeholder leaves the page with the focus on it).
function MotionSettingsSlot() {
  const opened = useRef(false);
  const focused = useRef(false);
  const box = useRef(null);
  const row = (
    <details className="vmx-motion-settings" onToggle={(e) => { opened.current = e.currentTarget.open; }}>
      <summary onFocus={() => { focused.current = true; }} onBlur={() => { focused.current = false; }}>{MOTION_SETTINGS_SUMMARY}</summary>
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
const HEAD = { fontSize: 14, color: 'var(--clr-ink-soft)', textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'var(--vmx-mono)', marginBottom: 6 };

export default function ThemePicker({ theme, themePref = theme, setTheme, palette, setPalette, season = 'default', setSeasonPref, uiLang = 'th', setUiLang }) {
  // The pick, not the colour on screen: under 'system' neither สว่าง nor มืด is
  // chosen, the phone is.
  const picked = themePref === 'light' || themePref === 'dark' ? themePref : 'system';
  // A pick closes the menu and hands focus back to the button that opened it,
  // as Escape does, instead of dropping it on the page.
  const choose = (apply) => {
    apply();
    setOpen(false);
    wrapRef.current?.querySelector('button')?.focus();
  };
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const DROPDOWN_MIN_W = 220;
  const anchorSide = useDropdownAnchor(wrapRef, open, DROPDOWN_MIN_W);
  const panelRef = useRef(null);
  // Opened from the keyboard, focus moves into the panel, onto the mode in use,
  // so the keys reach its choices; Tab out of the panel closes it, as a click
  // outside does. Opened by a tap or a click, focus stays on the button: moving
  // it scrolled a phone's page to the panel.
  const openedByKeys = useRef(false);
  useEffect(() => {
    if (!open || !openedByKeys.current) return;
    const panel = panelRef.current;
    (panel?.querySelector('[aria-pressed="true"]') || panel?.querySelector('button, summary'))?.focus({ preventScroll: true });
  }, [open]);
  const onPanelBlur = (e) => {
    if (e.relatedTarget && wrapRef.current && !wrapRef.current.contains(e.relatedTarget)) setOpen(false);
  };
  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      wrapRef.current?.querySelector('button')?.focus();
    };
    // Escape works from the moment the panel is open: a key pressed in the
    // same frame as the open is not lost. Only the outside-click listener
    // waits a frame, until the click that opened the menu has finished
    // bubbling (otherwise the same pointerdown closes the menu we just opened).
    document.addEventListener('keydown', onKeyDown);
    const raf = requestAnimationFrame(() => {
      document.addEventListener('pointerdown', onDoc);
    });
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('pointerdown', onDoc);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);
  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <button
        className="vmx-theme-btn"
        onClick={(e) => { openedByKeys.current = e.detail === 0; setOpen((o) => !o); }}
        onPointerEnter={() => { loadMotionSettings().catch(() => {}); }}
        onFocus={() => { loadMotionSettings().catch(() => {}); }}
        title={setUiLang ? 'ธีม สี และภาษา' : 'ธีมและสี'}
        aria-label={setUiLang ? 'ตัวเลือกธีม จานสี และภาษา' : 'ตัวเลือกธีมและจานสี'}
        aria-expanded={open}
      >
        <NavIcon name={theme === 'light' ? 'moon' : 'sun'} size={18} />
      </button>
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={setUiLang ? 'ตั้งค่าธีม จานสี และภาษา' : 'ตั้งค่าธีมและจานสี'}
          onBlur={onPanelBlur}
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            ...(anchorSide === 'left' ? { left: 0 } : { right: 0 }),
            zIndex: 950,
            background: 'var(--clr-surface)',
            border: '1px solid var(--clr-border)',
            borderRadius: 10,
            padding: 10,
            boxShadow: '0 6px 24px rgba(0,0,0,0.18)',
            minWidth: DROPDOWN_MIN_W,
            width: DROPDOWN_MIN_W,
            maxWidth: 'calc(100vw - 24px)',
            maxHeight: 'min(75dvh, 620px)',
            overflowY: 'auto',
          }}
        >
          {setUiLang && (
            <>
              <div style={HEAD}>ภาษา</div>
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
          <div style={HEAD}>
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
          {setSeasonPref && (
            <>
              <div style={HEAD}>เทศกาล</div>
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
          <div style={HEAD}>
            จานสี
          </div>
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
        </div>
      )}
    </div>
  );
}
