// ============================================================
// PdfAnnotateView — PDF import + annotate
// ============================================================
//
// Three states:
//   empty   — drag-drop zone + file input + recent-PDFs list
//   loading — spinner while pdfjs parses the upload + renders p.1
//   viewing — a column of pages, each a picture with its ink over it, and the list of pages
//
// Strokes save per-page into IndexedDB (debounced 500 ms, flushed on the way
// out) keyed by SHA-256(file bytes) — see lib/pdf-annotations.js. PDF bytes
// are NEVER stored; an uploaded file must be re-picked to resume, while a
// library document reopens from the shelf.
//
// What a hand does is split by the element it lands on:
//   lib/reader/stage.js         moves and sizes the column as one layer
//   lib/reader/hand.js          tells one finger from two, a pen, a wheel, a resting palm
//   lib/reader/raster-queue.js  draws the pages, nearest first, and stands still while a hand moves
//   components/PdfPage.jsx      one page: its picture and its ink
//   lib/ink/engine.js, lib/ink/live-pen.js   a stroke, from the pointer to the page
//
// Input is Pointer Events throughout, which is what makes one code path work
// for finger, mouse, Apple Pencil, S Pen and Surface Pen: pressure comes from
// `e.pressure`, every sample between frames from `getCoalescedEvents()`, palm
// rejection from `pointerType`, and the eraser barrel from the button bits.
// A document opens to be read: one finger scrolls it, by the browser's own
// momentum. With a tool picked, one finger writes and two move the page.
// ============================================================

import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import { flushSync } from 'react-dom';
import { bootPdfjs, loadPdfjs } from '../lib/load-pdfjs.js';
import BackBar from '../components/BackBar.jsx';
import MotionLoader from '../components/MotionLoader.jsx';
import { MotionEnter } from '../components/MotionFeedback.jsx';
import { thaiError } from '../lib/errors.js';
import { displayDocTitle, docOpenMode, downloadDocFile, findLibraryDoc, missingDocReason, openDocInTab, readerPayload, resolveDocUrl } from '../lib/library.js';
import { APP_NAMES, externalUrl, inAppBrowser } from '../lib/inapp.js';
import { readerUrl } from '../lib/view-route.js';
import { confirmDialog, alertDialog } from '../lib/dialog.js';
import PdfThumbnailSidebar from '../components/PdfThumbnailSidebar.jsx';
import OpeningPage from '../components/OpeningPage.jsx';
import NavIcon, { Way } from '../components/NavIcon.jsx';
import PdfPage from '../components/PdfPage.jsx';
import { drawStroke, redrawInk, inkScaleOf, markInk, paintLiveHighlighter, releaseHighlighterCopy, swipeIsLaid, inkDpr } from '../lib/ink.js';
import { createLivePen } from '../lib/ink/live-pen.js';
import { createInkEngine, coalescedSamples, pushRedo, strokesUnder } from '../lib/ink/engine.js';
import { createStage, ZOOM_MAX } from '../lib/reader/stage.js';
import { bindHand } from '../lib/reader/hand.js';
import { createRasterQueue } from '../lib/reader/raster-queue.js';
import { motionIsReduced } from '../lib/motion-preferences.js';
import {
  hashFile,
  loadAnnotations as loadOwnedAnnotations,
  saveAnnotations as saveOwnedAnnotations,
  listRecentPdfs as listOwnedPdfs,
  deleteAnnotations as deleteOwnedAnnotations,
  loadLegacyAnnotations,
  claimLegacyAnnotations,
  storageHealth,
  newStrokeId,
  peekAnnotations as peekOwnedAnnotations,
  mergeRecords,
} from '../lib/pdf-annotations.js';
import * as annotationSync from '../lib/annotation-sync.js';
import { searchPages, pageTextFromItems } from '../lib/thai-search.js';
import { fitShape } from '../lib/shape-fit.js';
import { exportAnnotatedPdf, exportFileName, downloadBlob, readSourceBytes } from '../lib/pdf-export.js';
import { useFullscreen } from '../hooks/useFullscreen.js';
import LassoLayer from '../components/LassoLayer.jsx';
import TapeLayer from '../components/TapeLayer.jsx';
import { TAPE_COLORS, isTape, makeTape } from '../lib/tape.js';
import TextNoteEditor from '../components/TextNoteEditor.jsx';
import { makeTextNote, textNoteAt } from '../lib/textnote.js';
import '../styles-pdf-ink.css';
import NotebookShelf, { NOT_SAVED } from '../components/NotebookShelf.jsx';
import { reportFailure } from '../lib/report-failure.js';
import { buildNotebookPdf, notebookKey, updateNotebook, NOTEBOOK_MAX_PAGES } from '../lib/notebook.js';
import { selectStrokes, boundsOf, transformStroke } from '../lib/lasso.js';
import { RangedPdfSource, RANGE_CHUNK } from '../lib/pdf-range-source.js';

const PEN_COLORS = [
  { id: 'red',  rgb: '#c0392b', name: 'แดง' },
  { id: 'blue', rgb: '#2980b9', name: 'น้ำเงิน' },
  { id: 'gold', rgb: '#b88940', name: 'ทอง' },
];
// Highlighter is not a colour of pen, it is a different instrument: wide,
// translucent, flat, and it must sit UNDER nothing — a student marking a
// lecture slide expects the text to stay readable through it.
const HL_COLORS = [
  { id: 'yellow', rgb: '#f7d94c', name: 'เหลือง' },
  { id: 'green',  rgb: '#8fd694', name: 'เขียว' },
  { id: 'pink',   rgb: '#f5a3c7', name: 'ชมพู' },
];
// Where the buttons and the keyboard stop. Fingers and a trackpad go anywhere between the first and the last.
const ZOOM_STEPS = [1, 1.25, 1.5, 2, 2.5, 3, 4, ZOOM_MAX];
/** The dark edge beside a page, at 100%. */
const EDGE = 8;
/** On a phone the list of pages lies over the page (styles-pdf-ink.css). */
const pagesAreADrawer = () => Boolean(globalThis.matchMedia?.('(max-width: 640px), (max-height: 500px)').matches);
const WRITE_HINT_KEY = 'vmx-pdf-two-finger-hint';

const SIZE_WARN_MB = 30;
const SIZE_HARD_MB = 60;
const AUTOSAVE_MS = 500;
/** How long a document that is ready waits for the account's copy of its strokes. */
const ACCOUNT_WAIT_MS = 300;
const LATE = Symbol('late');
const FIRST_PAGE_MS = 20_000;

