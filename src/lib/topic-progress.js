import { historyKey, stillWrong } from './wrong-pool.js';

/**
 * How many questions of each topic of one course the student has right by their latest answer:
 * { met, right: { [topicId]: number } }. `met` says whether anything of the course was ever answered, and is known
 * before the bank is; the topics are not, since a history row names its question and not its topic.
 * `inSet` narrows to the questions the page counts (its paper), so no ring can pass its own number.
 */
export function topicProgress(history, questions, subject, inSet = () => true) {
  const rows = (Array.isArray(history) ? history : []).filter((r) => r?.subject === subject && r.questionId != null);
  const right = {};
  if (!rows.length) return { met: false, right };
  const wrong = stillWrong(rows).keys;
  const met = new Set(rows.map((r) => historyKey(subject, r.questionId)));
  for (const q of questions || []) {
    if (q?.subject !== subject || !q.topic || !inSet(q)) continue;
    const key = historyKey(subject, q.id);
    if (met.delete(key) && !wrong.has(key)) right[q.topic] = (right[q.topic] || 0) + 1;
  }
  return { met: true, right };
}
