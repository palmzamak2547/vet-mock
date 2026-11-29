// @ts-check
// ============================================================
// useDocDownload — library files read in the page, one per file, side by side
// ============================================================
// take(doc, name) answers false where the browser's own download is the
// right way (a desktop), and the caller saves the file as it always has.
// Otherwise the file is read here (src/lib/doc-download.js) and its row
// becomes ready with "แชร์ไฟล์" and, outside an app's own browser,
// "บันทึกไฟล์". An app browser that can neither save nor share a file gets a
// note with the way out instead of a tap that does nothing.
// ============================================================
import { useEffect, useRef, useState } from 'react';
import { deviceDelivery, readDocBytes, saveBlob, FAILED } from '../lib/doc-download.js';
import { APP_NAMES, externalUrl, inAppBrowser } from '../lib/inapp.js';

/** Ready files held for sharing, at most this many bytes together (an iPhone tab reloads past a few hundred MB). */
const READY_MAX_BYTES = 100 * 1024 * 1024;
/** A tap this soon after a row changes under the finger (start, or ready) belongs to the button that was there. */
const SAME_TAP_MS = 400;
export const WAITING = 'ออฟไลน์อยู่ จะโหลดต่อเองเมื่อเน็ตกลับมา';

/** A thrown message a student can read: the library's own are Thai, the rest are not for them. */
export const thaiMessage = (err, fallback = FAILED) => (/[ก-๙]/.test(String(err?.message || '')) ? err.message : fallback);

/**
 * A library row as the shelf hands it over; these are the fields read here.
 * @typedef {{ slug: string, title?: string, byte_size?: number, sha256_16?: string, mime?: string, storage_provider?: string }} LibDoc
 */
/** @typedef {{ phase: 'reading', loaded: number, total: number } | { phase: 'ready' }} FileState */

/**
 * @param {(doc: LibDoc) => Promise<string>} resolve mints a document's link (resolveDocUrl)
 * @param {{ onDone?: (doc: LibDoc) => void }} [opts]
 */