export default function PdfAnnotateView({ goHome, initialDoc = null, onExit = null, onOpenLibrary = null, ownerId = null, exitLabel = 'กลับคลังเอกสาร' }) {
  // These closures retain the owner across async saves and unmount cleanup.
  // App keys the reader by account, so another account never inherits its ink.
  const { loadAnnotations, saveAnnotations, listRecentPdfs, deleteAnnotations, peekAnnotations,
    pullAndMerge, schedulePush, pushNow, flushPushes, onSyncState, syncState, subscribeLive } = useMemo(() => ({
    loadAnnotations: hash => loadOwnedAnnotations(hash, ownerId),
    saveAnnotations: (hash, data) => saveOwnedAnnotations(hash, data, ownerId),
    listRecentPdfs: () => listOwnedPdfs(ownerId),
    deleteAnnotations: hash => deleteOwnedAnnotations(hash, ownerId),
    peekAnnotations: hash => peekOwnedAnnotations(hash, ownerId),
    pullAndMerge: (hash, local) => annotationSync.pullAndMerge(hash, local, ownerId),
    schedulePush: (hash, rec) => annotationSync.schedulePush(hash, rec, ownerId),
    pushNow: (hash, rec) => annotationSync.pushNow(hash, rec, ownerId),
    flushPushes: () => annotationSync.flushPushes(ownerId),
    onSyncState: fn => annotationSync.onSyncState(fn, ownerId),
    syncState: () => annotationSync.syncState(ownerId),
    subscribeLive: (hash, fn) => annotationSync.subscribeLive(hash, fn, ownerId),
  }), [ownerId]);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [legacyAvailable, setLegacyAvailable] = useState(false);
  const [fileHash, setFileHash] = useState(null);
  const [fileName, setFileName] = useState('');
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [strokesByPage, setStrokesByPage] = useState({}); // { [pageNum]: Stroke[] }
  // 'read' is the hand: nothing is drawn, a finger or the mouse moves the page.
  const [tool, setTool] = useState('read'); // 'read' | 'pen' | 'highlighter' | 'eraser' | 'lasso' | 'text' | 'tape'
  const [color, setColor] = useState('red');
  const [hlColor, setHlColor] = useState('yellow');
  // A colour the palette does not carry, chosen with the system picker. Kept
  // per instrument and remembered across sessions — a student who mixes
  // "their" purple wants it back tomorrow.
  const [customPen, setCustomPen] = useState(() => {
    try { return localStorage.getItem('vmx-pdf-custom-pen') || null; } catch { return null; }
  });
  const [customHl, setCustomHl] = useState(() => {
    try { return localStorage.getItem('vmx-pdf-custom-hl') || null; } catch { return null; }
  });
  // 'pixel' rubs ink out where the eraser passes; 'stroke' removes the whole
  // stroke it touches. Pixel stays the default because it is what the eraser
  // has always done here.
  const [eraserMode, setEraserMode] = useState('pixel');
  const [size, setSize] = useState(3);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [openingAt, setOpeningAt] = useState(null);   // the page the document will open at, known before its file is here
  const [downloadProgress, setDownloadProgress] = useState(null);
  const [error, setError] = useState(null);
  // A shelf deck named only by the reader's address, once its row is found:
  // the opening panel's title and its open-original and download buttons.
  const [openedDoc, setOpenedDoc] = useState(null);
  const [toast, setToast] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [recent, setRecent] = useState([]);
  // On a phone the list of pages lies over the page, so it opens when it is asked for (the page counter).
  const [sidebarOpen, setSidebarOpen] = useState(() => !pagesAreADrawer());
  // Fit-to-width is the wrong size for writing. At 100% a lecture slide's
  // body text is ~11 px tall on a laptop and handwriting on top of it is
  // illegible; every serious annotation app zooms, so this one does too.
  const [zoom, setZoom] = useState(1);
  // Redo. Undo without it makes people afraid to undo.
  const [redoStack, setRedoStack] = useState([]);
  // Apple Pencil users rest a hand on the glass. Pointer Events name the
  // input, so a pen-only mode is a one-line test rather than heuristics.
  const [penOnly, setPenOnly] = useState(false);
  const [sawPen, setSawPen] = useState(false);
  // Removals are recorded, not merely absent — see lib/pdf-annotations.js.
  // Without tombstones a merge would resurrect every stroke the student has
  // ever rubbed out, on their other device.
  const [deleted, setDeleted] = useState([]);
  // The hovering-stylus ring is driven straight through the DOM. It updates
  // on every pointermove of a hovering Pencil — as state, each of those was a
  // re-render of the whole view and its 51 pages.
  const hoverRingRef = useRef(null);
  // Finding the slide about a thing is the single most common reason to open
  // a lecture deck, and until now the only way was flipping pages by hand.
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState(null); // null = not searched, [] = nothing found
  const [hitIdx, setHitIdx] = useState(0);
  const [searching, setSearching] = useState(false);
  // Handwriting is not recognised — no OCR here, and none pretended. What IS
  // exact is WHERE the writing is: the strokes are vectors with page numbers,
  // so "the slide about rabies that I annotated" is answerable with certainty
  // while "what did I write" is not.
  const [onlyMine, setOnlyMine] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sync, setSync] = useState(() => syncState());

  const fileInputRef = useRef(null);
  const wrapperRef = useRef(null);
  // The pen loop's state lives in the engine; the reader keeps one engine
  // for its lifetime and reads the stroke in progress through drawingRef.
  const inkEngineRef = useRef(null);
  if (!inkEngineRef.current) inkEngineRef.current = createInkEngine();
  const inkEngine = inkEngineRef.current;
  const drawingRef = inkEngine.drawingRef;
  // Lasso: the loop being drawn, what it took ({ page, ids, box }), and the
  // move or resize being dragged (previewed, not yet committed).
  const [lassoLoop, setLassoLoop] = useState(null);
  const [selection, setSelection] = useState(null);
  const [lassoPreview, setLassoPreview] = useState(null);
  // Tape: the strip being laid ({ page, start, end }) and the tapes peeled in
  // this sitting. Peeled is never saved: a deck opens with answers covered.
  const [tapeDraft, setTapeDraft] = useState(null);
  const [peeled, setPeeled] = useState(() => new Set());
  const [tapeColor, setTapeColor] = useState(TAPE_COLORS[0].rgb);
  // Text note being typed: { page, note, replaceId } (replaceId when editing one).
  const [textEdit, setTextEdit] = useState(null);
  useEffect(() => { setPeeled(new Set()); setTapeDraft(null); setTextEdit(null); }, [fileHash]);
  const lassoFrameRef = useRef(0);
  // Lasso actions, newest last. Each remembers the stroke on top of its page
  // right after it ran (tailId): while that is still the top stroke, nothing
  // was drawn there since, so undo takes the action back before any stroke.
  const lassoOpsRef = useRef([]);
  // The settled ink under a highlighter swipe, copied once so each movement
  // does not repaint it stroke by stroke (lib/ink.js paintLiveHighlighter).
  // Let go of wherever a stroke ends.
  const hlCopyRef = useRef({});
  useEffect(() => {
    try {
      if (customPen) localStorage.setItem('vmx-pdf-custom-pen', customPen);
      if (customHl) localStorage.setItem('vmx-pdf-custom-hl', customHl);
    } catch { /* remembering a colour is a nicety, never a requirement */ }
  }, [customPen, customHl]);

  const saveTimerRef = useRef(null);
  // Draw-and-hold shape snap: armed on the last movement of a stroke, fires
  // if the pen then stays put.
  const holdTimerRef = useRef(null);
  // A live-sync ping that arrived while the pen was down; honoured on lift.
  const pendingPullRef = useRef(false);
  const currentStrokesRef = useRef([]); // live mirror for autosave
  // The small picture each page leaves behind (components/PdfPage.jsx), by page number.
  const smallRef = useRef(new Map());
  // Pages wait in one line to be drawn, and the column is moved and sized by
  // hand as one layer. Both live as long as the reader.
  const stageElRef = useRef(null);
  const zoomRef = useRef(1);
  zoomRef.current = zoom;
  const motionRef = useRef(null);
  if (!motionRef.current) {
    const queue = createRasterQueue();
    motionRef.current = {
      queue,
      pen: createLivePen(),
      stage: createStage({
        frame: () => wrapperRef.current,
        stage: () => stageElRef.current,
        zoom: () => zoomRef.current,
        setZoom: (z) => flushSync(() => setZoom(z)),
        busy: (on) => queue.hold(on, 'hand'),
        still: motionIsReduced,
      }),
    };
  }
  const { queue, stage, pen } = motionRef.current;
  // The page a stroke is being drawn ON, which is NOT necessarily the page
  // the toolbar calls current: `currentPage` follows the reader's eye down
  // the column, and a slow stroke near a page boundary would otherwise be
  // filed under whichever page happened to scroll into view while the pen was
  // still down.
  const drawPageRef = useRef(1);
  const [sawDoubleTap, setSawDoubleTap] = useState(false);
  // What to come back to when the eraser is toggled off, or a pen touches a page that is only being read.
  const lastPenToolRef = useRef('pen');
  // The hand was picked by someone who has a pen: the pen moves the page too, until a tool is picked.
  const [handForPen, setHandForPen] = useState(false);
  const rootRef = useRef(null);
  const fullscreen = useFullscreen(rootRef);
  // The flush lives inside an effect (it needs the listeners' lifetime) but
  // the exit path needs to call it too.
  const flushRef = useRef(null);
  // How to read the original bytes again at export time. Deliberately a way
  // BACK to the file rather than a copy of it: pdf.js takes ownership of the
  // ArrayBuffer it is handed, and keeping a second copy of a 14 MB deck alive
  // for the whole session is exactly the kind of memory an iPad kills a tab
  // over. The browser already holds a local File on disk, and a library
  // document re-reads from cache.
  const sourceRef = useRef(null);
  // Which open the reader is waiting for. Opening B while A was still loading
  // (the command palette, a second tap on the shelf) let whichever finished
  // LAST publish itself: a slow A replaced B on screen while sourceRef still
  // pointed at B, so an export stamped A's ink onto B's pages. Every open takes
  // the next number; only the newest may publish, and a document that arrives
  // for a superseded open is destroyed instead of shown. `pendingTaskRef` is
  // the pdf.js load still in flight, so the next open can cancel it outright.
  // `pendingAbortRef` stops a whole-file download, which runs before there is
  // any pdf.js load to cancel.
  const loadGenRef = useRef(0);
  const pendingTaskRef = useRef(null);
  const pendingAbortRef = useRef(null);
  // The ranged source of the document on screen (lib/pdf-range-source.js).
  const rangedRef = useRef(null);
  const foldInRef = useRef(null);
  // False while a ranged document's download still runs behind page one.
  const [fileWhole, setFileWhole] = useState(true);
  // False until a document that is read piece by piece has shown the page it
  // opens at: until then no other page may ask for its own part of the file.
  const [firstUp, setFirstUp] = useState(true);
  const [exporting, setExporting] = useState(null); // null | {done,total}
  // Page text, extracted once per document and reused for every later search.
  // `pending` is the extraction still running, so a second query joins it.
  // `doc` is the pdf.js document it was read from: the same file opened again
  // has the same hash but is a new document (OV-media-14).
  const textRef = useRef({ hash: null, doc: null, pages: null });
  const searchAbortRef = useRef(0);
  // The search whose result may still be shown. Clearing or editing the box,
  // submitting again or changing document moves it on, and a search that
  // finishes to find it moved publishes nothing and goes nowhere.
  const searchReqRef = useRef(0);

  // What a flush should write, always current. A flush that closes over
  // render-time state writes whatever was true when its effect last ran, and
  // an effect that depends on the strokes re-runs on every stroke — the two
  // together silently replaced each correct pending save with the snapshot
  // from before that stroke, so nothing a student drew ever reached storage.
  const latestRef = useRef({});
  // The page the most recent stroke was committed to. currentPage follows
  // the reader's eye down the column, so after a stroke near the bottom of
  // page 3 currentPage may already read 4 — and undo, keyed on currentPage,
  // then removed page 4's older ink while the mark just made on page 3
  // stayed. Undo means "take back what I just did"; this is where that is.
  const lastStrokePageRef = useRef(null);
  latestRef.current = { fileHash, fileName, pageCount, strokesByPage, currentPage, deleted };

  // Appends tombstones and returns the new list synchronously, because the
  // caller needs to hand it to the same save that carries the strokes — two
  // separate writes could interleave and drop one half.
  function addTomb(...ids) {
    const fresh = ids.filter(Boolean);
    if (!fresh.length) return latestRef.current.deleted || [];
    const next = [...(latestRef.current.deleted || []), ...fresh];
    latestRef.current.deleted = next;
    setDeleted(next);
    return next;
  }

  // While a document is open the app shell's decorative bottom padding (48px
  // on .vmx-app) would spill the page past the viewport and grow a second
  // scrollbar under the reader's own. A body class lets styles.css drop that
  // padding for exactly this state — deterministic, no measuring loop.
  useEffect(() => {
    if (!pdfDoc) return undefined;
    document.body.classList.add('vmx-reading');
    return () => document.body.classList.remove('vmx-reading');
  }, [pdfDoc]);

  // The store moved to IndexedDB, so the recent list arrives a tick late
  // instead of during render. Nothing depends on it being there immediately.
  const refreshRecent = useCallback(() => {
    listRecentPdfs().then((all) => setRecent(all.filter((r) => !String(r.hash || '').startsWith('nb:')))).catch((error) => reportFailure('load', error));
  }, [listRecentPdfs]);
  useEffect(() => { refreshRecent(); }, [refreshRecent]);
  useEffect(() => onSyncState(setSync), [onSyncState]);

  // ── Toast helper ───────────────────────────────────────────
  const showToast = useCallback((msg, ms = 2500) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), ms);
  }, []);

  // Numbers an open and withdraws the one still in flight (see loadGenRef):
  // its pdf.js load is destroyed, so the promise it awaits rejects and its
  // catch, seeing it is no longer current, says nothing.
  const supersedeOpen = useCallback(() => {
    const gen = ++loadGenRef.current;
    const prev = pendingTaskRef.current;
    pendingTaskRef.current = null;
    if (prev) { try { prev.destroy?.()?.catch?.(() => {}); } catch { /* already settled */ } }
    pendingAbortRef.current?.abort();
    pendingAbortRef.current = null;
    return gen;
  }, []);

  // ── File ingest ────────────────────────────────────────────
  const ingestFile = useCallback(async (file) => {
    if (!file) return;
    setError(null);
    setDownloadProgress(null);
    const isPdf = file.type === 'application/pdf'
      || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError('ไฟล์ต้องเป็น PDF เท่านั้น');
      return;
    }
    const sizeMB = file.size / (1024 * 1024);
    if (sizeMB > SIZE_HARD_MB) {
      setError(`ไฟล์ใหญ่เกิน ${SIZE_HARD_MB} MB — แยกไฟล์ก่อนอัปโหลด`);
      return;
    }
    if (sizeMB > SIZE_WARN_MB) {
      showToast(`ไฟล์ขนาด ${sizeMB.toFixed(1)} MB — อาจโหลดช้า`, 4000);
    }
    const gen = supersedeOpen();
    const current = () => gen === loadGenRef.current;
    setLoading(true);
    setLoadingMsg('กำลังอ่านไฟล์…');
    try {
      // One read of the file serves both the fingerprint and pdf.js, so a
      // large deck is not held in memory twice while it opens. The digest
      // has to finish first: pdf.js transfers the buffer to its worker, which
      // empties it here. Nothing needs these bytes afterwards, because an
      // export reads the File again (readOriginalBytes).
      const buf = await file.arrayBuffer();
      if (!current()) return;
      const hash = await hashFile(file, buf);
      if (!current()) return;
      setLoadingMsg('กำลังแกะ PDF…');
      const pdfjs = await loadPdfjs();
      if (!current()) return;
      const task = pdfjs.getDocument({ data: buf });
      pendingTaskRef.current = task;
      const doc = await task.promise;
      if (pendingTaskRef.current === task) pendingTaskRef.current = null;
      // Superseded while loading: the newer open owns the screen, so this
      // document is released, never published.
      const superseded = () => { if (current()) return false; doc.destroy?.().catch(() => {}); return true; };
      if (superseded()) return;
      const local = await loadAnnotations(hash);
      const existing = await pullAndMerge(hash, local);
      const legacy = Boolean(await loadLegacyAnnotations(hash, ownerId));
      if (superseded()) return;
      setLegacyAvailable(legacy);
      const restoredStrokes = existing?.strokesByPage || {};
      setDeleted(existing?.deleted || []);
      const startPage = Math.min(Math.max(1, Number(existing?.lastPage) || 1), doc.numPages);
      resumeTo.current = startPage > 1 ? startPage : 0;
      // The source is published with the document it belongs to, never ahead
      // of it: an export reads sourceRef, and it must be the file on screen.
      sourceRef.current = { kind: 'file', file };
      if (latestRef.current.fileHash !== hash) setTool('read');
      setPdfDoc(doc);
      setFileHash(hash);
      setFileName(file.name);
      setPageCount(doc.numPages);
      setStrokesByPage(restoredStrokes);
      setCurrentPage(startPage);
      currentStrokesRef.current = restoredStrokes[startPage] || [];
      // Persist file metadata immediately (creates the cache entry
      // even before the user draws anything — so the "Recent" list
      // remembers this file on next visit).
      await saveAnnotations(hash, {
        fileName: file.name,
        pageCount: doc.numPages,
        strokesByPage: restoredStrokes,
      });
      refreshRecent();
      // The shelf path warns when this browser cannot keep the record; the
      // local path used to promise the ink would come back anyway, which is
      // false in a private window or with site data blocked.
      if (!storageHealth().persistent) {
        showToast('เบราว์เซอร์นี้เก็บรอยเขียนถาวรไม่ได้ รอยที่เขียนจะอยู่แค่จนกว่าจะปิดแท็บ', 6000);
      } else if (existing && Object.keys(restoredStrokes).length > 0) {
        showToast('นำรอยเขียนเดิมกลับมาแล้ว', 3000);
      } else {
        showToast('รอบหน้าเลือกไฟล์เดิมอีกครั้ง แล้วรอยเขียนจะกลับมาเอง', 4500);
      }
    } catch (e) {
      // A withdrawn open was cancelled on purpose; the open that replaced it
      // owns the screen and whatever message is on it.
      if (!current()) return;
      console.error('[pdf-annotate] load failed:', e);
      // pdf.js says things like "Invalid PDF structure." — true, in English,
      // and not something a student can act on. The remote path already went
      // through thaiError; this one had been left behind.
      setError(thaiError(e, 'เปิดไฟล์นี้ไม่สำเร็จ ไฟล์อาจเสียหรือไม่ใช่ PDF'));
    } finally {
      if (current()) {
        setLoading(false);
        setLoadingMsg('');
      }
    }
  }, [showToast, refreshRecent]);

  // ── Remote ingest (study library) ──────────────────────────
  // A library document arrives as metadata, not as bytes. That difference is
  // the whole point: the catalog already carries the SHA-256 the annotation
  // store keys on, so we never have to download a 200 MB textbook just to
  // learn which strokes belong to it.
  //
  // Linearized PDFs and the VCA archive copies are handed to pdf.js as a URL
  // and read by HTTP range. Everything else is asked for by range as well: the
  // two ends of the file, then the few places the page it opens at names, and
  // the whole file only once that page is drawn (lib/pdf-range-source.js). A
  // server that answers no ranges sends it whole, as before.
  const ingestRemote = useCallback(async (asked) => {
    if (!asked?.url && !asked?.resolve && !asked?.bytes && !asked?.fromUrl) return;
    const gen = supersedeOpen();
    const current = () => gen === loadGenRef.current;
    let doc = asked;
    let reader = null;
    setError(null);
    setDownloadProgress(null);
    setLoading(true);
    setLoadingMsg('กำลังเปิดเอกสาร…');
    setOpeningAt(null);
    try {
      // Named only by the reader's address (a reload, Forward, a link from
      // VetMock AI): the catalog row first, then the shelf's own payload.
      if (asked.fromUrl) {
        loadPdfjs().catch(() => {}); // fetched beside the row, not after it
        const row = await findLibraryDoc(asked.slug);
        if (!current()) return;
        if (!row) {
          const reason = await missingDocReason(asked.slug);
          if (!current()) return;
          // Not on this device's copy of the shelf, or not shown to this
          // account: the server's own mint (with the ticket a VetMock AI link
          // carried) may still reach the file, so the panel offers its open
          // and download instead of a dead end.
          setOpenedDoc({ slug: asked.slug, fileName: '', resolve: () => resolveDocUrl({ slug: asked.slug, storage_provider: 'r2', ticket: asked.ticket }) });
          throw new Error(reason);
        }
        doc = readerPayload(row, { page: asked.page, ticket: asked.ticket });
        setOpenedDoc(doc);
        if (docOpenMode(row).action !== 'read') throw new Error('ไฟล์นี้ไม่ใช่ PDF จึงเปิดอ่านในแอปไม่ได้ เปิดไฟล์ต้นฉบับหรือดาวน์โหลดแทน');
      }
      // `resolve` defers the signed-link mint until here, overlapping it
      // with the pdf.js chunk load — the shelf navigates instantly instead
      // of freezing its button for the mint round-trip.
      // `bytes`: a document the app made itself (a notebook). Handed over as
      // bytes, never as a blob: URL, because production's CSP (connect-src)
      // does not allow fetching blob: and should not need to.
      // The document request does not wait for the reader's own code: the
      // download starts the moment the link is in, and pdf.js joins it.
      reader = bootPdfjs();
      // library_docs.sha256_16 is NOT NULL, so this normally comes straight
      // from the catalog. The slug fallback exists only so a malformed row
      // degrades to "annotations scoped to this document" rather than
      // scattering strokes across a fresh key on every open — deriving it
      // from bytes here would mean downloading the whole file to name it,
      // which is exactly what streaming avoids.
      const hash = doc.sha256 || (doc.slug ? `slug:${doc.slug}` : null);
      if (!hash) throw new Error('เอกสารนี้ไม่มีรหัสอ้างอิง');
      // The student's strokes are known by that name too, so they are asked
      // for beside the file. Asked for after it, page one waited for them.
      const ink = (async () => {
        const local = await loadAnnotations(hash);
        if (current()) setOpeningAt(doc.page || Number(local?.lastPage) || 1);
        // Bring in whatever this account already holds for the document. Merging
        // is a union, so a device that has been offline contributes rather than
        // overwrites; signed out this returns the local record untouched.
        return { local, account: pullAndMerge(hash, local).catch(() => local), legacy: Boolean(await loadLegacyAnnotations(hash, ownerId)) };
      })();
      ink.catch(() => {});
      const url = doc.bytes ? null : doc.url ? doc.url : await doc.resolve();
      if (!current()) return;
      const stream = !doc.bytes && !!(doc.linearized || doc.rangeSupported);
      let task;
      let ranged = null;
      if (stream) {
        const pdfjs = await reader.ready;
        if (!current()) return;
        task = reader.open(pdfjs, { url, rangeChunkSize: doc.rangeSupported ? 262144 : 65536,
          ...(doc.rangeSupported ? { disableAutoFetch: true, disableStream: true } : {}) });
      } else if (doc.bytes) {
        const pdfjs = await reader.ready;
        if (!current()) return;
        task = reader.open(pdfjs, { data: new Uint8Array(doc.bytes) });
      } else {
        // Back, or another document, while this downloads: stop it rather than
        // pull the whole file over mobile data and assemble it in memory for
        // nobody. The abort lands in the catch below as a withdrawn open.
        const download = new AbortController();
        pendingAbortRef.current = download;
        const source = new RangedPdfSource({ url, size: doc.size, aborter: download });
        const res = await source.open(); // null: it is read by range
        if (!current()) return;
        if (res && !res.ok) {
          // The worker answers an offline request for a document that was
          // never opened on this device with a 503 whose body says so. Turning
          // that into "HTTP 503" made the catch below tell an offline student
          // to press retry, which cannot succeed until they are back online.
          const body = await res.clone().json().catch(() => ({}));
          if (res.status === 503 && (body.error === 'offline_not_cached' || body.error === 'Offline')) {
            throw new Error('ออฟไลน์อยู่ และยังไม่เคยเปิดไฟล์นี้ในเครื่อง จึงเปิดไม่ได้ตอนนี้');
          }
          if (res.status === 403) doc.forget?.(); // a link the server no longer takes
          throw new Error(`HTTP ${res.status}`);
        }
        const pdfjs = await reader.ready;
        if (!current()) { download.abort(); return; }
        if (!res) {
          ranged = source;
          task = reader.open(pdfjs, {
            range: ranged.attach(new pdfjs.PDFDataRangeTransport(ranged.length, null, false, null)),
            rangeChunkSize: RANGE_CHUNK,
          });
          // The download broke and ranges cannot finish it: before page one the
          // open fails with its error; after, the reader is asked to reopen.
          ranged.onFail = () => {
            if (pendingTaskRef.current === task) task.destroy().catch(() => {});
            else if (current()) showToast('ไฟล์โหลดไม่ครบ ปิดแล้วเปิดเอกสารนี้อีกครั้ง', 6000);
          };
          ranged.done.then(() => {
            if (pendingAbortRef.current === download) pendingAbortRef.current = null;
            if (current()) setFileWhole(true);
          }, () => {});
        } else {
          // Read the body as a stream so the wait can be counted out loud: a
          // spinner that says nothing for fifteen seconds is indistinguishable
          // from a hang, and a student who cannot tell the difference reloads,
          // which starts the download again from zero.
          // Progress from a withdrawn open must not write over the newer one's.
          const buf = await readWithProgress(res,
            (msg) => { if (current()) setLoadingMsg(msg); },
            (pct) => { if (current()) setDownloadProgress(pct); });
          // Every byte is in; a later open must not abort a request the service
          // worker may still be writing to its cache.
          if (pendingAbortRef.current === download) pendingAbortRef.current = null;
          if (!current()) return;
          task = reader.open(pdfjs, { data: buf });
        }
      }
      pendingTaskRef.current = task;
      setLoadingMsg(ranged ? 'กำลังเปิดเอกสาร…' : 'กำลังแกะ PDF…');
      setDownloadProgress(null);
      if (stream || ranged) {
        let lastProgressAt = 0;
        task.onProgress = ({ loaded, total }) => {
          // Page one waits for a twentieth of the file, so "3% of 15 MB" would
          // name a wait that is not there. Counted only once the whole is asked for.
          if (!current() || (ranged && !ranged.running)) return;
          const now = Date.now();
          if (now - lastProgressAt < 250) return;
          lastProgressAt = now;
          const measured = Number.isFinite(total) && total > 0 && Number.isFinite(loaded);
          setDownloadProgress(measured ? Math.min(99, (loaded / total) * 100) : null);
          setLoadingMsg(measured ? `กำลังโหลด ${mb(loaded)} / ${mb(total)} MB` : 'กำลังโหลดเอกสาร…');
        };
      }
      const pdf = await task.promise;
      if (pendingTaskRef.current === task) pendingTaskRef.current = null;
      // Superseded while loading: the newer open owns the screen, so this
      // document is released, never published.
      const superseded = () => { if (current()) return false; pdf.destroy?.().catch(() => {}); return true; };
      if (superseded()) return;
      setDownloadProgress(null);
      const { local, account, legacy } = await ink;
      // The account's copy had the whole of the opening to arrive. One that is
      // still out (a weak signal, a session being renewed) is folded in when it
      // comes, as a stroke from another device is.
      const existing = await Promise.race([account, new Promise((r) => { setTimeout(r, ACCOUNT_WAIT_MS, LATE); })])
        .then((got) => {
          if (got !== LATE) return got;
          account.then((late) => { if (current()) foldInRef.current?.(hash, late); }).catch(() => {});
          return local;
        });
      if (superseded()) return;
      setLegacyAvailable(legacy);
      const restoredStrokes = existing?.strokesByPage || {};
      setDeleted(existing?.deleted || []);
      // Resume where the reader left off — a 300-page textbook that always
      // reopened at page 1 made every return trip start with scrolling. A
      // search hit names its own page, and that wins: the reader asked for it.
      const askedPage = Number(doc.page) || 0;
      const startPage = Math.min(Math.max(1, askedPage || Number(existing?.lastPage) || 1), pdf.numPages);
      resumeTo.current = startPage > 1 ? startPage : 0;
      // Published with the document it belongs to (see ingestFile).
      // `resolve` is kept so an export after the signed link has expired can
      // mint a fresh one instead of failing with a bare status code.
      if (doc.bytes) sourceRef.current = { kind: 'file', file: new File([doc.bytes], doc.fileName || 'notebook.pdf', { type: 'application/pdf' }) };
      // `ready`: the download still running behind page one. An export waits
      // for it instead of starting a second download of the same bytes.
      else sourceRef.current = { kind: 'url', url, resolve: typeof doc.resolve === 'function' ? doc.resolve : null, ready: ranged?.done || null };
      rangedRef.current = ranged;
      setFileWhole(!ranged || ranged.complete);
      setFirstUp(!ranged && !stream);
      // A document opens to be read, a notebook to be written in. The same one again keeps the tool in hand.
      if (latestRef.current.fileHash !== hash) setTool(doc.notebook ? 'pen' : 'read');
      setPdfDoc(pdf);
      setFileHash(hash);
      setFileName(doc.fileName || 'document.pdf');
      setPageCount(pdf.numPages);
      setStrokesByPage(restoredStrokes);
      setCurrentPage(startPage);
      currentStrokesRef.current = restoredStrokes[startPage] || [];
      await saveAnnotations(hash, {
        fileName: doc.fileName || 'document.pdf',
        pageCount: pdf.numPages,
        strokesByPage: restoredStrokes,
        // Remember that this came from the shelf. The recent list mixes shelf
        // documents with personal files, and without this it offered the file
        // picker for both — which cannot reopen something the student never
        // had on disk.
        slug: doc.slug || null,
      });
      refreshRecent();
      if (!storageHealth().persistent) {
        showToast('เบราว์เซอร์นี้เก็บรอยเขียนถาวรไม่ได้ รอยที่เขียนจะอยู่แค่จนกว่าจะปิดแท็บ', 6000);
      }
      if (doc.notebook && askedPage > 1) {
        showToast(`เพิ่มหน้า ${startPage} แล้ว`, 2000);
      } else if (doc.notebook) {
        // A notebook says nothing on open: its shelf already said what it is.
      } else if (askedPage > 1) {
        showToast(`เปิดที่หน้า ${startPage} ที่ค้นเจอ`, 2500);
      } else if (startPage > 1) {
        showToast(`เปิดต่อที่หน้า ${startPage} ✓`, 2500);
      } else if (existing && Object.keys(restoredStrokes).length > 0) {
        showToast('นำรอยเขียนเดิมกลับมาแล้ว', 3000);
      }
    } catch (e) {
      // A withdrawn open was cancelled on purpose (see ingestFile).
      if (!current()) return;
      console.error('[pdf-annotate] remote load failed:', e);
      // The old line pasted raw pdf.js/HTTP text into Thai and then asserted
      // 'ลิงก์อาจหมดอายุ' as the cause for every failure, expiry or not.
      setError(thaiError(e, 'เปิดเอกสารจากคลังไม่สำเร็จ ลองกดลองเปิดอีกครั้ง'));
    } finally {
      reader?.drop(); // its worker, when no document took it
      if (current()) {
        setLoading(false);
        setLoadingMsg('');
      }
    }
  }, [showToast, refreshRecent]);

  // Opening straight into a library document. Keyed by the payload itself:
  // App makes one per open, so another deck from the command palette, the
  // same deck asked for at another page, and a deck named only by the
  // reader's address (fromUrl, filled in when its row arrives) each open.
  const askedDocRef = useRef(null);
  useEffect(() => {
    setOpenedDoc(null);
    const before = askedDocRef.current;
    askedDocRef.current = initialDoc;
    if (!initialDoc?.url && !initialDoc?.resolve && !initialDoc?.fromUrl) {
      // The deck was taken away (a sign-out in another tab remounts this view
      // still holding it for a render): its open still in flight is withdrawn
      // rather than shown to whoever is here now.
      if (before) {
        supersedeOpen();
        setLoading(false);
        setLoadingMsg('');
        setDownloadProgress(null);
      }
      return;
    }
    // Another deck asked for while one is on screen: it gets the opening
    // panel too. The viewing screen has no place for an error, so a failure
    // used to leave the old deck up and say nothing.
    if (pdfDoc) { flushRef.current?.(); setPdfDoc(null); }
    ingestRemote(initialDoc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDoc]);

  // Remember where the reader is, debounced past quick flips. Passing no
  // strokesByPage on purpose — saveAnnotations merges field-by-field, so
  // this can never clobber a stroke autosave racing beside it.
  useEffect(() => {
    if (!pdfDoc || !fileHash) return undefined;
    const t = setTimeout(() => {
      saveAnnotations(fileHash, { fileName, pageCount, lastPage: currentPage })
        .catch(() => { /* the reading position is a convenience, not the work */ });
    }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, pdfDoc, fileHash]);

  // ── The scale every page is drawn at ───────────────────────
  // One number for the whole column: fit-to-width of the frame, times the
  // reader's zoom. Measured from the frame rather than the window because the
  // thumbnail rail takes a slice of it.
  const [fitScale, setFitScale] = useState(1);
  const [firstSize, setFirstSize] = useState(null); // page 1 in points: what a page not measured yet most likely is
  const fitScaleRef = useRef(1);
  useLayoutEffect(() => {
    if (!pdfDoc) return undefined;
    let cancelled = false;
    const measure = async () => {
      const wrap = wrapperRef.current;
      if (!wrap) return;
      try {
        const page = await pdfDoc.getPage(1);
        if (cancelled) return;
        const natural = page.getViewport({ scale: 1 });
        setFirstSize((was) => (was?.w === natural.width && was?.h === natural.height ? was : { w: natural.width, h: natural.height }));
        // No lower bound on the fit itself: a 960 pt slide needs 0.35 on a phone, and the 0.4 that stood
        // here left its right edge outside the frame at "100%".
        const avail = Math.max(160, wrap.clientWidth - 2 * EDGE);
        const fit = Math.min(2, avail / natural.width);
        if (Math.abs(fitScaleRef.current - fit) < 0.001) return;
        stage.rest();
        // A turned phone or the thumbnail rail resizes every page: what is being read stays where it is.
        if (wrap.scrollTop > 0 && !zoomAnchorRef.current && !resumeTo.current) captureAnchor();
        fitScaleRef.current = fit;
        setFitScale(fit);
      } catch { /* the column falls back to its default scale */ }
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro && wrapperRef.current) ro.observe(wrapperRef.current);
    window.addEventListener('resize', measure);
    return () => { cancelled = true; ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, [pdfDoc, sidebarOpen]);

  const pageScale = fitScale * zoom;

  // ── Which page is being read ───────────────────────────────
  // Derived from the scroll position rather than set by a button: in a
  // scrolling column the current page is whichever one the reader is looking
  // at, and everything keyed off it (undo, clear, the position that is
  // remembered, the thumbnail highlight) should follow the eye.
  const suppressScrollSync = useRef(0);
  useEffect(() => {
    const wrap = wrapperRef.current;
    if (!wrap || !pdfDoc) return undefined;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        // Before the deck stands at the page it opens at, the top of the column is not what is read: the
        // counter said 1 for a moment, and a turn of the page then went to 2.
        if (resumeTo.current || Date.now() < suppressScrollSync.current || zoomAnchorRef.current?.landing) return;
        const mid = wrap.scrollTop + wrap.clientHeight * 0.35;
        let best = 1;
        for (const el of wrap.querySelectorAll('[data-page]')) {
          if (el.offsetTop <= mid) best = Number(el.dataset.page);
          else break;
        }
        setCurrentPage((prev) => (prev === best ? prev : best));
      });
    };
    wrap.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => { wrap.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [pdfDoc, pageCount]);

  // Scrolls a page into view. `suppressScrollSync` stops the scroll listener
  // from fighting the jump it is causing — without it, a smooth scroll to page
  // 40 sets currentPage to every page it passes on the way.
  const goToPage = useCallback((n, behavior = 'smooth') => {
    const wrap = wrapperRef.current;
    if (!wrap) return;
    const target = wrap.querySelector(`[data-page="${n}"]`);
    if (!target) return;
    // The page asked for last is the one that counts, over the one the document opens at and a zoom being held.
    resumeTo.current = 0;
    stage.rest();
    holdingRef.current?.();
    zoomAnchorRef.current = null;
    const unsized = wrap.querySelector('[data-page]:not([data-sized])');
    if (unsized && Number(unsized.dataset.page) < n) { landOn(n); return; }
    suppressScrollSync.current = Date.now() + (behavior === 'smooth' ? 700 : 120);
    setCurrentPage(n);
    wrap.scrollTo({ top: Math.max(0, target.offsetTop - 8), behavior });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Every page above still stands at a placeholder's height until pdf.js has measured it, so a place in pixels
  // is a different page a moment later: a link to page 40 opened page 122 on a phone. The page itself is held at
  // the top until those above it have their size, or until the reader moves.
  function landOn(n) {
    setCurrentPage(n);
    zoomAnchorRef.current = { landing: true, page: n, ax: wrapperRef.current.clientWidth / 2, ay: 8, fx: 0.5, fy: 0, until: performance.now() + 20_000 };
    holdAnchor();
  }

  // Opening a document lands on the page that was last read. Waits for that
  // page to exist in the column, because the row cannot be scrolled to before
  // it is mounted.
  const resumeTo = useRef(0);
  useEffect(() => {
    if (!pdfDoc || !resumeTo.current) return undefined;
    let tries = 0;
    const t = setInterval(() => {
      const want = resumeTo.current;
      if (!want) { clearInterval(t); return; } // the reader has turned to a page already
      tries += 1;
      const wrap = wrapperRef.current;
      if (wrap?.querySelector(`[data-page="${want}"]`)) {
        landOn(want);
        resumeTo.current = 0;
        clearInterval(t);
      } else if (tries > 40) {
        resumeTo.current = 0;
        clearInterval(t);
      }
    }, 50);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfDoc]);
  // Another document, or the reader closed: nothing is held any more.
  useLayoutEffect(() => () => {
    holdingRef.current?.();
    zoomAnchorRef.current = null;
    stage.drop();
  }, [pdfDoc, stage]);

  // A page that never says it is up must not hold the others for good.
  useEffect(() => {
    if (firstUp || !pdfDoc) return undefined;
    const t = setTimeout(setFirstUp, FIRST_PAGE_MS, true);
    return () => clearTimeout(t);
  }, [firstUp, pdfDoc]);

  // A page has its picture. A ranged document stops asking for byte ranges and
  // leaves every later page to the download behind it; and ink that was being
  // drawn while the page changed its size is put back under the pen.
  const pageDrawn = useCallback((n) => {
    rangedRef.current?.settle();
    setFirstUp(true);
    const live = drawingRef.current;
    if (!live?.on || !live.stroke || drawPageRef.current !== n) return;
    const c = overlayFor(n);
    if (c?.width) showLive(c, live.stroke);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Overlay drawing helpers ────────────────────────────────
  // The renderers live in lib/ink.js so this view, every page in the column
  // and the exporter all draw a stroke the same way.

  // The overlay of a given page, registered by that page as it mounts.
  const overlaysRef = useRef(new Map());
  const registerOverlay = useCallback((pageNum, ref) => {
    if (ref) overlaysRef.current.set(pageNum, ref);
    else overlaysRef.current.delete(pageNum);
  }, []);

  function overlayFor(pageNum) {
    return overlaysRef.current.get(pageNum)?.current || null;
  }

  // A stroke is about to start: its page's canvas gets its pixels if it had
  // none, and no page is drawn on the main thread until it ends.
  function openInk(stroke) {
    queue.hold(true, 'ink');
    overlaysRef.current.get(drawPageRef.current)?.open?.();
    // A pen's first dot is there when it lands. A finger may be the first of two.
    const c = overlayFor(drawPageRef.current);
    if (stroke?.pressure && c?.width) showLive(c, stroke);
  }

  function redrawOverlay(strokes, pageNum = drawPageRef.current) {
    const c = overlayFor(pageNum);
    if (c && c.width) redrawInk(c, strokes, inkScale(c));
  }

  // Device pixels per point of the page on this canvas. The canvas knows: right after a zoom it still
  // stands at the size it had.
  function inkScale(c) {
    return inkScaleOf(c, inkDpr() * pageScale);
  }

  // ── Pointer handlers (annotation overlay) ─────────────────
  function pointFromEvent(e, pressure = 0) {
    // The event's own target is the page it happened on. Using a single
    // stored canvas would put every stroke in the column into page 1's
    // coordinate space.
    const c = e.currentTarget?.tagName === 'CANVAS' ? e.currentTarget : overlayFor(drawPageRef.current);
    if (!c) return [0, 0];
    const rect = c.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const cx = Math.max(0, Math.min(1, x));
    const cy = Math.max(0, Math.min(1, y));
    // Some pens report 0 for a genuine contact; treat that as a normal press
    // rather than a zero-width line the student cannot see.
    return pressure > 0 ? [cx, cy, pressure] : [cx, cy];
  }

  // Re-pulls the account copy and folds it into what is on screen. The fold
  // uses the LIVE state, not just the saved record — a stroke made in the
  // last half-second may not have autosaved yet, and a remote pull must never
  // be the thing that eats it. mergeRecords is a two-phase set, so this is a
  // safe union whichever side is ahead.
  async function pullLatest() {
    const l = latestRef.current;
    if (!l.fileHash) return;
    foldIn(l.fileHash, await pullAndMerge(l.fileHash, peekAnnotations(l.fileHash)));
  }

  function foldIn(hash, merged) {
    const l = latestRef.current;
    if (!merged || l.fileHash !== hash) return;
    if (drawingRef.current?.on) { pendingPullRef.current = true; return; }
    const live = mergeRecords(merged, {
      hash: l.fileHash,
      fileName: l.fileName,
      pageCount: l.pageCount,
      strokesByPage: latestRef.current.strokesByPage,
      deleted: latestRef.current.deleted,
    });
    latestRef.current.deleted = live.deleted || [];
    setDeleted(live.deleted || []);
    setStrokesByPage(live.strokesByPage || {});
    currentStrokesRef.current = (live.strokesByPage || {})[drawPageRef.current] || [];
    // An autosave armed by the last stroke still holds the PRE-merge
    // snapshot. Left alone it fires after this merge and writes — then
    // pushes — a record without the other device's strokes, telling the
    // server they were never there. Re-arm it with the merged record.
    if (saveTimerRef.current) scheduleSave(live.strokesByPage || {}, live.deleted || []);
  }

  foldInRef.current = foldIn;

  // Live cross-device sync: the server says this document's row changed (the
  // student's other iPad, their laptop) and this device folds it in as it
  // happens. Mid-stroke the ping is parked — merging under a moving pen is
  // how half-drawn lines get weird — and honoured the moment the pen lifts.
  useEffect(() => {
    if (!fileHash) return undefined;
    let dead = false;
    let cleanup = () => {};
    subscribeLive(fileHash, () => {
      if (drawingRef.current?.on) { pendingPullRef.current = true; return; }
      pullLatest();
    }).then((fn) => {
      if (dead) fn(); else cleanup = fn;
    });
    return () => { dead = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileHash]);

  // The rgb the given instrument would draw with right now — the one place
  // that knows about the custom slot.
  function resolveToolColor(t) {
    if (t === 'highlighter') {
      if (hlColor === 'custom' && customHl) return customHl;
      return HL_COLORS.find((c) => c.id === hlColor)?.rgb || HL_COLORS[0].rgb;
    }
    if (color === 'custom' && customPen) return customPen;
    return PEN_COLORS.find((c) => c.id === color)?.rgb || PEN_COLORS[0].rgb;
  }

  // Whole-stroke eraser: everything the point touches goes, as a tombstone,
  // which is the same shape deletion always takes here — so undo, redo and
  // cross-device sync need no new rules for it.
  function eraseAt(e) {
    const page = drawPageRef.current;
    const c = e.currentTarget?.tagName === 'CANVAS' ? e.currentTarget : overlayFor(page);
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(1, rect.width);
    const y = (e.clientY - rect.top) / Math.max(1, rect.height);
    const aspect = rect.width / Math.max(1, rect.height);
    // The eraser's visual radius in normalised units, plus a small grace so a
    // hairline stroke is still catchable.
    const reach = ((size * 4 * pageScale) / 2) / Math.max(1, rect.height) + 0.004;
    setStrokesByPage((prev) => {
      const list = prev[page] || [];
      // A pixel-eraser stroke is a hole, not ink. Deleting one un-erases:
      // touching a rubbed-out area brought the erased ink straight back.
      const gone = strokesUnder(list, x, y, reach, aspect);
      if (!gone.length) return prev;
      const kept = list.filter((st) => !gone.includes(st));
      const next = { ...prev, [page]: kept };
      currentStrokesRef.current = kept;
      redrawOverlay(kept, page);
      setRedoStack((r) => pushRedo(r, ...gone.map((st) => ({ page, stroke: st }))));
      scheduleSave(next, addTomb(...gone.map((st) => st.id).filter(Boolean)));
      return next;
    });
  }

  // Hold a rough shape still for a beat and it snaps clean. The timer arms on
  // the stroke's LAST movement — a still hand adds no points (the coalesced
  // dedupe drops them), so the timer simply ripens.
  function scheduleShapeSnap() {
    clearTimeout(holdTimerRef.current);
    const ref = drawingRef.current;
    if (!ref?.on || !ref.stroke || ref.stroke.mode === 'eraser') return;
    const forId = ref.pointerId;
    holdTimerRef.current = setTimeout(() => {
      const cur = drawingRef.current;
      if (!cur?.on || cur.pointerId !== forId || !cur.stroke) return;
      const page = drawPageRef.current;
      const c = overlayFor(page);
      if (!c || !c.width) return;
      const shape = fitShape(cur.stroke.points, c.width / Math.max(1, c.height));
      if (!shape) return;
      // Replace the wobble with the clean shape — still plain points, so
      // storage, sync, undo and export need to know nothing about shapes.
      cur.stroke.points = shape.points;
      redrawOverlay(currentStrokesRef.current, page);
      showLive(c, cur.stroke);
      // The snap is the one thing this view does that nothing else can see:
      // it happens mid-stroke, so it is not in storage yet, and it leaves no
      // DOM. Announce it the way the rest of the app announces state changes.
      try {
        window.dispatchEvent(new CustomEvent('vmx-pdf-shape-snap', {
          detail: { kind: shape.kind, points: shape.points.length, page },
        }));
      } catch { /* announcing is a nicety, never a requirement */ }
    }, 600);
  }

  // A live-sync ping that arrived mid-stroke waits for the pen to lift.
  function maybePullAfterStroke() {
    if (pendingPullRef.current) {
      pendingPullRef.current = false;
      pullLatest();
    }
  }

  // ── The pen loop: lib/ink/engine.js ───────────────────────
  // What a pointer is for (pen-only and palm rule, finger pan, pinch with
  // stroke discard, coalesced sampling, barrel eraser, double tap) is the
  // engine's. Below is what belongs to this reader: which page the pen is on,
  // its own tools, and how ink is painted and committed. Rebuilt every render
  // so its getters and callbacks see that render's state.
  function inkHost() {
    return {
      // Reading, a finger and the mouse move the page and a pen writes: the same rule as pen only.
      get penOnly() { return penOnly || tool === 'read'; },
      get sawPen() { return sawPen; },
      get tool() { return tool === 'read' ? lastPenToolRef.current : tool; },
      get eraserMode() { return eraserMode; },
      get size() { return size; },
      beforeDown: (e) => inkBeforeDown(e),
      onPenSeen: () => inkPenSeen(),
      // A finger scrolls the frame by itself, with its own momentum.
      scroller: (e) => (e?.pointerType === 'touch' && e.isTrusted !== false ? null : scroller()),
      toStored: (e, pressure) => pointFromEvent(e, pressure),
      newId: () => newStrokeId(),
      colorFor: (t) => resolveToolColor(t),
      startTool: (t, e) => inkStartTool(t, e),
      moveTool: (ref, e) => inkMoveTool(ref, e),
      endTool: (ref) => inkEndTool(ref),
      started: (stroke) => openInk(stroke),
      eraseAt: (e) => eraseAt(e),
      hoverRing: (x, y) => hoverRing(x, y),
      surface: () => inkSurface(),
      grow: (stroke, added, surface, ahead) => inkGrow(stroke, surface, ahead),
      commit: (stroke) => inkCommit(stroke),
      discardLive: () => inkDiscardLive(),
      onUp: (e) => inkUp(e),
      onStrokeEnd: () => releaseHighlighterCopy(hlCopyRef.current),
      afterStroke: () => maybePullAfterStroke(),
      onDoubleTap: () => inkDoubleTap(),
      pinchDown: (two) => stage.down(two, 'pointer'),
      pinchMove: (two) => stage.move(two, 'pointer'),
      pinchUp: () => stage.lift(0, 'pointer'),
    };
  }

  function inkBeforeDown(e) {
    if (!pdfDoc) return false;
    // A hand resting beside the pen, and a pen that was given the hand tool, are for the frame alone.
    if (handRef.current?.ignores(e) || (e.pointerType === 'pen' && tool === 'read' && handForPen)) return false;
    if (stage.gliding || !stage.source) stage.rest();
    if (e.pointerType === 'pen' && tool === 'read') setTool(lastPenToolRef.current);
    const onPage = Number(e.currentTarget?.dataset?.page || e.currentTarget?.parentElement?.dataset?.page || 0);
    if (onPage) {
      // currentStrokesRef means "the committed strokes of the page under the
      // pen". It was only refreshed when a stroke committed, so between
      // landing on a new page and that first commit it still held the
      // PREVIOUS page's list — and the pinch-discard, shape-snap and
      // highlighter repaints all redraw from it, painting page 3's ink onto
      // page 4's overlay. Refresh it the moment the page changes.
      if (drawPageRef.current !== onPage) {
        currentStrokesRef.current = (latestRef.current.strokesByPage || {})[onPage] || [];
      }
      drawPageRef.current = onPage;
    }
    // Anything aimed at the page dismisses the panels, the way a menu closes
    // when you go back to work. Done here rather than with a document-level
    // listener so it cannot fight the toolbar's own buttons.
    if (menuOpen) setMenuOpen(false);
    if (optionsOpen) setOptionsOpen(false);
    return true;
  }

  // A stylus anywhere on the page proves this device has one, which is what
  // makes offering pen-only mode honest rather than a setting for hardware
  // that may not exist.
  function inkPenSeen() {
    setSawPen(true);
    // Seeing a stylus for the first time turns on palm rejection, because
    // the reason someone picks up an Apple Pencil is to rest their hand on
    // the glass. Announced rather than silent, and one tap undoes it.
    setPenOnly(true);
    showToast('พบปากกา เปิดโหมดเฉพาะปากกาให้แล้ว วางมือบนจอได้ (ปิดได้ที่แถบเครื่องมือ)', 5000);
  }

  // Text, tape and lasso are this reader's own tools on the shared loop.
  function inkStartTool(usedTool, e) {
    if (usedTool === 'text') {
      // Opened when the tap ends, so a finger that goes on to scroll leaves no box behind.
      drawingRef.current = { on: true, pointerId: e.pointerId, text: true, page: drawPageRef.current, at: pointFromEvent(e).slice(0, 2), canvas: e.currentTarget };
      return true;
    }
    if (usedTool === 'tape') {
      const start = pointFromEvent(e).slice(0, 2);
      drawingRef.current = { on: true, pointerId: e.pointerId, tape: true, page: drawPageRef.current, start, end: start };
      setTapeDraft({ page: drawPageRef.current, stroke: makeTape(start, start, { id: 'draft', color: tapeColor }) });
      return true;
    }
    if (usedTool === 'lasso') {
      setSelection(null);
      setLassoPreview(null);
      const start = pointFromEvent(e).slice(0, 2);
      drawingRef.current = { on: true, pointerId: e.pointerId, lasso: true, page: drawPageRef.current, points: [start] };
      setLassoLoop([start]);
      return true;
    }
    return false;
  }

  function inkMoveTool(ref, e) {
    if (ref.text) return true;
    if (ref.tape) {
      ref.end = pointFromEvent(e).slice(0, 2);
      if (!lassoFrameRef.current) {
        lassoFrameRef.current = requestAnimationFrame(() => {
          lassoFrameRef.current = 0;
          const d = drawingRef.current;
          if (d.tape) setTapeDraft({ page: d.page, stroke: makeTape(d.start, d.end, { id: 'draft', color: tapeColor }) });
        });
      }
      return true;
    }
    if (ref.lasso) {
      for (const se of coalescedSamples(e)) {
        const pt = pointFromEvent(se).slice(0, 2);
        const last = ref.points[ref.points.length - 1];
        if (Math.abs(last[0] - pt[0]) + Math.abs(last[1] - pt[1]) > 0.002) ref.points.push(pt);
      }
      if (!lassoFrameRef.current) {
        lassoFrameRef.current = requestAnimationFrame(() => {
          lassoFrameRef.current = 0;
          setLassoLoop(drawingRef.current.lasso ? drawingRef.current.points.slice() : null);
        });
      }
      return true;
    }
    return false;
  }

  function inkEndTool(ref) {
    if (ref.text) { openTextAt(ref.page, ref.at, ref.canvas); return true; }
    if (ref.tape) {
      cancelAnimationFrame(lassoFrameRef.current);
      lassoFrameRef.current = 0;
      setTapeDraft(null);
      const tape = makeTape(ref.start, ref.end, { id: newStrokeId(), color: tapeColor });
      if (!tape) {
        showToast('ลากเป็นแถบเพื่อแปะเทปปิดคำตอบ', 2500);
        return true;
      }
      replaceOnPage(ref.page, [], [tape]);
      setRedoStack([]);
      return true;
    }
    if (ref.lasso) {
      cancelAnimationFrame(lassoFrameRef.current);
      lassoFrameRef.current = 0;
      setLassoLoop(null);
      const list = (latestRef.current.strokesByPage || {})[ref.page] || [];
      const took = ref.points.length > 2 ? selectStrokes(list, ref.points) : [];
      if (took.length) {
        setSelection({ page: ref.page, ids: took.map((st) => st.id), box: boundsOf(took, 0.01) });
      } else if (ref.points.length > 2) {
        showToast('วงนี้ไม่ได้ล้อมเส้นไหนไว้ ลองวาดวงรอบเส้นที่ต้องการ', 3000);
      }
      return true;
    }
    return false;
  }

  function inkSurface() {
    const c = overlayFor(drawPageRef.current);
    return c?.width ? c : null;
  }

  function inkGrow(stroke, c, ahead) {
    scheduleShapeSnap();
    showLive(c, stroke, ahead.map((p) => pointFromEvent(p)));
  }

  // The line in the hand. A pen's grows piece by piece. A translucent one cannot: it is laid as a single path over
  // the page's settled ink, which is painted once per swipe and copied, so a full page does not make it trail.
  function showLive(c, stroke, ahead) {
    if (stroke.mode === 'highlighter') paintLiveHighlighter(c, currentStrokesRef.current, stroke, inkScale(c), hlCopyRef.current);
    else pen.grow(c, stroke, inkScale(c), ahead);
  }

  function inkCommit(stroke) {
    const page = drawPageRef.current;
    const c = overlayFor(page);
    // The page takes the line's end. A highlighter is on it whole: every movement lays all of it, as one path.
    const whole = !!c && (stroke.mode === 'highlighter' ? swipeIsLaid(c, stroke, hlCopyRef.current) : pen.finish(c, stroke, inkScale(c)));
    setStrokesByPage((prev) => {
      lastStrokePageRef.current = page;
      const pageList = [...(prev[page] || []), stroke];
      const next = { ...prev, [page]: pageList };
      currentStrokesRef.current = pageList;
      // The line is on the page already, as it was made: nothing is drawn again when the pen lifts.
      if (whole) markInk(c, pageList);
      else redrawOverlay(pageList, page);
      scheduleSave(next);
      return next;
    });
    // A new stroke is a new branch, so anything undone before it is now gone.
    setRedoStack([]);
    maybePullAfterStroke();
  }

  function inkUp(e) {
    clearTimeout(holdTimerRef.current);
    queue.hold(false, 'ink');
    // The finger went on to scroll: its tap was never a place for a text.
    if (e?.type === 'pointercancel' && drawingRef.current.text) drawingRef.current = { on: false, points: [] };
  }

  // The pinch threw the live stroke away: repaint the page without it.
  function inkDiscardLive() {
    clearTimeout(holdTimerRef.current);
    queue.hold(false, 'ink');
    pen.drop();
    setLassoLoop(null);
    setTapeDraft(null);
    releaseHighlighterCopy(hlCopyRef.current);
    redrawOverlay(currentStrokesRef.current, drawPageRef.current);
  }

  // Apple Pencil's own double-tap is native-only: it arrives through
  // UIPencilInteraction in UIKit and is not exposed to Safari web content. The
  // nib tapping the glass twice toggles the eraser instead, and the two dots
  // the taps left are taken back.
  function inkDoubleTap() {
    pen.drop();
    releaseHighlighterCopy(hlCopyRef.current);
    setStrokesByPage((prev) => {
      const list = prev[drawPageRef.current] || [];
      // The FIRST tap was committed as a stroke; drop it too.
      const trimmed = list.length && (list[list.length - 1].points || []).length <= 2
        ? list.slice(0, -1) : list;
      const next = { ...prev, [drawPageRef.current]: trimmed };
      currentStrokesRef.current = trimmed;
      redrawOverlay(trimmed, drawPageRef.current);
      const dropped = list.length !== trimmed.length ? list[list.length - 1] : null;
      scheduleSave(next, dropped?.id ? addTomb(dropped.id) : undefined);
      return next;
    });
    setTool((t) => (t === 'eraser' ? (lastPenToolRef.current || 'pen') : (lastPenToolRef.current = t, 'eraser')));
    if (!sawDoubleTap) {
      setSawDoubleTap(true);
      showToast('เคาะปลายปากกาสองทีเพื่อสลับยางลบ (Apple Pencil ไม่ส่งการเคาะที่ตัวปากกามาให้เว็บ)', 5000);
    }
  }

  // ── Autosave (debounced) ───────────────────────────────────
  function scheduleSave(strokesObj, deletedList) {
    if (!fileHash) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      // The ref means "a save is pending". Once this callback runs it is
      // not: leaving the spent timer id behind made pullLatest read a
      // stale truthy ref on every live-sync ping, re-arm a save and a
      // push, hear its own row change echoed back, and loop every few
      // seconds for as long as the document stayed open.
      saveTimerRef.current = null;
      const res = await saveAnnotations(fileHash, {
        fileName,
        pageCount,
        strokesByPage: strokesObj,
        deleted: deletedList || latestRef.current.deleted,
      });
      // Local first, always. The upload is debounced separately and can fail
      // freely — the marks are already safe on this device by the time it runs.
      if (res?.ok) schedulePush(fileHash, peekAnnotations(fileHash));
      refreshRecent();
      // Autosave is silent on success by design, but it must not be silent
      // when the writing is not being kept — that is the one thing the
      // student needs to know while they are still drawing.
      if (!res?.ok) showToast('บันทึกอัตโนมัติไม่สำเร็จ รอยเขียนจะอยู่แค่จนกว่าจะปิดแท็บ');
    }, AUTOSAVE_MS);
  }

  async function saveNow() {
    if (!fileHash) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = null; // same contract as above: pending means pending
    // "บันทึกแล้ว ✓" used to appear whatever happened — the storage layer
    // swallowed the failure and handed the caller nothing to check, so a
    // student whose device storage was full was told their pen marks were
    // safe when nothing had been written.
    const res = await saveAnnotations(fileHash, {
      fileName,
      pageCount,
      strokesByPage,
      deleted,
    });
    refreshRecent();
    if (res?.ok) schedulePush(fileHash, peekAnnotations(fileHash));
    if (!res?.ok) {
      showToast('บันทึกไม่สำเร็จ เบราว์เซอร์นี้เก็บข้อมูลถาวรไม่ได้');
    } else {
      showToast('บันทึกแล้ว ✓');
    }
  }

  // The page undo acts on: where the last stroke went, if it still has ink
  // to take back, otherwise the page in view (the button's own rule).
  function undoPage() {
    const p = lastStrokePageRef.current;
    return (p && (latestRef.current.strokesByPage?.[p] || []).length) ? p : currentPage;
  }

  // Undo takes back the newer of two things: the last lasso action, or the
  // stroke a plain undo would pop on `page`. A lasso action comes back whole
  // (the moved, recoloured or deleted set as one step).
  function lassoOpOnTop(page) {
    const op = lassoOpsRef.current[lassoOpsRef.current.length - 1];
    if (!op || op.page !== page) return null;
    const list = (latestRef.current.strokesByPage || {})[page] || [];
    return (list[list.length - 1]?.id ?? null) === op.tailId ? op : null;
  }

  function undoLast() {
    const op = lassoOpOnTop(undoPage());
    if (op) {
      lassoOpsRef.current = lassoOpsRef.current.slice(0, -1);
      const restored = op.removed.map((st) => ({ ...st, id: newStrokeId() }));
      replaceOnPage(op.page, op.added, restored);
      setRedoStack((r) => pushRedo(r, { page: op.page, lasso: { op, restoredIds: restored.map((st) => st.id) } }));
      setSelection(null);
      return;
    }
    const page = undoPage();
    setStrokesByPage((prev) => {
      const pageList = prev[page] || [];
      if (pageList.length === 0) return prev;
      const undone = pageList[pageList.length - 1];
      const trimmed = pageList.slice(0, -1);
      const next = { ...prev, [page]: trimmed };
      // currentStrokesRef is the page under the PEN; only refresh it when
      // that is the page being undone.
      if (page === drawPageRef.current) currentStrokesRef.current = trimmed;
      redrawOverlay(trimmed, page);
      const tombs = undone?.id ? addTomb(undone.id) : latestRef.current.deleted;
      scheduleSave(next, tombs);
      setRedoStack((r) => pushRedo(r, { page: page, stroke: undone }));
      return next;
    });
  }

  function redoLast() {
    setRedoStack((stack) => {
      const top = stack[stack.length - 1];
      // A lasso op comes back as it was done (new ids, as always).
      if (top?.lasso) {
        const { op, restoredIds } = top.lasso;
        const again = op.addedStrokes.map((st) => ({ ...st, id: newStrokeId() }));
        const tailId = replaceOnPage(op.page, restoredIds, again);
        lassoOpsRef.current = [...lassoOpsRef.current, { ...op, tailId, added: again.map((st) => st.id), addedStrokes: again }];
        return stack.slice(0, -1);
      }
      // Undo history belongs to the page the stroke was made on. Replaying it
      // onto whichever page happens to be open would move a student's mark to
      // a page they never drew it on.
      if (!top || top.page !== currentPage) return stack;
      setStrokesByPage((prev) => {
        // A new id, not the old one. Tombstones only ever grow; un-deleting an
        // id would break the property that makes cross-device merging safe.
        const revived = { ...top.stroke, id: newStrokeId() };
        const pageList = [...(prev[currentPage] || []), revived];
        const next = { ...prev, [currentPage]: pageList };
        currentStrokesRef.current = pageList;
        redrawOverlay(pageList, currentPage);
        scheduleSave(next);
        return next;
      });
      return stack.slice(0, -1);
    });
  }

  function clearPage() {
    setStrokesByPage((prev) => {
      const cleared = prev[currentPage] || [];
      if (cleared.length) {
        setRedoStack((r) => pushRedo(r, ...cleared.map((st) => ({ page: currentPage, stroke: st }))));
      }
      const next = { ...prev, [currentPage]: [] };
      currentStrokesRef.current = [];
      redrawOverlay([], currentPage);
      const tombs = addTomb(...cleared.map((st) => st.id).filter(Boolean));
      scheduleSave(next, tombs);
      return next;
    });
  }

  useEffect(() => {
    if (!selection) return undefined;
    const onLassoKey = (e) => {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setSelection(null); setLassoPreview(null); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); handlersRef.current.lassoDelete?.(); }
      else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); e.stopPropagation(); handlersRef.current.lassoDuplicate?.(); }
    };
    window.addEventListener('keydown', onLassoKey, true);
    return () => window.removeEventListener('keydown', onLassoKey, true);
  }, [selection]);

  // Undo, redo and zoom from the keyboard. A laptop reader annotating with a
  // trackpad reaches for these before they reach for the toolbar.
  useEffect(() => {
    if (!pdfDoc) return undefined;
    const onKey = (e) => {
      const t = e.target;
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      // Escape is handled BEFORE the typing guard. Opening search focuses its
      // box, so with the guard first the one key that closes things stopped
      // working exactly when the most chrome was open — found on production,
      // where the probe opened the panels in the order a person would.
      if (e.key === 'Escape' && (optionsOpen || menuOpen || searchOpen)) {
        e.preventDefault();
        if (optionsOpen || menuOpen) {
          // Return focus to whichever trigger opened the panel. Closing without
          // this dropped focus to BODY in all three engines, so a keyboard
          // reader lost their place in the toolbar — the search branch below
          // already did the right thing and this branch did not.
          const wasOptions = optionsOpen;
          setOptionsOpen(false);
          setMenuOpen(false);
          // The eraser has no swatch — its options panel is opened by tapping
          // the eraser button a second time, so that button is its trigger.
          // Querying only the swatch dropped focus to BODY for exactly the one
          // panel this branch was added to fix.
          const trigger = wasOptions
            ? (document.querySelector('.vmx-pdf-swatch')
              || document.querySelector('button[aria-label^="ยางลบ"]'))
            : document.querySelector('button[aria-label="เครื่องมืออื่น"]');
          trigger?.focus();
        } else {
          // Nothing else is open, so Escape is about the search. Close the row
          // and put the reader back on the button that opened it; the results
          // are kept, because someone who just found page 41 did not ask to
          // lose it. A search that has not answered yet is withdrawn, or it
          // would jump the reader to a page behind a row that is gone. Not
          // gated on `searching`: this effect does not re-run when it changes,
          // and withdrawing when nothing is pending is harmless.
          dropSearch();
          setSearchOpen(false);
          document.querySelector('button[aria-label="ค้นหาในเอกสาร"]')?.focus();
        }
        return;
      }
      if (typing) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redoLast(); else undoLast();
      } else if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault(); zoomIn();
      } else if (mod && e.key === '-') {
        e.preventDefault(); zoomOut();
      } else if (mod && e.key === '0') {
        e.preventDefault(); setZoomAt(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfDoc, currentPage, redoStack, strokesByPage, optionsOpen, menuOpen, searchOpen]);

  // There is deliberately NO JavaScript frame-height measurement any more.
  // Three generations of it each failed a different way: the first let the
  // window grow a second scrollbar, the second fought the ResizeObserver at
  // 60fps, the third accumulated phantom spill on iPad Safari (innerHeight
  // lies around the dynamic bars) until the reader was a strip on Palm's
  // real device — and a pure POSITION shift (Thai fonts settling shrinks the
  // header above) wakes no observer at all. While a document is open,
  // body.vmx-reading turns the app shell into a 100dvh flex column
  // (styles.css) and every level down to the page frame is flex:1/min-height
  // 0 — the browser re-solves the height natively on font load, bar dance,
  // rotation, everything, with nothing left to measure or get wrong.

  // ── Search ─────────────────────────────────────────────────
  // pdf.js already carries the text layer, so this needs no new dependency and
  // no server round trip: pull each page's text content once, cache it for the
  // document, and match against it.
  //
  // Extraction is incremental and abortable — a 300-page textbook must not
  // freeze the reader while it is read, and a change of document abandons the
  // read still running for the previous one. A second query joins the read in
  // progress rather than restarting it: the text belongs to the document, not
  // to the query that first asked for it.
  async function ensureText() {
    if (!pdfDoc) return [];
    const cached = textRef.current;
    if (cached.doc === pdfDoc && cached.hash === fileHash && cached.pages) return cached.pages;
    if (cached.doc === pdfDoc && cached.hash === fileHash && cached.pending) return cached.pending;
    const doc = pdfDoc;
    const hash = fileHash;
    const token = ++searchAbortRef.current;
    const pending = (async () => {
      const pages = [];
      let failed = false;
      for (let i = 1; i <= doc.numPages; i++) {
        if (token !== searchAbortRef.current) return pages;
        try {
          const page = await doc.getPage(i);
          const tc = await page.getTextContent();
          pages[i] = pageTextFromItems(tc.items);
        } catch {
          pages[i] = '';
          failed = true;
        }
      }
      // A page that could not be read (or a document destroyed under the
      // read) is not a page with no text. Caching it made every later search
      // miss what is on it, so an incomplete read answers this search only
      // and the next one reads again.
      if (token === searchAbortRef.current) {
        textRef.current = failed ? { hash: null, doc: null, pages: null } : { hash, doc, pages };
      }
      return pages;
    })();
    textRef.current = { hash, doc, pages: null, pending };
    return pending;
  }

  // The query in the box is the intent. Clearing or editing it while an older
  // search is still reading the document withdraws that search: it may neither
  // fill the results nor jump to a page when it finishes. The extraction is
  // left running, because the document will still need it.
  function dropSearch() {
    searchReqRef.current += 1;
    setSearching(false);
  }

  async function runSearch(q) {
    const needle = q.trim();
    // This submission is the one that may answer; an older one still running
    // is withdrawn by the same move.
    const req = ++searchReqRef.current;
    if (!needle) { setHits(null); setSearching(false); return; }
    setSearching(true);
    try {
      const pages = await ensureText();
      if (req !== searchReqRef.current) return;
      // lib/thai-search.js, not indexOf: a Thai word broken across pdf.js text
      // runs, a zero-width space, a decomposed สระอำ or a Thai digit each make
      // a plain substring match come back empty on text that is right there on
      // the slide.
      const found = searchPages(pages, needle);
      setHits(found);
      setHitIdx(0);
      if (found.length) goToPage(found[0].page);
    } finally {
      // A withdrawn search must not switch the newer one's busy state off.
      if (req === searchReqRef.current) setSearching(false);
    }
  }

  // Results, with each one marked according to whether this reader wrote on
  // that page, and optionally narrowed to those.
  const shownHits = (() => {
    if (!hits) return null;
    const marked = hits.map((h) => ({ ...h, mine: (strokesByPage[h.page] || []).length > 0 }));
    return onlyMine ? marked.filter((h) => h.mine) : marked;
  })();

  function gotoHit(delta) {
    if (!shownHits?.length) return;
    const next = (hitIdx + delta + shownHits.length) % shownHits.length;
    setHitIdx(next);
    goToPage(shownHits[next].page);
  }

  // A new document invalidates the extracted text, abandons any extraction
  // still running for the previous one, and withdraws a search waiting on it.
  // The same file opened again is a new document too, so pdfDoc is a dep.
  useEffect(() => {
    searchAbortRef.current += 1;
    searchReqRef.current += 1;
    textRef.current = { hash: null, doc: null, pages: null };
    setQuery('');
    setHits(null);
    setSearching(false);
  }, [fileHash, pdfDoc]);

  // Choosing a tool closes whatever was open. The colour panel is hidden while
  // the eraser is selected, so leaving `optionsOpen` true meant it sprang back
  // by itself the moment the reader picked the pen up again.
  // Swap strokes on one page: `removeIds` leave (tombstoned, so every device
  // drops them), `add` join at the top of the page. The one write path for
  // every lasso action, its undo and its redo.
  function replaceOnPage(page, removeIds, add) {
    const gone = new Set(removeIds);
    const before = (latestRef.current.strokesByPage || {})[page] || [];
    const after = [...before.filter((st) => !gone.has(st.id)), ...add];
    setStrokesByPage((prev) => {
      const list = prev[page] || [];
      const nextList = [...list.filter((st) => !gone.has(st.id)), ...add];
      const next = { ...prev, [page]: nextList };
      if (page === drawPageRef.current) currentStrokesRef.current = nextList;
      redrawOverlay(nextList, page);
      scheduleSave(next, addTomb(...removeIds));
      return next;
    });
    lastStrokePageRef.current = page;
    return after[after.length - 1]?.id ?? null; // the page's top stroke afterwards
  }

  // Text tool: a tap on a note opens it for editing, a tap on blank paper
  // starts a new one, and a tap while one is open just closes it (the way a
  // tap away ends typing everywhere else).
  function openTextAt(page, at, canvas) {
    if (textEdit) { if (document.activeElement?.blur) document.activeElement.blur(); return; }
    const list = (latestRef.current.strokesByPage || {})[page] || [];
    const rect = canvas?.getBoundingClientRect?.();
    const ctx = rect ? document.createElement('canvas').getContext('2d') : null;
    const hit = ctx ? textNoteAt(list, at, rect.width, rect.height, ctx) : null;
    if (hit) {
      redrawOverlay(list.filter((st) => st.id !== hit.id), page); // the editor shows it instead
      setTextEdit({ page, note: hit, replaceId: hit.id });
      return;
    }
    setTextEdit({ page, note: { points: [at], text: '', color: resolveToolColor('pen'), size, w: Math.min(0.5, 1 - at[0]) }, replaceId: null });
  }

  function closeText(edit, text) {
    setTextEdit(null);
    const list = (latestRef.current.strokesByPage || {})[edit.page] || [];
    const old = edit.replaceId ? list.find((st) => st.id === edit.replaceId) : null;
    const { color, size: sz, w } = edit.note;
    const note = text == null ? null : makeTextNote(edit.note.points[0], text, { id: newStrokeId(), color, size: sz, w });
    // Cancelled, or nothing changed: put the page back as it was.
    if (text == null || (!note && !old) || (old && note && note.text === old.text)) {
      redrawOverlay(list, edit.page);
      return;
    }
    const tailId = replaceOnPage(edit.page, old ? [old.id] : [], note ? [note] : []);
    // An edit undoes back to the old text, as one step.
    if (old) {
      lassoOpsRef.current = [...lassoOpsRef.current, {
        page: edit.page, tailId, removed: [old], added: note ? [note.id] : [], addedStrokes: note ? [note] : [],
      }].slice(-40);
    }
    setRedoStack([]);
  }

  // Apply one lasso action to the selected strokes. `make` turns each
  // selected stroke into its replacement(s); returning [] deletes it.
  function lassoApply(make, { keep = false, select = true } = {}) {
    const sel = selection;
    if (!sel) return;
    const list = (latestRef.current.strokesByPage || {})[sel.page] || [];
    const picked = list.filter((st) => sel.ids.includes(st.id));
    if (!picked.length) { setSelection(null); return; }
    const added = picked.flatMap((st) => make(st));
    const removeIds = keep ? [] : picked.map((st) => st.id);
    const tailId = replaceOnPage(sel.page, removeIds, added);
    lassoOpsRef.current = [...lassoOpsRef.current, {
      page: sel.page, tailId, removed: keep ? [] : picked, added: added.map((st) => st.id), addedStrokes: added,
    }].slice(-40);
    setRedoStack([]);
    setLassoPreview(null);
    setSelection(select && added.length ? { page: sel.page, ids: added.map((st) => st.id), box: boundsOf(added, 0.01) } : null);
  }

  const lassoMove = (t) => lassoApply((st) => [transformStroke(st, t, newStrokeId())]);
  const lassoRecolor = (rgb) => lassoApply((st) => [{ ...st, id: newStrokeId(), color: rgb }]);
  const lassoDuplicate = () => lassoApply((st) => [transformStroke(st, { dx: 0.02, dy: 0.02 }, newStrokeId())], { keep: true });
  const lassoDelete = () => {
    const n = selection?.ids.length || 0;
    lassoApply(() => [], { select: false });
    if (n) showToast(`ลบ ${n} เส้นแล้ว กดย้อนกลับเพื่อเอาคืน`, 3000);
  };

  // While a move or resize is dragged, the page shows the ink where it will
  // land, painted from the same strokes with the preview applied.
  function lassoPreviewChange(t) {
    setLassoPreview(t);
    const sel = selection;
    if (!sel) return;
    const list = (latestRef.current.strokesByPage || {})[sel.page] || [];
    const shown = t ? list.map((st) => (sel.ids.includes(st.id) ? transformStroke(st, t, st.id) : st)) : list;
    redrawOverlay(shown, sel.page);
  }

  // Tapes, counted over the whole document for the toolbar's peel-all button.
  const tapesOn = (n) => (strokesByPage[n] || []).filter(isTape);
  const allTapeIds = Object.values(strokesByPage).flatMap((list) => (list || []).filter(isTape).map((t) => t.id));
  const tapeCount = allTapeIds.length;
  const peeledCount = allTapeIds.filter((id) => peeled.has(id)).length;
  function toggleTape(id) {
    setPeeled((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  function toggleAllTapes() {
    setPeeled(peeledCount === tapeCount ? new Set() : new Set(allTapeIds));
  }

  // Said once per device, the first time a tool is picked for a finger: from here one finger writes.
  function sayTwoFingers() {
    if (penOnly || !window.matchMedia?.('(pointer: coarse)').matches) return;
    try {
      if (localStorage.getItem(WRITE_HINT_KEY)) return;
      localStorage.setItem(WRITE_HINT_KEY, '1');
    } catch { return; }
    showToast('นิ้วเดียวเขียน สองนิ้วเลื่อนและซูม กดรูปมือเพื่อกลับไปอ่าน', 5000);
  }

  // A touch on the page puts away what lies over it.
  function closePanes() {
    if (optionsOpen) setOptionsOpen(false);
    if (menuOpen) setMenuOpen(false);
    if (sidebarOpen && pagesAreADrawer()) setSidebarOpen(false);
  }

  function pickTool(next) {
    // Tapping the tool already in hand opens its options — the way every
    // notes app does it, and the eraser's only door (it has no swatch).
    if (tool === next) {
      setOptionsOpen((v) => !v);
      setMenuOpen(false);
      return;
    }
    setTool(next);
    if (next === 'read') setHandForPen(sawPen);
    else if (next !== 'eraser') lastPenToolRef.current = ['pen', 'highlighter'].includes(next) ? next : lastPenToolRef.current;
    if (next !== 'read' && next !== 'text') sayTwoFingers();
    if (next !== 'lasso') { setSelection(null); setLassoLoop(null); }
    if (next !== 'tape') setTapeDraft(null);
    setOptionsOpen(false);
    setMenuOpen(false);
  }

  // ── Export ─────────────────────────────────────────────────
  async function readOriginalBytes() {
    // The signed link is minted against fixed hour boundaries and the service
    // worker caches by content hash, so this is normally a cache hit rather
    // than a second download. An expired link is minted again once.
    return readSourceBytes(sourceRef.current);
  }

  async function runExport(annotatedOnly) {
    if (exporting) return;
    setMenuOpen(false);
    const pagesWithInk = Object.values(strokesByPage).filter((a) => a?.length).length;
    if (pagesWithInk === 0) {
      showToast('ยังไม่มีรอยเขียนในเอกสารนี้ ลองเขียนก่อนแล้วค่อยส่งออก', 4000);
      return;
    }
    setExporting({ done: 0, total: pagesWithInk });
    try {
      const bytes = await readOriginalBytes();
      const blob = await exportAnnotatedPdf({
        bytes,
        strokesByPage,
        annotatedOnly,
        // The reader's own renderer, so an exported page cannot look
        // different from the page it was copied off.
        paint: (ctx, strokes, w, h, scale) => {
          for (const st of strokes) drawStroke(ctx, st, w, h, scale);
        },
        onProgress: (done, total) => setExporting({ done, total }),
      });
      const name = exportFileName(fileName, annotatedOnly);
      const app = typeof navigator !== 'undefined' ? inAppBrowser(navigator.userAgent) : null;
      if (app) {
        // An app's own browser drops a download link without a word, so never
        // claim the file was saved there: hand it to the share sheet when the
        // browser has one for files, else say where it can be saved.
        const file = typeof File === 'function' ? new File([blob], name, { type: 'application/pdf' }) : null;
        if (file && navigator.canShare?.({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: name });
          } catch (err) {
            if (err?.name !== 'AbortError') showToast('ส่งไฟล์ไม่สำเร็จ เปิดหน้านี้ใน Chrome หรือ Safari แล้วส่งออกอีกครั้ง', 6000);
          }
          return;
        }
        showToast(`${APP_NAMES[app] || 'เบราว์เซอร์ในแอป'} บันทึกไฟล์ไม่ได้ เปิดหน้านี้ใน Chrome หรือ Safari แล้วส่งออกอีกครั้ง`, 7000);
        return;
      }
      downloadBlob(blob, name);
      showToast('ส่งออกไฟล์แล้ว', 3000);
    } catch (e) {
      console.error('[pdf-annotate] export failed:', e);
      showToast(e?.code === 'no-annotations'
        ? 'ยังไม่มีรอยเขียนในเอกสารนี้'
        : thaiError(e, 'ส่งออกไฟล์ไม่สำเร็จ ลองใหม่อีกครั้ง'), 5000);
    } finally {
      setExporting(null);
    }
  }

  // Positions and sizes the hover ring imperatively. Reads the CURRENT tool
  // state because it is only ever called from the handler trampoline, whose
  // closure is refreshed every render.
  function hoverRing(x, y) {
    const el = hoverRingRef.current;
    if (!el) return;
    if (x == null) { el.style.display = 'none'; return; }
    if (tool === 'read' && handForPen) { el.style.display = 'none'; return; }
    const nib = tool === 'read' ? lastPenToolRef.current : tool;
    const d = Math.max(8, size * (nib === 'highlighter' ? 4.5 : nib === 'eraser' ? 4 : 1) * pageScale);
    const col = nib === 'eraser' ? '#ffffff' : resolveToolColor(nib);
    el.style.display = 'block';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.width = d + 'px';
    el.style.height = d + 'px';
    el.style.borderRadius = nib === 'highlighter' ? '3px' : '50%';
    el.style.borderColor = col;
  }

  // ── Zoom ───────────────────────────────────────────────────
  // Sizing the pages by hand, wheel or button is lib/reader/stage.js: it holds
  // the point under the fingers through the zoom. What is held here is the
  // place on the page when the pages change size for another reason: a turned
  // phone, the thumbnail rail, or the pages above the one a document opens at
  // getting their own size.
  const zoomAnchorRef = useRef(null);
  const holdingRef = useRef(null); // ends the hold under way

  // The frame is the scroller now, but a layout where it is not (a very short
  // window, an older cached build) must still zoom sensibly rather than
  // silently do nothing — so ask which element is really scrolling.
  function scroller() {
    const wrap = wrapperRef.current;
    if (wrap && wrap.scrollHeight > wrap.clientHeight + 1) return wrap;
    if (wrap && wrap.scrollWidth > wrap.clientWidth + 1) return wrap;
    return document.scrollingElement || document.documentElement;
  }

  function captureAnchor(clientX, clientY) {
    const wrap = wrapperRef.current;
    if (!wrap) return;
    const r = wrap.getBoundingClientRect();
    // Anchor in frame-viewport space; fall back to the middle of what is on
    // screen when the gesture has no natural point (the toolbar buttons).
    const ax = clientX == null ? r.width / 2 : clientX - r.left;
    const ay = clientY == null ? r.height / 2 : clientY - r.top;
    // The page row under (or nearest to) the anchor point. Anchoring to a
    // page rather than to a fraction of the whole column is what survives 51
    // rows resizing asynchronously after the zoom.
    const px = r.left + ax;
    const py = r.top + ay;
    let best = null;
    for (const row of wrap.querySelectorAll('[data-page]')) {
      const b = row.getBoundingClientRect();
      const d = py < b.top ? b.top - py : py > b.bottom ? py - b.bottom : 0;
      if (!best || d < best.d) best = { d, row, b };
      if (d === 0) break;
    }
    if (!best) return;
    zoomAnchorRef.current = {
      ax,
      ay,
      page: Number(best.row.dataset.page),
      fx: (px - best.b.left) / Math.max(1, best.b.width),
      fy: (py - best.b.top) / Math.max(1, best.b.height),
      until: performance.now() + 5000, // a safety bound, not the normal exit
    };
  }

  // A jump to one zoom keeps the point under the pointer, or the middle of the frame, where it is.
  function setZoomAt(next, clientX, clientY) {
    if (next !== zoomRef.current) stage.to(next, clientX, clientY);
  }

  // Restores the anchor after the pages changed size. Measured in client space and applied as
  // a DELTA each frame — wherever the row currently is versus wherever the
  // anchor says it should be — which is immune to padding, borders and
  // whatever else sits between the frame's scroll origin and the row. The
  // loop runs until the row's height and place have been stable for a few frames.
  // A landing (landOn, above) also waits for every page before it to have its own size.
  function holdAnchor() {
    const a = zoomAnchorRef.current;
    const wrap = wrapperRef.current;
    holdingRef.current?.();
    if (!a || !wrap) return undefined;
    let raf = 0;
    let lastH = -1;
    let stable = 0;
    // Holding the reader's place must never fight the reader. Any real input
    // ends the restore immediately — they have taken over.
    let done = false;
    const stop = () => { done = true; cancelAnimationFrame(raf); zoomAnchorRef.current = null; };
    const place = () => {
      if (done) return;
      const row = wrap.querySelector(`[data-page="${a.page}"]`);
      let settled = false;
      if (row) {
        const rw = wrap.getBoundingClientRect();
        const rb = row.getBoundingClientRect();
        const from = wrap.scrollTop;
        wrap.scrollTop += (rb.top + a.fy * rb.height) - (rw.top + a.ay);
        wrap.scrollLeft += (rb.left + a.fx * rb.width) - (rw.left + a.ax);
        const unsized = a.landing ? wrap.querySelector('[data-page]:not([data-sized])') : null;
        const above = unsized && Number(unsized.dataset.page) < a.page;
        stable = !above && Math.abs(rb.height - lastH) < 0.5 && Math.abs(wrap.scrollTop - from) < 1 ? stable + 1 : 0;
        lastH = rb.height;
        settled = stable >= 3;
      }
      if (!settled && performance.now() < a.until) {
        raf = requestAnimationFrame(place);
      } else {
        zoomAnchorRef.current = null;
      }
    };
    const opts = { passive: true };
    wrap.addEventListener('wheel', stop, opts);
    wrap.addEventListener('pointerdown', stop, opts);
    window.addEventListener('keydown', stop, opts);
    const end = () => {
      if (holdingRef.current === end) holdingRef.current = null;
      cancelAnimationFrame(raf);
      wrap.removeEventListener('wheel', stop, opts);
      wrap.removeEventListener('pointerdown', stop, opts);
      window.removeEventListener('keydown', stop, opts);
    };
    holdingRef.current = end;
    place();
    return end;
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(holdAnchor, [fitScale]);

  function zoomIn() {
    setZoomAt(ZOOM_STEPS.find((v) => v > zoomRef.current + 0.001) ?? zoomRef.current);
  }
  function zoomOut() {
    setZoomAt([...ZOOM_STEPS].reverse().find((v) => v < zoomRef.current - 0.001) ?? zoomRef.current);
  }
  const canRedo = redoStack.length > 0 && redoStack[redoStack.length - 1].page === currentPage;
  // Stable identities through a ref trampoline: the handler functions close
  // over fresh state every render, but the OBJECT handed to the pages never
  // changes — which is what lets React.memo skip all of them when this view
  // re-renders for a toast, a sync badge, or a panel.
  const handlersRef = useRef({});
  inkEngine.setHost(inkHost());
  handlersRef.current = {
    onPointerDown: inkEngine.onPointerDown,
    onPointerMove: inkEngine.onPointerMove,
    onPointerUp: inkEngine.onPointerUp,
    hoverRing, lassoDelete, lassoDuplicate,
    reading: tool === 'read' || penOnly,
    penMoves: tool === 'read' && handForPen,
  };
  // A finger scrolls the frame while nothing is drawn with it. A text goes where it taps, not where it drags.
  const fingersScroll = tool === 'read' || tool === 'text' || penOnly;
  const pageHandlers = useMemo(() => ({
    onPointerDown: (e) => handlersRef.current.onPointerDown(e),
    onPointerMove: (e) => handlersRef.current.onPointerMove(e),
    onPointerUp: (e) => handlersRef.current.onPointerUp(e),
    onPointerCancel: (e) => handlersRef.current.onPointerUp(e),
    onPointerLeave: (e) => { handlersRef.current.hoverRing(null); handlersRef.current.onPointerUp(e); },
    onPointerOut: (e) => { if (e.pointerType === 'pen') handlersRef.current.hoverRing(null); },
  }), []);
  const activeColor = (() => {
    if (tool === 'highlighter') {
      if (hlColor === 'custom' && customHl) return { id: 'custom', rgb: customHl, name: 'กำหนดเอง' };
      return HL_COLORS.find((c) => c.id === hlColor) || HL_COLORS[0];
    }
    if (color === 'custom' && customPen) return { id: 'custom', rgb: customPen, name: 'กำหนดเอง' };
    return PEN_COLORS.find((c) => c.id === color) || PEN_COLORS[0];
  })();

  // Fingers, a trackpad and the wheel over the page: lib/reader/hand.js.
  const handRef = useRef(null);
  useEffect(() => {
    const frame = wrapperRef.current;
    if (!frame || !pdfDoc) return undefined;
    const hand = bindHand(frame, stage, () => handlersRef.current);
    handRef.current = hand;
    return () => { handRef.current = null; hand.off(); };
  }, [pdfDoc, stage]);

  // ── Drag & drop ────────────────────────────────────────────
  function onDragOver(e) {
    e.preventDefault();
    setDragging(true);
  }
  function onDragLeave() {
    setDragging(false);
  }
  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer?.files?.[0];
    if (f) ingestFile(f);
  }

  function onFilePicked(e) {
    const f = e.target.files?.[0];
    if (f) ingestFile(f);
    e.target.value = ''; // allow re-pick of same file
  }

  function pickRecent(hash) {
    const entry = recent.find((r) => r.hash === hash);
    if (!entry) return;
    setError(null);
    // A shelf document was never a file on this device, so asking for it back
    // through the file picker was a dead end: the student had opened it from
    // the web. Send them to the shelf, where one tap reopens it with the ink
    // still attached to the same hash.
    if (entry.slug && onOpenLibrary) {
      // Search the shelf by TITLE. The recent list stores "<title>.pdf" as the
      // file name, and the shelf index is built from title, description,
      // subject and topics — never the extension — so every term had to match
      // and ".pdf" matched nothing: the student arrived at an empty shelf with
      // the "เปิดล่าสุด" row hidden because a search was active.
      const title = (entry.fileName || '').replace(/\.pdf$/i, '');
      try { sessionStorage.setItem('vmx-library-q', title); } catch { /* storage disabled */ }
      // alertDialog, not the local toast: onOpenLibrary unmounts this view in
      // the same batch, so a toast rendered by this component never painted
      // and the student was thrown to the shelf with no explanation at all.
      alertDialog(`"${title}" เป็นเอกสารจากคลัง เปิดจากคลังเพื่อเขียนต่อได้เลย ลายเส้นเดิมยังอยู่`);
      onOpenLibrary();
      return;
    }
    // A personal file genuinely needs its bytes again — we never keep them.
    showToast(`เลือกไฟล์ "${entry.fileName}" อีกครั้งเพื่อเขียนต่อ`, 4000);
    fileInputRef.current?.click();
  }

  // Dropping the local record alone is not a deletion for a signed-in student:
  // the next open runs pullAndMerge, finds the untouched account copy and
  // writes every stroke back. Tombstone them first — the same two-phase set the
  // eraser and undo already use — so the removal is what travels, and an
  // offline device holding those strokes merges to "deleted" rather than
  // resurrecting them. The local record is dropped only once that removal is
  // durable; otherwise it stays (now ink-free) so the tombstones can still go.
  async function removeRecent(hash, ev) {
    ev?.stopPropagation?.();
    try {
      const record = peekAnnotations(hash) || await loadAnnotations(hash);
      const ids = [];
      for (const page of Object.values(record?.strokesByPage || {})) {
        for (const stroke of page || []) if (stroke?.id) ids.push(stroke.id);
      }
      if (ids.length || record?.deleted?.length) {
        const saved = await saveAnnotations(hash, {
          ...record,
          strokesByPage: {},
          deleted: [...(record?.deleted || []), ...ids],
        });
        if (!saved?.ok) { showToast('ลบรอยเขียนไม่สำเร็จ กรุณาลองอีกครั้ง'); return; }
        if (ownerId) {
          const pushed = await pushNow(hash, peekAnnotations(hash));
          if (!pushed?.ok) {
            refreshRecent();
            showToast('ลบรอยเขียนออกจากเครื่องแล้ว เชื่อมต่อแล้วกดลบอีกครั้งเพื่อลบออกจากบัญชี', 5000);
            return;
          }
        }
      }
      const result = await deleteAnnotations(hash);
      if (result?.ok) refreshRecent();
      else showToast('ลบลายเส้นในเครื่องไม่สำเร็จ กรุณาลองอีกครั้ง');
    } catch {
      showToast('ลบลายเส้นในเครื่องไม่สำเร็จ กรุณาลองอีกครั้ง');
    }
  }

  async function recoverLegacy() {
    const hash = fileHash;
    if (!(await confirmDialog({ title: 'นำเข้าลายเส้นเดิม?',
      body: 'ทำต่อเฉพาะเมื่อเป็นงานของคุณ ลายเส้นจะรวมกับเอกสารของบัญชีที่เปิดอยู่นี้',
      confirmLabel: 'ยืนยันว่าเป็นงานของฉันและนำเข้า' }))) return;
    if (latestRef.current.fileHash !== hash) return;
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = null;
    const saved = await saveAnnotations(hash, latestRef.current);
    if (!saved.ok) { showToast('ยังบันทึกลายเส้นปัจจุบันไม่ได้ กรุณาลองนำเข้าอีกครั้ง'); return; }
    const result = await claimLegacyAnnotations(hash, ownerId);
    if (!result.ok) { showToast('นำเข้าไม่สำเร็จ ลายเส้นต้นฉบับยังถูกเก็บไว้ กรุณาลองใหม่'); return; }
    if (latestRef.current.fileHash !== hash) return;
    // A slow IndexedDB transaction must not replace work drawn while recovery
    // was in flight. Include current strokes/tombstones and replace any older
    // pending autosave with this merged record, as pullLatest does.
    const rec = mergeRecords(result.record, {
      ...latestRef.current, hash, ownerId, lastPage: latestRef.current.currentPage, lastOpened: Date.now(),
    });
    latestRef.current = { ...latestRef.current, strokesByPage: rec.strokesByPage || {}, deleted: rec.deleted || [] };
    setDeleted(rec.deleted || []);
    setStrokesByPage(rec.strokesByPage || {});
    currentStrokesRef.current = rec.strokesByPage?.[drawPageRef.current] || [];
    setLegacyAvailable(false);
    scheduleSave(rec.strokesByPage || {}, rec.deleted || []);
    schedulePush(hash, rec);
    showToast('นำเข้าลายเส้นเดิมแล้ว');
  }

  function backToEmpty() {
    // Flush, do not cancel. Cancelling here is what threw away a stroke made
    // in the half second before leaving.
    flushRef.current?.();
    // A library document has no local file behind it, so the drag-drop empty
    // state would be a dead end — send the reader back where they came from.
    if (onExit) { saveNow(); onExit(); return; }
    setPdfDoc(null);
    setFileHash(null);
    setFileName('');
    setPageCount(0);
    setStrokesByPage({});
    setCurrentPage(1);
    setError(null);
    refreshRecent();
  }

  // The autosave is debounced 500 ms. Closing the tab, switching apps, or a
  // phone locking within that window used to drop whatever had just been
  // written — the exact moment a person is most likely to walk away. Flush on
  // the way out. `visibilitychange` is the only one of these that fires
  // reliably on iOS, which is the platform this matters most on.
  useEffect(() => {
    if (!pdfDoc || !fileHash) return undefined;
    // Reads latestRef, never the render's own values, and depends only on the
    // document — so it subscribes once per document instead of once per
    // stroke, and what it writes is always the newest thing there is.
    const flush = () => {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      const l = latestRef.current;
      if (!l.fileHash) return;
      // Writes whether or not a save was pending. A record written twice is
      // the same record; a record never written is an afternoon of notes.
      saveAnnotations(l.fileHash, {
        fileName: l.fileName,
        pageCount: l.pageCount,
        strokesByPage: l.strokesByPage,
        deleted: l.deleted,
        lastPage: l.currentPage,
      }).then((res) => {
        // The first stroke may leave before autosave has queued any upload.
        if (res?.ok) schedulePush(l.fileHash, peekAnnotations(l.fileHash));
        return flushPushes();
      }).catch(() => {});
    };
    flushRef.current = flush;
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
      // Leaving the reader is also a way out — going back to the shelf must
      // not discard a stroke made in the last half second.
      flush();
      flushRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfDoc, fileHash]);

  // Cleanup on unmount
  useEffect(() => () => {
    // An open still in flight has no reader left to publish to: withdraw it
    // and cancel its pdf.js load, so the worker and its requests go with it.
    supersedeOpen();
    motionRef.current.pen.free();
    releaseHighlighterCopy(hlCopyRef.current);
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
  }, []);

  // A notebook opens as the PDF the app makes for it, under its stable key,
  // so its ink survives the paper being made again with more pages.
  const notebookRef = useRef(null);
  const openNotebook = useCallback(async (nb, { page = 0 } = {}) => {
    const touched = updateNotebook(nb.id, {}); // "เปิดล่าสุด" on the shelf
    // A refused write means this notebook is not being kept: say so here.
    if (!touched) alertDialog(NOT_SAVED);
    nb = touched || nb;
    const bytes = await buildNotebookPdf({ paper: nb.paper, pages: nb.pages });
    notebookRef.current = nb;
    ingestRemote({
      bytes,
      sha256: notebookKey(nb.id),
      title: nb.title,
      fileName: `${nb.title}.pdf`,
      page,
      notebook: true,
    });
  }, [ingestRemote]);

  const addNotebookPage = useCallback(() => {
    const nb = notebookRef.current;
    if (!nb) return;
    if (nb.pages >= NOTEBOOK_MAX_PAGES) { showToast(`สมุดหนึ่งเล่มมีได้ ${NOTEBOOK_MAX_PAGES} หน้า`, 3000); return; }
    saveNow();
    const next = updateNotebook(nb.id, { pages: nb.pages + 1 });
    // A page the device refused to keep would vanish at the next open, with
    // anything written on it: add none, and say why.
    if (!next) { alertDialog(NOT_SAVED); return; }
    openNotebook(next, { page: next.pages });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNotebook, showToast]);

  useEffect(() => {
    // Range readers can still have requests in flight after leaving a large
    // document. Release the PDF worker and its network requests with the view.
    return () => { pdfDoc?.destroy?.().catch(() => {}); };
  }, [pdfDoc]);
  // The small pictures are this file's: another file starts with none.
  useEffect(() => {
    const small = smallRef.current;
    return () => { for (const c of small.values()) { c.width = 0; c.height = 0; } small.clear(); };
  }, [fileHash]);

  const annotatedPages = new Set(
    Object.entries(strokesByPage)
      .filter(([, arr]) => Array.isArray(arr) && arr.length > 0)
      .map(([k]) => Number(k))
  );

  // ── A shelf deck on its way ────────────────────────────────
  // It used to wait under the personal-file dropzone ("เปิด PDF แล้วเขียนทับได้เลย",
  // "เลือกไฟล์ PDF"), with the progress and the retry pushed under a phone's
  // bottom bar. Now the deck's own title, the progress and, if it fails, every
  // way to the file sit at the top.
  if (!pdfDoc && initialDoc) {
    const shown = openedDoc || initialDoc;
    const app = typeof navigator !== 'undefined' ? inAppBrowser(navigator.userAgent) : null;
    // The address has dropped a link's page by now; the system browser gets it back.
    const exitHref = app && typeof window !== 'undefined'
      ? externalUrl(app, initialDoc.slug ? new URL(readerUrl(initialDoc.slug, initialDoc.page), window.location.href).href : window.location.href)
      : null;
    const fallback = typeof shown.resolve === 'function';
    const savesHere = fallback && !app && !shown.rangeSupported;
    const fail = (e) => setError(thaiError(e, 'เปิดไฟล์ไม่สำเร็จ ลองใหม่อีกครั้ง'));
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
        <BackBar onBack={onExit || goHome} label={onExit ? exitLabel : 'หน้าแรก'} />
        <div className="vmx-doc-opening">
          <h1>{shown.title ? displayDocTitle(shown.title) : 'เอกสารจากคลัง'}</h1>
          {error ? (
            <div className="vmx-error vmx-pdf-open-error" role="alert">
              <p style={{ margin: 0 }}>{error}</p>
              <div className="vmx-doc-opening-actions">
                <button type="button" className="vmx-btn vmx-btn-primary vmx-btn-sm" onClick={() => ingestRemote(initialDoc)}>ลองเปิดอีกครั้ง</button>
                {/* Chrome on Android shows a PDF's tab wholly grey until its
                    last byte is in, so there the download stands alone. */}
                {fallback && !(savesHere && /Android/.test(navigator.userAgent)) && (
                  <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => { openDocInTab(shown.resolve).catch(fail); }}>
                    เปิดไฟล์ต้นฉบับ
                  </button>
                )}
                {/* App browsers do not save files (VetMock AI hides this too). An
                    archive copy is read by range from another origin, which no
                    download link can name: its tab saves it. */}
                {savesHere && (
                  <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm"
                    onClick={() => { downloadDocFile(shown.resolve, shown.mime && shown.mime !== 'application/pdf' ? '' : shown.fileName).catch(fail); }}>
                    ดาวน์โหลดไฟล์
                  </button>
                )}
              </div>
              {app && (exitHref
                ? <div className="vmx-doc-opening-actions"><a className="vmx-btn vmx-btn-ghost vmx-btn-sm" href={exitHref}>เปิดในเบราว์เซอร์</a></div>
                : <p style={{ margin: 'var(--space-3) 0 0' }}>ตอนนี้เปิดอยู่ในแอป {APP_NAMES[app] || 'อื่น'} กดปุ่มเมนู (⋯ หรือ ⋮) ที่มุมจอ แล้วเลือกเปิดในเบราว์เซอร์</p>)}
            </div>
          ) : (
            <OpeningPage sha16={openingAt ? shown.sha256 : null} page={openingAt} title={displayDocTitle(shown.title || '')}>
              <DocLoading progress={downloadProgress} text={loadingMsg || 'กำลังเปิดเอกสาร…'} />
            </OpeningPage>
          )}
        </div>
        {toast && <Toast text={toast} />}
      </div>
    );
  }

  // ── Empty state ────────────────────────────────────────────
  if (!pdfDoc) {
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: 720, marginInline: 'auto' }}>
        <BackBar onBack={onExit || goHome} label={onExit ? exitLabel : 'หน้าแรก'} />
        <div style={{ paddingBottom: 24, width: '100%' }}>
          <div style={{ fontSize: 14, fontFamily: 'var(--vmx-sans)', color: 'var(--clr-ink-soft)' }}>
            สไลด์บรรยาย และตำรา
          </div>
          <h1 style={{ margin: '6px 0 4px', fontSize: 22 }}>เปิด PDF แล้วเขียนทับได้เลย</h1>
          <p style={{ color: 'var(--clr-ink-soft)', fontSize: 14, margin: '0 0 16px' }}>
            ลากไฟล์มาวางหรือกดเลือกไฟล์ รอยเขียนบันทึกให้เองในเครื่อง
            และถ้าเข้าสู่ระบบไว้จะตามไปทุกเครื่องด้วย ส่วนตัวไฟล์ PDF ไม่ได้ถูกเก็บไว้
            จึงต้องเลือกไฟล์เดิมอีกครั้งเมื่อจะเขียนต่อ
          </p>

          <div
            className="vmx-pdf-dropzone"
            data-dragging={dragging || undefined}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
          >
            <span aria-hidden="true" style={{ color: 'var(--clr-ink-soft)' }}>
              <NavIcon name="files" size={30} />
            </span>
            <strong style={{ fontSize: 15 }}>ลาก PDF มาวางที่นี่</strong>
            <span style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>ไฟล์ขนาดไม่เกิน {SIZE_HARD_MB} MB</span>
            <button type="button" className="vmx-btn vmx-btn-primary" onClick={() => fileInputRef.current?.click()}>
              เลือกไฟล์ PDF
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={onFilePicked}
              style={{ display: 'none' }}
            />
          </div>

          {!initialDoc && <NotebookShelf onOpen={(nb) => openNotebook(nb)} />}

          {!onExit && onOpenLibrary && (
            <div className="vmx-pdf-library-link">
              <span>หาเอกสารสำหรับอ่านอยู่?</span>
              <button type="button" className="vmx-btn vmx-btn-ghost" onClick={onOpenLibrary}>เปิดคลังเอกสาร</button>
            </div>
          )}

          {error && (
            <div className="vmx-error vmx-pdf-open-error" role="alert">
              {error}
            </div>
          )}

          {loading && (
            <div style={{ marginTop: 16, textAlign: 'center', color: 'var(--clr-ink-soft)', fontSize: 14 }}>
              <DocLoading progress={downloadProgress} text={loadingMsg || 'กำลังประมวลผล…'} />
            </div>
          )}

          {recent.length > 0 && (
            <div style={{ marginTop: 24 }}>
              <div style={{ fontSize: 14, fontFamily: 'var(--vmx-sans)', color: 'var(--clr-ink-soft)', marginBottom: 8 }}>
                ไฟล์ล่าสุด และรอยเขียนที่บันทึกไว้
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {recent.map((r) => (
                  <li key={r.hash}>
                    <div
                      onClick={() => pickRecent(r.hash)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickRecent(r.hash); } }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 12px',
                        minHeight: 44,
                        borderRadius: 8,
                        border: '1px solid var(--clr-border, #e1ddd2)',
                        background: 'var(--clr-bg, #fff)',
                        cursor: 'pointer',
                      }}
                    >
                      <span aria-hidden="true" style={{ color: 'var(--clr-ink-soft)', display: 'flex' }}>
                        <NavIcon name="files" size={18} />
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.fileName}</div>
                        <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>
                          {r.pageCount} หน้า, เขียนไว้ {r.annotatedPageCount} หน้า, {fmtDate(r.lastOpened)}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="vmx-btn vmx-btn-ghost vmx-btn-sm"
                        onClick={(e) => removeRecent(r.hash, e)}
                        title="ลบรอยเขียนของไฟล์นี้"
                        aria-label={`ลบรอยเขียนของ ${r.fileName}`}
                      ><NavIcon name="trash" size={16} /></button>
                    </div>
                  </li>
                ))}
              </ul>
              <p style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginTop: 8 }}>
                เบราว์เซอร์เก็บตัวไฟล์ PDF ไว้ให้ไม่ได้ เลือกไฟล์เดิมอีกครั้งแล้วรอยเขียนจะกลับมาเอง
              </p>
            </div>
          )}
        </div>
        {toast && <Toast text={toast} />}
      </div>
    );
  }

  // ── Viewing state ──────────────────────────────────────────
  return (
    <div ref={rootRef} className={`vmx-reader vmx-fs-target${fullscreen.on ? ' is-fullscreen' : ''}`}>
      <BackBar onBack={backToEmpty} label={onExit ? exitLabel : 'เปลี่ยน PDF'} subtitle={fileName} named />
      {legacyAvailable && (
        <div role="status" style={{ padding: 12, background: 'var(--clr-surface)', color: 'var(--clr-ink)', fontSize: 14 }}>
          <p style={{ margin: '0 0 8px' }}>พบลายเส้นเวอร์ชันเก่าในเครื่องที่ยังไม่ได้ระบุเจ้าของ</p>
          <button type="button" className="vmx-btn vmx-btn-ghost" onClick={recoverLegacy}>นำเข้าลายเส้นของฉัน</button>
        </div>
      )}
      {/* Toolbar — one row.
          It used to be a wall of labelled chips: 207 px tall on a phone, which
          with the search row put 264 px of chrome above an 812 px screen
          before any of the document showed. Tools are icons with accessible
          names, the two settings that belong to a tool live in a popover
          behind its own swatch, and the actions nobody reaches for mid-stroke
          moved into an overflow menu. */}
      <div className="vmx-pdf-toolbar">
        <div className="vmx-pdf-tools">
        <ToolButton icon="hand" label="อ่าน เลื่อนและซูมโดยไม่เขียน" active={tool === 'read'}
          onClick={() => { if (tool !== 'read') pickTool('read'); }} />
        <ToolButton icon="pen" label="ปากกา" active={tool === 'pen'} onClick={() => pickTool('pen')} />
        <ToolButton icon="highlighter" label="ปากกาไฮไลต์" active={tool === 'highlighter'} onClick={() => pickTool('highlighter')} />
        <ToolButton
          icon="eraser"
          label={tool === 'eraser' ? 'ยางลบ, แตะซ้ำเพื่อเลือกโหมดลบ' : 'ยางลบ'}
          active={tool === 'eraser'}
          onClick={() => pickTool('eraser')}
        />
        <ToolButton icon="undo" label="ย้อนกลับ" onClick={undoLast} disabled={(strokesByPage[undoPage()] || []).length === 0 && !lassoOpsRef.current.length} />
        <ToolButton icon="redo" label="ทำซ้ำ" onClick={redoLast} disabled={!canRedo} />
        <span aria-hidden="true" className="vmx-pdf-rule" />
        <ToolButton icon="lasso" label="เลือกเส้น วาดวงล้อมแล้วย้าย ย่อขยาย เปลี่ยนสี หรือลบ" active={tool === 'lasso'}
          onClick={() => { if (tool !== 'lasso') pickTool('lasso'); }} />
        <ToolButton icon="text" label="ข้อความ แตะหน้าเพื่อพิมพ์ แตะข้อความเดิมเพื่อแก้" active={tool === 'text'}
          onClick={() => pickTool('text')} />
        <ToolButton icon="tape" label="เทปปิดคำตอบ ลากเป็นแถบเพื่อแปะ แตะเทปเพื่อลอกดู" active={tool === 'tape'}
          onClick={() => { if (tool !== 'tape') pickTool('tape'); }} />
        {tapeCount > 0 && (
          <button type="button" className="vmx-tape-count" onClick={toggleAllTapes}
            aria-label={peeledCount === tapeCount ? `ปิดเทปทั้ง ${tapeCount} แถบ` : `ลอกเทปทั้ง ${tapeCount} แถบ`}
            title={peeledCount === tapeCount ? 'ปิดคำตอบทั้งหมด' : 'ลอกดูทั้งหมด'}>
            {peeledCount}/{tapeCount}
          </button>
        )}

        <span aria-hidden="true" className="vmx-pdf-rule" />

        {/* Search sits ahead of the zoom cluster so that what scrolls out of a
            narrow viewport is only zoom — which pinch and Ctrl+wheel already
            cover — rather than the only way to find a page in a 100-page deck. */}
        {/* Closing the row withdraws a search still running, as Escape does;
            opening it has nothing pending to withdraw. */}
        <ToolButton icon="search" label="ค้นหาในเอกสาร" active={searchOpen}
          onClick={() => { dropSearch(); setSearchOpen((v) => !v); setTimeout(() => document.getElementById('vmx-pdf-search')?.focus(), 30); }} />

        <ToolButton icon="zoom-out" label="ย่อ" onClick={() => zoomOut()} disabled={zoom <= ZOOM_STEPS[0]} />
        <button
          type="button"
          className="vmx-btn vmx-btn-ghost vmx-btn-sm vmx-pdf-zoom"
          onClick={() => setZoomAt(1)}
          title="กลับไปพอดีความกว้าง"
        >{Math.round(zoom * 100)}%</button>
        <ToolButton icon="zoom-in" label="ขยาย" onClick={() => zoomIn()} disabled={zoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1]} />

        {sawPen && (
          <ToolButton
            icon="hand-off"
            label="รับเฉพาะปากกา วางมือบนจอได้ นิ้วใช้เลื่อนหน้า"
            active={penOnly}
            onClick={() => setPenOnly((v) => !v)}
          />
        )}

        <SyncBadge state={sync} />
        </div>
        {/* The colour in hand, the full screen and the way to everything else stay in place while the tools
            beside them scroll. The row does not wrap: that cost 264 px of chrome above the page. */}
        <div className="vmx-pdf-tools-end">
          {/* The swatch is both the current colour and the way to change it. */}
          {/* Tape has four washi colours and no size: one swatch that steps
              through them. The lasso has no colour of its own to show. */}
          {tool === 'tape' && (() => {
            const i = Math.max(0, TAPE_COLORS.findIndex((c) => c.rgb === tapeColor));
            const next = TAPE_COLORS[(i + 1) % TAPE_COLORS.length];
            return (
              <button type="button" className="vmx-pdf-swatch vmx-tape-swatch"
                aria-label={`สีเทป ${TAPE_COLORS[i].name} แตะเพื่อเปลี่ยนเป็น${next.name}`}
                onClick={() => setTapeColor(next.rgb)} style={{ '--tape': tapeColor }} />
            );
          })()}
          {tool !== 'read' && tool !== 'eraser' && tool !== 'lasso' && tool !== 'tape' && (
            <button
              type="button"
              className="vmx-pdf-swatch"
              aria-label={`สีและขนาด, ตอนนี้คือ ${activeColor.name} ขนาด ${size}`}
              aria-expanded={optionsOpen}
              aria-haspopup="dialog"
              onClick={() => setOptionsOpen((v) => !v)}
              data-tip={tool}
              style={{ '--ink': activeColor.rgb }}
            />
          )}
          <ToolButton icon={fullscreen.on ? 'fullscreen-exit' : 'fullscreen'}
            label={fullscreen.on ? 'ออกจากเต็มจอ' : 'เต็มจอ'} active={fullscreen.on}
            onClick={fullscreen.toggle} />
          <ToolButton icon="more" label="เครื่องมืออื่น" active={menuOpen}
            onClick={() => { setOptionsOpen(false); setMenuOpen((v) => !v); }} expanded={menuOpen} />
        </div>
      </div>

      {/* Search, opened from the toolbar rather than always present: on a
          phone every permanent row costs a twelfth of the screen. */}
      {searchOpen && (
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px',
        borderBottom: '1px solid var(--clr-border, #e1ddd2)',
        background: 'var(--clr-bg, #fff)', flexWrap: 'wrap',
      }}>
        <form
          onSubmit={(e) => { e.preventDefault(); runSearch(query); }}
          style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 200 }}
        >
          <label htmlFor="vmx-pdf-search" className="vmx-sr-only">ค้นหาในเอกสาร</label>
          <input
            id="vmx-pdf-search"
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); dropSearch(); if (!e.target.value.trim()) setHits(null); }}
            placeholder="ค้นหาในเอกสาร"
            style={{
              flex: 1, minWidth: 0, minHeight: 36, padding: '6px 10px',
              border: '1px solid var(--clr-border, #d8d3c4)', borderRadius: 8,
              background: 'var(--clr-surface, #fff)', color: 'var(--clr-ink)', fontSize: 16,
            }}
          />
          <button type="submit" className="vmx-btn vmx-btn-sm" disabled={searching || !query.trim()}>
            {searching ? 'กำลังค้น…' : 'ค้นหา'}
          </button>
          {searching && !fileWhole && (
            <span role="status" style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>ไฟล์ยังโหลดไม่ครบ จะค้นได้เมื่อโหลดครบ</span>
          )}
          <button
            type="button"
            className={`vmx-chip ${onlyMine ? 'active' : ''}`}
            aria-pressed={onlyMine}
            onClick={() => { setOnlyMine((v) => !v); setHitIdx(0); }}
            title="แสดงเฉพาะหน้าที่คุณเขียนไว้ ตำแหน่งรอยเขียนเก็บไว้แน่นอน ไม่ได้เดาจากลายมือ"
          >หน้าที่ผมเขียน</button>
        </form>
        {shownHits && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--clr-ink-soft)' }}>
            {shownHits.length === 0 ? (
              <span>{onlyMine ? 'ไม่พบคำนี้ในหน้าที่คุณเขียนไว้' : 'ไม่พบคำนี้ในเอกสาร'}</span>
            ) : (
              <>
                <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => gotoHit(-1)} aria-label="ผลก่อนหน้า">↑</button>
                <span style={{ fontFamily: 'var(--vmx-sans)', whiteSpace: 'nowrap' }}>
                  {hitIdx + 1}/{shownHits.length} หน้า {shownHits[hitIdx]?.page}
                  {shownHits[hitIdx]?.mine ? ' (เขียนไว้)' : ''}
                </span>
                {shownHits.some((h) => h.loose) && (
                  <span title="ไม่พบคำที่ตรงทุกตัว จึงค้นแบบไม่สนวรรณยุกต์และสระบน-ล่างให้">
                    เทียบแบบไม่สนวรรณยุกต์
                  </span>
                )}
                <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => gotoHit(1)} aria-label="ผลถัดไป">↓</button>
              </>
            )}
          </div>
        )}
      </div>
      )}
      {searchOpen && shownHits?.length > 0 && shownHits[hitIdx]?.quote && (
        <div style={{
          padding: '4px 12px 8px', fontSize: 14, color: 'var(--clr-ink-soft)',
          borderBottom: '1px solid var(--clr-border, #e1ddd2)',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>{shownHits[hitIdx].quote}</div>
      )}

      {/* Body — thumbnail rail + the scrolling column of pages */}
      <div className="vmx-pdf-body">
      {/* Colour, size and — for the eraser — mode, for the tool in hand. */}
      {optionsOpen && (
        <div
          role="dialog"
          aria-label={tool === 'eraser' ? 'โหมดและขนาดยางลบ' : 'สีและขนาดของเครื่องมือ'}
          className="vmx-pdf-pane"
        >
          {tool === 'eraser' ? (
            <div role="group" aria-label="โหมดยางลบ" style={{ display: 'flex', gap: 6 }}>
              {[
                { id: 'pixel', name: 'ลบเฉพาะที่ถู' },
                { id: 'stroke', name: 'ลบทั้งเส้นที่แตะ' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="vmx-btn vmx-btn-sm"
                  onClick={() => setEraserMode(m.id)}
                  aria-pressed={eraserMode === m.id}
                  style={{
                    borderRadius: 999,
                    border: eraserMode === m.id ? '2px solid var(--clr-ink, #222)' : '1px solid var(--clr-border, #d8d3c4)',
                    background: eraserMode === m.id ? 'var(--clr-surface-2, #efece3)' : 'transparent',
                    fontWeight: eraserMode === m.id ? 700 : 400,
                  }}
                >{m.name}</button>
              ))}
            </div>
          ) : (
            <>
              {(tool === 'highlighter' ? HL_COLORS : PEN_COLORS).map((c) => {
                const on = tool === 'highlighter' ? hlColor === c.id : color === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => (tool === 'highlighter' ? setHlColor(c.id) : setColor(c.id))}
                    title={c.name}
                    aria-label={`สี ${c.name}`}
                    aria-pressed={on}
                    style={{
                      width: 40, height: 40, minWidth: 40, padding: 8,
                      borderRadius: tool === 'highlighter' ? 8 : '50%',
                      border: on ? '2px solid var(--clr-ink, #222)' : '1px solid transparent',
                      background: c.rgb, backgroundClip: 'content-box',
                      cursor: 'pointer',
                    }}
                  />
                );
              })}
              {/* The custom slot: a native colour picker dressed as a swatch.
                  Until a colour has been mixed it shows a wheel. */}
              {(() => {
                const custom = tool === 'highlighter' ? customHl : customPen;
                const on = (tool === 'highlighter' ? hlColor : color) === 'custom';
                return (
                  <label
                    title="สีกำหนดเอง"
                    style={{
                      position: 'relative',
                      width: 40, height: 40, minWidth: 40, padding: 8,
                      borderRadius: tool === 'highlighter' ? 8 : '50%',
                      border: on ? '2px solid var(--clr-ink, #222)' : '1px solid var(--clr-border, #d8d3c4)',
                      background: custom || 'conic-gradient(#e74c3c, #f1c40f, #2ecc71, #3498db, #9b59b6, #e74c3c)',
                      backgroundClip: 'content-box',
                      cursor: 'pointer',
                      display: 'inline-block',
                    }}
                  >
                    <input
                      type="color"
                      aria-label="สีกำหนดเอง"
                      value={custom || '#7b3ff2'}
                      onInput={(e) => {
                        const v = e.target.value;
                        if (tool === 'highlighter') { setCustomHl(v); setHlColor('custom'); } else { setCustomPen(v); setColor('custom'); }
                      }}
                      style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                    />
                  </label>
                );
              })()}
            </>
          )}
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, flex: 1, minWidth: 160 }}>
            ขนาด
            <input
              type="range" min="1" max="10" value={size}
              onChange={(e) => setSize(parseInt(e.target.value, 10))}
              style={{ flex: 1, minWidth: 80 }}
            />
            <span style={{ fontFamily: 'var(--vmx-sans)', minWidth: 18, textAlign: 'right' }}>{size}</span>
          </label>
        </div>
      )}

      {/* The rest — deliberate actions, not things reached for mid-stroke. */}
      {menuOpen && (
        <div
          role="menu"
          aria-label="เครื่องมืออื่น"
          className="vmx-pdf-pane"
        >
          <button type="button" role="menuitem" className="vmx-btn vmx-btn-ghost vmx-btn-sm"
            onClick={() => { setSidebarOpen((o) => !o); setMenuOpen(false); }} aria-pressed={sidebarOpen}>
            {sidebarOpen ? 'ซ่อน' : 'แสดง'}หน้าทั้งหมด ({pageCount})
          </button>
          {fileHash?.startsWith('nb:') && (
            <button type="button" role="menuitem" className="vmx-btn vmx-btn-ghost vmx-btn-sm"
              onClick={() => { setMenuOpen(false); addNotebookPage(); }}>เพิ่มหน้ากระดาษ</button>
          )}
          <button type="button" role="menuitem" className="vmx-btn vmx-btn-ghost vmx-btn-sm"
            onClick={() => { saveNow(); setMenuOpen(false); }}>บันทึกเดี๋ยวนี้</button>
          <button type="button" role="menuitem" className="vmx-btn vmx-btn-ghost vmx-btn-sm"
            onClick={() => { clearPage(); setMenuOpen(false); }}
            disabled={(strokesByPage[currentPage] || []).length === 0}>ล้างรอยเขียนหน้านี้</button>
          <span aria-hidden="true" style={{ width: 1, alignSelf: 'stretch', background: 'var(--clr-border)' }} />
          <button type="button" role="menuitem" className="vmx-btn vmx-btn-ghost vmx-btn-sm"
            onClick={() => runExport(false)} disabled={!!exporting || annotatedPages.size === 0}>
            ส่งออกทั้งเล่มพร้อมรอยเขียน
          </button>
          <button type="button" role="menuitem" className="vmx-btn vmx-btn-ghost vmx-btn-sm"
            onClick={() => runExport(true)} disabled={!!exporting || annotatedPages.size === 0}>
            ส่งออกเฉพาะ {annotatedPages.size} หน้าที่เขียนไว้
          </button>
        </div>
      )}
        {/* overflow:hidden on the rail wrapper is load-bearing: the inner
            list is as tall as every thumbnail stacked (10,000px on a 51-page
            deck) and without the cage it blew the WHOLE PAGE out to that
            height — a window scrollbar on top of the frame's own, which is
            what made the reader feel both cut off and stiff. */}
        {sidebarOpen && (
          <div className="vmx-pdf-sidebar-wrap">
            <PdfThumbnailSidebar
              // Keyed by document: each thumbnail renders once and then
              // holds its raster, so opening a second file without leaving
              // the reader kept showing the first file's pages in the rail.
              key={fileHash || 'no-doc'}
              pdfDoc={pdfDoc}
              currentPage={currentPage}
              onPageSelect={(n) => { goToPage(n); if (pagesAreADrawer()) setSidebarOpen(false); }}
              annotatedPages={annotatedPages}
              queue={queue}
              wait={!firstUp}
            />
          </div>
        )}
        <div
          ref={wrapperRef}
          className="vmx-pdf-frame"
          data-tool={tool}
          data-fingers={fingersScroll ? 'scroll' : 'write'}
          onPointerDownCapture={closePanes}
        >
          {/* The column keeps the room its pages take while the stage inside it is scaled by a hand. Rows
              count their place from the stage, whose corner is the corner of what scrolls. */}
          <div className="vmx-pdf-column">
          <div ref={stageElRef} className="vmx-pdf-stage" style={{ padding: EDGE * zoom }}>
          {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
            <PdfPage
              key={`${fileHash}:${n}`}
              pdfDoc={pdfDoc}
              pageNum={n}
              scale={pageScale}
              zoom={zoom}
              guess={firstSize}
              wait={!firstUp && n !== currentPage}
              strokes={strokesByPage[n]}
              queue={queue}
              small={smallRef.current}
              onDrawn={pageDrawn}
              registerOverlay={registerOverlay}
              active={n === currentPage}
              handlers={pageHandlers}
              scrollRoot={wrapperRef}
              layer={tapesOn(n).length || tapeDraft?.page === n || textEdit?.page === n || (lassoLoop && drawPageRef.current === n) || selection?.page === n ? (pw, ph) => (
                <>
                {textEdit?.page === n && (
                  <TextNoteEditor key={textEdit.replaceId || 'new'} w={pw} h={ph} note={textEdit.note}
                    onCommit={(t) => closeText(textEdit, t)} onCancel={() => closeText(textEdit, null)} />
                )}
                <TapeLayer w={pw} h={ph} tapes={tapesOn(n)} peeled={peeled} onToggle={toggleTape}
                  draft={tapeDraft?.page === n ? tapeDraft.stroke : null} interactive={tool !== 'lasso' && tool !== 'text'} />
                {((lassoLoop && drawPageRef.current === n) || selection?.page === n) && (
                <LassoLayer
                  w={pw}
                  h={ph}
                  loop={drawPageRef.current === n ? lassoLoop : null}
                  selection={selection?.page === n ? selection : null}
                  preview={selection?.page === n ? lassoPreview : null}
                  colors={PEN_COLORS}
                  onPreview={lassoPreviewChange}
                  onCommit={lassoMove}
                  onRecolor={lassoRecolor}
                  onDuplicate={lassoDuplicate}
                  onDelete={lassoDelete}
                  onDone={() => { setSelection(null); setLassoPreview(null); }}
                />
                )}
                </>
              ) : null}
            />
          ))}
          </div>
          </div>
        </div>
        {/* Where the reader is: over the pages, so it costs them no room. */}
        <div className="vmx-pdf-pager" data-tool={tool}>
          <button type="button" onClick={() => goToPage(Math.max(1, currentPage - 1))} disabled={currentPage <= 1}><Way to="back" /> ก่อน</button>
          <button type="button" className="vmx-pdf-at" onClick={() => setSidebarOpen((o) => !o)} aria-expanded={sidebarOpen}
            title={sidebarOpen ? 'ซ่อนหน้าทั้งหมด' : 'แสดงหน้าทั้งหมด'}>
            หน้า <strong>{currentPage}</strong> / {pageCount}
          </button>
          <button type="button" onClick={() => goToPage(Math.min(pageCount, currentPage + 1))} disabled={currentPage >= pageCount}>ถัดไป <Way /></button>
        </div>
      </div>

      {/* Hovering-stylus ring. Purely a readout of where the nib is and how
          wide the current brush is — pointer-events off so it can never sit
          between the pen and the canvas. */}
      <div
        ref={hoverRingRef}
        aria-hidden="true"
        style={{
          display: 'none',
          position: 'fixed',
          transform: 'translate(-50%, -50%)',
          border: '1.5px solid #c0392b',
          boxShadow: '0 0 0 1px rgba(0,0,0,0.35)',
          pointerEvents: 'none',
          zIndex: 900,
        }}
      />

      {exporting && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
          }}
        >
          <div style={{ background: 'var(--clr-bg, #fff)', color: 'var(--clr-ink)', padding: '16px 20px', borderRadius: 10, minWidth: 240 }}>
            <div style={{ fontSize: 14, marginBottom: 8 }}>
              กำลังสร้างไฟล์ {exporting.done} / {exporting.total} หน้า
            </div>
            <div style={{ height: 6, borderRadius: 999, background: 'var(--clr-border, #e1ddd2)', overflow: 'hidden' }}>
              <div style={{
                height: '100%',
                width: `${Math.round((exporting.done / Math.max(1, exporting.total)) * 100)}%`,
                background: 'var(--vmx-color-accent, #4a6b4a)',
                transition: 'width 160ms linear',
              }} />
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', zIndex: 1000,
        }}>
          <div style={{ background: 'var(--clr-bg, #fff)', color: 'var(--clr-ink)', padding: 16, borderRadius: 8 }}>
            <DocLoading progress={downloadProgress} text={loadingMsg || 'กำลังโหลด…'} />
          </div>
        </div>
      )}
      {toast && <Toast text={toast} />}

      {/* Mobile: collapse the sidebar into a bottom sheet trigger */}
    </div>
  );
}

