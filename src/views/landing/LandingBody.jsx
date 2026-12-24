// ============================================================
// LandingBody — hero to footer for LandingView
// ============================================================
// Redesigned 2026-12-23 around one device: a worry on a taped note opens each
// part of the page, and the part is the answer to it. In order:
//   1. Hero: a real bank question you can answer, under a horse skull from a CT
//      scan that nods at a right answer and shakes its head at a wrong one.
//   2. Subjects: every subject with questions, on the app's own engraved plates.
//   3. Answers: three notes, three things every question does.
//   4. Night: Panic Mode, sized by the same PANIC_SIZE the app uses.
//   5. The reading room: a CC BY 4.0 radiograph with the dataset's own label and
//      a dog skull from a CT scan drawn as an X-ray.
//   6. In the app: screens of the real app (scripts/landing-pictures.mjs), the
//      other sites, the last call.
// Nothing here is a typed-in number: counts come from q-counts.js, dates from
// the faculty timetable, sizes from exam-pool.js, review gaps from sm2.js, the
// notes figures from the notes registry, the release from the changelog.
//
// Motion is CSS (transform and opacity) switched on by IntersectionObserver
// classes; there is no scroll listener and no hover physics (the contract in
// tests/unit/ui-interaction-contract.test.mjs). Pointer events exist only for
// direct manipulation (turning a skull). Reduced motion is decided per effect
// in styles-landing.css.
//
// Receives everything as props from LandingView (single state owner).
// ============================================================

import { FAMILY_TITLE } from '../../lib/family/family.js';
import { FamilyLinks } from '../../lib/family/FamilyMenu.jsx';
import { Fragment, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { lazyWithRetry } from '../../lib/lazy-retry.js';
import { useMediaQuery } from '../../lib/dicom/use-media-query.js';
import Mochi from '../../components/Mochi.jsx';
import SubjectCover from '../../components/SubjectCover.jsx';

const WinterNight = lazyWithRetry(() => import('../../components/christmas/WinterNight.jsx'));
import NavIcon from '../../components/NavIcon.jsx';
import XraySkull from './XraySkull.jsx';
import { HERO_QUESTION } from './dict.js';
import { Q_COUNTS_BY_SUBJECT, Q_VISIBLE_COUNTS_BY_SUBJECT } from '../../data/q-counts.js';
import { SEMESTER } from '../../data/semester.js';
import { NOTE_TOPIC_KEYS, SUBJECTS_WITH_NOTES } from '../../data/notes-registry.generated.js';
import { LATEST_RELEASE } from '../../data/latest-release.generated.js';
import { ATLAS_ASSETS } from '../../data/atlas-assets.generated.js';
import { SQUAD_MASCOTS } from '../../data/art.js';
import { PANIC_SIZE } from '../../lib/exam-pool.js';
import { subjectMatches, subjectSearchEntry } from '../../lib/subject-words.js';
import { initCard, updateCard } from '../../hooks/sm2.js';
import { facultyExamWindow, splitCountdown } from '../../lib/exam-countdown.js';
import { winterNightHidden } from '../../lib/winter-night.js';

// ---- Numbers, derived once at module load from the generated data ----
const SUBJECTS_WITH_QUESTIONS = Object.values(Q_COUNTS_BY_SUBJECT).filter((n) => n > 0).length;
// The number a student can open today: hidden topics are not on offer.
const VISIBLE_TOTAL = Object.values(Q_VISIBLE_COUNTS_BY_SUBJECT).reduce((a, b) => a + b, 0);
// The review gaps a card gets when it keeps being answered "good", straight
// from the app's own SM-2: no copy of the schedule lives on this page.
const REVIEW_GAPS = (() => {
  let card = initCard('landing');
  return [0, 1, 2].map(() => { card = updateCard(card, 2); return card.interval; });
})();
const NOTE_TOPICS = NOTE_TOPIC_KEYS.size;
const NOTE_SUBJECTS = SUBJECTS_WITH_NOTES.size;
// Atlas specimens by id, so a regenerated asset hash never breaks the page.
const asset = (id, profile) => ATLAS_ASSETS[id]?.profiles?.[profile]?.model;
// A phone draws the horse from the quick model (147 KB against 659): at the
// size it has there the two look the same.
const HORSE = { full: asset('equine-skull-edinburgh', 'detail'), quick: asset('equine-skull-edinburgh', 'quick'), poster: '/landing/horse-xray.webp' };
const DOG = { model: asset('canine-skull-nih282', 'quick'), poster: '/landing/dog-xray.webp' };
// In the hero the skull floats in the top of its lightbox, above the card:
// the view centre sits below the skull. The still pictures in public/landing
// are drawn from the same poses, so the model takes over without a jump.
const HORSE_REST = { yaw: -0.5, pitch: 0.1, dist: 4, at: [0, -0.62, 0] };
const two = (n) => String(n).padStart(2, '0');
const LETTERS = 'ABCDEFGHIJ';

// ---- Thai-safe word units ----
// Thai has no spaces, so splitting on whitespace would animate a whole line
// as one word. Intl.Segmenter gives real word boundaries; each word becomes an
// inline-block, which also gives the browser a clean place to break the line.
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(['th', 'en'], { granularity: 'word' }) : null;
function wordsOf(text) {
  if (!text) return [];
  if (!segmenter) return [text];
  return Array.from(segmenter.segment(text), (s) => s.segment);
}

/** Words that rise out of a mask. `start` offsets the stagger so lines chain.
 *  Each word is an inline-block, and accessible names put a space between
 *  inline-blocks ("ซ้อม โจทย์ ทุก วิชา"), so a screen reader gets the line once,
 *  as written, and the animated copy is hidden from it. */
function Rise({ text, start = 0 }) {
  return (
    <>
      <span className="lp-sr">{text}</span>
      <span aria-hidden="true">
        {wordsOf(text).map((w, i) => (
          /^\s+$/.test(w)
            ? <span key={i}>{w}</span>
            : <span key={i} className="lp-w"><span className="lp-w-in" style={{ '--i': start + i }}>{w}</span></span>
        ))}
      </span>
    </>
  );
}

/** One span per phrase: Thai sets no space between words, so a browser can break inside a phrase. A phrase
 *  stays whole for as long as it fits on a line (.lp-phrase in src/styles-landing.css). */
function Phrases({ text }) {
  return String(text || '').split(' ').map((phrase, i) => (
    <Fragment key={i}>{i > 0 && ' '}<span className="lp-phrase">{phrase}</span></Fragment>
  ));
}

/** Copy with \n becomes one block line per part, so Thai breaks between phrases. */
function Lines({ text }) {
  const parts = String(text || '').split('\n');
  if (parts.length === 1) return text;
  return parts.map((part, i) => <span key={i} className="lp-line">{part}</span>);
}

/** Becomes true once the element has been on screen (and stays true). */
function useSeen(ref, { rootMargin = '0px 0px -12% 0px', threshold = 0.15 } = {}) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setSeen(true); io.disconnect(); }
    }, { rootMargin, threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin, threshold]);
  return seen;
}

