// ============================================================
// VoiceInputButton: speak, and the words are added to the answer
// ============================================================
// The browser's own speech recognition: no server of ours, no key. Tap to start, tap to stop. A sentence is added
// through onAppend once it is finished; what is still being heard goes to onHearing, so the student sees that the
// microphone works. Firefox has no recognition, and there nothing is shown: typing works as before.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import NavIcon from './NavIcon.jsx';
import { speechErrorText } from '../lib/errors.js';
import { finished, hearing, oneAtATime } from '../lib/dictation.js';

const RecognitionCtor = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
const QUIET_ENDS = 2; // sessions with nothing heard before the microphone turns itself off

/** @param {{ onAppend: (text: string) => void, onHearing?: (now: { hearing?: string, failed?: string } | null) => void, lang?: string, className?: string }} props
 *  Without onHearing the button says beside itself what it hears. */
export default function VoiceInputButton({ onAppend, onHearing, lang = 'th-TH', className = 'vmx-desk-way' }) {
  const [active, setActive] = useState(false);
  const [own, setOwn] = useState(null);
  const recRef = useRef(null); // the session that may still write; null once the student stopped or left
  // The handlers are installed once per session and outlive many renders: they always speak to the newest one.
  const said = useRef(null);
  useEffect(() => { said.current = { onAppend, onHearing: onHearing || setOwn }; });
  // Leaving the question lets the microphone go, and what comes in afterwards has nowhere to land: it used to be
  // written into the next question.
  useEffect(() => () => {
    const rec = recRef.current;
    recRef.current = null;
    said.current = null;
    try { rec?.abort(); } catch { /* already over */ }
  }, []);

  if (!RecognitionCtor) return null;

  const add = (text) => { if (text) said.current?.onAppend?.(text); };
  const show = (text) => said.current?.onHearing?.(text);

  function listen(quiet = 0) {
    let rec;
    try { rec = new RecognitionCtor(); } catch { stop('ไม่สามารถเปิดไมค์ได้'); return; }
    const single = oneAtATime();
    let last = null; let taken = 0; let heard = false; let broke = false;
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = !single;
    rec.onresult = (event) => {
      last = event.results; // also after "หยุดพูด": the sentence being said is finished then
      heard = true;
      if (!single) {
        const done = [...last].filter((r) => r.isFinal).length;
        add(finished(last, taken));
        taken = Math.max(taken, done);
      }
      if (recRef.current === rec) show({ hearing: hearing(last) || (single ? finished(last) : '') });
    };
    rec.onerror = (e) => {
      if (recRef.current !== rec) return;
      const failed = speechErrorText(e.error);
      if (failed) { broke = true; show({ failed }); }
    };
    rec.onend = () => {
      if (single && last) add(finished(last));
      if (recRef.current !== rec) return;
      const silent = heard ? 0 : quiet + 1;
      if (broke || silent >= QUIET_ENDS) { recRef.current = null; setActive(false); if (!broke) show(null); return; }
      show({ hearing: '' });
      listen(silent);
    };
    recRef.current = rec;
    try { rec.start(); setActive(true); show({ hearing: '' }); } catch { stop('ไม่สามารถเปิดไมค์ได้'); }
  }

  function stop(failed) {
    const rec = recRef.current;
    recRef.current = null;
    setActive(false);
    show(failed ? { failed } : null);
    try { rec?.stop(); } catch { /* already over */ }
  }

  const button = (
    <button type="button" className={className} aria-pressed={active} aria-label={active ? 'หยุดพูด' : undefined} onClick={() => (active ? stop() : listen())}>
      <NavIcon name={active ? 'stop' : 'mic'} size={20} filled={active} />{active ? 'หยุด' : 'พูด'}
    </button>
  );
  if (onHearing) return button;
  return (
    <div className="vmx-mic-row">
      <p className="vmx-desk-say" role="status">{own && <>{own.failed || 'กำลังฟัง'}{own.hearing && <> <q translate="no">{own.hearing}</q></>}</>}</p>
      {button}
    </div>
  );
}