// An icon-only toolbar button. The name lives on aria-label and title rather
// than in visible text, which is what lets the whole toolbar be one row —
// grouped and separated the way an editor toolbar reads.
function ToolButton({ icon, label, active = false, disabled = false, onClick, expanded }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={expanded === undefined ? active : undefined}
      aria-expanded={expanded}
      className={`vmx-pdf-tool${active ? ' is-active' : ''}`}
    >
      <NavIcon name={icon} size={20} />
    </button>
  );
}

// Says what is true and nothing more. Signed out is not a failure and is not
// shown as one — the reader has always worked this way and still does.
function SyncBadge({ state }) {
  if (!state || state.status === 'off') return null;
  const label = state.status === 'syncing' ? 'กำลังซิงก์…'
    : state.status === 'idle' ? 'ซิงก์แล้ว'
      : state.status === 'too-big' ? 'ไฟล์นี้ใหญ่เกินซิงก์ เก็บในเครื่องนี้'
        : 'ซิงก์ไม่สำเร็จ เก็บในเครื่องนี้ไว้แล้ว';
  const tone = state.status === 'idle' ? 'var(--clr-ink-soft, #6b6b6b)'
    : state.status === 'syncing' ? 'var(--clr-ink-soft, #6b6b6b)'
      : '#8a1f15';
  return (
    <span
      role="status"
      aria-live="polite"
      title={state.reason || undefined}
      style={{ fontSize: 11, color: tone, fontFamily: 'var(--vmx-sans)', whiteSpace: 'nowrap' }}
    >{label}</span>
  );
}