/** True while the element is on screen. */
function useOnScreen(ref, rootMargin = '0px') {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => setOn(entry.isIntersecting), { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);
  return on;
}

const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Wall clock once a second, paused while the tab is hidden. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let id = 0;
    const stop = () => { if (id) { window.clearInterval(id); id = 0; } };
    const start = () => { stop(); setNow(Date.now()); id = window.setInterval(() => setNow(Date.now()), 1000); };
    const onVisibility = () => (document.hidden ? stop() : start());
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => { stop(); document.removeEventListener('visibilitychange', onVisibility); };
  }, []);
  return now;
}

/** A number whose digits roll into place like a counter, once seen. Each
 *  column is as wide as its own final digit (an invisible copy sets it), so
 *  the landed number spaces like plain text. */
function Roll({ value, on }) {
  const text = value.toLocaleString('en-US');
  let digit = 0;
  return (
    <span className="lp-roll">
      <span className="lp-sr">{text}</span>
      {[...text].map((ch, i) => {
        if (!/\d/.test(ch)) return <span key={i} className="lp-roll-sep" aria-hidden="true">{ch}</span>;
        const order = digit++;
        return (
          <span key={i} className="lp-roll-col" aria-hidden="true">
            <span className="lp-roll-size">{ch}</span>
            <span className="lp-roll-strip" style={{ '--d': on ? Number(ch) : 0, '--i': order }}>
              {'0123456789'.split('').map((d) => <span key={d}>{d}</span>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/* ---- Countdown: the FACULTY exam week, live, with no year in it ----
   A signed-out reader has no year yet. Every year sits the same week, so the
   page counts to the week the faculty published, and tells the reader that
   their own papers appear once they pick a year inside the app. */
function Countdown({ t, variant = 'hero' }) {
  const now = useNow();
  const w = facultyExamWindow(new Date(now));
  if (!w) return null;
  const c = splitCountdown(w.targetMs - now);
  const cells = [c.days, c.hours, c.minutes, c.seconds];
  const termName = t.cdTerm?.[w.term] || w.label;
  const term = w.during ? `${t.cdDuring}${termName}` : termName;
  const semester = t.cdSemester || SEMESTER.short;
  const range = t.cdRange ? t.cdRange(w.start, w.end) : w.range;
  const line = w.during ? t.cdDuringLine : variant === 'night' ? t.cdPanicLine : t.cdLine;
  return (
    <div className={`lp-countdown is-${variant}${w.during ? ' is-sitting' : ''}`} role="group" aria-label={`${term} ${semester}, ${range}, ${line}`}>
      <div className="lp-countdown-head">
        <span className="lp-countdown-term">{term} {semester}</span>
        <span className="lp-countdown-range">{range}</span>
      </div>
      <div className="lp-countdown-cells" aria-hidden="true">
        {cells.map((v, i) => (
          <span key={t.cdUnits[i]} className="lp-countdown-cell">
            <b>{i === 0 ? v : two(v)}</b>
            <i>{t.cdUnits[i]}</i>
          </span>
        ))}
      </div>
      <p className="lp-countdown-line">{line}</p>
    </div>
  );
}

/** A worry on a taped note. It opens a part of the page; the part answers it. */
function Worry({ text, tone = 'gold', tilt = -2.5 }) {
  return <p className={`lp-note is-${tone} lp-reveal`} style={{ '--r': `${tilt}deg` }}><Lines text={text} /></p>;
}

/** A hand-drawn ring and strike, drawn on when they mount. */
function PenRing() {
  return (
    <svg className="lp-pen-ring" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true">
      <path pathLength="1" d="M18 44C20 18 120 6 214 8c96 2 172 12 170 34-2 24-96 32-190 31C96 72 12 66 14 42c1-12 22-22 60-28" />
    </svg>
  );
}
function PenStrike() {
  return (
    <svg className="lp-pen-strike" viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true">
      <path pathLength="1" d="M4 12C90 7 180 15 260 9s110 2 136-1" />
    </svg>
  );
}

/** One single-choice question as native radios: arrow keys, screen readers
 *  and form semantics come with the platform. */
// The group is named by the visible question, whose id is the radios' name.
function ChoiceList({ name, options, picked, revealed, answer, onPick, wrong, dark = false, columns = 1 }) {
  return (
    <fieldset className={`lp-choices${columns === 2 ? ' is-two' : ''}`} aria-labelledby={name}>
      {options.map((text, i) => {
        const isAnswer = i === answer;
        const state = !revealed ? (picked === i ? 'is-picked' : '') : isAnswer ? 'is-answer' : picked === i ? 'is-miss' : 'is-other';
        return (
          <label key={text} className={`lp-opt ${dark ? 'is-dark ' : ''}${state}`} style={{ '--i': i }}>
            <input
              type="radio"
              className="lp-opt-input"
              name={name}
              value={i}
              checked={picked === i}
              disabled={revealed}
              onChange={() => onPick(i)}
            />
            <span className="lp-opt-letter" aria-hidden="true">{LETTERS[i]}</span>
            <span className="lp-opt-body">
              <span className="lp-opt-text" lang={/[ก-๛]/.test(text) ? 'th' : undefined}>{text}{revealed && !isAnswer && <PenStrike />}</span>
              {revealed && !isAnswer && wrong?.[i] && <span className="lp-opt-why" lang="th">{wrong[i]}</span>}
            </span>
            {revealed && isAnswer && <PenRing />}
          </label>
        );
      })}
    </fieldset>
  );
}

// ============================================================
// Hero
// ============================================================
function QuestionCard({ p }) {
  const { t } = p;
  const Q = HERO_QUESTION;
  const ref = useRef(null);
  const onScreen = useOnScreen(ref);
  const [elapsed, setElapsed] = useState(0);
  const revealed = p.heroRevealed;
  // A "time on this question" clock, like the app's, only while the card is
  // on screen and unanswered.
  useEffect(() => {
    if (!onScreen || revealed) return undefined;
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [onScreen, revealed]);
  const picked = p.heroPicked;
  const right = picked === Q.answer;
  return (
    <div ref={ref} className={`lp-qcard${revealed ? ' is-revealed' : ''}`}>
      <div className="lp-qcard-top">
        <span className="lp-qcard-label"><NavIcon name="check" size={13} />{t.cardLabel}</span>
        <span className="lp-qcard-meta">{Q.tag}, {t.cardTopic}</span>
        <button
          type="button"
          className={`lp-qcard-save${p.heroBookmarked ? ' is-on' : ''}`}
          onClick={() => p.setHeroBookmarked((b) => !b)}
          aria-label={p.heroBookmarked ? t.unbookmark : t.bookmark}
          aria-pressed={p.heroBookmarked}
        >
          <NavIcon name="bookmark" size={18} filled={p.heroBookmarked} />
        </button>
      </div>
      <div className="lp-qcard-bar" aria-hidden="true"><span style={{ '--p': revealed ? 1 : picked !== null ? 0.6 : 0.2 }} /></div>
      <div className="lp-qcard-clock" aria-hidden="true">{two(Math.floor(elapsed / 60))}:{two(elapsed % 60)}</div>
      <p className="lp-qcard-q" id="lp-hero-q" lang="th">{Q.q}</p>
      {t.cardThaiNote && <p className="lp-qcard-note">{t.cardThaiNote}</p>}
      <ChoiceList
        name="lp-hero-q"
        options={Q.options}
        picked={picked}
        revealed={revealed}
        answer={Q.answer}
        wrong={Q.wrong}
        onPick={(i) => { if (!revealed) p.setHeroPicked(i); }}
      />
      {!revealed && (
        <div className="lp-qcard-conf">
          <span id="lp-conf-q">{t.heroConfQ}</span>
          <div role="group" aria-labelledby="lp-conf-q">
            {t.conf.map((c, i) => (
              <button key={c} type="button" className={`lp-chip${p.heroConfidence === i ? ' is-on' : ''}`} aria-pressed={p.heroConfidence === i} onClick={() => p.setHeroConfidence(i)}>{c}</button>
            ))}
          </div>
        </div>
      )}
      {revealed && (
        <div className="lp-qcard-explain" aria-live="polite">
          <div className="lp-qcard-verdict-row">
            <Mochi state={right ? 'correct' : 'encourage'} size={44} animate slot="landing-verdict" />
            <p className={`lp-qcard-verdict ${right ? 'is-right' : 'is-wrong'}`}>{right ? t.correct : t.wrong}</p>
          </div>
          <p className="lp-qcard-why" lang="th"><b>{t.why}</b> {Q.why}</p>
          <details className="lp-qcard-note2">
            <summary>{t.noteHead}</summary>
            <p lang="th">{Q.note}</p>
          </details>
          <p className="lp-qcard-src"><b>{t.sourceLabel}</b> {t.sourceDoc}</p>
          {!right && <p className="lp-qcard-kept"><NavIcon name="repeat" size={15} />{t.keptLine}</p>}
          <div className="lp-sticky" role="note"><b>{t.tipLabel}</b><span lang="th">{Q.tip}</span></div>
        </div>
      )}
      <div className="lp-qcard-foot">
        {revealed ? (
          <>
            <button type="button" className="lp-link-btn" onClick={() => { p.setHeroPicked(null); p.setHeroRevealed(false); setElapsed(0); }}>{t.reset}</button>
            <button type="button" className="vmx-btn vmx-btn-primary lp-go" onClick={(e) => p.portal(() => p.onPickSubject(Q.year, Q.subject))(e)}>
              {t.keepGoing} <span aria-hidden="true">→</span>
            </button>
          </>
        ) : (
          <>
            <span className="lp-qcard-demo">{t.demoNote}</span>
            <button type="button" className="vmx-btn vmx-btn-primary" disabled={picked === null} onClick={p.onCheckHero}>{t.check}</button>
          </>
        )}
      </div>
    </div>
  );
}

function Hero({ p }) {
  const { t } = p;
  // The heading and the two buttons come first at every width: on a phone the season's picture stands under them,
  // on a wide screen under the whole first screen.
  const stackedSeason = useMediaQuery('(max-width: 780px)');
  const phone = useMediaQuery('(max-width: 1000px)');
  const l1 = wordsOf(t.heroL1).length;
  const l2 = wordsOf(t.heroL2).length;
  const seasonalBanner = p.season === 'christmas' && (
    <Suspense fallback={winterNightHidden() ? null : <div className="vmx-night-slot" aria-hidden="true" />}>
      <WinterNight lang={p.lang} count={p.heroRevealed ? 1 : 0} />
    </Suspense>
  );
  const model = phone ? HORSE.quick : HORSE.full;
  const answer = !p.heroRevealed ? null : p.heroPicked === HERO_QUESTION.answer ? 'yes' : 'no';
  return (
    <section id="lp-top" data-screen-label="Hero" className="lp-hero">
      <div className="lp-hero-paper" aria-hidden="true" />
      <div className="lp-wrap lp-hero-grid">
        <div className="lp-hero-copy">
          <p className="lp-eyebrow lp-in" style={{ '--i': 0 }}>
            <Mochi state="wave" size={30} animate slot="landing-welcome" />
            <span><Phrases text={t.heroEyebrow} /></span>
          </p>
          <h1 className="lp-hero-title">
            <span className="lp-line"><Rise text={t.heroL1} start={1} /></span>
            <span className="lp-line">
              {t.heroL2 && <><Rise text={t.heroL2} start={1 + l1} />{' '}</>}
              <em className="lp-mark"><Rise text={t.heroEm} start={1 + l1 + l2} /></em>
            </span>
          </h1>
          <p className="lp-hero-sub lp-in" style={{ '--i': 6 }}>{t.heroSub}</p>
          <div className="lp-hero-ctas lp-in" style={{ '--i': 7 }}>
            <button type="button" {...p.enterIntent} onClick={p.portal(p.onEnterApp)} className="vmx-btn vmx-btn-primary lp-cta-main lp-cta-glow">
              {t.heroCta1} <span aria-hidden="true">→</span>
            </button>
            <a href="#subjects" className="vmx-btn vmx-btn-ghost lp-cta-ghost">{t.heroCta2}</a>
          </div>
          <p className="lp-hero-free lp-in" style={{ '--i': 8 }}><NavIcon name="check" size={16} /><span>{t.heroFree}</span></p>
        </div>
        {stackedSeason && seasonalBanner}
        <div className="lp-hero-stage lp-in" style={{ '--i': 3 }}>
          {model && (
            <div className="lp-lightbox">
              <XraySkull key={model} model={model} poster={HORSE.poster} eager label={t.skullLabel} rest={HORSE_REST} spin={0.18} answer={answer} className="is-hero" />
            </div>
          )}
          <QuestionCard p={p} />
        </div>
      </div>
      {!stackedSeason && seasonalBanner && <div className="lp-wrap lp-hero-season">{seasonalBanner}</div>}
      <div className="lp-wrap lp-hero-count lp-in" style={{ '--i': 9 }}>
        <Countdown t={t} variant="hero" />
      </div>
    </section>
  );
}

// ============================================================
// Subjects: the real list, filterable, on the app's own plates
// ============================================================
const subjectLabel = (t, s) => t.subjNames?.[s.id] || s.name;

const FIRST_SHOWN = 12;

function Subjects({ p }) {
  const { t } = p;
  const [year, setYear] = useState(0);
  const [query, setQuery] = useState('');
  const [all, setAll] = useState(false);
  const years = useMemo(() => Array.from(new Set(p.realSubjects.map((s) => s.year))).sort(), [p.realSubjects]);
  const byCount = useMemo(() => [...p.realSubjects].sort((a, b) => b.count - a.count), [p.realSubjects]);
  const q = query.trim();
  // The same words the app's own search of courses knows (หมู, วัว, "com 5").
  const entries = useMemo(() => new Map(p.realSubjects.map((s) => [s.id, subjectSearchEntry({ id: s.id, name: s.name, name_en: `${s.sub || ''} ${subjectLabel(t, s)}` })])), [p.realSubjects, t]);
  const filtered = p.realSubjects.filter((s) => (!year || s.year === year) && (!q || subjectMatches(entries.get(s.id), q)));
  // With no filter, open on the biggest subjects and let the rest unfold.
  const windowed = !year && !q && !all;
  const list = windowed ? byCount.slice(0, FIRST_SHOWN) : filtered;
  const [before, after] = t.subjHead(SUBJECTS_WITH_QUESTIONS);

  // The total rolls into place once; the search hint cycles through real names.
  const ref = useRef(null);
  const onScreen = useOnScreen(ref);
  const seen = useSeen(ref, { threshold: 0 });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!onScreen || prefersReduced()) return undefined;
    const id = window.setInterval(() => setTick((n) => n + 1), 2600);
    return () => window.clearInterval(id);
  }, [onScreen]);
  const cycle = byCount.slice(0, 8);
  const hint = cycle.length ? subjectLabel(t, cycle[tick % cycle.length]) : '';

  return (
    <section id="subjects" ref={ref} data-screen-label="Subjects" className="lp-subjects">
      <div className="lp-wrap">
        <div className="lp-subjects-head lp-reveal">
          <div>
            <h2 className="lp-h2 lp-subjects-title">{before}<Roll value={VISIBLE_TOTAL} on={seen} />{after}</h2>
            <p className="lp-lead">{t.subjSub}</p>
          </div>
          <div className="lp-subjects-tools">
            <div className="lp-seg" role="group" aria-label={t.subjAll}>
              <button type="button" className={year === 0 ? 'is-on' : ''} aria-pressed={year === 0} onClick={() => setYear(0)}>{t.subjAll}</button>
              {years.map((y) => <button key={y} type="button" className={year === y ? 'is-on' : ''} aria-pressed={year === y} onClick={() => setYear(y)}>{t.subjYear(y)}</button>)}
            </div>
            <label className="lp-search">
              <NavIcon name="search" size={16} />
              <span className="lp-sr">{t.subjSearch}</span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={query ? '' : t.subjSearchTry(hint)} enterKeyHint="search" />
            </label>
          </div>
        </div>
        {list.length === 0 ? (
          <p className="lp-subjects-empty">{t.subjEmpty}</p>
        ) : (
          <div className={`lp-subject-grid${windowed ? ' is-windowed' : ''}`}>
            {list.map((s) => (
              <button key={s.id} type="button" className="lp-subject" onClick={(e) => p.portal(() => p.onPickSubject(s.year, s.id))(e)}>
                <SubjectCover subjectId={s.id} />
                <span className="lp-subject-copy">
                  <span className="lp-subject-name">{subjectLabel(t, s)}</span>
                  {s.sub && s.sub !== s.name && <span className="lp-subject-sub">{s.sub}</span>}
                </span>
                <span className="lp-subject-foot">
                  <span className="lp-subject-count"><b>{s.count.toLocaleString('en-US')}</b> {t.qWord}</span>
                  <span className="lp-subject-year">{t.subjYear(s.year)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        {!year && !q && p.realSubjects.length > FIRST_SHOWN && (
          <div className="lp-subjects-more">
            <button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => setAll((v) => !v)} aria-expanded={all}>
              {all ? t.subjLess : t.subjMore(p.realSubjects.length)}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ============================================================
// Answers: three notes from the week before exams, each answered
// ============================================================
// The missed question's way back: each return comes later than the one
// before (REVIEW_GAPS), and the line between them is memory fading.
const RETURNS = REVIEW_GAPS.map((gap, i) => ({ gap, x: 40 + i * 88 }));
const FADE = `M4 14${RETURNS.map(({ x }, i) => `C${x - (i ? 70 : 28)} ${40 - i * 5} ${x - 22} ${64 - i * 8} ${x} ${68 - i * 9}V14`).join('')}C250 20 268 26 296 30`;

function AnswerVisual({ kind, t }) {
  const Q = HERO_QUESTION;
  if (kind === 'why') {
    return (
      <div className="lp-vis lp-vis-why">
        {[0, 1, 3].map((i) => (
          <div key={i} className={`lp-vis-opt${i === Q.answer ? ' is-answer' : ''}`} style={{ '--i': i }} lang="th">
            <span className="lp-vis-opt-text">{Q.options[i]}{i !== Q.answer && <PenStrike />}</span>
            {i !== Q.answer && <span className="lp-vis-opt-why">{Q.wrong[i]}</span>}
            {i === Q.answer && <PenRing />}
          </div>
        ))}
      </div>
    );
  }
  if (kind === 'source') {
    return (
      <div className="lp-vis lp-vis-source">
        <div className="lp-doc"><span /><span className="is-hl" /><span className="is-hl" /><span /><span /><b>{Q.page}</b></div>
        <p className="lp-cite"><b>{t.sourceLabel}</b>{t.sourceDoc}</p>
      </div>
    );
  }
  return (
    <div className="lp-vis lp-vis-review">
      <p className="lp-vis-label">{t.solReviewLabel}</p>
      <svg viewBox="0 0 300 84" className="lp-fade"><path className="lp-fade-floor" d="M4 80H296" /><path className="lp-fade-line" pathLength="1" d={FADE} />{RETURNS.map(({ gap, x }) => <circle key={gap} cx={x} cy="14" r="5" />)}</svg>
      <div className="lp-returns">{RETURNS.map(({ gap, x }) => <span key={gap} style={{ '--x': `${x / 3}%` }}>{t.solReviewDays(gap)}</span>)}</div>
    </div>
  );
}

const SOL_TONES = ['rose', 'gold', 'sky'];

function Answers({ p }) {
  const { t } = p;
  return (
    <section id="solution" data-screen-label="Answers" className="lp-sol">
      <div className="lp-wrap">
        <h2 className="lp-h2 lp-reveal"><Lines text={t.solHead} /></h2>
        <p className="lp-lead lp-reveal">{t.solSub}</p>
        <div className="lp-sol-grid">
          {t.sol.map((s, i) => (
            <article key={s.key} className="lp-answer lp-reveal" style={{ '--i': i }}>
              <Worry text={s.worry} tone={SOL_TONES[i]} tilt={[-3, 2, -1.5][i]} />
              <h3><Phrases text={s.title} /></h3>
              <p className="lp-answer-body">{s.body}</p>
              <div aria-hidden="true"><AnswerVisual kind={s.key} t={t} /></div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

// ============================================================
// Night: Panic Mode
// ============================================================
const DECK_MAX = 24;
function NightPanic({ p }) {
  const { t } = p;
  const ref = useRef(null);
  const lit = useSeen(ref, { threshold: 0.2 });
  const n = PANIC_SIZE[p.panicTime] || PANIC_SIZE['30'];
  const timed = p.panicTime !== 'tonight';
  const shown = Math.min(n, DECK_MAX);
  return (
    <section id="panic" ref={ref} data-screen-label="Panic Mode" className={`lp-night${lit ? ' is-lit' : ''}`}>
      <div className="lp-night-glow" aria-hidden="true" />
      <div className="lp-dust" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <span key={i} style={{ '--i': i, '--x': `${((i * 37) % 46) + 50}%`, '--y': `${((i * 53 + 17) % 70) + 10}%` }} />)}</div>
      <div className="lp-wrap lp-night-grid">
        <div className="lp-night-copy">
          <Worry text={t.panicWorry} tone="gold" tilt={-3} />
          <h2 className="lp-h2 lp-reveal"><Lines text={t.panicHead} /></h2>
          <p className="lp-night-desc lp-reveal">{t.panicDesc}</p>
          <div className="lp-night-pick lp-reveal">
            <p id="lp-panic-q">{t.panicTimeQ}</p>
            <div role="group" aria-labelledby="lp-panic-q">
              {t.panicTimes.map((pt) => (
                <button key={pt.key} type="button" className={`lp-chip is-night${p.panicTime === pt.key ? ' is-on' : ''}`} aria-pressed={p.panicTime === pt.key} onClick={() => p.setPanicTime(pt.key)}>{pt.label}</button>
              ))}
            </div>
            <p className="lp-night-size" aria-live="polite">{t.panicSize(n, timed)}</p>
          </div>
          <div className="lp-night-cta lp-reveal">
            <button type="button" onClick={(e) => p.portal(() => p.onStartPanic(p.panicTime))(e)} className="vmx-btn lp-cta-gold">{t.panicCta} <span aria-hidden="true">→</span></button>
          </div>
        </div>
        <div className="lp-night-side">
          <div className="lp-deck" aria-hidden="true">
            {Array.from({ length: DECK_MAX }, (_, i) => (
              <span key={i} className={i < shown ? 'is-on' : ''} style={{ '--i': i, '--k': (i - (shown - 1) / 2) / Math.max(1, shown - 1) }} />
            ))}
            <b className="lp-deck-n">{n}</b>
          </div>
          <Countdown t={t} variant="night" />
        </div>
      </div>
    </section>
  );
}

// ============================================================
// The reading room: a real radiograph and the Atlas skull
// ============================================================
function ReadingRoom({ p }) {
  const { t } = p;
  const ref = useRef(null);
  const seen = useSeen(ref, { threshold: 0.25 });
  const onScreen = useOnScreen(ref);
  const [left, setLeft] = useState(300);
  useEffect(() => {
    if (!onScreen || p.labRevealed || left <= 0) return undefined;
    const id = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [onScreen, p.labRevealed, left]);
  const zoom = p.labZoom;
  return (
    <section id="lab" ref={ref} data-screen-label="Lab" className={`lp-room${seen ? ' is-in' : ''}`}>
      <div className="lp-wrap">
        <Worry text={t.labWorry} tone="sky" tilt={2} />
        <h2 className="lp-h2 lp-reveal"><Lines text={t.labSecHead} /></h2>
        <p className="lp-room-sub lp-reveal"><Lines text={t.labSecSub} /></p>
        <div className="lp-room-grid">
          <div className="lp-station lp-reveal">
            <div className="lp-station-head">
              <span>{t.labStation}</span>
              <span className="lp-station-clock" role="timer" aria-label={t.labTimer}>{two(Math.floor(left / 60))}:{two(left % 60)}</span>
            </div>
            <div className="lp-film">
              <div className="lp-film-zoom" style={{ '--z': zoom }}>
                <img
                  src="/landing/vetxray-canine-cardiomegaly-1600.webp"
                  srcSet="/landing/vetxray-canine-cardiomegaly-960.webp 960w, /landing/vetxray-canine-cardiomegaly-1600.webp 1600w"
                  sizes="(max-width: 900px) 92vw, 640px"
                  width={1600}
                  height={1231}
                  alt={t.labImgAlt}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <span className="lp-film-scan" aria-hidden="true" />
              <div className="lp-film-tools">
                <button type="button" className="lp-tool" onClick={() => p.setLabZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))} aria-label={t.labZoomOut} disabled={zoom <= 1}><NavIcon name="zoom-out" size={16} /></button>
                <span className="lp-tool-z" aria-live="polite">{Math.round(zoom * 100)}%</span>
                <button type="button" className="lp-tool" onClick={() => p.setLabZoom((z) => Math.min(3, +(z + 0.5).toFixed(1)))} aria-label={t.labZoomIn} disabled={zoom >= 3}><NavIcon name="zoom-in" size={16} /></button>
                <button type="button" className="lp-tool" onClick={() => p.setLabZoom(1)} aria-label={t.labZoomReset} disabled={zoom === 1}><NavIcon name="undo" size={15} /></button>
              </div>
            </div>
            <p className="lp-station-prompt" id="lp-lab-q">{t.labPrompt}</p>
            <ChoiceList
              name="lp-lab-q"
              options={t.labOptions}
              picked={p.labPicked}
              revealed={p.labRevealed}
              answer={0}
              onPick={(i) => { if (!p.labRevealed) p.setLabPicked(i); }}
              dark
              columns={2}
            />
            {p.labRevealed && <p className="lp-station-explain" aria-live="polite">{t.labExplain}</p>}
            <div className="lp-station-foot">
              <span className="lp-station-credit">{t.labCredit}</span>
              {p.labRevealed
                ? <button type="button" className="vmx-btn lp-cta-light" onClick={(e) => p.portal(p.onOpenLab)(e)}>{t.labNext} <span aria-hidden="true">→</span></button>
                : <button type="button" className="vmx-btn lp-cta-light" disabled={p.labPicked === null} onClick={p.onCheckLab}>{t.check}</button>}
            </div>
          </div>
          <div className="lp-atlas lp-reveal">
            {DOG.model && <XraySkull model={DOG.model} poster={DOG.poster} label={t.atlasLabel} hint={t.atlasHint} />}
            <h3><Lines text={t.atlasHead} /></h3>
            <p>{t.atlasBody}</p>
            <a className="lp-atlas-cta" href="/app/atlas">{t.atlasCta} <span aria-hidden="true">→</span></a>
            <p className="lp-atlas-credit">{t.atlasCredit}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ============================================================
// In the app: the real screens, and what else it holds
// ============================================================
// One picture for each theme; the one that does not show is never asked for
// (display: none keeps a lazy picture from loading).
function AppScreen({ name, alt }) {
  return (
    <div className="lp-phone">
      {['light', 'dark'].map((look) => (
        <img key={look} className={`is-${look}`} src={`/landing/app-${name}-${look}.webp`} alt={alt} width={520} height={1040} loading="lazy" decoding="async" />
      ))}
    </div>
  );
}

function Inside({ p }) {
  const { t } = p;
  return (
    <section id="progress" data-screen-label="In the app" className="lp-inside">
      <div className="lp-wrap">
        <Worry text={t.insideWorry} tone="sage" tilt={2} />
        <h2 className="lp-h2 lp-reveal"><Lines text={t.insideHead} /></h2>
        <p className="lp-lead lp-reveal">{t.insideSub}</p>
      </div>
      <ul className="lp-screens" aria-label={t.insideLabel} tabIndex={0}>
        {t.inside.map((s, i) => (
          <li key={s.key} className="lp-screen lp-reveal" style={{ '--i': i }}>
            <AppScreen name={s.key} alt={s.alt} />
            <h3>{s.title}</h3>
            <p>{typeof s.body === 'function' ? s.body(NOTE_TOPICS, NOTE_SUBJECTS) : s.body}</p>
          </li>
        ))}
      </ul>
      <div className="lp-wrap">
        <ul className="lp-extras">
          {t.more.map((m) => (
            <li key={m.key} className="lp-reveal">
              <span className="lp-extra-icon" aria-hidden="true"><NavIcon name={m.icon} size={22} /></span>
              <div><b>{m.title}</b><p>{m.body}</p></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ============================================================
// The other sites, the final call and the footer
// ============================================================
const SQUAD = ['clover', 'moocha', 'porky', 'oto', 'glidy'].map((k) => SQUAD_MASCOTS[k]).filter(Boolean);

// The language on screen goes along to a site that has one.
function Family({ p }) {
  const lang = p.lang === 'en' ? 'en' : 'th';
  return (
    <section id="family" data-screen-label="Family" className="lp-family" aria-labelledby="lp-family-h">
      <div className="lp-wrap">
        <h2 id="lp-family-h" className="lp-h2 lp-reveal">{FAMILY_TITLE[lang]}</h2>
        <FamilyLinks self="main" lang={lang} carryLang={lang} className="lp-family-list" />
      </div>
    </section>
  );
}

function FinalCta({ p }) {
  const { t } = p;
  const parts = String(t.ctaPre).split('\n');
  return (
    <section id="cta" data-screen-label="Final CTA" className="lp-final">
      <div className="lp-wrap">
        <div className="lp-final-panel lp-reveal">
          <div className="lp-squad" aria-hidden="true">
            {SQUAD.map((m, i) => <img key={m.id} src={m.src} alt="" width={120} height={120} loading="lazy" decoding="async" style={{ '--i': i }} />)}
          </div>
          <h2 className="lp-final-title">
            {parts.map((part, i) => (
              <span key={i} className="lp-line">
                {part}
                {i === parts.length - 1 && <em className="lp-mark is-night">{t.ctaEm}</em>}
                {i === parts.length - 1 && t.ctaPost}
              </span>
            ))}
          </h2>
          <div className="lp-final-ctas">
            <button type="button" {...p.enterIntent} onClick={p.portal(p.onEnterApp)} className="vmx-btn lp-cta-light">{t.cta1} <span aria-hidden="true">→</span></button>
            <a href="#subjects" className="lp-link-light">{t.cta2}</a>
          </div>
        </div>
      </div>
    </section>
  );
}

function formatDate(iso, lang) {
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!y) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function Footer({ p }) {
  const { t, lang } = p;
  return (
    <footer data-screen-label="Footer" className="lp-foot">
      <div className="lp-wrap">
        <div className="lp-foot-grid">
          <div>
            <a href="#lp-top" className="lp-brand">
              <img src="/vetmock-logo.svg" width={28} height={28} alt="VetMock logo" />
              <span className="lp-wordmark">Vet<span>Mock</span></span>
            </a>
            <p className="lp-foot-tag">{t.footTagline}</p>
            <p className="lp-foot-small">{t.footIndependent}</p>
            <p className="lp-foot-small">{t.footRelease(LATEST_RELEASE.version, formatDate(LATEST_RELEASE.date, lang))}</p>
          </div>
          <nav className="lp-foot-links" aria-label={t.menuNavLabel}>
            {t.footLinks.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
            <a href="/app/privacy#terms">{t.footTerms}</a>
            <a href="/app/privacy#privacy">{t.footPrivacy}</a>
          </nav>
          <nav className="lp-foot-family" aria-label={FAMILY_TITLE[lang === 'en' ? 'en' : 'th']}>
            <FamilyLinks self="main" lang={lang} carryLang={lang} line={false} />
          </nav>
        </div>
        <details className="lp-credits">
          <summary>{t.footCredits}</summary>
          <ul>
            <li>{t.labCredit}, doi:10.5281/zenodo.19051776</li>
            <li>{t.atlasCredit}</li>
            <li>Horse skull: CT information Dr. Tobias Schwarz; adapted and prepared by Brian Mather, The University of Edinburgh Open.Ed, Royal (Dick) School of Veterinary Studies. CC BY 4.0. Converted and drawn as an X-ray by VetMock.</li>
          </ul>
        </details>
        <p className="lp-foot-bottom">{t.copyright}</p>
      </div>
    </footer>
  );
}

export default function LandingBody(p) {
  return (
    <main id="lp-main">
      <Hero p={p} />
      {/* Everything below the hero renders after its first paint (LandingView). */}
      {p.restReady && (
        <>
          <Subjects p={p} />
          <Answers p={p} />
          <NightPanic p={p} />
          <ReadingRoom p={p} />
          <Inside p={p} />
          <Family p={p} />
          <FinalCta p={p} />
          <Footer p={p} />
        </>
      )}
    </main>
  );
}
