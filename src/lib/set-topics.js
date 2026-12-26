// The set by topic (by course when it holds several), the ones with most to win back first.
export function setTopics(questions, outcomeOf, subjects) {
  const several = new Set(questions.map((q) => q.subject)).size > 1;
  const rows = new Map();
  for (const q of questions) {
    const key = several ? q.subject : q.topic;
    if (!key) continue;
    if (!rows.has(key)) {
      const course = subjects.find((s) => s.id === q.subject);
      const name = several ? course?.name : course?.topics?.find((t) => t.id === key)?.label?.replace(/^[\d\s.\-]+/, '').trim();
      rows.set(key, { key, subject: q.subject, topic: several ? null : key, name: name || '', right: 0, total: 0 });
    }
    const row = rows.get(key);
    row.total += 1;
    if (outcomeOf(q) === 'correct') row.right += 1;
  }
  const named = [...rows.values()].filter((r) => r.name);
  if (named.length < 2) return [];
  return named.sort((a, b) => (b.total - b.right) - (a.total - a.right) || a.right / a.total - b.right / b.total);
}
