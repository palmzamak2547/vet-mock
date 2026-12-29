import { useState, useCallback, useEffect, Suspense } from 'react';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import { thaiError } from '../lib/errors.js';
import BackBar from '../components/BackBar.jsx';
import { readRecentFiles, writeRecentFiles, dropSavedRecentFiles, RECENT_MAX } from '../lib/dicom/recent-files.js';
import { aboutCase } from '../lib/dicom/case-about.js';
import CloseButton from '../components/CloseButton.jsx';
import NavIcon from '../components/NavIcon.jsx';
import FilmWall from '../components/film/FilmWall.jsx';
import FilmRoom from '../components/film/FilmRoom.jsx';
import { useBackCloses } from '../hooks/useBackCloses.js';
import { filmOfDay, nextFilm, noteReading, readReadings } from '../lib/film/reading.js';
import { filmAsked } from '../lib/film/cases.js';
import { FILM_CASES } from '../data/film-cases.js';
import '../styles-film.css';

const FilmDesk = lazyWithRetry(() => import('../components/film/FilmDesk.jsx'));
const CaseLibrary = lazyWithRetry(() => import('../components/lab/CaseLibrary.jsx'));

const MAX_FILES = 2; // two films side by side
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
  // What lies on the light box: { files, views, title, about }. It covers the page it was opened from, so Back
  // leads to the library or to the wall, whichever that was.
  const [onDesk, setOnDesk] = useState(null);
  const desk = useBackCloses();
  const library = useBackCloses();
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState(null);
  const [recent, setRecent] = useState([]);
  // The films from papers: which one is open, and what this device has read.
  const [filmId, setFilmId] = useState(null);
  const [readings, setReadings] = useState(() => readReadings());
  const room = useBackCloses();
  const [today] = useState(() => filmOfDay(FILM_CASES));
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
    setOnDesk({ files: validated, views: validated.map((_, i) => `ฟิล์ม ${i + 1}`) });
    desk.show();
  }, [addToRecent, desk.show]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const onFileInput = useCallback((e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = ''; // the same file can be opened again
    handleFiles(picked);
  }, [handleFiles]);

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

  const handleBack = useCallback(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#lab') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    goHome?.();
  }, [goHome]);

  const handleOpenCase = useCallback((openedFiles, caseMeta) => {
    const files = (Array.isArray(openedFiles) ? openedFiles : [openedFiles]).slice(0, MAX_FILES);
    const views = files.map((f) => f.name.replace(`${caseMeta.slug}_`, '').replace(/\.dcm$/i, ''));
    setOnDesk({ files, views, title: caseMeta.title, about: aboutCase(caseMeta) });
    desk.show();
  }, [desk.show]); // eslint-disable-line react-hooks/exhaustive-deps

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
    library.show();
  }, [catalogState, library.show]); // eslint-disable-line react-hooks/exhaustive-deps

  const openFilm = useCallback((id) => { setFilmId(id); room.show(); }, [room.show]); // eslint-disable-line react-hooks/exhaustive-deps
  // A link to one film (filmPath) opens it over the wall, so Back leads to the other films.
  useEffect(() => {
    const id = filmAsked(window.location.search, FILM_CASES);
    if (!id) return;
    window.history.replaceState(window.history.state, '', '/#lab');
    openFilm(id);
  }, [openFilm]);
  const film = room.open ? FILM_CASES.find((c) => c.id === filmId) : null;
  const next = film ? nextFilm(FILM_CASES, readings, film.id) : null;

  const subView = library.open ? 'cases' : 'home';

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
        <Suspense fallback={<p className="vmx-lab-loading" role="status">กำลังโหลดคลังเคส…</p>}>
          <CaseLibrary onOpenCase={handleOpenCase} onBack={() => library.hide()} />
        </Suspense>
      )}

      {desk.open && onDesk && (
        <Suspense fallback={<p className="vmx-lab-loading" role="status">กำลังเปิดฟิล์ม…</p>}>
          <FilmDesk {...onDesk} onClose={() => desk.hide()} />
        </Suspense>
      )}
    </div>
  );
}
