// ============================================================
// library.js — study-library catalog + object-URL resolution
// ============================================================
// The catalog is a Supabase table (public.library_docs). The bytes live in an
// object store, never in the repo and never in `public/`: that directory is
// already 157 MB of tracked figures, and Vercel's Hobby bandwidth is a hard
// stop rather than an overage — one popular textbook could take the whole app
// offline for the rest of the month, mid-exam.
//
// Two providers, chosen per row:
//
//   'supabase' → private bucket + createSignedUrl(). Zero new infrastructure,
//                same shape as CaseLibrary's lab-dicom reads. Egress billed.
//   'r2'       → Cloudflare R2 behind a custom domain named by
//                VITE_LIBRARY_CDN_BASE. Egress is free and the edge caches
//                content-addressed keys forever, so the marginal cost of a
//                second reader is zero.
//
// Moving a document between providers is a column update plus a re-upload; no
// caller in this module or in LibraryView knows which one it got.
// ============================================================

// Vite statically replaces `import.meta.env`. Under plain node (unit tests) it
// is undefined, so every read goes through optional chaining and the module
// stays importable outside the bundler.
import { SUBJECTS } from '../data/curriculum.js';
import { createRefusalMemory } from './refusal-memory.js';
import { EXTERNAL_COURSES } from '../data/library-courses.js';
import { googleDriveSourceUrl, mergeLibrarySources, vcaFileDoc, vcaLibraryDocs } from './vca-library.js';
import { openSourceDocs, openSourceUrl, withOpenLabels } from './open-sources.js';
import { hasStoredAuthToken } from './auth-storage.js';
import { searchKey, searchTerms, matchesAll } from './search-key.js';
import { leaveFor } from './case-entry.js';

const CDN_BASE = import.meta.env?.VITE_LIBRARY_CDN_BASE || '';

// Signed URLs are short-lived on purpose. Ten minutes is long enough to open a
// large PDF over a slow campus connection and short enough that a URL pasted
// into a group chat stops working before it spreads. Matches lab-dicom.
const SIGNED_URL_TTL_SEC = 600;

export const LIBRARY_BUCKET_DEFAULT = 'library-docs';

// Column list kept explicit (not `*`) so a future private column added to
// library_docs cannot leak into the client by accident. Trimmed to what the
// UI, search index and URL resolver actually consume — created_at,
// updated_at, license, source_url and lang were shipped on all ~1,500 rows
// of every catalog load without a single reader.
const CATALOG_COLUMNS = [
  'id', 'slug', 'title', 'description',
  'kind', 'subject', 'year', 'semester', 'academic_year', 'cohort',
  'lecturer', 'topics', 'sequence',
  'storage_provider', 'storage_bucket', 'storage_key',
  'mime', 'byte_size', 'page_count', 'sha256_16', 'linearized',
  'attribution', 'status',
].join(', ');

export const LIBRARY_KINDS = Object.freeze([
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'handout', label: 'เอกสารประกอบ' },
  { id: 'slide', label: 'สไลด์' },
  { id: 'summary', label: 'สรุป' },
  { id: 'textbook', label: 'ตำรา' },
  { id: 'pastpaper', label: 'ข้อสอบเก่า' },
  { id: 'guideline', label: 'แนวปฏิบัติ' },
  { id: 'other', label: 'อื่นๆ' },
]);

const KIND_LABELS = new Map(LIBRARY_KINDS.map((k) => [k.id, k.label]));

export function kindLabel(kind) {
  return KIND_LABELS.get(kind) || KIND_LABELS.get('other');
}

export const SEMESTERS = Object.freeze([
  { id: 1, label: 'ภาคต้น', short: 'เทอม 1' },
  { id: 2, label: 'ภาคปลาย', short: 'เทอม 2' },
  { id: 3, label: 'ภาคฤดูร้อน', short: 'ฤดูร้อน' },
]);

const SEMESTER_LABELS = new Map(SEMESTERS.map((s) => [s.id, s.label]));

export function semesterLabel(semester) {
  return SEMESTER_LABELS.get(Number(semester)) || null;
}

// academic_year is stored as a CE year because that is what curriculum.js uses
// for `lecturer_year`. Thai students read ปีการศึกษา in พ.ศ., so every render
// goes through here rather than showing 2026 to someone looking for 2569.
export function buddhistYear(ceYear) {
  // Number(null) and Number('') are both 0, so a bare Number.isFinite() guard
  // turns a missing academic_year into "543" — which then lands in the search
  // haystack of every unclassified document.
  if (ceYear == null || ceYear === '') return null;
  const n = Number(ceYear);
  if (!Number.isFinite(n)) return null;
  return n + 543;
}

// ── Pure helpers (unit-tested without a network or a bundler) ──────────────

export function formatBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '—';
  if (n < 1024) return `${n} B`;
  const mb = n / (1024 * 1024);
  if (mb < 1) return `${(n / 1024).toFixed(0)} KB`;
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
  return `${(mb / 1024).toFixed(1)} GB`;
}

// Reject anything that is not an absolute https origin, and strip trailing
// slashes so joining never produces a double slash. A misconfigured base that
// silently became a relative path would make every object URL resolve against
// the app's own origin and 404 — worth failing loudly at the boundary instead.
export function normalizeCdnBase(base) {
  if (typeof base !== 'string' || !base.trim()) return '';
  const trimmed = base.trim().replace(/\/+$/, '');
  if (!/^https:\/\/[^/\s]+/i.test(trimmed)) return '';
  return trimmed;
}

