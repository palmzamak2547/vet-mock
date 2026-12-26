// QuestsPanel: the day's three tasks on Home. A ring that fills as the student works, the name of the task and one
// thing to press. Reads lib/quests.js and redraws on its events, so any path that counts (a set handed in, a card
// reviewed, a summary read) moves the ring at once.

import { useEffect, useState } from 'react';
import {
  getTodaysQuests,
  getBonusState,
  claimQuestReward,
  claimBonusReward,
  getQuestStreak,
  QUEST_EVENT,
} from '../lib/quests.js';
import { XP_EVENT } from '../lib/xp.js';
import NavIcon from './NavIcon.jsx';
import RingMeter from './charts/RingMeter.jsx';

function useQuestState(year) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const refresh = () => setTick((t) => t + 1);
    const events = [QUEST_EVENT, XP_EVENT, 'focus'];
    events.forEach((name) => window.addEventListener(name, refresh));
    return () => events.forEach((name) => window.removeEventListener(name, refresh));
  }, []);
  return { quests: getTodaysQuests(year), bonus: getBonusState(year), streak: getQuestStreak() };
}

// Where a task is done, from its id (Home knows how to open each kind):
//   answer-N-any|correct|mixed  a mixed set        answer-N-<subject>  that subject
//   review-N-sr, sr-easy-N      the due cards      read-…, flashcard-… the list of subjects
function questActionFor(quest) {
  if (!quest || quest.claimed || quest.complete) return null;
  const id = String(quest.id || '');
  if (/^(review|sr)-/.test(id)) return { kind: 'sr' };
  if (id.startsWith('flashcard-')) return { kind: 'subject-select', hint: 'flashcard' };
  if (id.startsWith('read-')) return { kind: 'subject-select', hint: 'notes' };
  if (!id.startsWith('answer-')) return null;
  const tail = id.match(/^answer-\d+-(\w+)$/)?.[1];
  return !tail || /^(any|correct|mixed)$/.test(tail) ? { kind: 'random' } : { kind: 'subject', subject: tail };
}

const iconFor = (id) => (/^(review|sr)-/.test(id) ? 'repeat' : id.startsWith('read-') ? 'book' : id.startsWith('flashcard-') ? 'files' : 'practice');

function Quest({ quest, first, onStart }) {
  const claimable = quest.complete && !quest.claimed;
  const action = onStart ? questActionFor(quest) : null;
  return (
    <li className={`vmx-quest${quest.claimed ? ' is-claimed' : ''}`} data-quest={quest.id}>
      <RingMeter value={quest.pct} size={48} stroke={5}><NavIcon name={quest.claimed ? 'check' : iconFor(quest.id)} /></RingMeter>
      <div className="vmx-quest-words">
        <b>{quest.label}</b>
        <span>{`${quest.progress}/${quest.target}`}</span>
        <span>{quest.claimed ? 'รับแล้ว' : `+${quest.xp} XP`}</span>
      </div>
      {claimable && (
        <button type="button" className="vmx-btn vmx-btn-primary vmx-btn-sm vmx-press vmx-pop-in" onClick={() => claimQuestReward(quest.id)} aria-label={`รับ ${quest.xp} XP`}>รับ</button>
      )}
      {!claimable && action && (
        <button type="button" className={`vmx-btn ${first ? 'vmx-btn-primary' : 'vmx-btn-ghost'} vmx-btn-sm vmx-press`} onClick={() => onStart(action, quest)} aria-label={`เริ่มภารกิจ ${quest.label}`}>ลุย</button>
      )}
    </li>
  );
}

export default function QuestsPanel({ onStart, year = null }) {
  const { quests, bonus, streak } = useQuestState(year);
  if (!quests || quests.length === 0) return null;
  const claimed = quests.filter((q) => q.claimed).length;
  // One filled button at a time: a reward waiting, or the next task still open. Taking a reward moves it on by itself.
  const next = quests.some((q) => q.complete && !q.claimed) ? null : quests.find((q) => questActionFor(q));
  const takeBonus = () => {
    import('../lib/confetti.js').then((m) => m.fireConfetti({ count: 45, originYRatio: 0.4 })).catch(() => {});
    claimBonusReward();
  };
  return (
    <section className="vmx-quests" aria-label="ภารกิจประจำวัน">
      <div className="vmx-quests-head">
        <h3>ภารกิจประจำวัน</h3>
        <span role="status">{`เสร็จ ${claimed}/${quests.length}`}</span>
        {streak > 1 && <span className="vmx-quests-run"><NavIcon name="flame" />{`${streak} วันต่อเนื่อง`}</span>}
      </div>
      <ul>
        {quests.map((q) => <Quest key={q.id} quest={q} first={q.id === next?.id} onStart={onStart} />)}
        {(bonus.available || bonus.claimed) && (
          <li className={`vmx-quest${bonus.claimed ? ' is-claimed' : ''}`} data-quest="bonus">
            <RingMeter value={100} size={48} stroke={5}><NavIcon name={bonus.claimed ? 'check' : 'trophy'} /></RingMeter>
            <div className="vmx-quest-words">
              <b>ครบทุกภารกิจวันนี้</b>
              <span>{bonus.claimed ? 'รับโบนัสแล้ว' : `+${bonus.xp} XP`}</span>
            </div>
            {bonus.available && <button type="button" className="vmx-btn vmx-btn-primary vmx-btn-sm vmx-press vmx-pop-in" onClick={takeBonus}>รับโบนัส</button>}
          </li>
        )}
      </ul>
    </section>
  );
}
