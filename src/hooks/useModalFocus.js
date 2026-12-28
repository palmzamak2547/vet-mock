import { useEffect, useLayoutEffect, useRef } from 'react';
import { openSheet } from '../lib/case-entry.js';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

// iOS/WebKit does not consistently focus a button after a tap. Remember the
// actual pointer launcher so closing a lazily-mounted modal can still return
// focus to the control the user used, rather than dropping it on <body>.
let lastPointerLauncher = null;
if (typeof document !== 'undefined') {
  const rememberLauncher = (event) => {
    const target = event.target instanceof Element
      ? event.target.closest('button, a[href], input, select, textarea, [role="button"]')
      : null;
    if (target instanceof HTMLElement) lastPointerLauncher = target;
  };
  document.addEventListener('pointerdown', rememberLauncher, true);
  // WebKit touch emulation and older iOS paths can dispatch touchstart without
  // the pointerdown the desktop path relies on. Capture both at the same phase;
  // duplicate delivery is harmless because both events name the same launcher.
  document.addEventListener('touchstart', rememberLauncher, { capture: true, passive: true });
  // Keyboard openings must not inherit a launcher from an earlier tap.
  document.addEventListener('keydown', () => { lastPointerLauncher = null; }, true);
}

/** The control the last tap landed on, without forgetting it. The search
 *  frame (PaletteFrame) reads it to hand the palette its return target. */
export function pointerLauncher() {
  return lastPointerLauncher;
}

export function setSheetOrigin(sheet, trigger) {
  if (document.documentElement?.dataset?.design !== 'glass' || !sheet || !trigger?.isConnected || sheet.contains(trigger)) return;
  const from = trigger.getBoundingClientRect();
  const to = sheet.getBoundingClientRect();
  sheet.style.setProperty('--g-sheet-origin', `${from.left + from.width / 2 - to.left}px ${from.top + from.height / 2 - to.top}px`);
}

function isAvailable(element) {
  if (!(element instanceof HTMLElement)) return false;
  if (element.closest('[aria-hidden="true"], [inert]')) return false;
  return element.getClientRects().length > 0;
}

function getFocusableElements(container) {
  if (!container) return [];
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(isAvailable);
}

// One stop for the Tab key: a set of radio buttons is left from whichever of them is chosen, not from its last one.
const sameStop = (a, b) => a === b || (a?.type === 'radio' && b?.type === 'radio' && a.name !== '' && a.name === b.name && a.form === b.form);

/**
 * Consistent keyboard behavior for the app's modal dialogs.
 *
 * The hook deliberately owns behavior only. Views keep their own visual shell,
 * while focus entry, focus trapping, Escape, nested-modal ordering, and focus
 * restoration stay identical across features. So does Back, the phone's button and the swipe from the edge: it
 * closes the dialog and leaves the page under it alone (lib/case-entry.js). `ownBack` is for a sheet that
 * already stands on a history entry of its own (hooks/useBackCloses.js).
 */
export function useModalFocus({ active = true, onClose, initialFocusRef, returnFocusRef, ownBack = false } = {}) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useLayoutEffect(() => (active && !ownBack ? openSheet(() => closeRef.current?.()) : undefined), [active, ownBack]);

  // What opened the dialog is read in the commit that shows it. The first key in the dialog clears what the last tap
  // landed on, and read any later an Escape pressed at once left the focus nowhere. Nothing found then is asked again
  // once the dialog it took the place of has given its own focus back.
  const openedBy = useRef(null);
  const opener = () => {
    if (openedBy.current) return openedBy.current;
    const { activeElement } = document;
    openedBy.current = [returnFocusRef?.current, lastPointerLauncher?.isConnected ? lastPointerLauncher : null, activeElement === document.body ? null : activeElement]
      .find((el) => el instanceof HTMLElement) || null;
    lastPointerLauncher = null;
    return openedBy.current;
  };
  useLayoutEffect(() => { if (active) opener(); }, [active]);

  // Keys are listened for from the commit that shows the dialog. A passive
  // effect runs after the browser paints, and WebKit delivered an Escape
  // pressed in that gap to a dialog on screen that was not listening yet:
  // the search palette stayed open over Home (smoke e2e, 5.146.0).
  useLayoutEffect(() => {
    if (!active) return undefined;

    const onKeyDown = (event) => {
      const dialog = dialogRef.current;
      if (!dialog) return;

      // Only the visually top-most migrated modal handles the event, so Escape
      // in a share/summary modal does not also close its parent.
      //
      // "Top-most" is decided by what the reader actually SEES, not by DOM
      // order. ConfirmDialog is mounted once at the app root (so it is early in
      // the DOM) but painted above whatever raised it — a confirm opened from
      // the command palette was therefore last-in-DOM = the palette, and Escape
      // closed the palette while the confirm stayed on screen over nothing.
      const openDialogs = [...document.querySelectorAll('[data-vmx-modal="true"]')];
      if (openDialogs.length > 1) {
        const depthOf = (el) => {
          // Effective stacking: the nearest ancestor (incl. self) that declares
          // a numeric z-index. Overlays carry it, their inner panels do not.
          for (let n = el; n && n !== document.body; n = n.parentElement) {
            const z = Number.parseInt(getComputedStyle(n).zIndex, 10);
            if (Number.isFinite(z)) return z;
          }
          return 0;
        };
        let top = openDialogs[0];
        let topZ = depthOf(top);
        for (const el of openDialogs.slice(1)) {
          const z = depthOf(el);
          // >= so a later sibling at the same level still wins, matching paint order.
          if (z >= topZ) { top = el; topZ = z; }
        }
        if (top !== dialog) return;
      }

      if (event.key === 'Escape') {
        // An element inside the dialog that handles Escape itself (a mask
        // editor deselecting, a note box cancelling a draft) opts out with
        // data-vmx-owns-escape. This capture-phase close used to swallow the
        // key before those handlers ran and threw the draft away.
        if (event.target?.closest?.('[data-vmx-owns-escape]')) return;
        event.preventDefault();
        event.stopPropagation();
        closeRef.current?.();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = getFocusableElements(dialog);
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus({ preventScroll: true });
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;

      if (event.shiftKey && (sameStop(current, first) || !dialog.contains(current))) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && (sameStop(current, last) || !dialog.contains(current))) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [active]);

  // Focus entry and return stay passive. In a layout effect the return ran in
  // the commit that removes the dialog, and WebKit dropped it in 5 of 10
  // first-tip runs (10 of 10 pass here).
  useEffect(() => {
    if (!active) return undefined;

    const returnTarget = opener();
    setSheetOrigin(dialogRef.current, returnTarget);

    const focusDialog = () => {
      // Already in the dialog: a field with autoFocus, or one touched before this frame. Moving on would lose
      // what is typed into it.
      if (dialogRef.current?.contains(document.activeElement)) return;
      const target = initialFocusRef?.current
        || getFocusableElements(dialogRef.current)[0]
        || dialogRef.current;
      target?.focus({ preventScroll: true });
    };

    const frame = window.requestAnimationFrame(focusDialog);

    return () => {
      window.cancelAnimationFrame(frame);
      openedBy.current = null;
      if (returnTarget?.isConnected) returnTarget.focus({ preventScroll: true });
    };
  }, [active, initialFocusRef, returnFocusRef]);

  return dialogRef;
}