export function useDocDownload(resolve, { onDone } = {}) {
  const [files, setFiles] = useState(/** @type {Record<string, FileState>} */ ({}));
  // The status line: { text, href?, slug?, error? }. href leaves an app's own browser; slug names the file it is
  // about, so a list of several cards can say it under the right one. A file's error stays until that file is
  // tried again or another one fails: another file starting or finishing does not wipe it.
  const [note, setNote] = useState(/** @type {{ text: string, href?: string, slug?: string, error?: boolean } | null} */ (null));
  const keepOtherError = (slug, next) => setNote((cur) => (cur?.error && cur.slug !== slug ? cur : next));
  const held = useRef(new Map()); // slug -> { ctrl?: AbortController, at?: number, file?: File, readyAt?: number }
  useEffect(() => () => {
    for (const h of held.current.values()) h.ctrl?.abort();
    held.current.clear();
  }, []);
  const put = (slug, value) => setFiles((cur) => {
    const next = { ...cur };
    if (value) next[slug] = value; else delete next[slug];
    return next;
  });
  const app = typeof navigator === 'undefined' ? null : inAppBrowser(navigator.userAgent);

  /** @returns {boolean} false: the caller downloads natively */
  const take = (doc, name) => {
    if (!doc?.slug || doc.storage_provider !== 'r2') return false;
    if (held.current.has(doc.slug)) return true; // already reading or ready
    const way = deviceDelivery(Number(doc.byte_size) || 0);
    if (way === 'native') return false;
    if (way === 'leave') {
      const href = typeof window === 'undefined' ? null : externalUrl(app || '', window.location.href);
      setNote({
        slug: doc.slug,
        text: href
          ? `${APP_NAMES[app] || 'แอปนี้'} ดาวน์โหลดไฟล์จากหน้าเว็บโดยตรงไม่ได้`
          : 'ถ้าต้องการไฟล์ PDF ให้เปิด vetmock.com ใน Safari หรือ Chrome',
        ...(href ? { href } : {}),
      });
      return true;
    }
    const ctrl = new AbortController();
    held.current.set(doc.slug, { ctrl, at: Date.now() });
    put(doc.slug, { phase: 'reading', loaded: 0, total: Number(doc.byte_size) || 0 });
    keepOtherError(doc.slug, null);
    readDocBytes({
      resolve: () => resolve(doc),
      size: Number(doc.byte_size) || 0,
      sha256_16: doc.sha256_16 || '',
      type: doc.mime || 'application/pdf',
      signal: ctrl.signal,
      onProgress: (loaded, total) => { if (!ctrl.signal.aborted) put(doc.slug, { phase: 'reading', loaded, total }); },
      onOffline: (waiting) => {
        if (ctrl.signal.aborted) return;
        if (waiting) keepOtherError(doc.slug, { slug: doc.slug, text: WAITING });
        else setNote((cur) => (cur?.slug === doc.slug && cur.text === WAITING ? null : cur));
      },
    }).then((blob) => {
      if (ctrl.signal.aborted) return;
      // Re-inserted, so the map runs from the longest ready to the newest.
      held.current.delete(doc.slug);
      held.current.set(doc.slug, { file: new File([blob], name, { type: blob.type }), readyAt: Date.now() });
      put(doc.slug, { phase: 'ready' });
      // Files waiting to be shared stay in memory; past READY_MAX_BYTES the oldest go back to their arrow.
      let kept = 0;
      for (const [slug, h] of [...held.current.entries()].reverse()) {
        if (!h.file) continue;
        kept += h.file.size;
        if (kept > READY_MAX_BYTES && slug !== doc.slug) { held.current.delete(slug); put(slug, null); }
      }
      keepOtherError(doc.slug, { slug: doc.slug, text: 'ไฟล์พร้อมแล้ว' });
      try { onDone?.(doc); } catch { /* the recent list is a convenience; the file is ready either way */ }
    }, (err) => {
      const stopped = ctrl.signal.aborted; // the student stopped it, or the list closed
      ctrl.abort(); // and nothing of a failed read stays open
      if (held.current.get(doc.slug)?.ctrl === ctrl) held.current.delete(doc.slug);
      if (stopped) return;
      put(doc.slug, null);
      setNote({ slug: doc.slug, text: thaiMessage(err), error: true });
    });
    return true;
  };

  const cancel = (doc) => {
    const h = held.current.get(doc.slug);
    if (!h?.ctrl) return;
    // A double tap is one tap: its second half must not stop the read the first half started.
    if (Date.now() - (h.at || 0) < SAME_TAP_MS) return;
    h.ctrl.abort();
    held.current.delete(doc.slug);
    put(doc.slug, null);
    setNote((cur) => (cur?.slug === doc.slug && cur.text === WAITING ? null : cur));
  };

  const share = async (doc) => {
    const h = held.current.get(doc.slug);
    // A tap meant to stop the read at its last moment lands on "แชร์ไฟล์": it opens nothing.
    if (!h?.file || Date.now() - (h.readyAt || 0) < SAME_TAP_MS) return;
    try {
      await navigator.share({ files: [h.file], title: doc.title });
    } catch (err) {
      // AbortError: the sheet was closed. InvalidStateError: one is already open.
      if (err?.name === 'AbortError' || err?.name === 'InvalidStateError') return;
      setNote({ slug: doc.slug, error: true, text: app ? 'แชร์ไฟล์ไม่สำเร็จ เปิดหน้านี้ใน Chrome หรือ Safari แล้วลองอีกครั้ง' : 'แชร์ไฟล์ไม่สำเร็จ กดบันทึกไฟล์แทนได้' });
    }
  };

  const save = (doc) => {
    const h = held.current.get(doc.slug);
    if (h?.file && Date.now() - (h.readyAt || 0) >= SAME_TAP_MS) saveBlob(h.file, h.file.name);
  };

  /**
   * Sets the status line; ttl clears it later unless something else was said meanwhile.
   * @param {string} text @param {{ ttl?: number, slug?: string }} [opts]
   */
  const say = (text, { ttl = 0, slug } = {}) => {
    const next = text ? { text, ...(slug ? { slug } : {}) } : null;
    setNote(next);
    if (next && ttl) setTimeout(() => setNote((cur) => (cur === next ? null : cur)), ttl);
  };

  return { files, note, say, take, cancel, share, save, canSave: !app };
}
