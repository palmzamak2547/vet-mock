// ============================================================
// TermPopup — AMBOSS-style mini definition card
// ============================================================
// Floating popover anchored next to a tapped glossary term inside a
// Q stem. Renders term + thai + defShort + defLong + a button to
// open all related Qs as a config-driven exam.
//
// Props:
//   entry        glossary entry object ({ term, thai, defShort, ... })
//   anchorRect   DOMRect of the clicked .vmx-term button (for placement)
//   onClose      ()              — Esc / outside-click / × button
//   onOpenRelated  (entry) => {} — "ข้อที่เกี่ยวข้อง N ข้อ" click
//   relatedCount   number        — count to show in the button label
//
// Placement: prefers above the anchor; flips below if not enough room.
// Always horizontally clamps to viewport so it never spills off-edge.
// Mobile-safe: max-width 360 px, 44 px close button, position:fixed
// so safe-area-inset works around iOS notch.
// ============================================================

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RichText } from '../lib/richtext.jsx';
import CloseButton from './CloseButton.jsx';
import AnswerPicture from './AnswerPicture.jsx';
import { OverPage } from './OverPage.jsx';

// The picture of the word, opened on the whole screen, stands over the card: what is done there leaves the card open.
const overIt = (target) => Boolean(target?.closest?.('.vmx-drill'));

const POPUP_MAX_WIDTH = 360;
// Below this a card is a sliver, not something you can read — at that point
// it scrolls internally instead of shrinking further.
const MIN_READABLE_HEIGHT = 180;
const POPUP_MARGIN = 8;     // gap between anchor edge and popup
const VIEWPORT_PAD = 8;     // min distance from screen edges

