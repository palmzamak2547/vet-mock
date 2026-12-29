import { useEffect, useRef, useState } from 'react';
import GlyphText from './GlyphText.jsx';
import { useBackCloses } from '../../../src/lib/family/back.js';
import { IconHistory, IconMoon, IconNew, IconSun, IconClose, IconTrash } from './icons.jsx';
// The other VetMock sites, from the one family list the four sites share.
import { FamilyLinks, FamilyMenu } from '../../../src/lib/family/FamilyMenu.jsx';

export function Header({ theme, onTheme, onNew, onHistory, hasChat, walled = false }) {
  return (
    <header className="hdr no-print">
      <a className="brand" href="/" aria-label="VetMock AI หน้าแรก" onClick={(e) => { if (hasChat) { e.preventDefault(); onNew(); } }}>
        <img src="/brand/vetmock-logo.svg" width="28" height="28" alt="" />
        <span className="brand-word">VetMock</span>
        <GlyphText text="AI" className="brand-ai" />
      </a>
      <span className="preview-tag">
        <GlyphText text="Research preview" className="tag-long" />
        <GlyphText text="Preview" className="tag-short" />
      </span>
      <nav className="hdr-actions" aria-label="เมนู">
        <FamilyMenu self="ai" buttonClassName="icon-btn" />
        {hasChat && (
          <button type="button" className="icon-btn" onClick={onNew} aria-label="แชทใหม่" title="แชทใหม่"><IconNew /></button>
        )}
        {!walled && (
          <button type="button" className="icon-btn" onClick={onHistory} aria-label="ประวัติ" title="ประวัติ"><IconHistory /></button>
        )}
        <button type="button" className="icon-btn theme-btn" onClick={onTheme} aria-label={theme === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'} title={theme === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'}>
          <span className="theme-icons" data-t={theme}><IconSun /><IconMoon /></span>
        </button>
      </nav>
    </header>
  );
}

const fmtDay = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' });

export function History({ open, chats, currentId, onClose, onOpen, onDelete, onRestore, onClear, account = null }) {
  const panel = useRef(null);
  // A chat taken out keeps its row, with the way back, until the sheet closes.
  const [gone, setGone] = useState([]);
  const [asking, setAsking] = useState(false);
  const rows = [...chats, ...gone.filter((g) => !chats.some((c) => c.id === g.id))].sort((a, b) => b.updated - a.updated);
  const takeOut = (c) => { const was = onDelete(c.id) || c; setGone((g) => [...g, was]); };
  const putBack = (c) => { setGone((g) => g.filter((x) => x.id !== c.id)); onRestore(c); };
  useBackCloses(open, onClose);
  const opener = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    opener.current = document.activeElement;
    setGone([]);
    setAsking(false);
    const el = panel.current;
    requestAnimationFrame(() => el?.querySelector('button, a')?.focus());
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      if (e.key === 'Tab' && el) {
        const f = [...el.querySelectorAll('button, a')].filter((x) => !x.disabled);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    document.documentElement.dataset.lock = '1';
    return () => {
      document.removeEventListener('keydown', onKey);
      delete document.documentElement.dataset.lock;
      opener.current?.focus?.();
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  return (
    <div className="sheet-wrap" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside ref={panel} className="sheet" role="dialog" aria-modal="true" aria-label="ประวัติ">
        <div className="sheet-head">
          <h2>ประวัติ</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="ปิด"><IconClose /></button>
        </div>
        {rows.length ? (
          <>
            <ul className="hist">
              {rows.map((c) => (gone.some((g) => g.id === c.id) ? (
                <li key={c.id} className="is-gone">
                  <span className="hist-title">ลบแล้ว {c.title || 'บทสนทนา'}</span>
                  <button type="button" className="link" onClick={() => putBack(c)} autoFocus>เอาคืน</button>
                </li>
              ) : (
                <li key={c.id} className={c.id === currentId ? 'is-current' : ''}>
                  <button type="button" className="hist-open" onClick={() => onOpen(c.id)}>
                    <span className="hist-title">{c.title || 'บทสนทนา'}</span>
                    <span className="hist-day">{fmtDay.format(c.updated)}</span>
                  </button>
                  <button type="button" className="icon-btn hist-del" onClick={() => takeOut(c)} aria-label={`ลบ ${c.title || 'บทสนทนา'}`}><IconTrash size={18} /></button>
                </li>
              )))}
            </ul>
            {asking ? (
              <div className="hist-ask" role="group" aria-label="ลบทั้งหมด">
                <p>ลบบทสนทนาทั้งหมด {chats.length} รายการ <span className="nb">เอาคืนไม่ได้</span></p>
                <button type="button" className="btn" onClick={() => setAsking(false)} autoFocus>ไม่ลบ</button>
                <button type="button" className="btn btn-ghost danger" onClick={onClear}>ลบทั้งหมด</button>
              </div>
            ) : chats.length > 0 && (
              <button type="button" className="link danger" onClick={() => setAsking(true)}>ลบทั้งหมด</button>
            )}
          </>
        ) : (
          <p className="hist-empty">ยังไม่มีบทสนทนา เก็บไว้ในเครื่องนี้เท่านั้น</p>
        )}
        {account && (
          // the account sits at the foot of the sheet; signing out keeps these chats on this device
          <div className="sheet-acct">
            <p className="sheet-acct-who">
              <span className="sheet-acct-label">บัญชี</span>
              <span className="sheet-acct-email">{account.email || 'บัญชีนี้'}</span>
            </p>
            <button type="button" className="link sheet-acct-out" onClick={account.onSignOut}>ออกจากระบบ</button>
          </div>
        )}
      </aside>
    </div>
  );
}

/** A specimen label: the ocean moves this element with the animal you tapped. */
export function Specimen({ elRef, info }) {
  return (
    <div ref={elRef} className="specimen" data-on="0" aria-live="polite">
      {info && (
        <>
          <span className="specimen-dot" />
          <span className="specimen-line" />
          <span className="specimen-text">
            <span className="specimen-th">{info.th}</span>
            <span className="specimen-sci">{info.sci}</span>
          </span>
        </>
      )}
    </div>
  );
}

const fmtN = new Intl.NumberFormat('en-US');

export function Footer({ stats }) {
  const items = stats
    ? [
      ['questions', 'ข้อสอบ'],
      ['wikiSections', 'หัวข้อ VetWiki'],
      ['noteSections', 'หัวข้อในโน้ต'],
      ['videos', 'สรุปคลิป'],
    ].filter(([k]) => Number.isFinite(stats[k]) && stats[k] > 0)
    : [];
  return (
    <footer className="ftr no-print">
      {items.length > 0 && (
        <dl className="ftr-stats">
          {items.map(([k, label]) => (
            <div key={k}>
              <dt>{label}</dt>
              <dd>{fmtN.format(stats[k])}</dd>
            </div>
          ))}
        </dl>
      )}
      <nav className="ftr-links" aria-label="VetMock">
        <FamilyLinks self="ai" line={false} />
        <a href="https://vetmock.com/wiki">VetWiki</a>
      </nav>
      <p className="ftr-note">
        <span>VetMock AI</span>
        <span>เครื่องมือช่วยเรียน ไม่ใช่คำแนะนำการรักษา</span>
      </p>
    </footer>
  );
}
