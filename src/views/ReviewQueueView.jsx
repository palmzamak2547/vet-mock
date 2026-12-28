// ============================================================
// ReviewQueueView: the queue of questions students sent in
// ============================================================
// Classmates with the right to review (role >= verified) see the questions in
// in_peer_review and palm_review; the team (role = founder) also has a tab with
// only what waits for its own last look.
// A card opens in place to the whole question and three answers: it passes, it
// goes back with a note, it does not pass with a reason. The card stays with
// its new status until the queue is read again. Nobody judges their own.
// ============================================================

import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  fetchReviewQueue,
  fetchSubmissionReviews,
  fetchMyReputation,
  castReviewVote,
  statusMeta,
  ROLE_META,
  isReviewer,
  isPalmFounder,
  CONTRIBUTION_SOURCE_TYPES,
  LEVELS,
  letterOf,
  relTime,
} from '../lib/contributions.js';
import '../styles-contribute.css';
import { SUBJECTS } from '../data/curriculum.js';
import BackBar from '../components/BackBar.jsx';
import NavIcon from '../components/NavIcon.jsx';
import { thaiError } from '../lib/errors.js';
import StatePanel from '../components/StatePanel.jsx';
import { EMPTY_ART } from '../data/art.js';
import Caution from '../components/Caution.jsx';
import { leaveFor } from '../lib/case-entry.js';

const FEEDBACK_MIN_CHARS = 10;

