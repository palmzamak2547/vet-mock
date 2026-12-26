// ============================================================
// QComments — discussion thread per question
// ============================================================
//
// Shown inline in ReviewView under each Q. Reads/writes to the
// `q_comments` Supabase table (RLS: public read, authenticated insert
// of own rows, delete of own rows or, for the back-office account, of
// any row). Subscribes to Postgres CDC so new replies appear without a
// refresh.
//
// Compound key (q_subject, q_id) because Q ids aren't unique across
// the question bank — a known dupe-id issue tracked in the vault.
//
// Single-player (no Supabase) or anonymous (no login) gracefully
// fall back to a sign-in CTA + read-only view (anyone can read).
// ============================================================

import { shownName, nameWords } from '../lib/public-display.js';
import MemberFace from './MemberFace.jsx';
import { useEffect, useRef, useState } from 'react';
import { hasSupabase } from '../lib/supabase.js';
import {
  listQComments, postQComment, deleteQComment, subscribeQComments,
} from '../lib/api.js';
import { confirmDialog } from '../lib/dialog.js';
import { thaiError } from '../lib/errors.js';
import { checkIsAdmin } from '../lib/admin-api.js';
import NavIcon from './NavIcon.jsx';

function fmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = Date.now();
  const ago = (now - d.getTime()) / 1000;
  if (ago < 60) return 'เมื่อกี้';
  if (ago < 3600) return `${Math.floor(ago / 60)} นาทีที่แล้ว`;
  if (ago < 86400) return `${Math.floor(ago / 3600)} ชั่วโมงที่แล้ว`;
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
}