// Storage keys are content-addressed (`docs/<sha256_16>/<safe-name>.pdf`) and
// generated by the ingest script, but they arrive here from the database, so
// they are still normalized before being pasted into a URL: a leading slash or
// a `..` segment would let a bad row reach outside the intended prefix.
export function isSafeStorageKey(key) {
  if (typeof key !== 'string' || !key) return false;
  if (key.startsWith('/') || key.includes('//')) return false;
  if (key.split('/').some((seg) => seg === '' || seg === '.' || seg === '..')) return false;
  return !/[\s?#]/.test(key);
}

export function cdnUrlFor(doc, base = CDN_BASE) {
  const root = normalizeCdnBase(base);
  if (!root) return null;
  if (!doc || !isSafeStorageKey(doc.storage_key)) return null;
  return `${root}/${doc.storage_key.split('/').map(encodeURIComponent).join('/')}`;
}

// A document can be range-streamed when the object store honours Range and the
// PDF was linearized at ingest. Both R2 and Supabase Storage serve ranges, so
// the deciding factor is linearization: without it pdf.js would issue dozens of
// small ranges chasing a cross-reference table at the end of the file, which is
// slower than one sequential download.
export function canStream(doc) {
  return !!(doc && (doc.linearized || doc.range_supported) && doc.mime === 'application/pdf');
}

// One lookup for "what is this subject called and what icon does it wear",
// shared by the view (headings, cards) and the search index below. Curriculum
// subjects come first — library rows written from MyCourseVille carry the SAME
// subject ids the question bank uses — and the five gen-ed / other-faculty
// courses resolve through library-courses.js with the course number as id.
const SUBJECT_LOOKUP = new Map([
  ...SUBJECTS.map((s) => [s.id, s]),
  ...EXTERNAL_COURSES.map((c) => [c.code, { id: c.code, code: c.code, name: c.name }]),
]);

// Which subjects actually have documents on the shelf, and how many.
// Fetched once per session; scaffold-year subject cards use this to offer
// the REAL shelf instead of a dead รอเติมเนื้อหา card — ปี 3 has zero
// questions but hundreds of real course documents.
let _subjectCounts = null;
export async function librarySubjectCounts() {
  if (_subjectCounts) return _subjectCounts;
  let docs;
  try {
    ({ docs } = await getLibraryCatalog());
  } catch {
    // The fetch failed — campus wifi dropping, Supabase unreachable. This
    // used to answer `new Map()`, which is byte-identical to a catalog with
    // zero documents: every subject card disabled itself and asserted
    // "ยังไม่มีเนื้อหาของวิชานี้ในแอป", with no retry, while LibraryView on the
    // same device painted that subject's whole shelf from its snapshot.
    // Count from the same snapshot LibraryView trusts; with no snapshot,
    // answer null — the callers' own "not known yet" state — never "empty".
    // Not cached, so the next mount reads the device again and retries the
    // network (getLibraryCatalog drops its failed promise).
    const snap = await readCatalogSnapshot();
    return snap ? countBySubject(snap.docs) : null;
  }
  _subjectCounts = countBySubject(docs);
  return _subjectCounts;
}

function countBySubject(docs) {
  const m = new Map();
  for (const d of docs || []) {
    if (!d.subject) continue;
    m.set(d.subject, (m.get(d.subject) || 0) + 1);
  }
  return m;
}

export function subjectMeta(id) {
  return SUBJECT_LOOKUP.get(id) || null;
}

// Search index. Lowercasing every field of every row on every keystroke is
// the recurring perf bug on this codebase (CommandPalette, FacultyView,
// NotesView all had it): the haystack is built and lowered ONCE here, and the
// hot path does a single indexOf per row. Same shape as FacultyView's
// instructorIndex.
export function indexDocs(docs) {
  return (Array.isArray(docs) ? docs : []).map((doc) => ({
    doc,
    _hayLc: searchKey([
      doc.title, doc.description, doc.subject,
      subjectMeta(doc.subject)?.name, subjectMeta(doc.subject)?.name_en,
      subjectMeta(doc.subject)?.code, doc.attribution, doc.lecturer,
      doc.cohort, kindLabel(doc.kind), semesterLabel(doc.semester),
      doc.academic_year, buddhistYear(doc.academic_year),
      ...(Array.isArray(doc.topics) ? doc.topics : []),
      ...(doc.source_files || []).map((file) => file.title),
    ].filter(Boolean).join(' ')),
  }));
}

export function filterIndexed(index, {
  query = '', kind = 'all', subject = 'all',
  year = 'all', semester = 'all', academicYear = 'all',
} = {}) {
  const terms = searchTerms(query);
  const out = [];
  for (const entry of (Array.isArray(index) ? index : [])) {
    const d = entry.doc;
    if (kind !== 'all' && d.kind !== kind) continue;
    if (subject !== 'all' && d.subject !== subject) continue;
    if (year !== 'all' && String(d.year) !== String(year)) continue;
    if (semester !== 'all' && String(d.semester) !== String(semester)) continue;
    if (academicYear !== 'all' && String(d.academic_year) !== String(academicYear)) continue;
    if (!matchesAll(entry._hayLc, terms)) continue;
    out.push(d);
  }
  return out;
}

// Browse-mode shape: ชั้นปี → วิชา → เอกสาร.
//
// Returns subject ids only. Mapping an id to its name, icon and colour needs
// curriculum.js, which is large; keeping that out of here leaves this module
// importable by the unit tests without pulling the whole taxonomy in.
//
// Years ascending to match curriculum order, unclassified last. Within a year,
// subjects sort by semester then id; within a subject, documents sort by
// `sequence` then title — a plain title sort puts "GI X" before "GI II".
export function groupByYearSubject(docs) {
  const byYear = new Map();
  for (const d of (Array.isArray(docs) ? docs : [])) {
    const yKey = d.year == null ? 'other' : d.year;
    if (!byYear.has(yKey)) byYear.set(yKey, new Map());
    const subjects = byYear.get(yKey);
    const sKey = d.subject || 'other';
    if (!subjects.has(sKey)) subjects.set(sKey, []);
    subjects.get(sKey).push(d);
  }

  const years = [...byYear.keys()].sort((a, b) => {
    if (a === 'other') return 1;
    if (b === 'other') return -1;
    return a - b;
  });

  return years.map((yKey) => {
    const subjectMap = byYear.get(yKey);
    const subjects = [...subjectMap.entries()]
      .map(([subject, list]) => ({
        subject,
        docs: list.slice().sort((a, b) => (
          (a.sequence ?? 0) - (b.sequence ?? 0)
          || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0)
        )),
        count: list.length,
        // The semester a subject is taught in, taken from its documents. Used
        // only for ordering, so the first non-null wins.
        semester: list.find((d) => d.semester != null)?.semester ?? null,
      }))
      .sort((a, b) => (
        (a.semester ?? 9) - (b.semester ?? 9)
        || (a.subject < b.subject ? -1 : a.subject > b.subject ? 1 : 0)
      ));
    return {
      year: yKey === 'other' ? null : yKey,
      subjects,
      count: subjects.reduce((n, s) => n + s.count, 0),
    };
  });
}

// ── Catalog access ────────────────────────────────────────────────────────

// Pre-migration state — the table does not exist yet — must look like an empty
// shelf, not like a broken app. Same reasoning as CaseLibrary: a student who
// opens the library before the migration lands should see "ยังไม่มีเอกสาร",
// not a red error they cannot act on.
export function isMissingLibraryTable(err) {
  // Permission errors and a database outage also name the table/schema cache.
  // Only a missing table can legitimately be presented as an empty shelf.
  return err?.code === '42P01' || err?.code === 'PGRST205';
}

// A refusal from the Chula sign-in wall (42501 chula_member_required, or a
// token PostgREST will not take). Forgetting it after every failure made a
// signed-out browser ask again on every render: 744 catalogue and 154
// related-document refusals in one hour from one browser on 15 Nov 2026. It
// is remembered only while signed out, for a minute at most, and any auth
// event or the retry button forgets it (refusal-memory.js).
export function isAccessRefusal(err) {
  for (let e = err, depth = 0; e && depth < 3; e = e.cause, depth++) {
    if (e.code === '42501' || e.code === 'PGRST301' || e.code === 'PGRST302' || e.status === 401) return true;
    if (/chula_member_required/.test(String(e.message || ''))) return true;
  }
  return false;
}

// One catalog, fetched once per session. Before this, three consumers each
// pulled the same 1,496 rows independently — LibraryView refetched on every
// mount (~700 KB and two paged requests), while the AI-search source and the
// subject-count helper kept private caches. One cache means one truth on
// screen, and the invalidation event clears everyone at once.
let _catalogPromise = null;
const _catalogRefusal = createRefusalMemory();
const _relatedRefusal = createRefusalMemory();
const _refusedRelated = new Set();

/** Ask again: the retry button, and every auth event. */
export function forgetLibraryRefusals() {
  if (_catalogRefusal.forget()) _catalogPromise = null;
  _relatedRefusal.forget();
  for (const key of _refusedRelated) _related.delete(key);
  _refusedRelated.clear();
}
// The last rows fetched, with the revision they were fetched at, so a refresh
// whose revision has not moved reuses them instead of downloading them again.
// In memory only: a signed-in catalogue carries restricted rows, and the disk
// snapshot below is public-only on purpose. Dropped whenever the account
// changes; the epoch stops a fetch that started under the previous account
// from storing its rows after that.
let _lastFetch = null; // { revision, result }
let _catalogEpoch = 0;
export function getLibraryCatalog() {
  if (_catalogRefusal.expired()) _catalogPromise = null;
  if (!_catalogPromise) {
    _catalogPromise = Promise.all([
      fetchLibraryDocs().catch((error) => ({ docs: [], configured: false, error })),
      import('../data/vca-materials.js'),
      import('../data/library-open-sources.js'),
    ])
      .then(([result, { VCA_MATERIALS }, { OPEN_SOURCES }]) => {
        const sources = [...vcaLibraryDocs(VCA_MATERIALS), ...openSourceDocs(OPEN_SOURCES)];
        if (result.error) {
          // The connected shelf is still unknown. Preserve that failure for
          // subject-count consumers while allowing the view to show sources.
          const error = new Error('อัปเดตรายการเอกสารไม่สำเร็จ แสดงแหล่งข้อมูลที่มีอยู่ก่อน', { cause: result.error });
          error.partialDocs = sources;
          throw error;
        }
        noteDocHashes(result.docs);
        const combined = { ...result, docs: mergeLibrarySources(withOpenLabels(result.docs, OPEN_SOURCES), sources), configured: result.configured || sources.length > 0 };
        saveCatalogSnapshot(combined);
        return combined;
      })
      .catch((err) => {
        // A failed fetch must not poison the session. A refusal to a
        // signed-out browser is kept for a short while (forgetLibraryRefusals).
        if (!(isAccessRefusal(err) && _catalogRefusal.remember(_librarySignedIn))) _catalogPromise = null;
        throw err;
      });
  }
  return _catalogPromise;
}

