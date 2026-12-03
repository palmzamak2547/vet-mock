import { Suspense, useEffect, useState } from 'react';
import { lazyWithRetry } from '../lib/lazy-retry.js';

// The slide under a revealed answer (docs/ANSWER-EVIDENCE.md). This file is
// all the question card carries: the lookup, the view and its styles are one
// lazy chunk (AnswerEvidence.jsx), asked for while the first question is read,
// and each subject's index follows as its questions come up.
let runtime = null;
let job = null;
const load = () => {
  job ||= import('./AnswerEvidence.jsx').then((m) => { runtime = m; return m; }, (error) => { job = null; throw error; });
  return job;
};

/** Bring the view, a subject's index and the images' address into memory. Never rejects. */
export const warmEvidence = (subject) => load().then((m) => m.warm(subject)).catch(() => {});

/** Warm up while the question is on screen, so its slide can paint together with the explanation. */
export function useEvidenceWarmup(subject) {
  useEffect(() => { if (subject) warmEvidence(subject); }, [subject]);
}

// A rapid answer can arrive before the view has loaded. Only its small source
// button joins the practice card then; the student decides when to expand it.
const DeferredPanel = lazyWithRetry(load, (m) => ({ default: m.EvidencePanel }));

export default function EvidenceSlot({ q, late = false }) {
  const [requested, setRequested] = useState(false);
  if (!runtime && !late && !requested) {
    return <button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => setRequested(true)}>ดูแหล่งที่มา</button>;
  }
  const Panel = runtime?.EvidencePanel || DeferredPanel;
  return <Suspense fallback={null}><Panel q={q} late={late} initialRequest={requested} /></Suspense>;
}
