// ============================================================
// WikiEvidence: what a section was checked against, and the article's list
// ============================================================
// Under a section, "ตรวจทานกับ" and one numbered chip per source
// (lib/vetwiki/cite.js numbers them across the article). A chip opens a
// drawer in place, not a floating popover: it never covers the text, needs no
// position maths, and reads in order on a phone. The drawer holds the points
// this section checked against that source, their evidence, the full citation
// and the two ways on. Where the page has a margin (styles-wiki-article.css), the
// same block stands beside its section as a sidenote. The points themselves
// open from a chip there too: they run 216 characters at the median, about
// nine lines each in a 216 px margin, taller than most sections.
// ============================================================

import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { RichText } from '../lib/richtext.jsx';
import { EVIDENCE_LABEL } from '../lib/vetwiki/schema.js';
import { SOURCE_KIND, sourceChipLabel, citationParts, citationRest, citationText } from '../lib/vetwiki/cite.js';
import { motionIsReduced } from '../lib/motion-preferences.js';
import { thaiDay } from '../lib/vetwiki/thai-day.js';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { OverPage } from './OverPage.jsx';
import NavIcon, { CloseButton } from './NavIcon.jsx';
import SourceMark from './SourceMark.jsx';
import '../styles-wiki-article.css';

// Drawn only inside an article, so the list of articles does not carry it.
export { default as SlideFigures } from './SlideFigures.jsx';
// The article's numbering and history, for KnowledgeView: they live with the sources, not with the index.
export { articleCitations, citationRest, citationText, reviewHistory } from '../lib/vetwiki/cite.js';

const pad = (i) => String(i + 1).padStart(2, '0');

// How strong the evidence is, as three steps. The words "ระดับหลักฐาน:" stay for a screen reader: without the
// steps, "ความเห็นพ้องผู้เชี่ยวชาญ" (636 points) reads as experts having reviewed the point.
const STEPS = { established: 3, supported: 2, 'expert-consensus': 2, limited: 1, conflicting: 1 };
const Strength = ({ of }) => (
  <svg className="vw-ev-steps" width="16" height="14" viewBox="0 0 16 14" fill="currentColor" aria-hidden="true">
    {[1, 2, 3].map((n) => <rect key={n} x={n * 6 - 6} y={14 - n * 4} width="4" height={n * 4} rx="1" opacity={n <= (STEPS[of] || 0) ? 1 : 0.28} />)}
  </svg>
);
function Claim({ claim, locator, cited }) {
  const ev = EVIDENCE_LABEL[claim.evidenceStatus];
  const where = locator && !cited.includes(locator) ? locator : '';
  return (
    <>
      <RichText text={claim.statement} />
      {(ev || where) && (
        <span className="vw-ev-note">
          {ev && <span className={`vw-tone-${ev.tone}`}><span className="vmx-sr-only">ระดับหลักฐาน: </span><Strength of={claim.evidenceStatus} />{ev.th}</span>}
          {ev && where ? ', ' : ''}
          {where}
        </span>
      )}
      {Array.isArray(claim.limitations) && claim.limitations.length > 0 && (
        <ul className="vw-ev-limits">{claim.limitations.map((l, i) => <li key={i}>{l}</li>)}</ul>
      )}
    </>
  );
}

/** One work: its mark and kind, its title, and the rest of its citation. */
function Work({ src, link }) {
  const { title, rest } = citationParts(src);
  return (
    <>
      <p className="vw-work-of"><SourceMark mark={src.mark} kind={src.kind} />{SOURCE_KIND[src.kind] || 'แหล่งอ้างอิง'}</p>
      <p className="vw-src-cite">{link && src.url ? <a href={src.url} target="_blank" rel="noopener noreferrer">{title}</a> : title}</p>
      {rest && <p className="vw-work-rest">{rest}</p>}
    </>
  );
}