// ── Sign-out: the worker's copies of login-only documents ────────────────
// The service worker keeps opened documents in its own cache, keyed only by
// content hash (public/sw.js, libraryDoc), and answers any request for that
// hash from it, whoever asks. Restricted means "any signed-in account", so
// an account switch changes nothing; but once this device is signed out, the
// copies of restricted documents go. Only those: public decks, the offline
// shell, a student's own PDFs and their ink live elsewhere or stay.
// Replace the cache rather than deleting selected keys: a pending download
// still holds the old Cache handle, which deletion detaches from CacheStorage.
const LIB_DOC_CACHE = 'vmx-lib-docs-v1';
const LIB_ACCESS_URL = '/__vmx/library-access.json';
let _librarySignedIn = false;
let _accessWork = Promise.resolve();

// content hash -> true when any catalogue this session listed it as public
const _docHashes = new Map();
function noteDocHashes(docs) {
  _docHashes.clear();
  for (const d of Array.isArray(docs) ? docs : []) {
    if (!d?.sha256_16) continue;
    _docHashes.set(d.sha256_16, _docHashes.get(d.sha256_16) === true || d.status === 'public');
  }
}

async function purgeRestrictedDocBytes() {
  const publicHashes = new Set([..._docHashes].filter(([, isPublic]) => isPublic).map(([hash]) => hash));
  for (const doc of (await readCatalogSnapshot())?.docs || []) {
    if (_docHashes.get(doc.sha256_16) !== false) publicHashes.add(doc.sha256_16);
  }
  _docHashes.clear();
  if (typeof caches === 'undefined') return;
  try {
    if (!(await caches.has(LIB_DOC_CACHE))) return;
    const cache = await caches.open(LIB_DOC_CACHE);
    const retained = [];
    for (const key of await cache.keys()) {
      const hash = new URL(key.url, 'https://same-origin.invalid').pathname.split('/').pop();
      if (!/^[a-f0-9]{16,64}$/i.test(hash) || !publicHashes.has(hash)) continue;
      const response = await cache.match(key);
      if (!response?.ok || response.headers.get('X-VetMock-Library-Access') === 'restricted') continue;
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > 40 * 1024 * 1024) continue;
      const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(n => n.toString(16).padStart(2, '0')).join('');
      if (digest.slice(0, hash.length) !== hash.toLowerCase()) continue;
      const headers = new Headers(response.headers);
      headers.set('X-VetMock-Library-Access', 'public');
      headers.set('X-VetMock-Library-Hash', hash.toLowerCase());
      retained.push([key, new Response(bytes, { status: response.status, headers })]);
      if (retained.length === 6) break;
    }
    await caches.delete(LIB_DOC_CACHE);
    if (retained.length) {
      const replacement = await caches.open(LIB_DOC_CACHE);
      for (const [key, response] of retained) await replacement.put(key, response);
    }
  } catch {
    // An uninspectable legacy cache is not proof of public access.
    await caches.delete(LIB_DOC_CACHE).catch(() => {});
  }
}

function libraryWorkerMessage(data) {
  const worker = typeof navigator !== 'undefined' ? navigator.serviceWorker?.controller : null;
  if (!worker || typeof MessageChannel === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => done(null), 1000);
    function done(value) { clearTimeout(timer); channel.port1.close(); channel.port2.close(); resolve(value); }
    channel.port1.onmessage = event => done(event.data);
    try { worker.postMessage(data, [channel.port2]); } catch { done(null); }
  });
}

export function setLibraryAccess(signedIn, { initial = false } = {}) {
  _librarySignedIn = signedIn === true;
  const allowed = _librarySignedIn;
  _accessWork = _accessWork.catch(() => {}).then(async () => {
    if (typeof caches === 'undefined') return null;
    const cache = await caches.open('vmx-library-catalog-v1');
    const previous = await cache.match(LIB_ACCESS_URL).then(hit => hit?.json()).catch(() => null);
    if (!allowed && previous?.signedIn) {
      const other = await libraryWorkerMessage({ type: 'LIBRARY_ACCESS_REVOKE', epoch: previous.epoch });
      // A guest tab cannot erase another tab's session-only reader. An older
      // worker cannot answer this check; initial guest boot leaves that state
      // alone, while an explicit sign-out still purges it.
      if (other?.active || (initial && other === null && typeof navigator !== 'undefined' && navigator.serviceWorker?.controller)) return previous;
    }
    // A signed-out device purges until one purge has finished (`purged`). The
    // record is written first, so a purge cut short (the tab closed, the phone
    // killed the page) runs again at the next launch; after that a guest who
    // stays a guest pays nothing. Purging on every launch re-read, re-hashed
    // and rewrote the offline shelf twice per boot (vetmock.com, 1 Nov 2026),
    // and the worker stores a restricted deck only for a live session.
    const purged = !allowed && previous?.signedIn === false && previous?.purged === true;
    const state = { signedIn: allowed, epoch: allowed && previous?.signedIn && previous.epoch
      ? previous.epoch : [...crypto.getRandomValues(new Uint8Array(16))].map(n => n.toString(16).padStart(2, '0')).join(''),
    ...(purged ? { purged: true } : {}) };
    await cache.put(LIB_ACCESS_URL, new Response(JSON.stringify(state), { headers: { 'Content-Type': 'application/json' } }));
    // The recently opened row is per device and names the previous student's
    // decks; the next person must not inherit it. Only a signed-in to
    // signed-out change clears it: a guest's own list survives a guest boot.
    // Account deletion signs out too, so it passes through here.
    if (!allowed && previous?.signedIn) {
      try { window.localStorage.removeItem(RECENT_KEY); } catch { /* storage disabled: nothing was kept */ }
    }
    if (!allowed && !purged) {
      await purgeRestrictedDocBytes();
      // Marked only on the record this call wrote: a tab that signed in
      // meanwhile keeps its own.
      const now = await cache.match(LIB_ACCESS_URL).then(hit => hit?.json()).catch(() => null);
      if (now?.signedIn === false && now.epoch === state.epoch) {
        await cache.put(LIB_ACCESS_URL, new Response(JSON.stringify({ ...now, purged: true }), { headers: { 'Content-Type': 'application/json' } }));
      }
    }
    return state;
  });
  return _accessWork;
}

async function libraryAccessForRequest() {
  await _accessWork.catch(() => {});
  if (!_librarySignedIn || typeof caches === 'undefined') return null;
  const cache = await caches.open('vmx-library-catalog-v1');
  const state = await cache.match(LIB_ACCESS_URL).then(hit => hit?.json()).catch(() => null);
  if (!state?.signedIn || !state.epoch) return null;
  await libraryWorkerMessage({ type: 'LIBRARY_ACCESS', epoch: state.epoch });
  return state.epoch;
}