// The loading status, shared by every place the reader waits for a file. Each
// part has its own place in normal flow: the bar (its paw rides inside the
// bar's own box), then one status line where the percentage leads and the size
// follows. The percentage is written here, not over the bar, so a long title
// above or a larger text size can never put two of them on one spot.
function DocLoading({ progress, text }) {
  const measured = typeof progress === 'number' && Number.isFinite(progress);
  return (
    <div className="vmx-document-loading" role="status">
      <MotionLoader progress={progress} label="ดาวน์โหลดเอกสาร" />
      <p className="vmx-document-loading-status">
        {measured && <b data-loading-percent="">{Math.max(0, Math.min(100, Math.round(progress)))}%</b>}
        <span data-loading-size="">{text}</span>
      </p>
    </div>
  );
}

function Toast({ text }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="vmx-pdf-toast"
    ><MotionEnter key={text} effect="toast">{text}</MotionEnter></div>
  );
}

// Streams a response body, reporting progress in real megabytes.
//
// Falls back to arrayBuffer() whenever the stream is unavailable — no
// getReader (older Safari), or an unknown length. Progress is a nicety; the
// bytes are not, so nothing here may become a reason a document fails to open.
async function readWithProgress(res, onProgress, onPercent = () => {}) {
  // A compressed Content-Length describes transferred bytes, while fetch's
  // stream is decoded. In that case show received MB, never a false percent.
  const encoding = res.headers.get('content-encoding');
  const total = !encoding || encoding === 'identity' ? Number(res.headers.get('content-length')) || 0 : 0;
  if (!res.body?.getReader) return res.arrayBuffer();
  try {
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;
    let lastPaint = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      // Repainting on every chunk would fight the download for the main
      // thread; four times a second reads as continuous to a person.
      const now = Date.now();
      if (now - lastPaint > 250) {
        lastPaint = now;
        onPercent(total > 0 ? Math.min(99, (got / total) * 100) : null);
        onProgress(total
          ? `กำลังโหลด ${mb(got)} / ${mb(total)} MB`
          : `กำลังโหลด ${mb(got)} MB`);
      }
    }
    // Concatenate once at the end rather than growing a buffer per chunk.
    const out = new Uint8Array(got);
    let at = 0;
    for (const c of chunks) { out.set(c, at); at += c.length; }
    return out.buffer;
  } catch {
    // A stream that breaks mid-read cannot be replayed from this response.
    // Say so plainly instead of handing pdf.js a truncated file, which would
    // surface as "ไฟล์เสีย" and send the reader looking for the wrong problem.
    throw new Error('ดาวน์โหลดไฟล์ไม่ครบ ลองเปิดอีกครั้ง');
  }
}

const mb = (n) => (n / 1048576).toFixed(1);

function fmtDate(ts) {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    const now = Date.now();
    const diffMin = Math.floor((now - ts) / 60000);
    if (diffMin < 1) return 'เมื่อกี้';
    if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
    if (diffMin < 24 * 60) return `${Math.floor(diffMin / 60)} ชม.ที่แล้ว`;
    return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
}