export default function ReviewQueueView({ goHome, setView, user }) {
  const [rep, setRep] = useState(null);
  const [repLoading, setRepLoading] = useState(true);
  const [tab, setTab] = useState('peer'); // 'peer' | 'palm'
  const [queue, setQueue] = useState([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState('');

  // ─── Reputation load (gates everything below) ────────────────
  useEffect(() => {
    let alive = true;
    if (!user) {
      setRepLoading(false);
      return;
    }
    (async () => {
      try {
        const r = await fetchMyReputation();
        if (alive) setRep(r);
      } catch (err) {
        // Without this the screen is indistinguishable from "you are not a
        // reviewer": rep stays null, the queue never loads, and nothing says
        // why. It is a failed lookup, not a change in standing.
        console.warn('fetchMyReputation failed:', err);
        if (alive) setQueueError('ตรวจสอบสิทธิ์ผู้ตรวจทานไม่สำเร็จ ลองรีเฟรชหน้านี้อีกครั้ง');
      } finally {
        if (alive) setRepLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [user]);

  // ─── Queue load (re-runs on tab switch + refresh) ────────────
  const loadQueue = useCallback(async () => {
    if (!user || !isReviewer(rep)) return;
    setQueueLoading(true);
    setQueueError('');
    try {
      const data = await fetchReviewQueue({
        founderOnly: tab === 'palm',
        limit: 50,
      });
      setQueue(data);
    } catch (err) {
      console.error('fetchReviewQueue failed:', err);
      setQueueError(thaiError(err, 'โหลดคิวตรวจทานไม่สำเร็จ ลองใหม่อีกครั้ง'));
    } finally {
      setQueueLoading(false);
    }
  }, [user, rep, tab]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  // Optimistic vote handler — patches the card status locally so
  // the badge reflects the new state immediately. Caller still
  // receives the verdict so it can collapse the card.
  const applyOptimisticVote = useCallback((submissionId, newStatus) => {
    setQueue((prev) => prev.map((s) =>
      s.id === submissionId ? { ...s, status: newStatus } : s
    ));
  }, []);

  const showPalmTab = isPalmFounder(rep);
  const wait = useMemo(() => meanWait(queue), [queue]);

  // The page's name: the same line in every state, so an answer changes only the panel under it.
  const queueHead = <div className="vmx-hero"><h1>คิว<em>รอตรวจ</em></h1></div>;

  // ─── Gate 1: not signed in ───────────────────────────────────
  if (!user) {
    return (
      <>
        <BackBar onBack={goHome} label="หน้าแรก" />
        {queueHead}
        <StatePanel art={EMPTY_ART['review-queue']} title="เข้าสู่ระบบก่อนเริ่มตรวจ" actionLabel="เข้าสู่ระบบ" onAction={() => setView('auth')} />
      </>
    );
  }

  // ─── Gate 2: loading reputation ──────────────────────────────
  if (repLoading) {
    return (
      <>
        <BackBar onBack={goHome} label="หน้าแรก" />
        {queueHead}
        <StatePanel kind="loading" art={EMPTY_ART['review-queue']} title="กำลังตรวจสิทธิ์…" />
      </>
    );
  }

  // ─── Gate 3: not a reviewer yet ──────────────────────────────
  if (!isReviewer(rep)) {
    // A failed lookup lands here too, looking exactly like a real answer
    // about the reader's standing. Say which one it is before the panel
    // tells a reviewer they are only a contributor.
    if (queueError && !rep) {
      return (
        <>
          <BackBar onBack={goHome} label="หน้าแรก" />
          {queueHead}
          <StatePanel
            kind="error"
            art={EMPTY_ART['review-queue']}
            title="ยังตรวจสอบสิทธิ์ไม่ได้"
            body={queueError}
            actionLabel="ลองอีกครั้ง"
            onAction={() => leaveFor(() => window.location.reload())}
          />
        </>
      );
    }
    return (
      <>
        <BackBar onBack={goHome} label="หน้าแรก" />
        {queueHead}
        <StatePanel art={EMPTY_ART['review-queue']} title="ยังไม่ได้สิทธิ์ตรวจ"
          body="ทีมงานเปิดสิทธิ์ให้เมื่อคำถามที่คุณส่งผ่านการตรวจหลายข้อ" actionLabel="ส่งคำถาม" onAction={() => setView('contribute')} />
      </>
    );
  }

  // ─── Main view: reviewer with at least one queue ─────────────
  const role = ROLE_META[rep.role] || ROLE_META.verified;
  return (
    <>
      <BackBar onBack={goHome} label="หน้าแรก" />
      {queueHead}
      <p className="vmx-contrib-me">
        <span style={{ color: role.color }}><NavIcon name={role.icon} size={18} /><b>{role.label}</b></span>
        {queue.length > 0 && <><span>{`รอตรวจ ${queue.length} ข้อ`}</span><span>{`รอเฉลี่ย ${wait}`}</span></>}
      </p>

      <div className="vmx-queue-bar">
        {showPalmTab && (
          <span className="vmx-contrib-type" role="group" aria-label="คิวของใคร">
            {[['peer', 'ทั้งหมด'], ['palm', 'รอทีมงาน']].map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
          </span>
        )}
        <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={loadQueue} disabled={queueLoading}>
          <NavIcon name="repeat" size={16} /> {queueLoading ? 'กำลังโหลด' : 'โหลดคิวใหม่'}
        </button>
      </div>

      {queueError && queue.length > 0 && <div className="vmx-contrib-lint is-stop" role="alert"><Caution>{queueError}</Caution></div>}

      {queueLoading && queue.length === 0 ? (
        <StatePanel kind="loading" title="กำลังโหลดคิวตรวจ" />
      ) : queueError && queue.length === 0 ? (
        <StatePanel kind="error" title="โหลดคิวตรวจไม่สำเร็จ" body={queueError} actionLabel="ลองอีกครั้ง" onAction={loadQueue} />
      ) : queue.length === 0 ? (
        <StatePanel art={EMPTY_ART['review-queue']} title={tab === 'palm' ? 'ไม่มีข้อที่รอทีมงาน' : 'ตรวจครบทุกข้อแล้ว'} />
      ) : (
        <ul className="vmx-contrib-list">
          {queue.map((s) => <SubmissionCard key={s.id} submission={s} currentUserId={user.id} onVoted={applyOptimisticVote} onRefreshRequested={loadQueue} />)}
        </ul>
      )}
    </>
  );
}

// ─── Submission card with expand-to-vote behavior ──────────────
function SubmissionCard({ submission, currentUserId, onVoted, onRefreshRequested }) {
  const [expanded, setExpanded] = useState(false);
  const [pastReviews, setPastReviews] = useState(null); // null = not loaded
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsFailed, setReviewsFailed] = useState(false);
  const [voteMode, setVoteMode] = useState(null); // null | 'approve' | 'nudge' | 'reject'
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [voteError, setVoteError] = useState('');
  const [voted, setVoted] = useState(false); // local "I just voted" lock

  const isOwn = submission.contributor_id === currentUserId;
  const meta = statusMeta(submission.status);
  const subject = SUBJECTS.find((sub) => sub.id === submission.subject);
  const topic = subject?.topics?.find((t) => t.id === submission.topic);

  // Lazy-load past reviews when card expands
  useEffect(() => {
    if (!expanded || pastReviews !== null) return;
    let alive = true;
    setReviewsLoading(true);
    fetchSubmissionReviews(submission.id)
      .then((rs) => { if (alive) { setReviewsFailed(false); setPastReviews(rs || []); } })
      // A failed read is not "nobody has voted": say so, and let the card ask again.
      .catch(() => { if (alive) { setReviewsFailed(true); setPastReviews([]); } })
      .finally(() => { if (alive) setReviewsLoading(false); });
    return () => { alive = false; };
  }, [expanded, submission.id, pastReviews]);

  const source = CONTRIBUTION_SOURCE_TYPES.find((x) => x.id === submission.source_type);
  const options = Array.isArray(submission.options) ? submission.options : [];

  const handleVoteClick = (mode) => {
    setVoteMode(mode);
    setVoteError('');
    if (mode === 'approve') {
      // approve has no feedback box — submit immediately for snappier UX
      submitVote('approve', null);
    }
  };

  const submitVote = async (verdict, feedbackText) => {
    if (submitting || voted) return;
    if ((verdict === 'nudge' || verdict === 'reject')) {
      const trimmed = (feedbackText || '').trim();
      if (trimmed.length < FEEDBACK_MIN_CHARS) {
        setVoteError(`ต้องอธิบายเหตุผลอย่างน้อย ${FEEDBACK_MIN_CHARS} ตัวอักษร`);
        return;
      }
    }
    setSubmitting(true);
    setVoteError('');
    try {
      const newStatus = await castReviewVote({
        submissionId: submission.id,
        verdict,
        feedback: feedbackText?.trim() || null,
      });
      setVoted(true);
      if (typeof newStatus === 'string') {
        onVoted(submission.id, newStatus);
      }
      // Trigger a queue refresh in background — picks up removed
      // items that have left the visible status window.
      setTimeout(() => onRefreshRequested?.(), 400);
    } catch (err) {
      console.error('castReviewVote failed:', err);
      setVoteError(thaiError(err, 'ส่งผลตรวจไม่สำเร็จ ลองอีกครั้ง'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <li className={expanded ? 'is-open' : undefined}>
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
        <span className="vmx-contrib-status" style={{ color: meta.color }}><NavIcon name={meta.icon} size={16} /><b>{meta.label}</b></span>
        <span className="vmx-contrib-when">{relTime(submission.created_at)}</span>
        <span className="vmx-turn" aria-hidden="true" />
        <span className="vmx-contrib-q" translate="no">{submission.q_text}</span>
        <span className="vmx-queue-of">
          {subject && <span>{subject.name}</span>}
          {topic && <span>{topic.label}</span>}
          {LEVELS[submission.difficulty] && <span>{LEVELS[submission.difficulty]}</span>}
          {isOwn && <b>คำถามของคุณ</b>}
        </span>
      </button>

      {expanded && (
        <div className="vmx-queue-body">
          {options.length > 0 && (
            <ul className="vmx-queue-options">
              {options.map((opt, i) => {
                const right = i === submission.answer_idx;
                return (
                  <li key={i} className={right ? 'is-right' : undefined}>
                    <span aria-hidden="true">{right ? <NavIcon name="check" size={18} /> : letterOf(i)}</span>
                    <span translate="no">{opt}</span>
                    {right && <b>เฉลย</b>}
                  </li>
                );
              })}
            </ul>
          )}

          {submission.explain_text && <><h3>อธิบายเฉลย</h3><p translate="no">{submission.explain_text}</p></>}

          {(source || submission.source_ref) && (
            <><h3>มาจาก</h3><p>{source && <span>{source.label}</span>}{submission.source_ref && <span translate="no">{submission.source_ref}</span>}</p></>
          )}
          {submission.contributor_note && <><h3>ฝากถึงคนตรวจ</h3><p translate="no">{submission.contributor_note}</p></>}

          {!isOwn && (
            <>
              <h3>คนอื่นตรวจว่า</h3>
              {reviewsLoading ? <p className="is-soft">กำลังโหลด</p> : reviewsFailed ? (
                <div role="alert" className="vmx-queue-again">
                  <span>โหลดผลตรวจของคนอื่นไม่สำเร็จ</span>
                  <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => { setReviewsFailed(false); setPastReviews(null); }}>ลองอีกครั้ง</button>
                </div>
              ) : !pastReviews?.length ? <p className="is-soft">ยังไม่มีใครตรวจ คุณเป็นคนแรก</p> : (
                <ul className="vmx-queue-past">{pastReviews.map((review) => <PastReviewRow key={review.id} review={review} />)}</ul>
              )}
            </>
          )}

          {isOwn ? <p className="is-soft">ข้อนี้คุณส่งเอง ต้องให้คนอื่นตรวจ</p> : voted ? (
            <p className="vmx-queue-done" role="status"><NavIcon name="check" size={18} /> บันทึกผลตรวจแล้ว ขอบคุณที่ช่วยดูให้</p>
          ) : voteMode === 'nudge' || voteMode === 'reject' ? (
            <FeedbackPrompt mode={voteMode} feedback={feedback} onFeedbackChange={setFeedback} submitting={submitting}
              onCancel={() => { setVoteMode(null); setFeedback(''); setVoteError(''); }} onSubmit={() => submitVote(voteMode, feedback)} />
          ) : (
            <div className="vmx-queue-vote" role="group" aria-label="ผลตรวจ">
              {['approve', 'nudge', 'reject'].map((id) => (
                <button key={id} type="button" className={`vmx-btn ${id === 'approve' ? 'vmx-btn-primary' : 'vmx-btn-ghost'}`} onClick={() => handleVoteClick(id)} disabled={submitting}>
                  <NavIcon name={VERDICTS[id].icon} size={18} /> {id === 'approve' && submitting ? 'กำลังส่ง' : VERDICTS[id].ask}
                </button>
              ))}
            </div>
          )}
          {voteError && <div className="vmx-contrib-lint is-stop" role="alert"><Caution>{voteError}</Caution></div>}
        </div>
      )}
    </li>
  );
}

const VERDICTS = {
  approve: { icon: 'check', ask: 'ผ่าน', said: 'ให้ผ่าน', color: 'var(--clr-right-text)' },
  nudge: { icon: 'pen', ask: 'ขอแก้', said: 'ขอให้แก้', color: 'var(--clr-part-text)', title: 'อยากให้แก้ตรงไหน', send: 'ส่งคำขอแก้', like: 'เช่น ตัวเลือก C ยาวกว่าข้ออื่นมาก และยังไม่ได้อธิบายว่าข้ออื่นผิดตรงไหน' },
  reject: { icon: 'close', ask: 'ไม่ผ่าน', said: 'ไม่ให้ผ่าน', color: 'var(--clr-rose-text)', title: 'ไม่ผ่านเพราะอะไร', send: 'ยืนยันว่าไม่ผ่าน', like: 'เช่น กลไกของยาผิด หรือแหล่งอ้างอิงไม่ตรงกับเนื้อหา' },
};

/** The reason that goes with "needs work" and "does not pass". */
function FeedbackPrompt({ mode, feedback, onFeedbackChange, onCancel, onSubmit, submitting }) {
  const of = VERDICTS[mode];
  const short = FEEDBACK_MIN_CHARS - feedback.trim().length;
  return (
    <div className="vmx-form-group vmx-queue-why">
      <label htmlFor="vmx-queue-why">{of.title} {short > 0 && <small>{`อีก ${short} ตัวอักษร`}</small>}</label>
      <textarea id="vmx-queue-why" value={feedback} onChange={(e) => onFeedbackChange(e.target.value.slice(0, 1500))} placeholder={of.like} rows={3} maxLength={1500} autoFocus />
      <div>
        <button type="button" className="vmx-btn vmx-btn-ghost" onClick={onCancel} disabled={submitting}>ยกเลิก</button>
        <button type="button" className="vmx-btn vmx-btn-primary" onClick={onSubmit} disabled={submitting || short > 0}>{submitting ? 'กำลังส่ง' : of.send}</button>
      </div>
    </div>
  );
}

function PastReviewRow({ review }) {
  const of = VERDICTS[review.verdict] || { icon: 'more', said: review.verdict, color: 'var(--clr-ink-soft)' };
  return (
    <li>
      <b className="vmx-contrib-status" style={{ color: of.color }}><NavIcon name={of.icon} size={16} /> {of.said}</b>
      {review.is_palm_review && <span>ทีมงาน</span>}
      <span className="vmx-contrib-when">{relTime(review.created_at)}</span>
      {review.feedback && <p translate="no">{review.feedback}</p>}
    </li>
  );
}

/** How long the questions in hand have waited, on average. */
function meanWait(queue) {
  if (!queue.length) return '';
  const now = Date.now();
  const hours = queue.reduce((sum, s) => sum + (now - (s.created_at ? new Date(s.created_at).getTime() : now)), 0) / queue.length / 3600000;
  return hours < 24 ? `${Math.max(1, Math.round(hours))} ชั่วโมง` : `${Math.round(hours / 24)} วัน`;
}