if (typeof window !== 'undefined') {
  if (typeof navigator !== 'undefined') navigator.serviceWorker?.addEventListener('message', async (event) => {
    if (event.data?.type !== 'LIBRARY_ACCESS_CHECK') return;
    if (!_librarySignedIn) { event.ports?.[0]?.postMessage({ epoch: null }); return; }
    await _accessWork.catch(() => {});
    const cache = typeof caches !== 'undefined' ? await caches.open('vmx-library-catalog-v1') : null;
    const state = await cache?.match(LIB_ACCESS_URL).then(hit => hit?.json()).catch(() => null);
    event.ports?.[0]?.postMessage({ epoch: _librarySignedIn && state?.signedIn && state.epoch === event.data.epoch ? state.epoch : null });
  });
  window.addEventListener('vmx-palette-invalidate', () => { _catalogPromise = null; _subjectCounts = null; });
  // A sign-in, a token refresh or any other auth event: a refusal remembered
  // under the old token is asked again.
  window.addEventListener('vmx-auth-state', () => forgetLibraryRefusals());
  window.addEventListener('vmx-library-auth-changed', (event) => {
    setLibraryAccess(event.detail?.signedIn === true).catch(() => {});
    _lastFetch = null;
    _catalogEpoch += 1;
    _catalogPromise = null;
    _subjectCounts = null;
    _related.clear();
    _refusedRelated.clear();
    _catalogRefusal.forget();
    _relatedRefusal.forget();
    _urlIntent.clear();
  });
  // A guest boot needs no auth SDK, but must revoke a session-only reader's
  // earlier cache even when the catalogue has never opened in this document.
  if (!hasStoredAuthToken()) setLibraryAccess(false, { initial: true }).catch(() => {});
}

// ── Instant-paint snapshot ────────────────────────────────────────────────
// The catalog changes rarely and its metadata is public, so the last good
// fetch is kept on the device. A returning visitor paints the whole shelf
// from the snapshot as soon as the view mounts, while the fresh fetch
// revalidates in the background and swaps in silently if anything changed.
//
// It lives in the Cache API, not localStorage. At ~1,500 rows the snapshot is
// 1.3 MB — a third of localStorage's 5 MB — and on one phone it was the
// biggest single key on the day the student's own history could no longer be
// written. Cache storage has a quota of its own with room to spare, so the
// shelf cache can never again crowd out a student's work. The old
// localStorage key is swept at boot by storage-gc.

const SNAPSHOT_CACHE = 'vmx-library-catalog-v1';
const SNAPSHOT_URL = '/__vmx/library-catalog.json';

const openSnapshotCache = async () => {
  if (typeof window === 'undefined' || typeof caches === 'undefined') return null;
  return caches.open(SNAPSHOT_CACHE);
};

export async function saveCatalogSnapshot(result) {
  if (!result?.configured || !Array.isArray(result.docs)) return;
  try {
    const cache = await openSnapshotCache();
    if (!cache) return;
    // A signed-in reader can see restricted rows. Persist only public metadata
    // so the next signed-out reader on this device cannot inherit that shelf.
    const docs = result.docs.filter((doc) => doc?.status === 'public');
    if (!docs.length) {
      await cache.delete(SNAPSHOT_URL);
      return;
    }
    await cache.put(SNAPSHOT_URL, new Response(JSON.stringify({ at: Date.now(), docs }), {
      headers: { 'content-type': 'application/json' },
    }));
  } catch { /* private mode or no room — the shelf just loads from network */ }
}

export async function readCatalogSnapshot() {
  try {
    const cache = await openSnapshotCache();
    const hit = cache ? await cache.match(SNAPSHOT_URL) : null;
    if (!hit) return null;
    const parsed = await hit.json();
    if (!Array.isArray(parsed?.docs) || parsed.docs.length === 0) return null;
    const docs = parsed.docs.filter((doc) => doc?.status === 'public');
    return docs.length ? { docs, at: parsed.at || 0 } : null;
  } catch {
    return null;
  }
}

/** Snapshot-first access: `{ stale, fresh }` where `stale` resolves to the
 *  local copy (or null on a first-ever visit) a tick after mount, and `fresh`
 *  is the shared session promise. Callers render `stale` as soon as it lands
 *  and swap when `fresh` resolves. */
export function getLibraryCatalogFast() {
  return { stale: readCatalogSnapshot(), fresh: getLibraryCatalog() };
}

export async function fetchLibraryDocs() {
  const { hasSupabase, getSupabase } = await import('./supabase.js');
  if (!hasSupabase) return { docs: [], configured: false };

  const sb = await getSupabase();
  const epoch = _catalogEpoch;

  // A refresh in the same session (after vmx-palette-invalidate) first asks
  // whether anything changed. The revision is read BEFORE the rows, so a
  // change that lands during the read makes the next revision differ, never
  // match: the worst case is one extra download, never a stale shelf. A cold
  // load keeps no revision in memory, so the first refresh after it still
  // downloads once, and records the revision it read first. It does ask one
  // for the rows this device kept from an earlier session (every app open):
  // an unchanged shelf then costs one row and a count instead of every page
  // (~216 KB for 2,151 rows on 1 Nov 2026). Like the refresh, this leans on
  // library_docs_touch_updated_at moving updated_at on every edit.
  const previous = _lastFetch;
  let revision = null;
  let stamp = null;
  if (previous) {
    revision = await catalogRevision(sb);
    if (revision && revision === previous.revision && epoch === _catalogEpoch) return previous.result;
  } else if (typeof caches !== 'undefined') {
    const [kept, current] = await Promise.all([readKeptRows(), catalogRevision(sb)]);
    if (kept && current && kept.revision === current && epoch === _catalogEpoch) {
      const result = { docs: kept.docs, configured: true };
      _lastFetch = { revision: current, result };
      return result;
    }
    stamp = current;
  }

  // Paged, because PostgREST silently caps an un-ranged select at 1,000
  // rows and the MyCourseVille mirror is ~3,000. With rows ordered year
  // ascending, the cap would have dropped YEARS 4 AND 5 — the years the
  // people using this app are actually in — the day the full shelf landed,
  // with no error anywhere.
  const PAGE = 1000;
  const fetchPage = (from, withCount = false) => sb
    .from('library_docs')
    .select(CATALOG_COLUMNS, withCount ? { count: 'exact' } : undefined)
    .order('year', { ascending: true, nullsFirst: false })
    .order('semester', { ascending: true, nullsFirst: false })
    .order('subject', { ascending: true, nullsFirst: false })
    .order('sequence', { ascending: true })
    .order('title', { ascending: true })
    // slug is unique, so it breaks any remaining tie — without a total
    // order, rows can repeat or vanish across page boundaries.
    .order('slug', { ascending: true })
    .range(from, from + PAGE - 1);

  const { rows, error } = await fetchCatalogRows(fetchPage, PAGE);
  if (error) {
    if (isMissingLibraryTable(error)) return { docs: [], configured: true };
    throw error;
  }
  // RLS already restricts rows to public (anon) or public+restricted (signed
  // in). Archived rows can only appear through a service-role client, which
  // the browser never has, but filtering here keeps the view honest if that
  // ever changes.
  const result = { docs: rows.filter((d) => d.status !== 'archived'), configured: true };
  if (epoch === _catalogEpoch) {
    _lastFetch = { revision, result };
    keepRows(revision ?? stamp, result.docs);
  }
  return result;
}

// The rows of the last download, stamped with the revision read before it,
// for the next session's question. Kept only when every row this reader sees
// is public, the snapshot's rule, so restricted rows never reach the disk; a
// reader who sees another set reads another revision and downloads. Three
// more guards (review of the first version): the stamp must count exactly the
// rows kept, so a sign-out in another tab between the revision and the rows
// cannot pair one reader's stamp with another's rows; it serves only the tier
// that kept it (signed in or not), whose revisions describe the same set; and
// only rows of the current column list, which outlives a deploy otherwise.
const ROWS_URL = '/__vmx/library-rows.json';

async function readKeptRows() {
  try {
    const hit = await (await openSnapshotCache())?.match(ROWS_URL);
    const kept = hit ? await hit.json() : null;
    return typeof kept?.revision === 'string' && Array.isArray(kept.docs)
      && kept.columns === CATALOG_COLUMNS && kept.signedIn === hasStoredAuthToken()
      && kept.docs.every((d) => d?.status === 'public') ? kept : null;
  } catch {
    return null;
  }
}

