import { useState, useCallback, useEffect, Suspense } from 'react';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import { thaiError } from '../lib/errors.js';
import { useMediaQuery } from '../lib/dicom/use-media-query.js';
import BackBar from '../components/BackBar.jsx';
import { readRecentFiles, writeRecentFiles, dropSavedRecentFiles, RECENT_MAX } from '../lib/dicom/recent-files.js';
import CloseButton from '../components/CloseButton.jsx';
import NavIcon from '../components/NavIcon.jsx';
import FilmWall from '../components/film/FilmWall.jsx';
import FilmRoom from '../components/film/FilmRoom.jsx';
import { useBackCloses } from '../hooks/useBackCloses.js';
import { filmOfDay, nextFilm, noteReading, readReadings } from '../lib/film/reading.js';
import { FILM_CASES } from '../data/film-cases.js';
import '../styles-film.css';

const DicomViewport = lazyWithRetry(() => import('../components/lab/DicomViewport.jsx'));
const CaseLibrary = lazyWithRetry(() => import('../components/lab/CaseLibrary.jsx'));
const TagInspector = lazyWithRetry(() => import('../components/lab/TagInspector.jsx'));

const MAX_FILES = 2;  // Phase 9 — 2-up compare. Future phases may raise this.
const IMAGING_PRO_URL = 'https://imaging.cuvetsmo.com';

// Check the DICOM magic-byte signature "DICM" at offset 128. Catches
// files exported without a .dcm extension (common when PACS dumps the
// SOP-Instance-UID as filename).
async function isDicomFile(file) {
  if (!file) return false;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.dcm') || lower.endsWith('.dicom')) return true;
  if (file.type === 'application/dicom') return true;
  if (file.size < 132) return false;
  try {
    const head = await file.slice(0, 200).arrayBuffer();
    const v = new Uint8Array(head);
    return v[128] === 0x44 && v[129] === 0x49 && v[130] === 0x43 && v[131] === 0x4D;
  } catch {
    return false;
  }
}

