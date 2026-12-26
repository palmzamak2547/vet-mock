import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { thaiError } from '../../lib/errors.js';
import { reportFailure } from '../../lib/report-failure.js';
import { safeSourceUrl } from '../../lib/dicom/case-about.js';
import NavIcon from '../NavIcon.jsx';

// DICOM Modality (0008,0060) values map into 5 user-facing buckets.
// X-ray rolls up DX/CR/RG/RF/MG/PX since to a vet student they're
// all "radiographs"; CT/MR/US stand alone; everything else into
// 'other'. Add new codes to the X-ray list if a case shows up with
// a missing modality (e.g. some old scanners use 'DR').
function modalityToKey(modality) {
  if (!modality) return 'other';
  const M = String(modality).toUpperCase().trim();
  if (['DX', 'CR', 'RG', 'RF', 'MG', 'PX', 'DR'].includes(M)) return 'xray';
  if (M === 'CT') return 'ct';
  if (M === 'MR') return 'mri';
  if (M === 'US') return 'us';
  return 'other';
}

const MODALITY_TABS = [
  { k: 'all', label: 'ทั้งหมด' },
  { k: 'xray', label: 'X-ray' },
  { k: 'ct', label: 'CT' },
  { k: 'mri', label: 'MRI' },
  { k: 'us', label: 'Ultrasound' },
  { k: 'other', label: 'อื่นๆ' },
];

function modalityShortLabel(k) {
  return MODALITY_TABS.find((t) => t.k === k)?.label || 'อื่นๆ';
}

const LEVEL = { intro: 'เริ่มต้น', medium: 'กลาง', advanced: 'ยาก' };
const FROM = {
  'peer-reviewed': 'งานวิจัย',
  'open-textbook': 'ตำราเปิด',
  community: 'ชุมชน',
  'cuvet-internal': 'โรงพยาบาลสัตว์ จุฬาฯ',
  'sample-demo': 'ไฟล์ตัวอย่าง ไม่ใช่เคสจริง',
};

// CaseLibrary — list public imaging cases from Supabase and open one
// for practice. Reads through RLS (status='public'), so the anon
// session is enough — no sign-in required. Storage URLs are signed
// per-open via createSignedUrl so the bucket can stay private.

