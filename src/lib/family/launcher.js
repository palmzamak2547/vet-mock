// The control the last tap landed on. iOS and WebKit do not focus a button when it is tapped, so a dialog that asked
// document.activeElement what opened it would give the focus back to the page's body when it closes. Shared by the sites:
// hooks/useModalFocus.js on vetmock.com, PictureSheet.jsx on VCA and VetMock AI. Whoever opens a lazily loaded dialog
// imports this too, so it is listening before the first tap.
let last = null;

if (typeof document !== 'undefined') {
  const remember = (event) => {
    const target = event.target instanceof Element
      ? event.target.closest('button, a[href], input, select, textarea, [role="button"]')
      : null;
    if (target instanceof HTMLElement) last = target;
  };
  document.addEventListener('pointerdown', remember, true);
  // WebKit touch emulation and older iOS paths can dispatch touchstart without the pointerdown the desktop path relies
  // on. Capture both at the same phase; both events name the same launcher.
  document.addEventListener('touchstart', remember, { capture: true, passive: true });
  // Keyboard openings must not inherit a launcher from an earlier tap.
  document.addEventListener('keydown', () => { last = null; }, true);
}

/** The control the last tap landed on, without forgetting it. */
export const pointerLauncher = () => last;

/** The same, once: a dialog opened later by something else does not find it again. */
export function takeLauncher() {
  const was = last?.isConnected ? last : null;
  last = null;
  return was;
}
