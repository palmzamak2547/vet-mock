// ============================================================
// ThemePicker — theme/palette popover (extracted from App.jsx)
// ============================================================
// The button and the box that opens under it; what stands inside is
// ThemePanel.jsx. Closes on outside click (pointerdown on document).
//
// Mobile-clipping fix history: see STABILITY.md rule 11 + the
// useDropdownAnchor hook docstring. Hardcoded `right: 0` clipped
// the 220px dropdown 160px off-screen-left on mobile (button at
// x=16). The hook flips anchor side based on viewport room.
// ============================================================

import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { readDesign, subscribeDesign } from '../lib/design-preference.js';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import { useDropdownAnchor } from '../hooks/useDropdownAnchor.js';
import NavIcon from './NavIcon.jsx';
import OptionalFeature from './OptionalFeature.jsx';
import { hideWinterNight } from '../lib/winter-night.js';

// The panel's inside is a download of its own; the button asks for it as a pointer or the focus reaches it.
const ThemePanel = lazyWithRetry(() => import('./ThemePanel.jsx'));

const APPEARANCE_LABEL = 'ตั้งค่าหน้าตาแอป';

export default function ThemePicker({ theme, themePref = theme, setTheme, palette, setPalette, season = 'default', setSeasonPref, uiLang = 'th', setUiLang, asked = 0 }) {
  const design = useSyncExternalStore(subscribeDesign, readDesign);
  // The pick, not the colour on screen: under 'system' neither สว่าง nor มืด is
  // chosen, the phone is.
  const picked = themePref === 'light' || themePref === 'dark' ? themePref : 'system';
  // A pick closes the menu and hands focus back to the button that opened it,
  // as Escape does, instead of dropping it on the page.
  const choose = (apply) => {
    apply();
    setOpen(false);
    focusTrigger();
  };
  // Picking Christmas brings its night scene back too, for whoever had put it away.
  const pickSeason = setSeasonPref && ((next) => {
    if (next === 'christmas') hideWinterNight(false);
    setSeasonPref(next);
  });
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  // The row of a page that asked for the panel (the profile page's), and the page's own way back.
  const askedBy = useRef(null);
  // On a phone's sub-pages the panel opens from the account's menu and its own button is not drawn.
  const focusTrigger = () => {
    const own = wrapRef.current?.querySelector('button');
    (askedBy.current?.isConnected ? askedBy.current : own?.getClientRects().length ? own : document.querySelector('.vmx-usermenu-trigger'))?.focus();
  };
  const DROPDOWN_MIN_W = 220;
  const anchorSide = useDropdownAnchor(wrapRef, open, DROPDOWN_MIN_W);
  const panelRef = useRef(null);
  // Opened from the keyboard, focus moves into the panel, onto the mode in use,
  // so the keys reach its choices; Tab out of the panel closes it, as a click
  // outside does. Opened by a tap or a click, focus stays on the button: moving
  // it scrolled a phone's page to the panel.
  const openedByKeys = useRef(false);
  useEffect(() => {
    if (!asked) return;
    const from = document.activeElement;
    askedBy.current = from?.matches('main button') ? from : null;
    openedByKeys.current = true;
    // The panel hangs from the bar. In the classic look the bar scrolls away with the page: bring it back first.
    wrapRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    setOpen(true);
  }, [asked]);
  const focusIn = () => {
    if (!openedByKeys.current) return;
    const panel = panelRef.current;
    (panel?.querySelector('[aria-pressed="true"]') || panel?.querySelector('button, summary'))?.focus({ preventScroll: true });
  };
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
      focusTrigger();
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
    <div ref={wrapRef} className="vmx-theme-wrap">
      <button
        className="vmx-theme-btn"
        onClick={(e) => { askedBy.current = null; openedByKeys.current = e.detail === 0; setOpen((o) => !o); }}
        onPointerEnter={ThemePanel.prefetch}
        onFocus={ThemePanel.prefetch}
        title={APPEARANCE_LABEL}
        aria-label={APPEARANCE_LABEL}
        aria-expanded={open}
      >
        <NavIcon name={theme === 'light' ? 'moon' : 'sun'} size={20} />
      </button>
      {open && (
        <div
          ref={panelRef}
          className="vmx-theme-panel"
          role="dialog"
          aria-label={APPEARANCE_LABEL}
          onBlur={onPanelBlur}
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            ...(anchorSide === 'left' ? { left: 0 } : { right: 0 }),
            '--g-sheet-origin': `${anchorSide === 'left' ? '22px' : 'calc(100% - 22px)'} -28px`,
            zIndex: 950,
            background: 'var(--g-panel-bg, var(--clr-surface))',
            border: '1px solid var(--g-border-ink, var(--clr-border))',
            borderRadius: 'var(--g-sheet-radius, 10px)',
            padding: 10,
            boxShadow: 'var(--g-elev-float, 0 6px 24px rgba(0,0,0,0.18))',
            minWidth: DROPDOWN_MIN_W,
            width: DROPDOWN_MIN_W,
            maxWidth: 'calc(100vw - 24px)',
            maxHeight: 'min(75dvh, 620px)',
            overflowY: 'auto',
            // The header's row keeps to one line; a sentence in here does not.
            whiteSpace: 'normal',
          }}
        >
          <OptionalFeature label={APPEARANCE_LABEL} onClose={() => setOpen(false)} pending={<div className="vmx-theme-wait" aria-busy="true" />}>
            <ThemePanel {...{ design, picked, choose, setTheme, palette, setPalette, season, setSeasonPref: pickSeason, uiLang, setUiLang }} onReady={focusIn} />
          </OptionalFeature>
        </div>
      )}
    </div>
  );
}
