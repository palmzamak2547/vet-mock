// The bank, browsable: search every stem, option and explanation; open any question to see
// its answer and where it came from. Reading, not quizzing, so options keep their source order.

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { RichText } from '@vetmock/lib/richtext.jsx';
import { Link } from '../components/Link.jsx';
import { Icon } from '../components/Icon.jsx';
import { TypingHint } from '../components/TypingHint.jsx';
import { KindBadge } from '../components/bits.jsx';
import { Explain, Provenance } from '../components/Question.jsx';
import { StemFigure, WhyFigure } from '../components/QuestionFigure.jsx';
import { BANK, CARD_BY_ID, DOMAIN_CARDS, openBank, peekBank } from '../lib/bank.js';
import { searchQuestions } from '../lib/search.js';
import { navigate, withQuery } from '../router.js';
import { useAddressSync, useTitle, useTuck } from '../lib/hooks.js';
import { LETTERS, num, plateNo } from '../lib/format.js';
import { questionPath } from '../lib/twin.js';

const PAGE = 30;

/** The search the address names, as this page reads it: an unknown domain or source is none. */
const readAddress = (query) => ({
  q: query.get('q') || '',
  d: CARD_BY_ID[query.get('d')] ? query.get('d') : 'all',
  src: ['vca', 'paper'].includes(query.get('src')) ? query.get('src') : 'all',
});
const addressKey = ({ q, d, src }) => `${q.trim()}\n${d}\n${src}`;

const BANK_EXAMPLES = ['Leptospira', 'พิษสุนัขบ้า', 'PCV2', 'ยาสลบ'];

const domainIds = (domain) => (domain === 'all' ? DOMAIN_CARDS.map((d) => d.id) : [domain]);

/** The sources a first view may start from: the same cut the list makes once everything is in. */
const keepSource = (source) => (source === 'vca' ? (e) => e.kind === 'vca' : source === 'paper' ? (e) => e.kind === 'vca' || e.kind === 'paper' : undefined);

function BankItem({ q, query, showAnswers }) {
  const [open, setOpen] = useState(false);
  const reveal = showAnswers || open;
  const card = CARD_BY_ID[q.domain];
  return (
    <li className="bk" data-reveal>
      <div className="bk-top">
        <span className="q-plate"><span className="q-plate-no">{plateNo(card.plate)}</span>{card.th}</span>
        <KindBadge kind={q.kind} />
        {/* The question's own address: shareable, and it links the same question in the VetMock app. */}
        {questionPath(q.domain, q.id) ? <Link to={questionPath(q.domain, q.id)} className="bk-no" aria-label={`ข้อ No. ${q.id} หน้าของข้อนี้`}>No. {q.id}</Link> : <span className="bk-no">No. {q.id}</span>}
      </div>
      <p className="bk-stem"><RichText text={q.q} highlight={query} /></p>
      <StemFigure q={q} />
      <ol className="bk-opts">
        {q.options.map((o, i) => (
          <li key={i} className={reveal && i === q.answer ? 'right' : ''}>
            <span className="bk-key" aria-hidden="true">{LETTERS[i]}</span>
            <span><RichText text={o} highlight={query} /></span>
            {reveal && i === q.answer && <span className="sr">คำตอบที่ถูก</span>}
          </li>
        ))}
      </ol>
      {reveal ? (
        <div className="bk-why">
          {q.explain && <div className="why-text"><Explain text={q.explain} highlight={query} /></div>}
          <WhyFigure q={q} />
          <Provenance q={q} />
        </div>
      ) : (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>ดูเฉลยและคำอธิบาย</button>
      )}
    </li>
  );
}

