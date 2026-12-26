// ============================================================
// ToolsMenu: one button in the header bar that opens the small tools
// ============================================================
// It stood over the bottom right corner of the page until 5.374.0, on whatever the page had there. A phone has
// no room for it in the bar: its tools are on Home and in the search box.
// The tools are the registry's features with fab: true (src/lib/feature-registry.js), each a row with its line icon.
//   the calculator   sends the `vmx-open-vetcalc` window event, which its host in App.jsx listens for
//   the sketchpad    onSketch(), so App mounts ImageAnnotator
//   a page           onView(view), so App owns the address and the history
// Styles: .vmx-tools and .vmx-tools-menu in src/styles.css.
// ============================================================

import { useEffect, useRef, useState } from 'react';
// Quick-access tools come from the shared feature registry (flagged `fab`)
// so this menu can't drift from the home grid / ⌘K. Adding a new
// quick tool = set fab:true on its registry entry; nothing here changes.
import { fabFeatures, rememberViewIntent } from '../lib/feature-registry.js';
import NavIcon from './NavIcon.jsx';
import { featureLineIcon } from '../lib/nav.js';
import { crossingHref, chosenTheme } from '../lib/family/family.js';
import { leaveFor } from '../lib/case-entry.js';

export default function ToolsMenu({ onSketch, onView }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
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
      case 'external': if (inv.url) leaveFor(crossingHref(inv.url, { theme: chosenTheme() })); return;
      default: return;
    }
  };
  const items = fabFeatures().filter((feature) => feature.invoke?.kind !== 'view' || !!onView);

  // Outside-click + Esc close. Only attach the listeners while open
  // so the closed menu has zero global event cost.
  useEffect(() => {
    if (!open) return;
    const onDocPointer = (e) => {
      if (boxRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus?.(); } };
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
    <div ref={boxRef} className="vmx-tools">
      <button ref={btnRef} type="button" className="vmx-theme-btn" onClick={() => setOpen((v) => !v)} aria-label="เครื่องมือ" aria-haspopup="menu" aria-expanded={open}>
        <NavIcon name={open ? 'close' : 'tools'} size={20} />
      </button>
      {open && (
        <div role="menu" aria-label="เครื่องมือ" className="vmx-tools-menu">
          {items.map((f) => (
            <button key={f.id} type="button" role="menuitem" onClick={() => dispatch(f.invoke)}>
              <NavIcon name={featureLineIcon(f.id) || 'tools'} size={20} />
              <span><b>{f.label}</b><small>{f.hint}</small></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
