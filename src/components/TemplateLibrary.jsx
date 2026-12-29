// The sheets a student can draw on, as pictures (data/drawing-sheets.js): the notes page opens it from "วาด", and what
// is picked opens on the drawing board (ImageAnnotator.jsx). A sheet drawn on in this visit says so: its lines come back.
import { useRef } from 'react';
import { GROUPS, SHEETS } from '../data/drawing-sheets.generated.js';
import { useShownLang } from '../lib/ui-lang.js';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { isDrawnOn } from '../lib/kept-drawings.js';
import NavIcon, { CloseButton } from './NavIcon.jsx';
import { OverPage } from './OverPage.jsx';
import '../styles-annotator.css';

/** `onPick(sheet)` hears the row of the sheet that was tapped. */
export default function TemplateLibrary({ onPick, onClose }) {
  const dialogRef = useModalFocus({ onClose });
  const list = useRef(null);
  // A sheet with words on it has one paper for each language.
  const lang = useShownLang();
  const paperOf = (sheet) => (lang === 'en' && sheet.en ? { ...sheet, ...sheet.en } : sheet);
  const show = (id) => {
    const group = list.current.querySelector(`[data-group="${id}"]`);
    list.current.scrollTo({ top: group.offsetTop, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  return (
    <OverPage>
      <div className="vmx-modal-overlay" onClick={onClose}>
        <div ref={dialogRef} className="vmx-modal vmx-sheets" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="vmx-sheets-title" tabIndex={-1} data-vmx-modal="true">
          <div className="vmx-annot-head">
            <h2 id="vmx-sheets-title">เลือกภาพเพื่อวาดทับ</h2>
            <CloseButton onClick={onClose} />
          </div>
          <nav className="vmx-sheets-ways" aria-label="หมวดภาพ">
            {GROUPS.map((group) => <button key={group.id} type="button" onClick={() => show(group.id)}>{group.th}</button>)}
          </nav>
          <div ref={list} className="vmx-sheets-list">
            {GROUPS.map((group) => (
              <section key={group.id} data-group={group.id} aria-labelledby={`vmx-sheets-${group.id}`} style={{ '--wide': Math.min(6, SHEETS.filter((sheet) => sheet.group === group.id).length) }}>
                <h3 id={`vmx-sheets-${group.id}`}>{group.th}</h3>
                <ul>
                  {SHEETS.filter((sheet) => sheet.group === group.id).map(paperOf).map((sheet) => (
                    <li key={sheet.id}>
                      <button type="button" className="vmx-sheet" onClick={() => { onPick(sheet); onClose(); }}>
                        <span className={`vmx-sheet-paper${group.id === 'organ' ? ' is-photo' : ''}`}>
                          <img src={sheet.small} alt="" width={sheet.size[0]} height={sheet.size[1]} loading="lazy" decoding="async" style={sheet.focus && { objectPosition: sheet.focus }} />
                          {isDrawnOn(sheet.id) && <span className="vmx-sheet-mine"><NavIcon name="pen" size={16} /> วาดไว้</span>}
                        </span>
                        <span className="vmx-sheet-name">{sheet.th}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </div>
    </OverPage>
  );
}
