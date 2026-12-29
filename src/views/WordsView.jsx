// คลังศัพท์: every word the site explains, from A to Z (src/lib/words.js). A list on one side and the word on the other
// where there is room; on a phone the word opens over the list. A search looks through all of them at once.
import { useEffect, useMemo } from 'react';
import { findWords, KINDS, LETTERS, ofKind, skyline, thaiOf, wordOf, WORDS } from '../lib/words.js';
import { thumbSrc } from '../lib/tissues.js';
import { useShownLang } from '../lib/ui-lang.js';
import { useBackCloses } from '../hooks/useBackCloses.js';
import { useEntryState } from '../hooks/useEntryState.js';
import { useMediaQuery } from '../hooks/useMediaQuery.js';
import BackBar from '../components/BackBar.jsx';
import DrillShell from '../components/DrillShell.jsx';
import LetterSkyline from '../components/LetterSkyline.jsx';
import NavIcon, { Way } from '../components/NavIcon.jsx';
import WordCard from '../components/WordCard.jsx';
import '../styles-pictures.css';
import '../styles-words.css';

const MOST = 30; // rows before the rest folds behind its count
const now = (work) => work();

export default function WordsView({ goHome, onOpenNotes }) {
  const [kind, setKind] = useEntryState('word-kind', 'all');
  const [letter, setLetter] = useEntryState('word-letter', 'A');
  const [typed, setTyped] = useEntryState('word-typed', '');
  const [at, setAt] = useEntryState('word-at', '');
  const [opened, setOpened] = useEntryState('word-all', '');
  const english = useShownLang() === 'en';
  const wide = useMediaQuery('(min-width: 760px)');
  const sheet = useBackCloses();

  const inKind = useMemo(() => ofKind(kind), [kind]), counts = useMemo(() => skyline(inKind), [inKind]);
  const whole = Boolean(typed.trim()) || inKind.length <= MOST; // short enough for one list, without letters to turn
  const under = counts[LETTERS.indexOf(letter)] ? letter : LETTERS.find((_, i) => counts[i]);
  const list = useMemo(() => (typed.trim() ? findWords(typed, inKind) : whole ? inKind : inKind.filter((word) => word.letter === under)), [typed, inKind, whole, under]);
  const open = opened === `${kind} ${under} ${typed}` || list.findIndex((word) => word.id === at) >= MOST;
  const shown = open ? list : list.slice(0, MOST);
  // Where the word stands beside the list there is always one: the one last chosen, else the first with a picture.
  const word = list.find((one) => one.id === at) || (wide ? list.find((one) => one.rows.length) || list[0] : wordOf(at));
  const next = whole ? null : LETTERS.find((one, i) => i > LETTERS.indexOf(under) && counts[i]);

  const show = (id, how) => { setAt(id); if (!window.matchMedia('(min-width: 760px)').matches) sheet.show(how); };
  const type = (text) => { if (!typed && text) setKind('all'); setTyped(text); };
  const turnTo = (id, how) => {
    const wanted = wordOf(id);
    if (!wanted) return;
    setKind('all'); setTyped(''); setLetter(wanted.letter);
    show(wanted.id, how);
  };
  useEffect(() => {
    // /app/words#azotemia, from the search box or a shared link: that word, once.
    const { hash, pathname } = window.location;
    if (!hash) return;
    window.history.replaceState(window.history.state, '', pathname);
    const linked = window.history.state?.vmxBack || (window.history.length > 1 && document.referrer.startsWith(`${window.location.origin}/`));
    turnTo(decodeURIComponent(hash.slice(1)), { entry: !linked });
  }, []);
  useEffect(() => {
    // The search box over this very page: there is no page to go to, only the word.
    const onWord = ({ detail }) => { if (detail?.view === 'words' && detail.path) turnTo(detail.path.split('#')[1]); };
    window.addEventListener('vmx-open-library', onWord);
    return () => window.removeEventListener('vmx-open-library', onWord);
  });

  return (
    <div className="vmx-words">
      <BackBar onBack={goHome} label="หน้าแรก" mochi={false} />
      <header className="vmx-words-head">
        <div>
          <h1>คลังศัพท์</h1>
          <p>{`${WORDS.length} คำ จากเฉลย สรุป และคลังภาพ`}</p>
        </div>
        <label className="vmx-tis-find">
          <NavIcon name="search" size={20} />
          <input type="search" value={typed} onChange={(event) => type(event.target.value)} placeholder="พิมพ์คำอังกฤษ ไทย หรือตัวย่อ" aria-label="ค้นคำศัพท์" enterKeyHint="search" autoComplete="off" />
        </label>
      </header>
      <div className="vmx-tis-groups" role="group" aria-label="เลือกหมวด">
        {[{ id: 'all', th: 'ทั้งหมด', en: 'All' }, ...KINDS].map(({ id, th, en }) => <button key={id} type="button" lang={english ? 'en' : undefined} aria-pressed={kind === id} onClick={(event) => { setKind(id); event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' }); }}>{english ? en : th}</button>)}
      </div>
      {!whole && <LetterSkyline counts={counts} at={under} onPick={setLetter} label="เลือกตัวอักษร" />}
      <div className="vmx-words-two">
        <section aria-labelledby="vmx-words-now">
          <h2 id="vmx-words-now" className={whole ? 'vmx-sr-only' : undefined}>{whole ? 'คำที่พบ' : under}{!whole && <span>{`${list.length} คำ`}</span>}</h2>
          {list.length === 0 && <p className="vmx-tis-none" role="status">ไม่พบคำนี้ ลองพิมพ์ให้สั้นลง</p>}
          <ul className="vmx-word-list">
            {shown.map((one) => {
              const picture = one.rows[0]?.pictures[0], thai = thaiOf(one);
              return (
                <li key={one.id}>
                  <button type="button" aria-current={wide && one === word ? 'true' : undefined} onClick={() => show(one.id)}>
                    <strong lang="en">{one.term}</strong>
                    {thai && <span lang="th">{thai}</span>}
                    {picture && <img src={thumbSrc(picture)} style={{ objectPosition: picture.focus }} alt="" width="300" height="225" loading="lazy" decoding="async" />}
                  </button>
                </li>
              );
            })}
          </ul>
          {shown.length < list.length && <button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => setOpened(`${kind} ${under} ${typed}`)}>{`ดูอีก ${list.length - shown.length} คำ`}</button>}
          {shown.length === list.length && next && <button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => setLetter(next)}>{`ต่อที่ตัว ${next}`}</button>}
        </section>
        {wide && word && (
          <article className="vmx-word-side" aria-labelledby="vmx-word-name">
            <h2 id="vmx-word-name" lang="en">{word.term}</h2>
            {thaiOf(word) && <p className="vmx-word-thai" lang="th">{thaiOf(word)}</p>}
            <WordCard key={word.id} word={word} leave={now} onOpenNotes={onOpenNotes} />
          </article>
        )}
      </div>
      {!wide && sheet.open && word && (
        <DrillShell title={<span lang="en">{word.term}</span>} at={word.id} onClose={() => sheet.hide()}>
          <div className="vmx-word-sheet">
            {thaiOf(word) && <p className="vmx-word-thai" lang="th">{thaiOf(word)}</p>}
            <WordCard key={word.id} word={word} leave={sheet.hide} onOpenNotes={onOpenNotes} />
          </div>
          <nav className="vmx-word-turn" aria-label="คำข้างเคียง">
            {[-1, 1].map((step) => { const beside = list[list.indexOf(word) + step]; return beside && list.includes(word) ? (
              <button key={step} type="button" data-step={step} onClick={() => setAt(beside.id)}><Way to={step < 0 ? 'back' : 'forward'} /><span lang="en">{beside.term}</span></button>
            ) : <span key={step} />; })}
          </nav>
        </DrillShell>
      )}
    </div>
  );
}
