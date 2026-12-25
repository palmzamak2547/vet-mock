// ============================================================
// UserMenu — profile pill with click-outside dropdown
// ============================================================
// Renders the logged-in user's avatar + username pill in the header.
// Click → opens a dropdown with Groups · Leaderboard · Logout.
//
// Extracted from App.jsx 2026-05-24 to slim the App monolith down.
// Same viewport-aware anchor logic as ThemePicker — see
// useDropdownAnchor hook + STABILITY.md rule 11.
// ============================================================

import { shownName, shownPicture, nameWords } from '../lib/public-display.js';
import { useState, useEffect, useRef } from 'react';
import { useDropdownAnchor } from '../hooks/useDropdownAnchor.js';
import { facePhoto } from '../hooks/useOwnFace.js';
import NavIcon from './NavIcon.jsx';

// `level` ({ level, total, pct, left }) is what the level chip read (XpChip): a ring round the picture on
// every width, a line in the menu. `onAppearance` opens the theme panel, which has no button of its own on
// a phone's sub-pages.
// The picture is the one others see (hooks/useOwnFace.js), from this device, so it stands here in the first frame.
function OwnPicture({ face, emoji }) {
  const [bad, setBad] = useState('');
  const src = facePhoto(face);
  if (!src || src === bad) return shownPicture(emoji);
  return <img src={src} alt="" decoding="sync" draggable={false} onError={() => setBad(src)} data-testid="header-photo" />;
}

export default function UserMenu({ profile, face = null, level = null, onLogout, onGroups, onLeaderboard, onAccount, onAppearance }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const triggerRef = useRef(null);
  const USER_MENU_W = 248;
  const anchorSide = useDropdownAnchor(ref, open, USER_MENU_W);

  useEffect(() => {
    if (!open) return;
    const handle = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const handleEsc = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('mousedown', handle);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handle);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={ref} className="vmx-usermenu">
      <button
        ref={triggerRef}
        className="vmx-usermenu-trigger"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`บัญชี ${shownName(profile.username)}`}
      >
        <span className="vmx-usermenu-face" style={level ? { '--vmx-level': `${level.pct}%` } : undefined}>
          <OwnPicture face={face} emoji={profile.avatar_emoji} />
        </span>
        {/* Hidden below 600px (see styles.css): signed in with a long name on
            a phone, this pill pushed the study-context pills out of the row
            and the header controls ended up overlapping, so a tap on the
            phase pill opened search or this menu instead. The name still
            reaches assistive tech through the button's aria-label. */}
        {/* The slot keeps its width so the header does not move when the name arrives; a short
            name sits in its middle instead of leaving an empty run before the arrow. */}
        <span className="vmx-usermenu-name" translate={nameWords(profile.username)} title={shownName(profile.username)}>
          {shownName(profile.username)}
        </span>
        <span className="vmx-context-caret vmx-usermenu-caret" aria-hidden="true" />
      </button>

      {open && (
        <div role="menu" className="vmx-usermenu-panel" style={{
          position: 'absolute', top: 'calc(100% + 6px)',
          ...(anchorSide === 'left' ? { left: 0 } : { right: 0 }),
          '--g-sheet-origin': `${anchorSide === 'left' ? '22px' : 'calc(100% - 22px)'} -28px`,
          background: 'var(--clr-surface)', border: '1px solid var(--clr-border)',
          borderRadius: 12, boxShadow: 'var(--shadow-md)',
          minWidth: USER_MENU_W, maxWidth: 'calc(100vw - 24px)',
          // A phone on its side is shorter than the menu: it scrolls, or the way out would be off the screen.
          maxHeight: 'calc(100dvh - 72px)', overflowY: 'auto', overscrollBehavior: 'contain',
          padding: 6, zIndex: 20,
        }}>
          {/* The header block doubles as the way into the profile — it is
              already the thing showing your name and avatar, so it is where
              people reach for to change them. */}
          {onAccount ? (
            <button
              type="button" role="menuitem"
              onClick={() => { setOpen(false); onAccount(); }}
              style={{
                all: 'unset', boxSizing: 'border-box', cursor: 'pointer', display: 'block', width: '100%',
                padding: '8px 12px', borderBottom: '1px solid var(--clr-border)', marginBottom: 4, borderRadius: 8,
              }}
            >
              <div style={{ fontSize: 14, fontFamily: 'var(--vmx-sans)', color: 'var(--clr-ink-soft)' }}>
                บัญชีและข้อมูล
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, marginTop: 4 }}>
                <span className="vmx-usermenu-face" aria-hidden="true"><OwnPicture face={face} emoji={profile.avatar_emoji} /></span>
                <span translate={nameWords(profile.username)} style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{shownName(profile.username)}</span>
                <span aria-hidden="true" style={{ color: 'var(--clr-ink-soft)', fontSize: 12 }}>›</span>
              </div>
              <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginTop: 3, textWrap: 'balance' }}>ชื่อ รูป การเข้าสู่ระบบ และข้อมูลของคุณ</div>
            </button>
          ) : (
            <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--clr-border)', marginBottom: 4 }}>
              <div style={{ fontSize: 14, fontFamily: 'var(--vmx-sans)', color: 'var(--clr-ink-soft)' }}>
                บัญชีและข้อมูล
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, marginTop: 4 }}>
                <span className="vmx-usermenu-face" aria-hidden="true"><OwnPicture face={face} emoji={profile.avatar_emoji} /></span>
                <span translate={nameWords(profile.username)}>{shownName(profile.username)}</span>
              </div>
            </div>
          )}
          {level && (
            <div className="vmx-usermenu-level">
              <span>{`เลเวล ${level.level}`}</span>
              <span className="vmx-usermenu-level-left">{`อีก ${level.left.toLocaleString()} XP ขึ้นเลเวล ${level.level + 1}`}</span>
              <span className="vmx-usermenu-level-bar" aria-hidden="true"><i style={{ '--p': level.pct / 100 }} /></span>
            </div>
          )}
          {onGroups && (
            <MenuItem icon="users" onClick={() => { setOpen(false); onGroups(); }}>กลุ่มติว</MenuItem>
          )}
          {onLeaderboard && (
            <MenuItem icon="trophy" onClick={() => { setOpen(false); onLeaderboard(); }}>อันดับคะแนน</MenuItem>
          )}
          {onAppearance && (
            <MenuItem icon="sun" onClick={() => { setOpen(false); onAppearance(); }}>หน้าตาแอปและภาษา</MenuItem>
          )}
          {/* Until now the only route to this screen was the ⌘K palette — a
              shortcut most students never learn and cannot press on a phone.
              Everything about an account lives behind it: profile, password,
              passkeys, sign-out-everywhere, export, delete. */}
          <div style={{ height: 1, background: 'var(--clr-border)', margin: '4px 0' }} />
          <MenuItem icon="logout" danger onClick={async () => {
            setOpen(false);
            await onLogout();
          }}>ออกจากระบบ</MenuItem>
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon, children, onClick, danger }) {
  return (
    <button
      role="menuitem"
      onClick={onClick}
      style={{
        all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10,
        width: '100%', boxSizing: 'border-box', padding: '8px 12px', minHeight: 'var(--touch-min)',
        borderRadius: 8, fontSize: 14,
        color: danger ? 'var(--clr-rose-text)' : 'var(--clr-ink)',
        transition: 'background 0.1s',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--clr-surface-2)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
    >
      <NavIcon name={icon} size={17} />
      <span>{children}</span>
    </button>
  );
}
