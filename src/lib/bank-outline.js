// The question bank without its text (scripts/regen-bank-outline.mjs): enough to count by course, topic, paper
// and review round. A page that only counts reads these rows and never waits for the banks, which are two
// hundred times larger. A row answers the same filters a question does (lib/exam-pool.js, hooks/sr-filter.js).
const PARTS = {
  1: () => import('../data/bank-outline/bank-outline-1.js'),
  2: () => import('../data/bank-outline/bank-outline-2.js'),
  3: () => import('../data/bank-outline/bank-outline-3.js'),
  4: () => import('../data/bank-outline/bank-outline-4.js'),
  5: () => import('../data/bank-outline/bank-outline-5.js'),
};
export const OUTLINE_YEARS = Object.keys(PARTS).map(Number);

export function readOutline(groups, year) {
  const rows = [];
  for (const [subject, topic, type, recall, examScope, topics, steps, ids] of groups) {
    let id = 0;
    for (const step of ids.split(' ')) {
      id += parseInt(step, 36);
      const row = { id, subject, type, year, recall: Boolean(recall) };
      if (topic) row.topic = topic;
      if (examScope) row.examScope = examScope;
      if (topics) row.topics = topics;
      if (steps) row.steps = steps;
      rows.push(row);
    }
  }
  return rows;
}

const held = new Map(); // a year, or 'all' once every year is here -> its rows
const asked = new Map();
const watchers = new Set();
export const onOutline = (fn) => { watchers.add(fn); return () => watchers.delete(fn); };

/** The rows of a year ('all': of every year), or null while they are on their way. */
export const outlineOf = (year) => held.get(year) || null;

/** Ask for a year's rows ('all': every year's). A failed file is asked for again by the next call. */
export function loadOutline(year) {
  const years = year === 'all' ? OUTLINE_YEARS : [year].filter((y) => PARTS[y]);
  return Promise.all(years.map((y) => {
    if (!asked.has(y)) {
      asked.set(y, PARTS[y]().then((part) => { held.set(y, readOutline(part.default, y)); }, (error) => { asked.delete(y); throw error; }));
    }
    return asked.get(y);
  })).then(() => {
    if (year === 'all' && !held.has('all')) held.set('all', OUTLINE_YEARS.flatMap((y) => held.get(y)));
    for (const fn of [...watchers]) fn();
    return outlineOf(year);
  });
}