export default function Bank({ route }) {
  useTitle('คลังข้อสอบ');
  const toolsRef = useRef(null);
  useTuck(toolsRef);
  const address = readAddress(route.query);
  const [query, setQuery] = useState(address.q);
  const [domain, setDomain] = useState(address.d);
  const [source, setSource] = useState(address.src);
  const [showAnswers, setShowAnswers] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  // loading: nothing yet. partial: the first shards are in, so the page can show its first view
  // while the rest comes (`failed`: the rest did not come). ready: every question is in. A search
  // works on whatever is in, and says so while it is partial. The page renders three times in all,
  // not once per shard (a render per file doubled the blocking time of the page).
  const [state, setState] = useState(() => {
    const ids = domainIds(address.d);
    const all = peekBank(ids);
    return { status: all ? 'ready' : 'loading', questions: all || [], failed: false, for: ids.join(',') };
  });
  const [attempt, setAttempt] = useState(0);
  const deferred = useDeferredValue(query);
  const cache = useRef(new WeakMap());

  const idsKey = domainIds(domain).join(',');
  const sourceNow = useRef(source);
  sourceNow.current = source;
  useEffect(() => {
    let live = true;
    const ids = idsKey.split(',');
    // `for` names the domains the state is about, so a render that would change nothing is skipped.
    const say = (status, questions = [], failed = false) => setState((s) => (s.status === status && s.for === idsKey && s.failed === failed && (status !== 'ready' || s.questions.length === questions.length) ? s : { status, questions, failed, for: idsKey }));
    const everything = peekBank(ids);
    if (everything) { say('ready', everything); return undefined; }
    say('loading');
    const view = openBank(ids, { page: PAGE, keep: keepSource(sourceNow.current) });
    view.first.then((questions) => { if (live) say('partial', questions); }, () => { if (live) say('error'); });
    view.all.then((questions) => { if (live) say('ready', questions); },
      () => { if (live) setState((s) => (s.status === 'partial' ? { ...s, failed: true } : s)); });
    return () => { live = false; view.cancel(); };
  }, [idsKey, attempt]);

  // The address keeps the search, so a result can be sent to a friend or found again. And the other
  // way: an address this page did not write (the tab bar's link to /bank, Back) is the search now.
  const wrote = useAddressSync(addressKey(address), () => { setQuery(address.q); setDomain(address.d); setSource(address.src); });
  useEffect(() => {
    const t = setTimeout(() => {
      // The address moved on while the student typed: taking it comes before writing the old search over it.
      if (addressKey(readAddress(new URLSearchParams(window.location.search))) !== wrote.current) return;
      const next = { q: deferred.trim(), d: domain, src: source };
      wrote.current = addressKey(next);
      navigate(withQuery('/bank', { q: next.q, d: next.d === 'all' ? null : next.d, src: next.src === 'all' ? null : next.src }), { replace: true });
    }, 350);
    return () => clearTimeout(t);
  }, [deferred, domain, source]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setLimit(PAGE); }, [deferred, domain, source]);

  // What the state holds is about the domains named in `for`; after a pick of another domain, until
  // the effect has answered, the page is loading rather than showing the old domain's questions.
  const current = state.for === idsKey;
  const status = current ? state.status : 'loading';
  const results = useMemo(() => {
    let list = current ? state.questions : [];
    if (source === 'vca') list = list.filter((q) => q.kind === 'vca');
    if (source === 'paper') list = list.filter((q) => q.kind === 'vca' || q.kind === 'paper');
    return searchQuestions(list, deferred, cache.current);
  }, [state.questions, current, source, deferred]);

  const total = domain === 'all' ? BANK.total : CARD_BY_ID[domain].count;
  const partial = status === 'partial';
  const shown = partial || status === 'ready';

  return (
    <div className="wrap bank">
      <header className="page-head">
        <p className="kicker">The bank</p>
        <h1 className="page-h">คลังข้อสอบ</h1>
        <p className="page-p">ค้นทุกโจทย์ ตัวเลือก และคำอธิบายใน {num(BANK.total)} ข้อ พิมพ์ได้ทั้งไทยและอังกฤษ เว้นวรรคเพื่อค้นหลายคำพร้อมกัน</p>
      </header>

      <div className="bank-tools glass" ref={toolsRef}>
        <label className="search">
          <Icon name="search" />
          <span className="sr">ค้นหาในคลังข้อสอบ</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="เช่น Leptospira, พิษสุนัขบ้า, PCV2, ยาสลบ" autoComplete="off" enterKeyHint="search" />
          {/* Each example finds questions in the bank (11, 34, 18 and 48 on 18 Oct). */}
          <TypingHint examples={BANK_EXAMPLES} />
        </label>
        <div className="bank-filters">
          <label className="select">
            <span className="sr">หมวด</span>
            <select value={domain} onChange={(e) => setDomain(e.target.value)}>
              <option value="all">ทุกหมวด ({num(BANK.total)})</option>
              {DOMAIN_CARDS.map((d) => <option key={d.id} value={d.id}>{d.th} ({num(d.count)})</option>)}
            </select>
            <Icon name="chevronDown" size={18} />
          </label>
          <label className="select">
            <span className="sr">ที่มา</span>
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="all">ทุกที่มา</option>
              <option value="paper">ข้อสอบเก่าและแนว VCA</option>
              <option value="vca">แนว VCA เท่านั้น</option>
            </select>
            <Icon name="chevronDown" size={18} />
          </label>
          <button type="button" className="chip" aria-pressed={showAnswers} onClick={() => setShowAnswers((v) => !v)}>
            <Icon name="eye" size={18} />แสดงเฉลยทุกข้อ
          </button>
        </div>
      </div>

      <div className="bank-status" role="status" aria-live="polite">
        {status === 'loading' && <><span className="spinner" aria-hidden="true" />กำลังโหลดคลัง</>}
        {status === 'error' && <span className="notice notice-error"><Icon name="info" />โหลดคลังไม่สำเร็จ <button type="button" className="text-link" onClick={() => setAttempt((n) => n + 1)}>ลองอีกครั้ง</button></span>}
        {/* Kept to one line while partial, as it is when ready: a second line would move the list when the rest arrives. */}
        {shown && (deferred.trim()
          ? (partial ? <>พบ <b>{num(results.length)}</b> ข้อ</> : <>พบ <b>{num(results.length)}</b> ข้อ จาก {num(total)} ข้อ</>)
          : <>{partial ? <><b>{num(results.length)}</b> ข้อแรก</> : <>{num(results.length)} ข้อ</>}{domain !== 'all' && !partial && <Link to={`/d/${domain}`} className="text-link status-link">ไปหน้าหมวดนี้ <Icon name="arrowRight" size={14} /></Link>}</>)}
        {partial && !state.failed && <><span className="spinner" aria-hidden="true" /><span className="hint">กำลังโหลดที่เหลือ</span></>}
        {partial && state.failed && <span className="notice notice-error"><Icon name="info" />โหลดส่วนที่เหลือไม่สำเร็จ <button type="button" className="text-link" onClick={() => setAttempt((n) => n + 1)}>ลองอีกครั้ง</button></span>}
      </div>

      {/* Holds the list's place while the bank loads, so the footer does not show and then jump. */}
      {status === 'loading' && <div className="bk-wait" aria-hidden="true" />}

      {status === 'ready' && results.length === 0 && (
        <div className="empty">
          <h2>ไม่พบข้อที่ตรงกับคำค้น</h2>
          <p>ลองคำที่สั้นลง สะกดแบบอื่น หรือเลือกทุกหมวด</p>
        </div>
      )}
      {/* Nothing found yet is not nothing found: the part still on its way may hold the answer. */}
      {partial && results.length === 0 && !state.failed && <div className="bk-wait" aria-hidden="true" />}

      {shown && results.length > 0 && (
        <>
          <ol className="bk-list">
            {results.slice(0, limit).map((q) => <BankItem key={q.key} q={q} query={deferred.trim()} showAnswers={showAnswers} />)}
          </ol>
          {!partial && results.length > limit && (
            <div className="more">
              <button type="button" className="btn btn-ghost" onClick={() => setLimit((n) => n + PAGE)}>แสดงอีก {num(Math.min(PAGE, results.length - limit))} ข้อ</button>
              <span className="hint">แสดง {num(limit)} จาก {num(results.length)}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