export function SectionEvidence({ chips, onGoToSource }) {
  const [open, setOpen] = useState(null);
  const chipRefs = useRef(new Map());
  const drawerRef = useRef(null);
  const drawerId = `${useId()}-drawer`;
  // A chip near the bottom of the screen opened its drawer out of sight, so
  // the tap seemed to do nothing: bring the whole drawer into view, clear of
  // the tab bar and the contents pill (its scroll-margin, styles-wiki.css).
  useEffect(() => {
    if (open == null) return;
    drawerRef.current?.scrollIntoView({ block: 'nearest', behavior: motionIsReduced() ? 'auto' : 'smooth' });
  }, [open]);
  // Escape closes an open drawer and puts focus on the chip that opened it.
  // Listened for on the document, since Safari does not focus a button it
  // taps and the key lands on <body>; but only with focus in this block or
  // nowhere, so a report box being typed in keeps its own Escape. A dialog
  // above (the contents sheet) takes Escape first, in its capture. A tap
  // outside the block closes the drawer too.
  const blockRef = useRef(null);
  const close = (focusChip) => {
    const chip = chipRefs.current.get(open);
    setOpen(null);
    if (focusChip) chip?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (open == null) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
      const at = document.activeElement;
      if (at && at !== document.body && !blockRef.current?.contains(at)) return;
      close(true);
    };
    const away = (e) => { if (!blockRef.current?.contains(e.target)) setOpen(null); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', away);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', away); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- close reads this render's `open`
  }, [open]);
  if (!chips.length) return null;
  const openChip = chips.find((c) => c.n === open) || null;
  return (
    <div className="vw-ev" ref={blockRef}>
      <p className="vw-ev-head">ตรวจทานกับ</p>
      <ul className="vw-ev-chips">
        {chips.map((ch) => (
          <li key={ch.n}>
            <button
              type="button"
              ref={(el) => { if (el) chipRefs.current.set(ch.n, el); else chipRefs.current.delete(ch.n); }}
              className="vw-chip"
              aria-expanded={open === ch.n}
              aria-controls={open === ch.n ? drawerId : undefined}
              aria-label={`แหล่งอ้างอิงที่ ${ch.n}: ${sourceChipLabel(ch.src)}`}
              onClick={() => setOpen(open === ch.n ? null : ch.n)}
            >
              <span className="vw-chip-face">
                <span className="vw-chip-n">{ch.n}</span>
                <SourceMark mark={ch.src.mark} kind={ch.src.kind} />
                <span className="vw-chip-name">{ch.src.mark ? ch.src.year : sourceChipLabel(ch.src)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {openChip && (
        <div id={drawerId} ref={drawerRef} className="vw-ev-drawer" role="region" aria-label={`แหล่งอ้างอิงที่ ${openChip.n}`}>
          <CloseButton onClick={() => close(true)} />
          <Work src={openChip.src} />
          <p className="vw-ev-sub">จุดที่ตรวจทานกับแหล่งนี้</p>
          <ul className="vw-ev-points">
            {openChip.claims.map(({ claim, locator }) => (
              <li key={claim.id}><Claim claim={claim} locator={locator} cited={citationText(openChip.src)} /></li>
            ))}
          </ul>
          <div className="vw-ev-actions">
            {openChip.src.url && (
              <a className="vmx-btn vmx-btn-ghost vmx-btn-sm" href={openChip.src.url} target="_blank" rel="noopener noreferrer">
                เปิดแหล่งอ้างอิง <NavIcon name="external" size={16} />
              </a>
            )}
            <a className="vmx-btn vmx-btn-ghost vmx-btn-sm" href={`#vw-src-${openChip.n}`}
              onClick={(e) => {
                e.preventDefault();
                const n = openChip.n;
                setOpen(null);
                // Jump once the drawer has closed: measured before, the list
                // entry lands a drawer's height above the screen on a phone.
                window.requestAnimationFrame(() => onGoToSource(n));
              }}>
              ดูในรายการแหล่งอ้างอิง
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

/** The article's sources, numbered as in the chips, each with the sections that cite it. */
export function SourceList({ list, sections, onJump }) {
  if (!list.length) return null;
  return (
    <section className="vw-sources" id="vw-sources" aria-labelledby="vw-sources-head" tabIndex={-1}>
      <h2 id="vw-sources-head">แหล่งอ้างอิงทั้งหมด {list.length.toLocaleString('en-US')} แหล่ง</h2>
      <ol>
        {list.map(({ n, src, sections: at }) => (
          <li key={n} id={`vw-src-${n}`} tabIndex={-1}>
            <span className="vw-src-n">{n}</span>
            <div className="vw-src-text">
              <Work src={src} link />
              <p className="vw-src-meta">
                {'อ้างในหัวข้อย่อย '}
                {/* No comma between the numbers: each is a 44 px target centred on two digits, so a comma
                    after one floated 8 px from it ("01 , 03"). The targets' own width spaces them. */}
                {at.map((si) => (
                  <a key={si} href={`#${sections[si].id}`} onClick={(e) => { e.preventDefault(); onJump(sections[si].id); }}
                    aria-label={`หัวข้อย่อย ${pad(si)} ${sections[si].heading}`}>
                    {pad(si)}
                  </a>
                ))}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** What the whole article was checked against, and when. */
export function ProvenancePanel({ prov, history, sections, atHistory, onJump, onClose }) {
  const dialogRef = useModalFocus({ onClose });
  const historyRef = useRef(null);
  // Opened from the strip's date, the panel starts at its history.
  useLayoutEffect(() => {
    if (atHistory) historyRef.current?.scrollIntoView({ block: 'start' });
  }, [atHistory]);
  return (
    <OverPage>
    <div className="vmx-modal-overlay vw-over" onClick={onClose}>
      <div ref={dialogRef} className="vmx-modal" role="dialog" aria-modal="true" aria-label="ที่มาของเนื้อหา" tabIndex={-1} data-vmx-modal="true" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 19 }}>VetMock รู้เรื่องนี้ได้อย่างไร?</h2>
          <CloseButton onClick={onClose} />
        </div>
        <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--clr-ink)', margin: '0 0 14px' }}>{prov.headline}</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
          <div style={{ flex: 1, minWidth: 130, padding: 12, borderRadius: 12, background: 'var(--clr-surface-2)' }}>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--clr-sage-text)' }}>{prov.verifiedClaimCount}</div>
            <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>จุดที่ตรวจทานกับแหล่งอ้างอิงแล้ว</div>
          </div>
          {prov.draftSectionCount > 0 && (
            <div style={{ flex: 1, minWidth: 130, padding: 12, borderRadius: 12, background: 'var(--clr-surface-2)' }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--clr-ink-soft)' }}>{prov.draftSectionCount}</div>
              <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>หัวข้อย่อยรอตรวจทาน</div>
            </div>
          )}
          {(prov.metadataSectionCount || 0) > 0 && (
            <div style={{ flex: 1, minWidth: 130, padding: 12, borderRadius: 12, background: 'var(--clr-surface-2)' }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--clr-ink-soft)' }}>{prov.metadataSectionCount}</div>
              <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>หัวข้อย่อยที่ไม่ได้ตรวจทาน</div>
            </div>
          )}
        </div>
        {prov.sources.length > 0 && (
          <>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--clr-ink-soft)', marginBottom: 6 }}>แหล่งอ้างอิงที่ใช้ตรวจทาน</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {prov.sources.map((s) => (
                <div key={s.id} style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--clr-ink)' }}>
                  {s.url
                    ? <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--clr-ocean-text)' }}>{citationText(s)}</a>
                    : <span>{citationText(s)}</span>}
                  {citationRest(s).length > 0 && <span style={{ color: 'var(--clr-ink-soft)' }}>{`, ${citationRest(s).join(', ')}`}</span>}
                </div>
              ))}
            </div>
          </>
        )}
        {history.length > 0 && (
          <section className="vw-hist" ref={historyRef} aria-labelledby="vw-hist-title">
            <h3 id="vw-hist-title">ประวัติการตรวจทาน</h3>
            <p className="vw-hist-how">ทุกจุดตรวจโดยเทียบข้อความกับแหล่งอ้างอิงภายนอกที่ตามไปอ่านได้ ไม่ใช่การรับรองโดยอาจารย์หรือผู้เชี่ยวชาญ</p>
            <ol>
              {history.map((day) => (
                <li key={day.date}>
                  <b>{thaiDay(day.date)}</b>
                  <span>ตรวจทาน {day.claims.toLocaleString('en-US')} จุด กับแหล่งอ้างอิง {day.sources.toLocaleString('en-US')} แหล่ง</span>
                  <span className="vw-hist-secs">
                    {day.sections.map((si) => (
                      <button key={si} type="button" onClick={() => onJump(sections[si].id)}>
                        {pad(si)} {sections[si].heading}
                      </button>
                    ))}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
        <p style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--clr-ink-soft)', marginTop: 14, paddingTop: 12, borderTop: '1px dashed var(--clr-border)' }}>
          {prov.draftSectionCount > 0
            ? 'เนื้อหาที่รอตรวจทานมาจากโน้ตใน VetMock ยังไม่ได้เทียบกับแหล่งอ้างอิง ใช้เพื่อการเรียนรู้ ไม่ใช่คำแนะนำทางคลินิก'
            : 'ใช้เพื่อการเรียนรู้ ไม่ใช่คำแนะนำทางคลินิก จุดที่ตรวจทานแล้วทุกจุดบอกแหล่งอ้างอิงที่ตามไปอ่านได้'}
        </p>
      </div>
    </div>
    </OverPage>
  );
}