export default function TermPopup({ entry, anchorRect, onClose, onOpenRelated, relatedCount = 0 }) {
  const popupRef = useRef(null);
  const [pos, setPos] = useState({ top: 0, left: 0, ready: false });
  const [maxHeight, setMaxHeight] = useState(null);

  // ───── Esc close ─────
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !overIt(e.target)) {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // ───── Outside-click / scroll close ─────
  // mousedown/touchstart so we fire BEFORE any internal click handler.
  // Scroll close = parity with native popover UX (popup detached from
  // anchor when the page moves under it).
  useEffect(() => {
    const onDocDown = (e) => {
      if (!popupRef.current) return;
      if (popupRef.current.contains(e.target)) return;
      if (overIt(e.target)) return;
      // Tapping another term must re-anchor the card to it. This handler used
      // to fire first and close, so the wrapper's click saw no open popup and
      // the "different term" path never ran — you had to tap twice.
      if (e.target?.closest?.('.vmx-term')) return;
      // If user tapped a DIFFERENT term button, the wrapper handler
      // will reopen the popup with the new entry — we don't try to
      // mediate that here, just close.
      onClose?.();
    };
    // Scrolling the page detaches the card from its anchor, so it closes.
    // Scrolling the card's OWN body must not — that is how a long entry is
    // read at all now that it has a height cap.
    const onScroll = (e) => {
      if (overIt(e.target)) return;
      if (popupRef.current && e.target instanceof Node && popupRef.current.contains(e.target)) return;
      onClose?.();
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('touchstart', onDocDown, { passive: true });
    // Capture-phase scroll listener so nested scroll containers also
    // trigger close. {passive:true} keeps scroll perf intact.
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('touchstart', onDocDown);
      window.removeEventListener('scroll', onScroll, { capture: true });
    };
  }, [onClose]);

  // ───── Smart placement ─────
  // useLayoutEffect runs before paint so the user never sees a flash
  // at (0,0). We measure the rendered popup, then compute viewport-
  // clamped position relative to the anchor rect.
  useLayoutEffect(() => {
    if (!popupRef.current || !anchorRect) return;
    const rect = popupRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Vertical. The old rule only asked which side was BIGGER, so on a
    // tablet a term near the top of the stem always flipped below — landing
    // squarely on options A-D, i.e. covering the question it was explaining
    // while the student was still reading it. Now the card is allowed to
    // shrink: whichever side it can fit in after capping its height wins,
    // and `above` is preferred because the answer options live below.
    const aboveGap = anchorRect.top - POPUP_MARGIN - VIEWPORT_PAD;
    const belowGap = vh - anchorRect.bottom - POPUP_MARGIN - VIEWPORT_PAD;
    // Above wins whenever there is a readable amount of room, even when
    // below has MORE room. Below is where the answer options are, and a
    // card that fits comfortably on top of the thing you are trying to
    // read is not a better card. Checked against the reported case: term
    // at y=263 on a 1080-tall tablet gives 247px above and ~700px below —
    // the old "pick the bigger side" rule chose below and landed on
    // options A to D.
    // On a wide screen the options stand in a column of their own: when the card does not fit whole above and would
    // cover none of them below, it goes below. `needs` is its whole height, whatever cap it has now.
    const needs = popupRef.current.scrollHeight + [...popupRef.current.children].reduce((sum, part) => sum + part.scrollHeight - part.clientHeight, 0);
    const left0 = Math.max(VIEWPORT_PAD, Math.min(anchorRect.left + anchorRect.width / 2 - rect.width / 2, vw - rect.width - VIEWPORT_PAD));
    const clear = needs > aboveGap && belowGap > aboveGap && ![...document.querySelectorAll('.vmx-option')].some((option) => {
      const box = option.getBoundingClientRect();
      return box.right > left0 && box.left < left0 + rect.width && box.bottom > anchorRect.bottom && box.top < anchorRect.bottom + POPUP_MARGIN + needs;
    });
    const placement = aboveGap >= MIN_READABLE_HEIGHT && !clear ? 'above' : 'below';
    const gap = placement === 'above' ? aboveGap : belowGap;
    // Above, the card hangs from the word by its lower edge and grows upward,
    // so nothing that arrives late (the button with the questions) can push it
    // over the word it explains.
    const height = Math.min(rect.height, Math.max(gap, MIN_READABLE_HEIGHT));
    const edge = placement === 'above'
      ? { bottom: vh - anchorRect.top + POPUP_MARGIN }
      : { top: Math.max(VIEWPORT_PAD, Math.min(anchorRect.bottom + POPUP_MARGIN, vh - height - VIEWPORT_PAD)) };
    setMaxHeight(Math.max(MIN_READABLE_HEIGHT, Math.floor(gap)));

    // Horizontal: center on anchor, clamp to viewport.
    setPos({ ...edge, left: left0, ready: true });
  }, [anchorRect, entry]);

  if (!entry) return null;

  return (
    <OverPage>
    <div
      ref={popupRef}
      role="dialog"
      aria-modal="false"
      aria-label={`Definition: ${entry.term}`}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        top: pos.top,
        bottom: pos.bottom,
        left: pos.left,
        // Hidden first paint (placement calc pending) → no (0,0) flash.
        visibility: pos.ready ? 'visible' : 'hidden',
        maxWidth: POPUP_MAX_WIDTH,
        width: 'min(360px, calc(100vw - 16px))',
        // --clr-surface-1 does not exist; the fallback meant a hardcoded
        // white card under theme-aware ink, which in dark mode is cream
        // text on white at 1.24:1.
        background: 'var(--clr-surface)',
        color: 'var(--clr-ink)',
        border: '1px solid var(--clr-border, rgba(0,0,0,0.12))',
        borderRadius: 12,
        boxShadow: '0 10px 30px rgba(0,0,0,0.18), 0 2px 6px rgba(0,0,0,0.08)',
        padding: '12px 14px',
        zIndex: 'var(--z-modal)', // the picture of the word, opened later on the same level, stands over it
        fontSize: 14,
        lineHeight: 1.5,
        // A long entry used to run off the bottom of the screen with no way
        // to reach the rest: the card had no height cap, and the one gesture
        // that could have revealed more — scrolling — closed it.
        // The name and the button with the questions stay in sight; what is
        // between them scrolls.
        maxHeight: maxHeight ? `${maxHeight}px` : undefined,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header: term + thai + close */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 6, flex: 'none' }}>
        {entry.pictures && <AnswerPicture row={entry.pictures[0]} small />}
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.25, wordBreak: 'break-word' }}>{entry.term}</div>
          {entry.thai && entry.thai.toLowerCase() !== entry.term.toLowerCase() && (
            <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginTop: 1 }}>{entry.thai}</div>
          )}
        </div>
        <CloseButton onClick={onClose} className="vmx-term-x" />
      </div>

      {/* The meaning. Its last lines fade while there is more to scroll to;
          the padding under them is what fades once there is not. */}
      <div
        lang="th"
        className="vmx-term-meaning"
        style={{
          flex: '0 1 auto',
          minHeight: 0,
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          paddingBottom: 16,
          marginBottom: relatedCount > 0 ? 0 : -8,
          WebkitMaskImage: 'linear-gradient(to top, transparent, black 20px)',
          maskImage: 'linear-gradient(to top, transparent, black 20px)',
        }}
      >
        {entry.defShort && (
          <div style={{ marginBottom: entry.defLong ? 8 : 0, fontWeight: 600, lineHeight: 1.45 }}>
            <RichText text={entry.defShort} />
          </div>
        )}
        {entry.defLong && (
          <div style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--clr-ink-soft)' }}>
            <RichText text={entry.defLong} />
          </div>
        )}
      </div>

      {/* Related Qs CTA */}
      {relatedCount > 0 && (
        <div style={{ flex: 'none', margin: '2px 0 -2px -4px' }}>
          <button
            type="button"
            onClick={() => onOpenRelated?.(entry)}
            style={{
              all: 'unset',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              minHeight: 44,
              boxSizing: 'border-box',
              background: 'var(--clr-gold-soft)',
              color: 'var(--clr-ink)',
              borderRadius: 999,
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            {`ข้อที่เกี่ยวข้อง ${relatedCount} ข้อ`}
          </button>
        </div>
      )}
    </div>
    </OverPage>
  );
}
