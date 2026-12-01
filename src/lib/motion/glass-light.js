import '../../styles-glass-light.css';

const surfaces = '.vmx-header-frame, .lp-nav-row, .vmx-bottom-nav, .vmx-sidebar, .vmx-theme-panel, .vmx-tools-menu, .lp-mobile-menu.is-open, [data-vmx-modal]';
const root = document.documentElement;
const query = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
let active, pending, frame;

// One DOM read and two local writes for the most recent mouse event.
// Nothing schedules another frame until the pointer actually moves.
function paint() {
  frame = 0;
  const target = pending.target.closest?.(surfaces);
  if (active !== target) active?.removeAttribute('data-glint');
  active = target;
  if (!target) return;
  const rect = target.getBoundingClientRect();
  target.style.setProperty('--g-light-x', `${pending.clientX - rect.left}px`);
  target.style.setProperty('--g-light-y', `${pending.clientY - rect.top}px`);
  target.setAttribute('data-glint', '');
}

document.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse' || root.dataset.design !== 'glass' || root.dataset.vmxMotion !== 'auto' || !query.matches) return;
  pending = event;
  if (!frame) frame = requestAnimationFrame(paint);
}, { passive: true });

document.addEventListener('pointerleave', () => {
  cancelAnimationFrame(frame);
  frame = 0;
  active?.removeAttribute('data-glint');
  active = null;
}, { passive: true });
