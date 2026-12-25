// The original file on Android. Chrome there opens a PDF link in a viewer of
// its own that shows nothing, a wholly grey tab, until the last byte is in:
// 15 s for a 16 MB deck on 10 Mbit/s (Palm's phone picture, 25 Dec 2026). So
// the file is read here, in the card, with a ring that fills, and then goes to
// an app or to the phone's own files (hooks/useDocDownload.js).
import { useDocDownload, thaiMessage } from '../hooks/useDocDownload.js';
import { downloadDocFile, recordRecentDoc, resolveDocUrl } from '../lib/library.js';
import { DownloadGlyph, ProgressRing } from './DownloadGlyph.jsx';

/** An archive copy stands on another origin, which no download link can name: its tab saves it. */
export const savesInPlace = (doc, nav = typeof navigator === 'undefined' ? null : navigator) => (
  /Android/.test(nav?.userAgent || '') && doc?.mime === 'application/pdf' && doc.storage_provider === 'r2' && !doc.range_supported);

const row = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-2)' };
const glyph = { display: 'inline-flex', flex: 'none', width: 18, height: 18 };

export default function DocSaveButton({ doc, disabled, intent }) {
  const dl = useDocDownload(resolveDocUrl, { onDone: recordRecentDoc });
  const st = dl.files[doc.slug];
  const name = `${doc.title}.pdf`;
  const save = async () => {
    if (dl.take(doc, name)) return;
    dl.say('');
    try {
      await downloadDocFile(() => resolveDocUrl(doc), name);
      recordRecentDoc(doc);
      dl.say('ส่งไฟล์ให้เบราว์เซอร์ดาวน์โหลดแล้ว ถ้าไม่มีไฟล์ขึ้นมา กดอีกครั้งได้');
    } catch (e) {
      dl.say(thaiMessage(e));
    }
  };
  const pct = st?.phase === 'reading' && st.total > 0 ? Math.min(100, Math.floor((st.loaded / st.total) * 100)) : null;
  return (
    <>
      {st?.phase === 'ready' ? (
        <>
          <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => dl.share(doc)}>แชร์ไฟล์</button>
          {dl.canSave && <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => dl.save(doc)}>บันทึกไฟล์</button>}
        </>
      ) : st ? (
        <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => dl.cancel(doc)}
          aria-label={`ยกเลิกการดาวน์โหลด ${doc.title}`} style={{ ...row, fontVariantNumeric: 'tabular-nums' }}>
          <span style={glyph}><ProgressRing pct={pct} /></span>
          <span style={{ minWidth: '4ch', textAlign: 'start' }}>{pct == null ? 'กำลังโหลด…' : `${pct}%`}</span>
        </button>
      ) : (
        <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" disabled={disabled} {...intent} onClick={save} style={row}>
          <span style={glyph}><DownloadGlyph /></span>ดาวน์โหลด
        </button>
      )}
      {/* "Ready" is what the two buttons show; the line for it is for a screen reader, so the card keeps its height. */}
      <p className={st?.phase === 'ready' && !dl.note?.error ? 'vmx-sr-only' : 'vmx-lib-card-meta'} role="status" style={{ flexBasis: '100%', margin: 0 }} hidden={!dl.note?.text}>
        {dl.note?.text || ''}
        {dl.note?.href ? <> <a href={dl.note.href}>เปิดในเบราว์เซอร์เพื่อดาวน์โหลด PDF</a></> : null}
      </p>
    </>
  );
}