export default function CaseLibrary({ onOpenCase, onBack }) {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  // `error` is the list query's alone: it hides the tabs and the grid. A case
  // that fails to open goes to `openError` instead ({ caseData, message }),
  // shown above the grid with a retry, so the rest of the library stays usable.
  const [error, setError] = useState(null);
  const [openError, setOpenError] = useState(null);
  const [openingId, setOpeningId] = useState(null);
  // The notice sits above the grid, and on a phone the case that failed is
  // often far below it: scroll each new failure just into view.
  const openErrorRef = useRef(null);
  useEffect(() => {
    if (openError) openErrorRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [openError]);
  // Modality filter persists across mounts so a user who picked "X-ray"
  // last time doesn't see "All" again on the next visit.
  const [modalityFilter, setModalityFilter] = useState(() => {
    try {
      return localStorage.getItem('vmx-lab-modality-filter') || 'all';
    } catch { return 'all'; }
  });
  const onSetModalityFilter = useCallback((k) => {
    setModalityFilter(k);
    try { localStorage.setItem('vmx-lab-modality-filter', k); } catch { /* noop */ }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { hasSupabase, getSupabase } = await import('../../lib/supabase.js');
        // hasSupabase is a boolean constant (not a function) — VetMock's
        // existing convention. False when env vars are missing.
        if (!hasSupabase) {
          if (!cancelled) setLoading(false);
          return;
        }
        const sb = await getSupabase();
        const { data, error: err } = await sb
          .from('imaging_cases')
          .select('id, slug, title, species, signalment, history, body_part, modality, learning_objectives, difficulty, license, source_url, attribution, credibility')
          .eq('status', 'public')
          .order('created_at', { ascending: false });
        if (err) throw err;
        if (!cancelled) setCases(data || []);
      } catch (e) {
        // Only a table that does not exist yet (PostgREST PGRST205, Postgres
        // 42P01) reads as "no public cases". Matching the message hid a
        // refusal (42501) or a column error that names imaging_cases behind
        // the same empty shelf, so the student never saw an error or a retry.
        const msg = e?.message || String(e);
        const isPreMigration = ['PGRST205', '42P01'].includes(String(e?.code || ''));
        if (!cancelled) {
          if (isPreMigration) {
            // eslint-disable-next-line no-console
            console.info('[CaseLibrary] imaging_cases table not yet migrated — showing empty state');
            setCases([]);
          } else {
            reportFailure('load', e);
            setError(msg);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Every open takes a ticket, and only the newest ticket may hand files to
  // the parent, clear the loading marker or show an error. A slower earlier
  // open that finished late used to reopen ITS case over the one the student
  // chose last. Leaving the list retires every open still in flight, so a
  // download that completes after Back cannot reopen the viewer.
  const openSeqRef = useRef(0);
  useEffect(() => () => { openSeqRef.current += 1; }, []);

  const handleOpen = useCallback(async (c) => {
    const ticket = ++openSeqRef.current;
    const current = () => ticket === openSeqRef.current;
    setOpeningId(c.id);
    setOpenError(null);
    try {
      const { getSupabase } = await import('../../lib/supabase.js');
      const sb = await getSupabase();
      const { data: files, error: filesErr } = await sb
        .from('imaging_case_files')
        .select('id, view_name, storage_path, transfer_syntax, pixel_spacing_mm')
        .eq('case_id', c.id)
        .order('display_order');
      if (filesErr) throw filesErr;
      if (!files || files.length === 0) {
        throw new Error('Case has no DICOM files yet');
      }
      // Fetch up to 2 files for the side-by-side study viewer.
      // Each gets its own signed URL (10 min) and is downloaded in
      // parallel via Promise.all to minimize wall time.
      const filesToFetch = files.slice(0, 2);
      const fetched = await Promise.all(filesToFetch.map(async (row) => {
        const { data: signed, error: signedErr } = await sb.storage
          .from('lab-dicom')
          .createSignedUrl(row.storage_path, 600);
        if (signedErr) throw new Error(`Sign URL failed (${row.view_name}): ${signedErr.message}`);
        const res = await fetch(signed.signedUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${row.view_name}`);
        const buf = await res.arrayBuffer();
        return new File([buf], `${c.slug}_${row.view_name}.dcm`, { type: 'application/dicom' });
      }));
      if (!current()) return; // the student picked another case meanwhile, or left
      onOpenCase(fetched, c);  // array — LabView now accepts File[]
    } catch (e) {
      if (!current()) return;
      // eslint-disable-next-line no-console
      console.error('[CaseLibrary] open case error:', e);
      // The notice already says the case did not open; add a reason only
      // when there is one a student can act on.
      setOpenError({ caseData: c, message: thaiError(e, '') });
    } finally {
      if (current()) setOpeningId(null);
    }
  }, [onOpenCase]);

  const shown = modalityFilter === 'all' ? cases : cases.filter((c) => modalityToKey(c.modality) === modalityFilter);

  return (
    <section className="vmx-shelf" aria-labelledby="vmx-shelf-title">
      <div className="vmx-shelf-head">
        <h2 id="vmx-shelf-title">คลังเคสของคณะ</h2>
        <button type="button" onClick={onBack} className="vmx-btn vmx-btn-ghost vmx-btn-sm">กลับไปห้องฟิล์ม</button>
      </div>

      {loading && (
        <div role="status" aria-label="กำลังโหลดคลังเคส" className="vmx-shelf-cases" data-loading="">
          {[0, 1, 2].map((i) => <div key={i} className="vmx-shelf-case" aria-hidden="true"><i /><i /><i /></div>)}
        </div>
      )}

      {error && <p role="alert" className="vmx-lab-problem">{`โหลดคลังเคสไม่สำเร็จ: ${error}`}</p>}

      {openError && (
        <div ref={openErrorRef} role="alert" className="vmx-shelf-failed">
          <p>เปิดเคส <strong translate="no">{openError.caseData.title}</strong> ไม่สำเร็จ{openError.message ? `: ${openError.message}` : ''}</p>
          <button type="button" onClick={() => handleOpen(openError.caseData)} className="vmx-btn vmx-btn-ghost vmx-btn-sm">ลองอีกครั้ง</button>
        </div>
      )}

      {!loading && !error && cases.length > 0 && (
        <ModalityTabs cases={cases} active={modalityFilter} onSelect={onSetModalityFilter} />
      )}

      {!loading && !error && shown.length === 0 && (
        <div className="vmx-shelf-empty">
          <NavIcon name="scan" size={36} />
          <p>{cases.length ? `ยังไม่มีเคส ${modalityShortLabel(modalityFilter)} ในคลัง` : 'ยังไม่มีเคสเผยแพร่'}</p>
        </div>
      )}

      {!loading && !error && shown.length > 0 && (
        <ul className="vmx-shelf-cases">
          {shown.map((c) => <CaseCard key={c.id} caseData={c} onOpen={() => handleOpen(c)} opening={openingId === c.id} />)}
        </ul>
      )}
    </section>
  );
}

function ModalityTabs({ cases, active, onSelect }) {
  const counts = useMemo(() => {
    const c = { all: cases.length, xray: 0, ct: 0, mri: 0, us: 0, other: 0 };
    for (const cs of cases) c[modalityToKey(cs.modality)]++;
    return c;
  }, [cases]);
  // A kind with nothing in it is no choice; the one chosen last time stays in sight even when it is empty now.
  const tabs = MODALITY_TABS.filter((t) => counts[t.k] || t.k === active);
  if (tabs.length < 3 && active === 'all') return null;
  return (
    <div role="group" aria-label="ชนิดภาพ" className="vmx-shelf-kinds">
      {tabs.map((t) => (
        <button type="button" key={t.k} aria-pressed={active === t.k} onClick={() => onSelect(t.k)}>
          <span>{t.label}</span> <b>{counts[t.k]}</b>
        </button>
      ))}
    </div>
  );
}

function CaseCard({ caseData, onOpen, opening }) {
  const source = safeSourceUrl(caseData.source_url);
  const tags = [caseData.modality && modalityShortLabel(modalityToKey(caseData.modality)), LEVEL[caseData.difficulty] || caseData.difficulty, FROM[caseData.credibility] || caseData.credibility].filter(Boolean);
  return (
    <li className="vmx-shelf-case">
      <h3 translate="no">{caseData.title}</h3>
      <p className="vmx-shelf-who" translate="no">{[caseData.species, caseData.signalment, caseData.body_part].filter(Boolean).join(', ')}</p>
      {tags.length > 0 && <p className="vmx-shelf-tags">{tags.map((t) => <span key={t}>{t}</span>)}</p>}
      {caseData.history && <p className="vmx-shelf-story" translate="no">{caseData.history}</p>}
      <button type="button" onClick={onOpen} disabled={opening} className="vmx-btn vmx-btn-primary">
        {opening ? <span>กำลังโหลด…</span> : <span>เปิดฟิล์ม</span>}
      </button>
      {(caseData.license || source) && (
        <p className="vmx-shelf-source">
          {caseData.license && <span translate="no">{caseData.license}</span>}
          {source && <a href={source} target="_blank" rel="noopener noreferrer">ที่มา</a>}
        </p>
      )}
    </li>
  );
}
