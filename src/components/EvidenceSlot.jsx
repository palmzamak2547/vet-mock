import { useEffect, useState } from 'react';
import { EVIDENCE_LOADERS } from '../data/evidence/loaders.generated.js';

// The slide under a revealed answer (docs/ANSWER-EVIDENCE.md). This file is
// all the question card carries: the lookup, the view and its styles are one
// lazy chunk (AnswerEvidence.jsx), asked for while the first question is read,
// and each subject's index follows as its questions come up.
let runtime = null;
let job = null;
const load = () => {
  job ||= import('./AnswerEvidence.jsx').then((m) => { runtime = m; }, () => { job = null; });
  return job;
};

/** Bring the view, a subject's index and the images' address into memory. Never rejects. */
export const warmEvidence = (subject) => load().then(() => runtime?.warm(subject)).catch(() => {});

/** Warm up while the question is on screen, so its slide can paint together with the explanation. */
export function useEvidenceWarmup(subject) {
  useEffect(() => { if (subject) warmEvidence(subject); }, [subject]);
}

/**
 * `late`: a review list may let a slide arrive after its row (the row is not
 * under the student's finger). The practice card may not: a slide that was
 * not ready when the answer appeared stays out, because a block arriving late
 * would push the next button away from the tap.
 */
export default function EvidenceSlot({ q, late = false }) {
  const [rec, setRec] = useState(() => runtime?.lookup(q));
  const [requested, setRequested] = useState(false);
  const mayJoin = late || requested;
  useEffect(() => {
    if (rec !== undefined || !mayJoin) return undefined;
    let live = true;
    warmEvidence(q.subject).then(() => { if (live && runtime) setRec(runtime.lookup(q) || null); });
    return () => { live = false; };
  }, [q, mayJoin, rec]);
  if (rec === undefined && !late && Object.hasOwn(EVIDENCE_LOADERS, q.subject)) {
    return <button type="button" className="vmx-btn vmx-btn-ghost" disabled={requested} onClick={() => setRequested(true)}>
      {requested ? 'กำลังดูแหล่งที่มา…' : 'ดูแหล่งที่มาของข้อนี้'}
    </button>;
  }
  if (requested && !rec) return <p>ยังไม่มีภาพสไลด์ที่ยืนยันสำหรับข้อนี้</p>;
  const View = runtime?.default;
  if (!rec || !View) return null;
  // An answer that rests on two pages shows both, painted together, the second under the first.
  return [rec, ...(rec.more || [])].map((r, i) => <View key={`${i}:${r.sha16}:${r.page}`} rec={r} late={late} />);
}