export default function QComments({ qSubject, qId, user, setView }) {
  const [comments, setComments] = useState([]);
  const [draft, setDraft] = useState('');
  const [posting, setPosting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [loadErr, setLoadErr] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  // The back-office account may remove any comment (policy
  // qc_delete_own_or_admin). The database decides; this only shows the
  // control, and a refused delete leaves the row on screen (see handleDelete).
  const [isAdmin, setIsAdmin] = useState(false);
  const channelRef = useRef(null);

  useEffect(() => {
    if (!hasSupabase || !user) { setIsAdmin(false); return; }
    let alive = true;
    checkIsAdmin().then((ok) => { if (alive) setIsAdmin(ok === true); }).catch(() => { if (alive) setIsAdmin(false); });
    return () => { alive = false; };
  }, [user?.id]);

  // Initial fetch
  useEffect(() => {
    if (!hasSupabase) { setLoading(false); return; }
    let cancelled = false;
    setLoading(true); setLoadErr(null);
    listQComments(qSubject, qId).then((rows) => {
      if (cancelled) return;
      setComments(rows);
      setLoading(false);
    }).catch((e) => {
      // A read that failed is not an empty thread — a classmate's
      // correction of the answer key may be sitting right there. Say so
      // and offer a retry instead of "be the first".
      if (cancelled) return;
      setLoadErr(thaiError(e, 'โหลดความเห็นไม่สำเร็จ'));
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [qSubject, qId, reloadTick]);

  // Realtime — new INSERTs append, DELETEs remove, UPDATEs replace
  useEffect(() => {
    if (!hasSupabase) return;
    let active = true;
    subscribeQComments(qSubject, qId, (payload) => {
      if (!active) return;
      setComments((prev) => {
        if (payload.eventType === 'INSERT') {
          if (prev.find((c) => c.id === payload.new.id)) return prev; // dupe (we just posted)
          return [...prev, payload.new];
        }
        if (payload.eventType === 'DELETE') return prev.filter((c) => c.id !== payload.old.id);
        if (payload.eventType === 'UPDATE') return prev.map((c) => c.id === payload.new.id ? { ...c, ...payload.new } : c);
        return prev;
      });
    }).then((ch) => {
      // subscribeQComments awaits getSupabase() (a dynamic import on first
      // use) before it joins the channel. A second tap on 💬 inside that
      // window unmounts this thread while channelRef is still null, so the
      // cleanup below finds nothing to unsubscribe — the channel then lands
      // here, joined, for a component that is gone, and stays joined until
      // reload. Drop it on arrival instead of storing it.
      if (!active) { ch?.unsubscribe?.(); return; }
      channelRef.current = ch;
    });
    return () => {
      active = false;
      const ch = channelRef.current;
      channelRef.current = null;
      if (ch) ch.unsubscribe?.();
    };
  }, [qSubject, qId]);

  // iOS Safari kills background WebSockets — when the tab returns,
  // the CDC channel is dead. Re-fetch comments so we sync any posts
  // we missed while backgrounded. (Subscribe-again would also work
  // but a one-shot list refresh is cheaper + safer.)
  useEffect(() => {
    if (!hasSupabase) return;
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        // A failed background refresh keeps what is already on screen.
        listQComments(qSubject, qId).then((rows) => setComments(rows)).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [qSubject, qId]);

  async function submit() {
    if (!user) {
      setView?.('auth');
      return;
    }
    const text = draft.trim();
    if (!text) return;
    setPosting(true); setErr(null);
    try {
      const row = await postQComment(qSubject, qId, text, user.id);
      // Optimistic add (realtime will dedup)
      setComments((prev) => prev.find((c) => c.id === row.id) ? prev : [...prev, row]);
      setDraft('');
    } catch (e) {
      setErr(thaiError(e, 'โพสต์ไม่สำเร็จ'));
    } finally {
      setPosting(false);
    }
  }

  async function handleDelete(id) {
    if (!(await confirmDialog({ title: 'ลบความเห็นนี้?', confirmLabel: 'ลบ', tone: 'danger' }))) return;
    try {
      await deleteQComment(id);
    } catch (e) {
      setErr(thaiError(e, 'ลบไม่สำเร็จ'));
      return;
    }
    // deleteQComment reports no error when RLS deleted nothing, so the row
    // leaves the screen only when the server says it is gone: the realtime
    // DELETE event removes it, and this read-back covers a missed event. A
    // failed read-back keeps what is on screen and leaves the rest to the
    // event.
    let rows;
    try { rows = await listQComments(qSubject, qId); } catch { return; }
    setComments(rows);
    if (rows.some((c) => c.id === id)) setErr('ลบไม่สำเร็จ ความเห็นนี้ยังอยู่');
  }

  if (!hasSupabase) {
    return (
      <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: 'var(--clr-surface-2)', fontSize: 14, color: 'var(--clr-ink-soft)', fontStyle: 'italic' }}>
        ความเห็นเปิดเฉพาะเครื่องที่ตั้งค่า Supabase ไว้ — single-player mode
      </div>
    );
  }

  return (
    <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: 'rgba(74, 107, 74, 0.04)', border: '1px solid var(--clr-border)' }}>
      <div style={{ fontSize: 14, fontFamily: 'var(--vmx-sans)', color: 'var(--clr-ink-soft)', marginBottom: 8 }}>
        ความเห็น {comments.length > 0 && `(${comments.length})`}
      </div>

      {loading && <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>กำลังโหลด…</div>}

      {!loading && loadErr && (
        <div style={{ fontSize: 14, color: 'var(--clr-rose-text)', marginBottom: 8 }}>
          {loadErr}{' '}
          <button
            type="button"
            className="vmx-btn vmx-btn-ghost vmx-btn-sm"
            onClick={() => setReloadTick((t) => t + 1)}
          >ลองใหม่</button>
        </div>
      )}

      {!loading && !loadErr && comments.length === 0 && (
        <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginBottom: 8 }}>
          ยังไม่มีความเห็น เขียนเป็นคนแรกได้
        </div>
      )}

      {comments.length > 0 && (
        <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
          {comments.map((c) => {
            const mine = user && c.user_id === user.id;
            const author = shownName(c.profiles?.username, 'ผู้ใช้');
            return (
              <li key={c.id} style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--clr-surface)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <MemberFace id={c.user_id} name={c.profiles?.username} emoji={c.profiles?.avatar_emoji} size={28} />
                  <span translate={nameWords(c.profiles?.username)} style={{ fontSize: 14, fontWeight: 600 }}>{author}</span>
                  <span style={{ fontSize: 11, color: 'var(--clr-ink-soft)', fontFamily: 'var(--vmx-sans)' }}>{fmtTime(c.created_at)}</span>
                  {(mine || isAdmin) && (
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      title="ลบ"
                      aria-label="ลบความคิดเห็น"
                      className="vmx-icon-close"
                      style={{ marginLeft: 'auto', background: 'transparent', border: 'none', color: 'var(--clr-ink-soft)', cursor: 'pointer', fontSize: 12 }}
                    ><NavIcon name="trash" size={16} /></button>
                  )}
                </div>
                <div lang="th" style={{ fontSize: 14, lineHeight: 1.55, whiteSpace: 'pre-wrap', color: 'var(--clr-ink)' }}>
                  {c.body}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Composer */}
      <div style={{ display: 'flex', gap: 6 }}>
        <textarea
          aria-label="ความคิดเห็นหรือคำแนะนำสำหรับข้อนี้"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={user ? 'ถาม เสริม หรือบอกจุดที่ควรแก้' : 'เข้าสู่ระบบเพื่อโพสต์ อ่านได้โดยไม่ต้องเข้าสู่ระบบ'}
          rows={2}
          maxLength={2000}
          disabled={!user || posting}
          style={{
            flex: 1, padding: 8, borderRadius: 6,
            border: '1px solid var(--clr-border)', fontSize: 16,
            fontFamily: 'inherit', resize: 'vertical',
            background: user ? 'var(--clr-bg)' : 'var(--clr-surface-2)',
            color: 'var(--clr-ink)',
          }}
        />
        <button
          type="button"
          onClick={submit}
          disabled={posting || (user && !draft.trim())}
          className="vmx-btn vmx-btn-primary vmx-btn-sm"
          style={{ alignSelf: 'flex-start' }}
        >
          {!user ? 'เข้าสู่ระบบ' : posting ? 'กำลังส่ง…' : 'โพสต์'}
        </button>
      </div>
      {err && <div style={{ marginTop: 6, fontSize: 14, color: 'var(--clr-rose-text)' }}>{err}</div>}
    </div>
  );
}
