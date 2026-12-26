// ============================================================
// PinButton — toggles a pinboard entry for a (type, payload) pair
// ============================================================
//
// Props:
//   type     'question' | 'summary' | 'flashcard' | 'note'
//   payload  type-specific object. payloadKey() in lib/pinboard.js
//            extracts the dedup key.
//   label    short human-readable label shown in PinboardView
//   compact  bool — render the 36 px icon-only variant for cramped
//            UIs (modal header, toolbar). Default 44 px hit target.
//   style    optional inline-style override (positioning, etc.)
//   className optional — a row that owns its controls' shape (the question
//            toolbar's circles) passes its class, and the button then draws
//            no box of its own; 'is-pinned' is added while pinned.
//
// State syncs across instances via the `vmx-pinboard-changed`
// CustomEvent — no polling, no React context needed.

import { useEffect, useState, useCallback } from 'react';
import { addPin, removePinByKey, isPinned, payloadKey, subscribePins, PINBOARD_MAX } from '../lib/pinboard.js';
import NavIcon from './NavIcon.jsx';
import { alertDialog } from '../lib/dialog.js';
import { useMotionFeedback } from './MotionFeedback.jsx';

// One polite status line for every pin press, shared by every PinButton. The
// icon flip alone said nothing to a screen reader and little to anyone else:
// pinning from a clip summary changed a 17 px glyph and that was all. The node
// is created once and kept (a live region has to exist before its text
// changes to be announced), lives outside React so a button that unmounts with
// its modal does not take the message with it, and clears itself.
let statusNode = null;
let statusTimer = 0;
function pinStatusMessage(pinned, label) {
  const name = String(label || '').trim();
  const short = name.length > 40 ? `${name.slice(0, 40)}…` : name;
  const tail = short ? `: ${short}` : '';
  return pinned ? `เอาหมุดออกจาก Pinboard แล้ว${tail}` : `ปักหมุดใน Pinboard แล้ว${tail}`;
}
function announcePin(text) {
  if (typeof document === 'undefined' || !document.body) return;
  if (!statusNode) {
    statusNode = document.createElement('div');
    statusNode.setAttribute('role', 'status');
    statusNode.setAttribute('aria-live', 'polite');
    statusNode.setAttribute('aria-atomic', 'true');
    Object.assign(statusNode.style, {
      position: 'fixed', left: '50%', transform: 'translateX(-50%)',
      // Clear of the read-aloud bar while it stands there. Its own width: from left 50% a box shrinks to half a screen.
      bottom: 'max(calc(88px + env(safe-area-inset-bottom, 0px)), var(--vmx-read-spacer, 0px))',
      width: 'max-content', maxWidth: 'min(92vw, 420px)', padding: '10px 16px', borderRadius: '12px',
      background: 'var(--clr-ink)', color: 'var(--clr-surface)',
      fontSize: '14px', lineHeight: '1.4', textAlign: 'center',
      boxShadow: '0 6px 24px rgba(0,0,0,0.25)', zIndex: '10000',
      pointerEvents: 'none', display: 'none',
    });
    document.body.appendChild(statusNode);
  }
  clearTimeout(statusTimer);
  statusNode.textContent = text;
  statusNode.style.display = 'block';
  statusTimer = setTimeout(() => { statusNode.style.display = 'none'; statusNode.textContent = ''; }, 2600);
}

export default function PinButton({ type, payload, label, compact = false, style, className }) {
  const key = payloadKey(type, payload);
  const [pinned, setPinned] = useState(() => isPinned(type, key));
  // Presses, not the value: `pinned` also moves when another PinButton for the
  // same payload changes it (PINBOARD_EVENT below), and the bounce is meant to
  // confirm THIS button's press.
  const [presses, setPresses] = useState(0);
  const motionRef = useMotionFeedback('bookmark', presses);

  // Re-read on mount + listen for cross-component changes (other
  // PinButton instance, PinboardView clear-all, etc.).
  useEffect(() => {
    setPinned(isPinned(type, key));
    const onChange = () => setPinned(isPinned(type, key));
    return subscribePins(onChange);
  }, [type, key]);

  const onClick = useCallback((e) => {
    e?.stopPropagation?.();
    e?.preventDefault?.();
    if (!type || !key) return;
    const saved = pinned ? removePinByKey(type, key) : addPin({ type, payload, label });
    if (!saved) {
      alertDialog('บันทึก Pinboard ไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม กรุณาลองใหม่');
      return;
    }
    // The board is capped, so a new pin can push the oldest one off. Say which
    // one left: it was saved on purpose, and losing it quietly is what made the
    // board behave like a cache instead of a collection.
    if (saved.evicted?.length) {
      const dropped = saved.evicted[0]?.label;
      alertDialog(dropped
        ? `กระดานเต็ม ${PINBOARD_MAX} รายการแล้ว จึงเอารายการที่เก่าสุดออก: ${dropped}`
        : `กระดานเต็ม ${PINBOARD_MAX} รายการแล้ว จึงเอารายการที่เก่าสุดออกให้`);
    }
    setPresses((n) => n + 1);
    announcePin(pinStatusMessage(pinned, label));
  }, [type, key, payload, label, pinned]);

  // A compact pin is 36 px beside a mouse; a finger still gets 44.
  const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const size = compact && !coarse ? 36 : 44;

  return (
    <button
      ref={motionRef}
      data-motion-feedback="bookmark"
      type="button"
      onClick={onClick}
      aria-label={pinned ? 'ปลดหมุดจาก Pinboard' : 'เพิ่มเข้า Pinboard'}
      title={pinned ? 'ปลดหมุด (อยู่ใน Pinboard)' : 'หมุดเก็บไว้ใน Pinboard'}
      className={className ? `${className}${pinned ? ' is-pinned' : ''}` : undefined}
      style={className ? style : {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        minWidth: size,
        minHeight: size,
        padding: 0,
        background: pinned ? 'var(--clr-gold-soft, #f4e7c5)' : 'transparent',
        color: 'var(--clr-ink)',
        border: '1px solid ' + (pinned ? 'var(--clr-gold, #c8a64b)' : 'var(--clr-border)'),
        borderRadius: 10,
        cursor: 'pointer',
        fontSize: compact ? 16 : 18,
        lineHeight: 1,
        transition: 'background 180ms ease, border-color 180ms ease',
        WebkitTapHighlightColor: 'transparent',
        touchAction: 'manipulation',
        ...style,
      }}
    >
      <NavIcon name="pin" size={17} filled={pinned} />
    </button>
  );
}
