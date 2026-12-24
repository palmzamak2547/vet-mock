// ============================================================
// ToolsFAB: one floating button that opens the small tools
// ============================================================
// The tools are the registry's features with fab: true (src/lib/feature-registry.js), each a row with its line icon.
//   the calculator   sends the `vmx-open-vetcalc` window event, which its host in App.jsx listens for
//   the sketchpad    onSketch(), so App mounts ImageAnnotator
//   a page           onView(view), so App owns the address and the history
// Styles: .vmx-tools-fab and .vmx-tools-menu in src/styles.css.
// ============================================================

import { useEffect, useRef, useState } from 'react';
// Quick-access tools come from the shared feature registry (flagged `fab`)
// so the floating menu can't drift from the home grid / ⌘K. Adding a new
// quick tool = set fab:true on its registry entry; nothing here changes.
import { fabFeatures, rememberViewIntent } from '../lib/feature-registry.js';
import NavIcon from './NavIcon.jsx';
import { featureLineIcon } from '../lib/nav.js';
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
        <div ref={popRef} role="menu" aria-label="เครื่องมือ" className="vmx-tools-menu">
          {items.map((f) => (
            <button key={f.id} type="button" role="menuitem" onClick={() => dispatch(f.invoke)}>
              <NavIcon name={featureLineIcon(f.id) || 'tools'} size={20} />
              <span><b>{f.label}</b><small>{f.hint}</small></span>
            </button>
          ))}
        </div>
      )}

      <button ref={btnRef} type="button" className="vmx-tools-fab" onClick={() => setOpen((v) => !v)} aria-label="เครื่องมือ" aria-haspopup="menu" aria-expanded={open}>
        <NavIcon name={open ? 'close' : 'tools'} size={22} />
      </button>
    </>
  );
}
