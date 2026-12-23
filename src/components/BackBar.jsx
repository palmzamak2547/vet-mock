// ============================================================
// BackBar — the way back at the top of a sub-view
// ============================================================
// Pre-feedback the only "back" was a ghost button at the bottom of
// each view. On long pages (Notes, Schedule, Review) it scrolled
// out of sight and several students said they couldn't find how
// to leave a sub-view.
//
// Drop <BackBar onBack={...} label="..." /> at the top of any
// sub-view. While the header bar is on screen the button stands in it
// (lib/header-back.js), where it never scrolls away; the page keeps the
// buddy and the subtitle. Without the bar (exam, results, review, set-up)
// and in the classic design the button is drawn here.
// ============================================================
import { useBackInBar } from '../hooks/useBackInBar.js';
import Mochi from './Mochi.jsx';

export default function BackBar({ onBack, label = 'ย้อนกลับ', subtitle, mochi = true }) {
  const lifted = useBackInBar(label, onBack, subtitle);
  if (!onBack) return null;
  if (lifted && !subtitle) return mochi ? <Mochi slot="wayfinding" className="vmx-back-mochi is-aside" /> : null;
  return (
    <div className="vmx-back-bar">
      {!lifted && (
        <button type="button" className="vmx-back-chip" onClick={onBack} aria-label={label}>
          <span className="arrow">←</span>
          <span>{label}</span>
        </button>
      )}
      {subtitle && (
        <span style={{ fontSize: 14, color: 'var(--clr-ink-soft)', fontStyle: 'italic' }}>
          {subtitle}
        </span>
      )}
      {mochi && <Mochi slot="wayfinding" className="vmx-back-mochi" />}
    </div>
  );
}
