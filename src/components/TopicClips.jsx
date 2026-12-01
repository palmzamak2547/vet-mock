// ============================================================
// TopicClips — "ดูช่วงนี้": the clips that teach a topic, one row each,
// surest first, each opening at its surest stretch.
// ============================================================
// On a topic card it lists them; under a question (quiet) it offers one row
// and says nothing when there is none. That row is the question's own moment
// when the lecture has one (`question`, lib/question-moment.js): the second
// its answer is taught at. A topic's stretch can run an hour and opens on
// whatever was said first, so it stands in only when the question has no
// moment of its own.
import React, { useEffect, useState } from 'react';
import '../styles-clip.css';
import { topicClips, questionMoment, clock } from '../lib/video-library.js';
import { momentHref } from '../lib/source-label.js';

const TH_MONTH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const thaiDate = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  return m ? `${Number(m[3])} ${TH_MONTH[Number(m[2]) - 1]} ${String(Number(m[1]) + 543).slice(2)}` : '';
};

/** The question's own row: the minute its answer is taught at, and a term of the answer said there. */
export function QuestionClipRow({ own }) {
  return (
    <ol className="vmx-clip-list vmx-topic-clips" aria-label="คลิปที่สอนข้อนี้">
      <li>
        {/* A new tab, so the question stays where it is. */}
        <a className="vmx-clip-row vmx-topic-clip" href={momentHref({ videoId: own.videoId, seconds: own.seconds })} target="_blank" rel="noopener">
          <span className="vmx-clip-t">{clock(own.seconds)}</span>
          <span className="vmx-clip-text">
            <strong className="vmx-clip-ctitle">ดูช่วงที่สอนข้อนี้</strong>
            <span className="vmx-clip-cline">
              {[own.video.title, thaiDate(own.video.date), own.label ? `พูดถึง ${own.label}` : ''].filter(Boolean).join(', ')}
            </span>
          </span>
        </a>
      </li>
    </ol>
  );
}

export default function TopicClips({ topicId, question = null, limit = 8, quiet = false }) {
  const [clips, setClips] = useState(null);
  const [own, setOwn] = useState(null);
  useEffect(() => {
    let off = false;
    setClips(null);
    setOwn(null);
    // The question's moment is extra: when its index cannot load, the topic's stretch still shows.
    const moment = question ? questionMoment(question).catch(() => null) : Promise.resolve(null);
    Promise.all([topicClips(topicId).catch(() => []), moment]).then(([c, m]) => { if (!off) { setOwn(m); setClips(c); } });
    return () => { off = true; };
    // By the question's identity, not the object: a parent that re-renders with
    // a fresh copy of the same question must not start the lookup again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId, question?.subject, question?.id]);

  if (clips === null) return quiet ? null : <p className="vmx-clip-note" aria-busy="true">กำลังหาคลิปของหัวข้อนี้</p>;
  if (own) return <QuestionClipRow own={own} />;
  if (!clips.length) return quiet ? null : <p className="vmx-clip-note">ยังไม่มีคลิปที่สอนหัวข้อนี้</p>;
  return (
    <ol className="vmx-clip-list vmx-topic-clips" aria-label={quiet ? 'คลิปที่สอนหัวข้อนี้' : undefined}>
      {clips.slice(0, limit).map((c) => (
        <li key={`${c.v}-${c.s}`}>
          {/* A new tab, so the topic or the question stays where it is. */}
          <a className="vmx-clip-row vmx-topic-clip" href={momentHref({ videoId: c.v, seconds: c.s })} target="_blank" rel="noopener">
            <span className="vmx-clip-t">{clock(c.s)}</span>
            <span className="vmx-clip-text">
              <strong className="vmx-clip-ctitle">{quiet ? 'ดูช่วงที่สอนหัวข้อนี้' : c.video.title}</strong>
              <span className="vmx-clip-cline">
                {quiet ? `${c.video.title}, ` : ''}{thaiDate(c.video.date)}, {Math.max(1, Math.round(c.sec / 60))} นาที{c.n > 1 ? ` ใน ${c.n} ช่วง` : ''}
              </span>
            </span>
          </a>
        </li>
      ))}
    </ol>
  );
}
