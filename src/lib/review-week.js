// What a round of review holds, and how many cards come due on each of the next seven days.
import { dueAt } from './sr-scheduler.js';
import { bangkokDayNumber } from '../hooks/utils.js';

const DOW = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

/** A card the student has met: reviewed before, or made by the app from a question missed twice. */
export const isMetCard = (card) => card.totalReviews > 0 || Boolean(card.autoPromoted);

/** Seven days from today, by Bangkok's calendar. Today holds every card still waiting from the days before; `now` is the
    part of it that can be reviewed already, the rest comes due later in the day. */
export function dueWeek(cards, scheduler, now = Date.now()) {
  const today = bangkokDayNumber(now);
  const days = Array.from({ length: 7 }, (_, i) => ({ day: today + i, label: i === 0 ? 'วันนี้' : DOW[(today + i + 4) % 7], count: 0, now: 0 }));
  for (const card of cards) {
    if (!isMetCard(card)) continue;
    const due = dueAt(card, scheduler);
    const at = Math.max(0, bangkokDayNumber(due) - today);
    if (at < days.length) days[at].count += 1;
    if (due <= now) days[0].now += 1;
  }
  return days;
}
