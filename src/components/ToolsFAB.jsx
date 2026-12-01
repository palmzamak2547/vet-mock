// ============================================================
// ToolsFAB — single floating button that fans out into mini tools
// ============================================================
//
// Replaces what used to be two separate fixed-bottom-right buttons
// (🧮 VetCalculator + 🎨 Sketchpad) stacked 64px apart. Two floats
// on a phone are noisy and easy to mis-tap; one tap to expand keeps
// the screen calmer until the user actually needs a tool.
//
// Behavior:
//   • Default: single tools button (NavIcon spanner) bottom-right.
//   • Tap → opens a mini popover above the button with each tool as
//     a small labelled row. Tap outside / Esc closes.
//   • Calculator open: dispatches the `vmx-open-vetcalc` window event,
//     which VetCalculator listens for (controlled-from-outside mode).
//   • Sketchpad open: calls `onSketch()` so App.jsx can mount
//     ImageAnnotator in sketch mode.
//   • View tools: call `onView(view)` so App owns URL/history routing.
//
// Mounted in App.jsx alongside `<VetCalculator showFab={false} />`.
// ============================================================

import { useEffect, useRef, useState } from 'react';
// Quick-access tools come from the shared feature registry (flagged `fab`)
// so the floating menu can't drift from the home grid / ⌘K. Adding a new
// quick tool = set fab:true on its registry entry; nothing here changes.
import { fabFeatures, rememberViewIntent } from '../lib/feature-registry.js';
import NavIcon from './NavIcon.jsx';
import { crossingHref, chosenTheme } from '../lib/family/family.js';

export default function ToolsFAB({ onSketch, onView }) {
  const [open, setOpen] = useState(false);
  const popRef = useRef(null);
  const btnRef = useRef(null);

  // Dispatch a registry invoke descriptor. App owns internal view routing;
  // external tools still open directly. Mirrors FeatureMenu/CommandPalette.
  const dispatch = (inv) => {
    setOpen(false);
    if (!inv) return;
    switch (inv.kind) {
      case 'event': try { window.dispatchEvent(new Event(inv.event)); } catch { /* no-op */ } return;
      case 'sketch': onSketch?.(); return;
      case 'view': if (inv.view) { rememberViewIntent(inv.intent); onView?.(inv.view); } return;
      case 'external': if (inv.url) window.location.assign(crossingHref(inv.url, { theme: chosenTheme() })); return;
      default: return;
    }
  };
  const items = fabFeatures().filter((feature) => feature.invoke?.kind !== 'view' || !!onView);

  // Outside-click + Esc close. Only attach the listeners while open
  // so the dormant FAB has zero global event cost.
  useEffect(() => {
    if (!open) return;
    const onDocPointer = (e) => {
      if (popRef.current?.contains(e.target)) return;
      if (btnRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDocPointer);
    document.addEventListener('touchstart', onDocPointer, { passive: true });
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocPointer);
      document.removeEventListener('touchstart', onDocPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      {open && (
        <div
          ref={popRef}
          role="menu"
          aria-label="เครื่องมือ"
          className="vmx-tools-menu"
          style={{
            position: 'fixed',
            right: 16,
            // Sit just above the FAB. 52 (FAB height) + 16 (FAB bottom)
            // + 10 (gap) = 78. Plus iOS safe-area inset, plus the mobile
            // bottom-nav height so the panel clears it (0 on desktop).
            bottom: 'calc(var(--vmx-bottom-nav-h, 0px) + 78px + env(safe-area-inset-bottom))',
            zIndex: 901,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            padding: 8,
            borderRadius: 'var(--g-sheet-radius, 14px)',
            background: 'var(--g-panel-bg, color-mix(in srgb, var(--clr-surface) 92%, transparent))',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: '1px solid color-mix(in srgb, var(--clr-border) 75%, transparent)',
            boxShadow: 'var(--g-elev-float, 0 12px 32px rgba(43, 36, 25, 0.16))',
            minWidth: 168,
            animation: 'vmx-fab-pop 140ms cubic-bezier(0.32, 0.72, 0, 1)',
          }}
        >
          {items.map((f) => (
            <FabMenuItem
              key={f.id}
              icon={f.icon}
              label={f.label}
              hint={f.fabHint || f.hint}
              onClick={() => dispatch(f.invoke)}
            />
          ))}
        </div>
      )}

      <button
        ref={btnRef}
        type="button"
        className="vmx-tools-fab"
        onClick={() => setOpen((v) => !v)}
        title={open ? 'ปิดเครื่องมือ' : 'เครื่องมือ — เครื่องคิดเลข + กระดานวาด + Imaging Practical'}
        aria-label="เครื่องมือ"
        aria-expanded={open}
        style={{
          position: 'fixed',
          right: 16,
          // Lift above the mobile bottom-nav (0 on desktop where there is none).
          bottom: 'calc(var(--vmx-bottom-nav-h, 0px) + max(16px, env(safe-area-inset-bottom)))',
          zIndex: 900,
          width: 52,
          height: 52,
          borderRadius: '50%',
          background: open ? 'var(--clr-ink)' : 'color-mix(in srgb, var(--clr-surface) 90%, transparent)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          color: open ? 'var(--clr-bg)' : 'var(--clr-ink)',
          fontSize: 22,
          cursor: 'pointer',
          boxShadow: '0 6px 18px rgba(43, 36, 25, 0.16)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'inherit',
          transition: 'transform 140ms cubic-bezier(0.32, 0.72, 0, 1), background 140ms, color 140ms',
          transform: open ? 'rotate(45deg)' : 'rotate(0)',
        }}
      >
        {open ? '×' : <NavIcon name="tools" size={22} />}
      </button>

      <style>{`
        @keyframes vmx-fab-pop {
          from { opacity: 0; transform: translateY(6px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0)   scale(1); }
        }
      `}</style>
    </>
  );
}

function FabMenuItem({ icon, label, hint, onClick }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      style={{
        all: 'unset',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '8px 10px',
        borderRadius: 10,
        fontFamily: 'inherit',
        background: 'transparent',
        transition: 'background 100ms',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--clr-surface-2)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
    >
      <span style={{ fontSize: 20, lineHeight: 1, flex: '0 0 auto' }}>{icon}</span>
      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--clr-ink)' }}>{label}</span>
        <span style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>{hint}</span>
      </span>
    </button>
  );
}