export default function LabView({ goHome }) {
  const isMobile = useMediaQuery('(max-width: 600px)');
  const [files, setFiles] = useState([]);  // 0–MAX_FILES DICOMs
  const [currentCase, setCurrentCase] = useState(null);
  const [showCases, setShowCases] = useState(false);
  // Tracks WHERE the current files came from so the viewer's Back
  // button can return to the right step (library vs drop zone)
  // instead of always dropping the user back at lab-home.
  const [fileSource, setFileSource] = useState(null);  // 'drag' | 'library' | null
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState(null);
  const [recent, setRecent] = useState([]);
  // The films from papers: which one is open, and what this device has read.
  const [filmId, setFilmId] = useState(null);
  const [readings, setReadings] = useState(() => readReadings());
  const room = useBackCloses();
  const [today] = useState(() => filmOfDay(FILM_CASES));
  const [syncEnabled, setSyncEnabled] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState(null);
  // Public cases for the demo CTA. Fetched once on mount so the CTA's
  // label matches what would actually open — was previously hard-coded
  // "น้องคอฟฟี่" but the underlying query used createdAt DESC so it
  // would open whichever case was newest. Now: label === action target.
  const [demoCases, setDemoCases] = useState([]);
  // 'loading' → 'ready' | 'unavailable'. Distinguishes "catalog is empty"
  // from "catalog could not be reached" — they need different heroes.
  const [catalogState, setCatalogState] = useState('loading');
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    // The list lives for this tab only (file names are often a patient's or an
    // owner's name). Remove the copy an older version left on the device.
    dropSavedRecentFiles();
    setRecent(readRecentFiles());

    // Fetch public cases ONCE on mount so the demo CTA label is in
    // sync with the actual data — sorts oldest-first (ASC) so the
    // "founding" CUVET case stays as the demo and new cases get
    // discovered through Browse instead.
    (async () => {
      try {
        const { hasSupabase, getSupabase } = await import('../lib/supabase.js');
        if (!hasSupabase) { setCatalogState('unavailable'); return; }
        const sb = await getSupabase();
        const { data, error } = await sb
          .from('imaging_cases')
          .select('id, slug, title, species, signalment, history, body_part, learning_objectives, difficulty, license, source_url, attribution, credibility')
          .eq('status', 'public')
          .order('created_at', { ascending: true });
        if (error) {
          // The old code swallowed this silently, which left the hero as a
          // permanently disabled button with no way to retry.
          setCatalogState('unavailable');
          return;
        }
        if (data) setDemoCases(data);
        setCatalogState('ready');
      } catch {
        setCatalogState('unavailable');
      }
    })();
  }, [retryTick]);

  const addToRecent = useCallback((f) => {
    if (!f) return;
    const entry = { name: f.name, size: f.size, lastModified: f.lastModified || Date.now() };
    setRecent((prev) => {
      const next = [entry, ...prev.filter((p) => !(p.name === entry.name && p.size === entry.size))].slice(0, RECENT_MAX);
      writeRecentFiles(next);
      return next;
    });
  }, []);

  const handleFiles = useCallback(async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    const arr = Array.from(fileList).slice(0, MAX_FILES);
    const validated = [];
    const bad = [];
    for (const f of arr) {
      if (await isDicomFile(f)) {
        validated.push(f);
        addToRecent(f);
      } else {
        bad.push(f.name);
      }
    }
    if (validated.length === 0) {
      setError(`ไฟล์ไม่ใช่ DICOM: ${bad.join(', ')}`);
      return;
    }
    const skippedExtras = fileList.length > MAX_FILES ? fileList.length - MAX_FILES : 0;
    let msg = null;
    if (bad.length > 0) msg = `บางไฟล์ไม่ใช่ DICOM (ข้าม): ${bad.join(', ')}`;
    if (skippedExtras > 0) msg = `${msg ? msg + ', ' : ''}ตอนนี้รองรับสูงสุด ${MAX_FILES} ไฟล์ (ข้าม ${skippedExtras})`;
    setError(msg);
    setFiles(validated);
    setCurrentCase(null);
    setFileSource('drag');
  }, [addToRecent]);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer?.files);
  }, [handleFiles]);

  const onDragOver = useCallback((e) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const onDragLeave = useCallback((e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setDragging(false);
  }, []);

  const onFileInput = useCallback((e) => handleFiles(e.target.files), [handleFiles]);

  const clearRecent = useCallback(() => {
    setRecent([]);
    writeRecentFiles([]);
  }, []);

  const removeRecentAt = useCallback((idx) => {
    setRecent((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      writeRecentFiles(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setFiles([]);
    setCurrentCase(null);
    setError(null);
    setFileSource(null);
  }, []);

  // Context-aware Back from viewer: if user came from the case library,
  // return to the library list (keeps their browse state mental model);
  // if from drag-drop, fall back to the drop zone. Either way, files
  // are cleared so the next pick is a clean state.
  const backFromViewer = useCallback(() => {
    setFiles([]);
    setCurrentCase(null);
    setError(null);
    if (fileSource === 'library') {
      setShowCases(true);  // → back to case grid
    } else {
      setShowCases(false); // → back to drop zone
    }
    setFileSource(null);
  }, [fileSource]);

  const removeFileAt = useCallback((idx) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const handleBack = useCallback(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#lab') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    goHome?.();
  }, [goHome]);

  const handleOpenCase = useCallback((openedFiles, caseMeta) => {
    // CaseLibrary may pass a single File or an array of Files.
    const arr = Array.isArray(openedFiles) ? openedFiles : [openedFiles];
    setFiles(arr.slice(0, MAX_FILES));
    setCurrentCase(caseMeta);
    setShowCases(false);
    setFileSource('library');
  }, []);

  // Threaded into the viewer header to show "Source: ... License: ..."
  // for any public case we display. Attribution is REQUIRED by CC-BY
  // and CC-BY-SA so it's not optional polish — it's compliance.
  const caseAttributionLine = (
    currentCase?.attribution || currentCase?.license || currentCase?.source_url
  ) ? (
    <div style={attributionRowStyle}>
      {currentCase?.license && <span><strong>{currentCase.license}</strong></span>}
      {currentCase?.source_url && currentCase.source_url !== 'internal' && (
        <span>, <a href={currentCase.source_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--clr-ocean-text)' }}>ที่มา</a></span>
      )}
      {currentCase?.attribution && (
        <div style={{ marginTop: 3, fontSize: '0.7rem', color: 'var(--clr-ink-soft)' }}>{currentCase.attribution}</div>
      )}
    </div>
  ) : null;

  // Open the EXACT case shown in the demo CTA's label. The button
  // disables itself if demoCases is empty so this should never be
  // called without a target — but we guard anyway.
  const tryDemo = useCallback(async () => {
    if (demoCases.length === 0) {
      setDemoError('ยังไม่มีเคสที่เปิดให้ฝึก');
      return;
    }
    setDemoLoading(true);
    setDemoError(null);
    try {
      const { getSupabase } = await import('../lib/supabase.js');
      const sb = await getSupabase();
      const c = demoCases[0];  // same as displayed in CTA
      const { data: caseFiles, error: fErr } = await sb
        .from('imaging_case_files')
        .select('id, view_name, storage_path')
        .eq('case_id', c.id)
        .order('display_order');
      if (fErr) throw fErr;
      if (!caseFiles?.length) throw new Error('เคสนี้ยังไม่มีไฟล์ภาพ');
      const fetched = await Promise.all(caseFiles.slice(0, MAX_FILES).map(async (row) => {
        const { data: signed, error: sErr } = await sb.storage.from('lab-dicom').createSignedUrl(row.storage_path, 600);
        if (sErr) throw sErr;
        const res = await fetch(signed.signedUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        return new File([buf], `${c.slug}_${row.view_name}.dcm`, { type: 'application/dicom' });
      }));
      handleOpenCase(fetched, c);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('[tryDemo]', e);
      setDemoError(thaiError(e, 'โหลดไฟล์ของเคสนี้ไม่ได้ ลองอีกครั้ง'));
    } finally {
      setDemoLoading(false);
    }
  }, [demoCases, handleOpenCase]);

  const openLibrary = useCallback(() => {
    if (catalogState === 'unavailable') { setCatalogState('loading'); setRetryTick((n) => n + 1); }
    setShowCases(true);
  }, [catalogState]);

  const openFilm = useCallback((id) => { setFilmId(id); room.show(); }, [room.show]); // eslint-disable-line react-hooks/exhaustive-deps
  const film = room.open ? FILM_CASES.find((c) => c.id === filmId) : null;
  const next = film ? nextFilm(FILM_CASES, readings, film.id) : null;

  const subView = files.length > 0 ? 'viewer' : (showCases ? 'cases' : 'home');
  const firstFile = files[0];  // for header label

  return (
    <div className="vmx-lab-shell">
      <BackBar onBack={handleBack} label="หน้าแรก" />
      <header className="vmx-lab-head">
        <h1>Practical Imaging Lab</h1>
        {subView === 'home' && <p>{`ฟิล์มจริง ${FILM_CASES.length} แผ่นจากงานวิจัย อ่านก่อนแล้วค่อยดูเฉลย`}</p>}
      </header>

      {subView === 'home' && (
        <>
          <FilmWall cases={FILM_CASES} readings={readings} today={today} onOpen={openFilm} />

          <section className="vmx-lab-own" aria-labelledby="vmx-lab-own">
            <h2 id="vmx-lab-own">เปิดไฟล์ DICOM</h2>
            <div className="vmx-lab-ways">
              <label className={`vmx-lab-way ${dragging ? 'is-over' : ''}`} onDrop={onDrop} onDragOver={onDragOver} onDragLeave={onDragLeave}>
                <NavIcon name="files" size={24} />
                <span><strong>ไฟล์ของฉัน</strong><small>{`ครั้งละ ${MAX_FILES} ไฟล์ เปิดในเครื่องนี้ ไม่ส่งขึ้นเว็บ`}</small></span>
                <input className="vmx-lab-file-input" type="file" accept=".dcm,application/dicom" multiple onChange={onFileInput} />
              </label>
              {demoCases.length > 0 ? (
                <button type="button" className="vmx-lab-way" onClick={tryDemo} disabled={demoLoading} aria-busy={demoLoading}>
                  <NavIcon name="scan" size={24} />
                  <span><strong>{demoLoading ? 'กำลังโหลดเคสจริง…' : 'เคสแรกในคลัง'}</strong><small translate="no">{demoCases[0].title}</small></span>
                </button>
              ) : null}
              <button type="button" className="vmx-lab-way" onClick={openLibrary}>
                <NavIcon name="book" size={24} />
                <span>
                  <strong>คลังเคสของคณะ</strong>
                  {catalogState === 'loading' && <small>กำลังเช็กรายการ…</small>}
                  {catalogState === 'unavailable' && <small>ยังโหลดรายการไม่ได้ กดเพื่อลองอีกครั้ง</small>}
                  {catalogState === 'ready' && <small>{demoCases.length ? `${demoCases.length} เคส` : 'ยังไม่มีเคสเผยแพร่'}</small>}
                </span>
              </button>
              <a className="vmx-lab-way" href={IMAGING_PRO_URL} target="_blank" rel="noopener noreferrer" aria-label="เปิด CUVETSMO Imaging Pro ในแท็บใหม่">
                <NavIcon name="tune" size={24} />
                <span><strong translate="no">CUVETSMO Imaging Pro</strong><small>เครื่องมือวัดและเทียบภาพครบชุด</small></span>
                <NavIcon name="external" size={20} />
              </a>
            </div>
            {demoError && <p role="alert" className="vmx-lab-problem">{`เปิดเคสไม่สำเร็จ: ${demoError}`}</p>}
            {error && <p role="alert" className="vmx-lab-problem">{error}</p>}

            {recent.length > 0 && (
              <div className="vmx-lab-recent">
                <div><strong>ไฟล์ที่เปิดล่าสุด</strong><button type="button" onClick={clearRecent}>ล้าง</button></div>
                <p>เหลือแค่ชื่อจนกว่าจะปิดแท็บ เลือกไฟล์เดิมจากเครื่องเพื่อเปิดอีกครั้ง</p>
                <ul>
                  {recent.map((r, i) => (
                    <li key={`${r.name}-${r.size}`}>
                      <span translate="no">{r.name}</span>
                      <CloseButton onClick={() => removeRecentAt(i)} label="ลบไฟล์นี้จากประวัติ" size={16} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
          <p className="vmx-lab-note">ใช้เพื่อการเรียน ไม่ใช้แทนการ workup ผู้ป่วยจริง</p>
        </>
      )}

      {film && (
        <FilmRoom
          key={film.id}
          film={film}
          place={FILM_CASES.indexOf(film) + 1}
          total={FILM_CASES.length}
          next={next}
          onRead={(id, right) => setReadings((all) => noteReading(all, id, right))}
          onNext={() => (next ? setFilmId(next.id) : room.hide())}
          onClose={() => room.hide()}
        />
      )}

      {subView === 'cases' && (
        <Suspense fallback={<div style={loadingFallbackStyle}>กำลังโหลดคลังเคส…</div>}>
          <CaseLibrary onOpenCase={handleOpenCase} onBack={() => setShowCases(false)} />
        </Suspense>
      )}

      {subView === 'viewer' && files.length > 0 && (
        <div>
          <div style={viewerHeaderStyle}>
            <div style={{ flex: '1 1 220px', minWidth: 0, overflowWrap: 'anywhere', fontSize: '0.88rem', color: 'var(--clr-ink-soft)' }}>
              {currentCase ? (
                <>
                  <strong>Case: {currentCase.title}</strong>,
                  <span style={{ color: 'var(--clr-ink-soft)' }}>
                    {' '}{[currentCase.species, currentCase.signalment].filter(Boolean).join(', ')}
                  </span>
                </>
              ) : (
                <>
                  {files.length === 1
                    ? `${firstFile.name}, ${(firstFile.size / 1024).toFixed(0)} KB`
                    : `Study (${files.length} views): ${files.map(f => f.name).join(' + ')}`}
                </>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              {files.length >= 2 && (
                <label style={syncToggleStyle} title="Sync zoom + pan + W/L across both viewports">
                  <input
                    type="checkbox"
                    checked={syncEnabled}
                    onChange={(e) => setSyncEnabled(e.target.checked)}
                    style={{ marginRight: 5 }}
                  />
                  Sync views
                </label>
              )}
              {files.length === 1 && <AnonymizeButton file={firstFile} />}
              <button
                onClick={backFromViewer}
                className="vmx-btn vmx-btn-ghost vmx-btn-sm"
              >
                {fileSource === 'library' ? 'กลับไปคลังเคส' : 'กลับไปห้องฟิล์ม'}
              </button>
            </div>
          </div>

          {currentCase?.history && (
            <div style={historyCardStyle}>
              <strong>History:</strong> {currentCase.history}
            </div>
          )}

          {caseAttributionLine}

          {/* Single viewport or 2-up grid depending on file count */}
          <div style={files.length >= 2 ? studyGridStyle(isMobile) : undefined}>
            {files.map((f, idx) => (
              <ViewerPane
                key={`${f.name}-${f.size}-${f.lastModified || 0}`}
                file={f}
                index={idx}
                canRemove={files.length > 1}
                onRemove={() => removeFileAt(idx)}
                caseId={currentCase?.id || null}
                syncEnabled={syncEnabled && files.length > 1}
              />
            ))}
          </div>

          {currentCase?.learning_objectives?.length > 0 && (
            <div style={objectivesCardStyle}>
              <strong>Learning objectives:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 22 }}>
                {currentCase.learning_objectives.map((obj, i) => <li key={i}>{obj}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// One viewport's wrapper: filename header + optional remove button +
// the Cornerstone-backed DicomViewport itself. Each pane operates an
// independent engine + tool group — there's no cross-pane sync yet,
// each toolbar controls only its own viewport.
function ViewerPane({ file, index, canRemove, onRemove, caseId, syncEnabled }) {
  const [showTags, setShowTags] = useState(false);
  return (
    <div style={paneStyle}>
      <div style={paneHeaderStyle}>
        <span style={{ flex: '1 1 180px', minWidth: 0, overflowWrap: 'anywhere' }}>
          <strong>View {index + 1}:</strong>{' '}
          <span style={{ color: 'var(--clr-ink-soft)', fontSize: '0.75rem' }}>{file.name}</span>
        </span>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button
            onClick={() => setShowTags((s) => !s)}
            className="vmx-btn vmx-btn-ghost vmx-btn-sm"
            title="ดู DICOM tags ทั้งหมด"
          >
            Info
          </button>
          <AnonymizeButton file={file} />
          {canRemove && (
            <CloseButton onClick={onRemove} label="Remove this view" />
          )}
        </div>
      </div>
      <Suspense fallback={<div style={loadingFallbackStyle}>กำลังโหลด viewer…</div>}>
        <DicomViewport file={file} caseId={caseId} syncEnabled={syncEnabled} />
      </Suspense>
      {showTags && (
        <Suspense fallback={null}>
          <TagInspector file={file} onClose={() => setShowTags(false)} />
        </Suspense>
      )}
    </div>
  );
}

// Lazy-loads the anonymizer module + dicom-parser only when needed.
function AnonymizeButton({ file }) {
  const [status, setStatus] = useState('idle');
  const [summary, setSummary] = useState(null);

  const run = async () => {
    setStatus('working');
    setSummary(null);
    try {
      const mod = await import('../lib/dicom/anonymizer.js');
      const { file: anon, stripped } = await mod.anonymizeDicom(file);
      mod.downloadFile(anon);
      setSummary({ count: stripped.length, names: stripped.map(s => s.label) });
      setStatus('done');
      setTimeout(() => setStatus('idle'), 6000);
    } catch (e) {
      setStatus('error');
      setSummary({ error: thaiError(e, 'ประมวลผลไฟล์ไม่สำเร็จ') });
    }
  };

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={run}
        disabled={status === 'working'}
        className="vmx-btn vmx-btn-ghost vmx-btn-sm"
        title="Strip PII tags + download anonymized copy"
      >
        {status === 'working' ? 'anon…' : status === 'done' ? 'Downloaded' : 'Anonymize'}
      </button>
      {summary && status !== 'working' && (
        <div style={anonSummaryStyle}>
          {summary.error ? (
            <span style={{ color: 'var(--clr-rose-text)' }}>{summary.error}</span>
          ) : (
            <>
              <strong>Stripped {summary.count} tags</strong>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: '0.7rem' }}>
                {summary.names.slice(0, 6).map((n) => <li key={n}>{n}</li>)}
                {summary.names.length > 6 && <li>… +{summary.names.length - 6} more</li>}
              </ul>
              <div style={{ fontSize: '0.65rem', color: 'var(--clr-ink-soft)', marginTop: 4 }}>
                Saved as <code>{file.name.replace(/\.dcm$/i, '')}_anon.dcm</code>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── styles ───────────────────────────────────────────────────

const viewerHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 12,
  gap: 8,
  flexWrap: 'wrap',
};

const attributionRowStyle = {
  marginBottom: 12,
  padding: '8px 12px',
  background: 'var(--clr-surface-2)',
  border: '1px solid var(--clr-border)',
  borderRadius: 6,
  fontSize: '0.78rem',
  color: 'var(--clr-ink-soft)',
};

const historyCardStyle = {
  fontSize: '0.85rem',
  color: 'var(--clr-ink-soft)',
  padding: '8px 12px',
  background: 'var(--clr-surface-2)',
  border: '1px solid var(--clr-border)',
  borderRadius: 6,
  marginBottom: 12,
};

const objectivesCardStyle = {
  marginTop: 12,
  fontSize: '0.85rem',
  color: 'var(--clr-ink-soft)',
  padding: '10px 14px',
  background: 'var(--clr-surface-2)',
  border: '1px solid var(--clr-sage-soft)',
  borderRadius: 6,
};

const loadingFallbackStyle = {
  padding: 40,
  textAlign: 'center',
  color: 'var(--clr-ink-soft)',
};

const syncToggleStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '6px 11px',
  background: 'var(--clr-surface)',
  border: '1px solid var(--clr-border)',
  borderRadius: 4,
  cursor: 'pointer',
  fontSize: '0.82rem',
  color: 'var(--clr-ink)',
  whiteSpace: 'nowrap',
  minHeight: 36,
  boxSizing: 'border-box',
};

const studyGridStyle = (isMobile) => ({
  display: 'grid',
  gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : 'repeat(auto-fit, minmax(420px, 1fr))',
  gap: 12,
});

const paneStyle = {
  border: '1px solid var(--clr-border)',
  borderRadius: 8,
  background: 'var(--clr-surface)',
  padding: 8,
};

const paneHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 8,
  padding: '4px 6px',
  fontSize: '0.85rem',
  color: 'var(--clr-ink-soft)',
  flexWrap: 'wrap',
  gap: 6,
};

const anonSummaryStyle = {
  position: 'absolute',
  top: '100%',
  right: 0,
  marginTop: 4,
  padding: '8px 10px',
  background: 'var(--clr-surface)',
  border: '1px solid var(--clr-border)',
  borderRadius: 6,
  fontSize: '0.78rem',
  minWidth: 220,
  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
  zIndex: 100,
};