async function keepRows(revision, docs) {
  if (!revision || Number(revision.split('|')[0]) !== docs.length || !docs.every((d) => d?.status === 'public')) return;
  try {
    const entry = { revision, columns: CATALOG_COLUMNS, signedIn: hasStoredAuthToken(), docs };
    await (await openSnapshotCache())?.put(ROWS_URL, new Response(JSON.stringify(entry), {
      headers: { 'content-type': 'application/json' },
    }));
  } catch { /* private mode or no room: the next session downloads */ }
}

// Every page of the catalogue. The shelf is ~1,500 rows today, so the first
// TWO pages are fired concurrently: sequential paging made every visitor pay
// page 1's full round-trip before page 2 even started (measured 414 ms +
// 182 ms on prod). Page 0 also carries the exact row count, so a shelf past
// 2,000 rows asks for all its remaining pages at once instead of one
// round-trip at a time. A shelf that grew while it was being read still gets
// its tail, and a row pushed across a page boundary by an insert is kept once.
async function fetchCatalogRows(fetchPage, PAGE) {
  const [p0, p1] = await Promise.all([fetchPage(0, true), fetchPage(PAGE)]);
  if (p0.error) return { error: p0.error };
  const rows = [...(p0.data || [])];
  let last = p0.data || [];
  let from = PAGE;
  if (last.length === PAGE) {
    if (p1.error) return { error: p1.error };
    rows.push(...(p1.data || []));
    last = p1.data || [];
    from = PAGE * 2;
    if (last.length === PAGE && Number.isInteger(p0.count) && p0.count > from) {
      const offsets = [];
      for (; from < p0.count; from += PAGE) offsets.push(from);
      for (const page of await Promise.all(offsets.map((offset) => fetchPage(offset)))) {
        if (page.error) return { error: page.error };
        rows.push(...(page.data || []));
        last = page.data || [];
      }
    }
    for (; last.length === PAGE; from += PAGE) {
      const page = await fetchPage(from);
      if (page.error) return { error: page.error };
      rows.push(...(page.data || []));
      last = page.data || [];
    }
  }
  const seen = new Set();
  return {
    rows: rows.filter((row) => {
      const key = row?.id ?? row?.slug;
      if (key == null) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  };
}

// The cheapest question that tells whether the visible catalogue changed:
// how many rows there are, and the newest updated_at among them (a trigger
// bumps it on every update). RLS applies, so it is this reader's catalogue.
// One row and a count; null when it cannot be read, which means "download".
async function catalogRevision(sb) {
  // A cold load waits for this before its first page, so it may not hang:
  // after 3 s it answers null, which means "download".
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ac ? setTimeout(() => ac.abort(), 3000) : null;
  try {
    let query = sb.from('library_docs')
      .select('updated_at', { count: 'exact' })
      .order('updated_at', { ascending: false, nullsFirst: false })
      .limit(1);
    if (ac && typeof query.abortSignal === 'function') query = query.abortSignal(ac.signal);
    const { data, count, error } = await query;
    if (error || !Number.isInteger(count)) return null;
    return `${count}|${data?.[0]?.updated_at ?? ''}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Why a deck named by the reader's address is not on this device's shelf.
 *  The shelf a guest sees holds public rows only, so a login-only deck looks
 *  absent: the mint endpoint, asked anonymously, answers it with 401. With a
 *  session the row lookup already saw everything this account may read. */
export async function missingDocReason(slug) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'ออฟไลน์อยู่ และยังไม่เคยเปิดไฟล์นี้ในเครื่อง จึงเปิดไม่ได้ตอนนี้';
  }
  if (!hasStoredAuthToken()) {
    try {
      const res = await fetch(`/api/library-file?slug=${encodeURIComponent(slug)}`);
      if (res.status === 401) return 'ไฟล์นี้ต้องเข้าสู่ระบบก่อนจึงจะเปิดได้';
    } catch { /* unreachable: the shelf's own answer stands */ }
  }
  return 'ไม่พบไฟล์นี้ในคลังแล้ว อาจถูกนำออกไป';
}

// One row by slug, for the reader's own address (view-route.js readerUrl).
// The device's shelf snapshot answers first (no network, and offline too),
// then one row from the catalogue rather than all of it, then the merged
// catalogue, which also holds the VCA source cards. null: not on the shelf.
export async function findLibraryDoc(slug) {
  const pick = (docs) => (Array.isArray(docs) ? docs.find((d) => d?.slug === slug) : null) || null;
  const snapped = pick((await readCatalogSnapshot())?.docs);
  if (snapped) return snapped;
  try {
    const { hasSupabase, getSupabase } = await import('./supabase.js');
    if (hasSupabase) {
      const sb = await getSupabase();
      // Bounded: a hung read would hold the reader's spinner with no retry.
      const { data, error } = await sb.from('library_docs').select(CATALOG_COLUMNS).eq('slug', slug)
        .abortSignal(AbortSignal.timeout(8000)).maybeSingle();
      if (!error) {
        if (!data || data.status === 'archived') return null;
        // /api/library-file hands VCA archive objects to the archive worker,
        // which serves byte ranges, so the reader streams them as the shelf's
        // own VCA cards do (vcaFileDoc) instead of downloading 900 MB whole.
        return { ...data, range_supported: String(data.storage_key || '').startsWith('archives/vca/') };
      }
    }
  } catch { /* the merged catalogue below still answers */ }
  try {
    return pick((await getLibraryCatalog()).docs);
  } catch (e) {
    return pick(e?.partialDocs);
  }
}

// Several rows by slug, the database first: a book corrected and shelved again
// must not come back from the device's snapshot with the old hash and size.
// One request for all of them; if it fails, each slug falls back to
// findLibraryDoc (snapshot, then the merged catalogue). null where none.
// Rejects when the database did not answer and nothing else knew any of them,
// so the caller can say the list failed and offer a retry instead of reading
// it as a shelf with none of these books.
export async function findLibraryDocsFresh(slugs) {
  let unanswered = true;
  try {
    const { hasSupabase, getSupabase } = await import('./supabase.js');
    if (!hasSupabase) unanswered = false;
    else {
      const sb = await getSupabase();
      const { data, error } = await sb.from('library_docs').select(CATALOG_COLUMNS).in('slug', slugs)
        .abortSignal(AbortSignal.timeout(8000));
      if (!error && Array.isArray(data)) {
        const by = new Map(data.filter((d) => d.status !== 'archived')
          .map((d) => [d.slug, { ...d, range_supported: String(d.storage_key || '').startsWith('archives/vca/') }]));
        return slugs.map((s) => by.get(s) || null);
      }
    }
  } catch { /* each slug's own lookup below still answers */ }
  const found = await Promise.all(slugs.map((s) => findLibraryDoc(s).catch(() => null)));
  if (unanswered && slugs.length && !found.some(Boolean)) throw new Error('library_lookup_failed');
  return found;
}

// Resolves a catalog row to a fetchable URL.
//
// R2 rows are signed per open by /api/library-file, which checks the session
// before handing anything over. They USED to resolve to a permanent public CDN
// URL, which is right for material anyone may read and wrong for lecture
// slides: this project does not host faculty decks in the open, and a
// permanent URL is public whether or not anyone links to it. A public CDN base
// is still honoured for rows explicitly marked public, so genuinely open
// material keeps its cacheable, edge-served URL.
//
// Supabase rows are signed in the browser against the user's own session,
// which is why that bucket can stay private too.
// Intent prefetch. Measured on production, a cold open ran mint (1.1 s) and
// download (2.7 s) strictly back to back, because the reader only asks for a
// link once it has mounted. The link does not depend on anything the reader
// does, so it can be fetched the moment a finger lands on the button — by the
// time the view mounts the URL is usually already here.
//
// Safe to cache because tokens are minted against fixed hour boundaries: a
// prefetch and the click that follows produce the SAME url, byte for byte.
// A prefetch is held for 60 s, enough to cover intent-then-tap. A link that
// says how long it lives is held until five minutes before its end, so a deck
// closed and opened again waits for no mint, and nobody is ever handed a link
// that is about to expire. Everything is forgotten when the account changes.
const _urlIntent = new Map(); // slug -> { until: number, p: Promise<string>, epoch?: string }
const INTENT_TTL_MS = 60_000;
const LINK_SPARE_MS = 5 * 60_000;

/** A link the server refused is asked for afresh next time. */
export function forgetDocUrl(doc) { if (doc?.slug) _urlIntent.delete(doc.slug); }

export function prefetchDocUrl(doc) {
  if (doc?.storage_provider === 'google-drive' || doc?.storage_provider === 'external') return;
  if (!doc?.slug) return;
  const hit = _urlIntent.get(doc.slug);
  if (hit && Date.now() < hit.until) return;
  // A rejected prefetch must not be remembered as the answer — drop it so the
  // real open retries and reports its own error.
  const p = resolveDocUrl(doc).catch((e) => { _urlIntent.delete(doc.slug); throw e; });
  _urlIntent.set(doc.slug, { until: Date.now() + INTENT_TTL_MS, p });
  // Nothing awaits a prefetch; swallow here so it can never surface as an
  // unhandled rejection in a student's console.
  p.catch(() => {});
}

// The worker's offline copy answers whoever asks for its hash, so the page
// decides who may ask: a restricted document only while this device holds a
// session. Signed out, the reader says it needs a login, exactly as it does
// online, instead of opening the last reader's deck from the cache.
function offlineDocUrl(doc, accessEpoch) {
  if (doc.status !== 'public' && !accessEpoch) {
    throw new Error('ไฟล์นี้ต้องเข้าสู่ระบบก่อนจึงจะเปิดได้');
  }
  if (doc.sha256_16) return `/api/library-blob?offline=1&h=${encodeURIComponent(doc.sha256_16)}${accessEpoch ? `&a=${encodeURIComponent(accessEpoch)}` : ''}`;
  throw new Error('ออฟไลน์อยู่ และยังไม่เคยเปิดไฟล์นี้ในเครื่อง จึงเปิดไม่ได้ตอนนี้');
}

export async function resolveDocUrl(doc) {
  if (!doc) throw new Error('resolveDocUrl: missing doc');
  // Prefetch stores this call's promise during the access check; never reuse it as its own result.
  const intentAtStart = doc.slug ? _urlIntent.get(doc.slug) : null;
  const accessEpoch = doc.status !== 'public' ? await libraryAccessForRequest() : null;
  if (doc.storage_provider === 'google-drive') {
    const url = googleDriveSourceUrl(doc.external_url);
    if (!url) throw new Error('ลิงก์เอกสารต้นฉบับไม่ถูกต้อง');
    return url;
  }
  if (doc.storage_provider === 'external') {
    const url = openSourceUrl(doc.external_url);
    if (!url) throw new Error('ลิงก์ของแหล่งนี้ไม่ถูกต้อง');
    return url;
  }
  const hit = doc.slug ? _urlIntent.get(doc.slug) : null;
  // A link kept from an earlier open leads to the network, so it is no answer
  // offline: there the mint's own failure leads to the copy on this device.
  const online = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (hit && hit === intentAtStart && Date.now() < hit.until && (hit.epoch === undefined || (online && hit.epoch === accessEpoch))) return hit.p;

  if (doc.storage_provider === 'r2') {
    if (doc.status === 'public') {
      const url = cdnUrlFor(doc);
      if (url) return url;
    }
    // Who asks first depends on whether this device holds a session.
    //
    // Loading the Supabase SDK and awaiting getSession() before the request
    // once cost a full second on production, on a shelf that was login-free,
    // for a header most readers did not have. So a device without a stored
    // session tries first and pays for the session only on a 401. Behind the
    // Chula wall every reader is signed in, and that tokenless try only buys a
    // 401 and a second round trip (211 ms median on 9 Nov 2026), so a device
    // with a stored session sends its token on the first mint; trouble reading
    // the session falls back to the tokenless try. A VetMock AI link's open
    // ticket (doc.ticket) goes along, so the Chula gate lets a tokenless try
    // through too.
    const ticket = doc.ticket ? `&vt=${encodeURIComponent(doc.ticket.vt)}&ve=${doc.ticket.ve}` : '';
    const mint = (token) => fetch(`/api/library-file?slug=${encodeURIComponent(doc.slug)}${ticket}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const sessionToken = async () => {
      const { getSupabase } = await import('./supabase.js');
      const sb = await getSupabase();
      const { data: { session } = {} } = await sb.auth.getSession();
      return session?.access_token || null;
    };
    // A session read can stall: an expired token refreshing with no network
    // retries for about 25 s (src/hooks/useAuth.js), and a deck reopened
    // offline must not wait on it. Offline skips it; past 1 s the tokenless
    // try goes ahead, as before.
    const quickSessionToken = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(null);
      let timer;
      return Promise.race([
        sessionToken().catch(() => null),
        new Promise((resolve) => { timer = setTimeout(resolve, 1000, null); }),
      ]).finally(() => clearTimeout(timer));
    };
    let res;
    try {
      const early = hasStoredAuthToken() ? await quickSessionToken() : null;
      res = await mint(early);
      // A token the server refuses (a skewed clock, a deleted account) answers
      // 401 at the gate or 502 from the catalogue; it must not cost a document
      // the tokenless try opens, a public one or a VetMock AI ticket's. The
      // first answer stands unless that try opens, so an outage still reads as one.
      if (early && (res.status === 401 || res.status === 502)) {
        const anon = await mint(null);
        if (anon.ok) res = anon;
      } else if (res.status === 401 && !early) {
        // Restricted material. NOW the session is worth waiting for.
        const token = await sessionToken();
        if (token) res = await mint(token);
      }
    } catch (netErr) {
      // Offline (or the mint endpoint is unreachable). The service worker
      // keeps recently opened documents in a content-addressed cache keyed
      // by the `h` param — hand it a URL it can answer from that cache. If
      // the document was never opened on this device, the request falls
      // through to the network and fails honestly.
      return offlineDocUrl(doc, accessEpoch);
    }
    if (res.status === 401) throw new Error('ไฟล์นี้ต้องเข้าสู่ระบบก่อนจึงจะเปิดได้');
    if (!res.ok) {
      // The catch above only fires when fetch REJECTS. Our own service worker
      // answers an offline /api/* request with a synthetic 503 body
      // {"error":"Offline"} instead, so offline never reached the catch — the
      // reader announced "the library server is down, try again" and offered a
      // retry that cannot succeed, while the bytes sat in the cache the whole
      // time. Route it to the same cached path here.
      const offlineBody = await res.clone().json().catch(() => ({}));
      const swSaysOffline = res.status === 503 && offlineBody.error === 'Offline';
      const browserSaysOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      if (swSaysOffline || browserSaysOffline) return offlineDocUrl(doc, accessEpoch);
      // The endpoint answers with machine codes (not_found, storage_not_configured,
      // catalog_unavailable). Printing those, or a bare HTTP number, told the
      // reader nothing they could act on.
      const body = await res.json().catch(() => ({}));
      const code = body.error || '';
      throw new Error(
        code === 'not_found' ? 'ไม่พบไฟล์นี้ในคลังแล้ว อาจถูกนำออกไป'
          : code === 'storage_not_configured' ? 'คลังเอกสารยังไม่พร้อมใช้งาน ลองใหม่ภายหลัง'
            : res.status >= 500 ? 'เซิร์ฟเวอร์คลังเอกสารขัดข้องชั่วคราว ลองใหม่อีกครั้ง'
              : 'เปิดไฟล์ไม่สำเร็จ ลองใหม่อีกครั้ง',
      );
    }
    const { url, expiresIn } = await res.json();
    if (!url) throw new Error('ขอลิงก์ไฟล์ไม่สำเร็จ');
    const keep = (link) => {
      const ms = Number(expiresIn) * 1000 - LINK_SPARE_MS;
      if (doc.slug && !doc.ticket && ms > INTENT_TTL_MS) _urlIntent.set(doc.slug, { until: Date.now() + ms, epoch: accessEpoch, p: Promise.resolve(link) });
      return link;
    };
    // `h` is not part of the signed token — it is the content hash the
    // service worker uses as a stable cache key across mint windows, which
    // is what makes "open the same deck again next week, offline on the
    // train" work.
    if (url.startsWith('/api/library-blob?') && doc.sha256_16) {
      return keep(`${url}&h=${encodeURIComponent(doc.sha256_16)}${accessEpoch ? `&a=${encodeURIComponent(accessEpoch)}` : ''}`);
    }
    return keep(url);
  }

  if (!isSafeStorageKey(doc.storage_key)) {
    throw new Error('เส้นทางไฟล์ไม่ถูกต้อง');
  }
  const { getSupabase } = await import('./supabase.js');
  const sb = await getSupabase();
  const { data, error } = await sb.storage
    .from(doc.storage_bucket || LIBRARY_BUCKET_DEFAULT)
    .createSignedUrl(doc.storage_key, SIGNED_URL_TTL_SEC);
  if (error) throw new Error(`ขอลิงก์ไฟล์ไม่สำเร็จ: ${error.message}`);
  return data.signedUrl;
}

// ── Search inside documents ───────────────────────────────────────────────
// public.library_search matches every term against the PDFs' own page text
// (library_doc_pages, filled by scripts/library-pages.py). RLS on the pages
// follows their document, so a guest never gets a restricted deck's page.
// A failed search (offline, a timeout, the function refusing) answers null,
// so the shelf can say the in-document search did not run instead of "no
// document matches"; the title search still stands alone, as it always did.
export const TEXT_SEARCH_MIN = 3;

export async function searchLibraryText(query) {
  const q = String(query || '').trim();
  if (q.replace(/\s+/g, '').length < TEXT_SEARCH_MIN) return [];
  try {
    const { hasSupabase, getSupabase } = await import('./supabase.js');
    if (!hasSupabase) return [];
    const sb = await getSupabase();
    const { data, error } = await sb.rpc('library_search', { q, max_docs: 30 });
    if (error || !Array.isArray(data)) return null;
    return data;
  } catch {
    return null;
  }
}

// ── Documents linked to a topic, page by page ─────────────────────────────
// public.library_related reads library_doc_links (scripts/library-links.mjs):
// each row is a page whose own text names the topic, with those words as
// evidence. Keyed '<subject>/<topic>', the ids VetWiki shares. Any failure
// answers an empty Map: the page simply shows no related documents.
const _related = new Map();

export function fetchRelatedDocs(targets) {
  const list = [...new Set((targets || []).filter(Boolean))].sort().slice(0, 200);
  if (!list.length) return Promise.resolve(new Map());
  const key = list.join('|');
  if (_relatedRefusal.expired()) { for (const k of _refusedRelated) _related.delete(k); _refusedRelated.clear(); }
  if (!_related.has(key)) {
    _related.set(key, (async () => {
      const { hasSupabase, getSupabase } = await import('./supabase.js');
      if (!hasSupabase) return new Map();
      const sb = await getSupabase();
      const { data, error } = await sb.rpc('library_related', { targets: list, per_target: 6 });
      if (error || !Array.isArray(data)) throw error || new Error('library_related');
      const out = new Map();
      for (const row of data) {
        if (!out.has(row.target_id)) out.set(row.target_id, []);
        out.get(row.target_id).push(row);
      }
      return out;
    })().catch((error) => {
      // Related files are an extra under a document: an empty list is right to
      // show, but only a refusal is kept; anything else is asked again.
      if (isAccessRefusal(error) && _relatedRefusal.remember(_librarySignedIn)) _refusedRelated.add(key);
      else _related.delete(key);
      return new Map();
    }));
  }
  return _related.get(key);
}

/** Text-search rows joined to the documents the shelf shows (`allowed`, what
 *  its filters keep). A VCA card groups several files under the slug of one;
 *  a match inside another of its PDF copies used to be dropped, though the
 *  reader opens any copy (vcaFileDoc). */
export function contentHitRows(rows, allowed) {
  const bySlug = new Map();
  for (const d of allowed || []) {
    bySlug.set(d.slug, d);
    for (const file of d.source_files || []) {
      for (const copy of file.backups || []) {
        if (copy.mime === 'application/pdf' && !bySlug.has(copy.slug)) bySlug.set(copy.slug, vcaFileDoc(file, copy));
      }
    }
  }
  return (Array.isArray(rows) ? rows : []).filter((r) => bySlug.has(r.slug)).map((r) => ({ ...r, doc: bySlug.get(r.slug) }));
}

// Evidence is cut from the page at a fixed offset, so it usually starts and
// ends inside a word ("l pathogens"). Drop a partial first and last word
// (up to 20 characters each), but never the term itself.
export function tidyEvidence(text, term = '') {
  const t = String(term).toLowerCase();
  const keeps = (s) => !t || s.toLowerCase().includes(t);
  // Slide bullets, including the ones a Wingdings or Symbol font turns into
  // stray glyphs when the text is extracted ("§", "¡", "❖", private-use).
  // Standalone only, and a "§" or "¶" followed by a number is a citation
  // ("§ 4.2"), so it stays.
  const raw = String(text || '')
    .replace(/[\uE000-\uF8FF\uFFFD]/g, ' • ')
    .replace(/(^|\s)(?:[§¶](?!\s*\d)|[¤¢¡´¨»«◼■□❑❖➢►▶✓✔➤])(?=\s|$)/g, '$1•')
    .trim();
  // A side that begins or ends on a bullet already sits on a word boundary.
  const BULLET = /[•·●▪◦‣∙]/;
  const cleanHead = BULLET.test(raw[0] || '');
  const cleanTail = BULLET.test(raw[raw.length - 1] || '');
  // A slide's bullet markers ("•", "·", "▪") read as separators the app does
  // not use; on screen they become commas. The stored evidence keeps them.
  let s = raw
    .replace(/\s*[•·●▪◦‣∙]\s*/g, ', ')
    .replace(/(,\s*){2,}/g, ', ')
    .replace(/^[,\s]+/, '')
    .trimEnd();
  // A first word that starts lower-case, with a digit, or with a Thai vowel or
  // tone mark that cannot begin a word ("ึง") was cut mid-word; one that starts
  // with a capital or a Thai consonant is taken as whole.
  const head = s.search(/\s/);
  // A list number ("1.", "2)") is whole too.
  if (!cleanHead && head > 0 && head <= 20 && /^[a-z0-9\u0E30-\u0E3A\u0E45\u0E47-\u0E4E]/.test(s)
    && !/[.):]$/.test(s.slice(0, head)) && keeps(s.slice(head + 1))) s = s.slice(head + 1).trimStart();
  // Only a Latin last word can be told apart as cut: one in lower case or a
  // one- or two-letter capital stub ("Un") goes; a capitalised word ("PCR"),
  // a word ending on punctuation ("Ph.D.") and Thai text stay.
  const tail = s.length - 1 - s.lastIndexOf(' ');
  const last = s.slice(s.length - tail);
  if (!cleanTail && tail > 0 && tail <= 20 && !/[.,;:!?)\]]$/.test(s) && (/^[a-z0-9]/.test(last) || /^[A-Z][a-z]?$/.test(last)) && keeps(s.slice(0, s.length - tail))) s = s.slice(0, s.length - tail).trimEnd();
  return s.replace(/[,\s]+$/, '');
}

// Splits a snippet around the query's terms so the view can mark them.
// Case-insensitive; returns [{ text, hit }] covering the whole snippet.
export function markTerms(snippet, query) {
  const text = String(snippet || '');
  const terms = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [{ text, hit: false }];
  const lc = text.toLowerCase();
  const out = [];
  let i = 0;
  while (i < text.length) {
    let at = -1; let len = 0;
    for (const t of terms) {
      const j = lc.indexOf(t, i);
      if (j !== -1 && (at === -1 || j < at || (j === at && t.length > len))) { at = j; len = t.length; }
    }
    if (at === -1) { out.push({ text: text.slice(i), hit: false }); break; }
    if (at > i) out.push({ text: text.slice(i, at), hit: false });
    out.push({ text: text.slice(at, at + len), hit: true });
    i = at + len;
  }
  return out;
}

// ── How a document opens ──────────────────────────────────────────────────
// 121 shelf rows are not PDFs (Word, PowerPoint, Excel, images, videos, one
// zip). Sending those into the PDF reader used to fail after the download;
// each family now gets the action a browser can actually perform.

const TYPE_LABELS = [
  [/^application\/pdf$/, 'PDF'],
  [/wordprocessingml|msword/, 'Word'],
  [/presentationml|ms-powerpoint/, 'PowerPoint'],
  [/spreadsheetml|ms-excel/, 'Excel'],
  [/^image\//, 'รูปภาพ'],
  [/^video\//, 'วิดีโอ'],
  [/^audio\//, 'เสียง'],
  [/zip/, 'ZIP'],
];

export function docTypeLabel(mime) {
  const m = String(mime || '');
  for (const [re, label] of TYPE_LABELS) if (re.test(m)) return label;
  return 'ไฟล์';
}

/** What the primary button on a card should DO for this mime type.
 *  'read'     → the in-app annotating PDF reader
 *  'tab'      → a new tab the browser renders natively (images, video, audio)
 *  'download' → the browser will save it (Office files, zip, unknown) */
export function docOpenMode(doc) {
  if (doc?.storage_provider === 'google-drive') return { action: 'tab', label: 'เปิดใน Google Drive' };
  if (doc?.storage_provider === 'external') return { action: 'tab', label: 'เปิดที่เว็บต้นทาง' };
  const m = String(doc?.mime || '');
  if (m === 'application/pdf') return { action: 'read', label: 'เปิดอ่าน' };
  if (/^image\//.test(m)) return { action: 'tab', label: 'เปิดดูรูป' };
  if (/^video\//.test(m)) return { action: 'tab', label: 'เปิดวิดีโอ' };
  if (/^audio\//.test(m)) return { action: 'tab', label: 'เปิดฟังเสียง' };
  return { action: 'download', label: 'ดาวน์โหลดไฟล์' };
}

/** Opens a document's file in a new tab, where the browser renders or saves
 *  it. The tab is opened inside the tap, before the link is minted: popup
 *  blockers trust window.open only during the tap. When the browser gives no
 *  tab (an in-app browser, a blocker) the file opens here instead; asking for
 *  a tab again after the mint, as this used to, is refused without a word. */
export async function openDocInTab(resolve) {
  const win = window.open('', '_blank');
  if (win) { try { win.opener = null; } catch { /* hardened browsers */ } }
  try {
    const url = await resolve();
    if (win) win.location.replace(url);
    else leaveFor(url);
  } catch (e) {
    if (win) { try { win.close(); } catch { /* already gone */ } }
    throw e;
  }
}

/** openDocInTab for a tap that has no shelf under it (the search palette).
 *  When the link cannot be had (blocked tab and a failed lookup together sent
 *  the student to the shelf without a word), `ask(title)` offers a retry,
 *  which runs inside that dialog's own tap so a tab may open; declining goes
 *  to the shelf with the document searched, its card there to tap
 *  (`toShelf(title)`). The student ends with the document or a card for it.
 *  @returns {Promise<'opened'|'shelf'>} */
export async function openDocOrOffer(resolve, { title = '', ask, toShelf, open = openDocInTab }) {
  for (;;) {
    try {
      await open(resolve);
      return 'opened';
    } catch {
      if (!(await ask(title))) {
        toShelf(title);
        return 'shelf';
      }
    }
  }
}

/** Saves a document's file: the library's own blob route names it as an
 *  attachment (?dl=1&name=, the way LecturerSets saves a deck). Any other
 *  link opens here, where the browser's own viewer saves it. */
export async function downloadDocFile(resolve, name) {
  const url = new URL(await resolve(), window.location.href);
  if (url.origin !== window.location.origin || url.pathname !== '/api/library-blob') {
    leaveFor(url.href);
    return;
  }
  // Offline the worker answers from its cache, or with a 503 that saving
  // would have written to disk as the "file".
  let href;
  if (url.searchParams.get('offline') === '1') {
    const res = await fetch(url.href);
    if (!res.ok) throw new Error('ออฟไลน์อยู่ และยังไม่เคยเปิดไฟล์นี้ในเครื่องนี้ จึงดาวน์โหลดไม่ได้ตอนนี้');
    href = URL.createObjectURL(await res.blob());
    setTimeout(() => URL.revokeObjectURL(href), 60_000);
  } else {
    url.searchParams.set('dl', '1');
    url.searchParams.set('name', name);
    href = url.href;
  }
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** The payload the PDF reader receives. `resolve` defers the mint to the
 *  reader's own loading phase, so tapping a card navigates instantly instead
 *  of freezing the button for the mint round-trip. */
export function readerPayload(doc, { page = null, returnTarget = null, ticket = null } = {}) {
  return {
    page,
    returnTarget,
    resolve: () => resolveDocUrl(ticket ? { ...doc, ticket } : doc),
    forget: () => forgetDocUrl(doc),
    fileName: `${doc.title}.pdf`,
    mime: doc.mime,
    sha256: doc.sha256_16,
    slug: doc.slug,
    linearized: doc.linearized,
    rangeSupported: doc.range_supported,
    size: Number(doc.byte_size) || 0,
    title: doc.title,
    subject: doc.subject,
  };
}

// ── Recently opened ───────────────────────────────────────────────────────
// A small per-device list so the shelf's first row is "continue where you
// left off" instead of starting the hunt over. Metadata only — the bytes
// live in the service worker's cache, the strokes in pdf-annotations.

const RECENT_KEY = 'vmx-library-recent-v1';
const RECENT_MAX = 8;

export function recordRecentDoc(doc) {
  if (typeof window === 'undefined' || !doc?.slug) return;
  try {
    const list = listRecentDocs().filter((r) => r.slug !== doc.slug);
    list.unshift({
      slug: doc.slug,
      title: doc.title,
      subject: doc.subject || null,
      mime: doc.mime || null,
      sha256_16: doc.sha256_16 || null,
      at: Date.now(),
    });
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
  } catch { /* storage full or disabled — recents are a nicety */ }
}

export function listRecentDocs() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((r) => r && r.slug && r.title) : [];
  } catch {
    return [];
  }
}

// What a card prints for a document. Library titles are often the file name a
// senior uploaded to Drive ("VCA2026_anatomy", "สำเนาของ …", "… (1)"); the
// stored title stays as it is for search and provenance, and the card reads
// it as words. A trailing "(1)" is Drive's copy suffix; "(2)" and up are kept,
// since a part number cannot be told apart from it.
export function displayDocTitle(title) {
  let t = String(title ?? '').trim();
  let compressed = false;
  t = t.replace(/^\(Minimize\)\s*/i, () => { compressed = true; return ''; });
  t = t.replace(/^สำเนาของ\s+/, '')
    .replace(/(?:\.|\s)pdf$/i, '')
    .replace(/\s+\(1\)$/, '')
    .replace(/\s+_\s+/g, ', ')
    .replace(/_+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return compressed ? `${t} (ไฟล์ย่อ)` : t;
}
