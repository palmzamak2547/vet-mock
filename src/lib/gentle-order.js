// ============================================================
// gentle-order.js: easy before hard, for rung 1 of the practice ladder
// ============================================================
// The rungs themselves are in practice-ladder.js. This half is what the app
// needs the moment a set starts, so it is part of the first load and stays
// small. Pure: the caller hands over the pool.
// ============================================================

import { DEFAULT_RATING, DIFFICULTY_MIN_ATTEMPTS, hasMeasuredDifficulty } from './elo.js';
import { keepPassageOrder } from './adaptive-select.js';
import { isWritingType } from '../hooks/utils.js';
import { wholeStem } from './rich-blocks.js';

// ── The gentle order for rung 1 ─────────────────────────────────────────────
// Measured difficulty decides when it exists. ONE constant says when a
// question's recorded attempts are enough for its rating to become the ramp's
// signal: DIFFICULTY_MIN_ATTEMPTS in src/lib/elo.js (20), read here through
// hasMeasuredDifficulty and nowhere else. Production had no question with that
// many attempts on 2026-10-11, so most of the time the order comes from a
// PROXY, stated here so nobody reads it as a measurement: recognition before
// recall (true/false and short multiple choice before matching, fill-in, short
// answer and essay), and a short stem before a long clinical vignette. The
// proxy is a rating-shaped number on the same 1500-centred scale so a measured
// rating slots in without a special case.
export const MEASURED_RAMP_MIN_ATTEMPTS = DIFFICULTY_MIN_ATTEMPTS;
// tfc sits with fill: a verdict alone is as light as tf, but a false one needs a recalled word.
const TYPE_OFFSET = { tf: -100, mcq: 0, fill: 60, tfc: 60, match: 60, short: 120, essay: 160 };

export function gentleRank(question, difficultyData = null) {
  if (hasMeasuredDifficulty(question, difficultyData)) return difficultyData[String(question.id)].rating;
  const offset = TYPE_OFFSET[question?.type] ?? 0;
  // The whole sentence: a stem whose numbers moved to a passage table is short on screen and no easier.
  const stemLength = wholeStem(question).length;
  // one point per ten characters of stem, capped at an 800-character vignette
  const lengthBump = Math.min(80, Math.floor(stemLength / 10));
  const optionCount = Array.isArray(question?.options) ? question.options.length : 0;
  const optionBump = optionCount > 4 ? (optionCount - 4) * 10 : 0;
  return DEFAULT_RATING + offset + lengthBump + optionBump;
}

/** Stable easy-to-hard order; passage questions keep their reading order
 *  inside the slots they land in (the same rule the adaptive ramp uses). */
export function gentleOrder(questions, difficultyData = null) {
  const ranked = (questions || [])
    .map((q, i) => ({ q, i, r: gentleRank(q, difficultyData) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((e) => e.q);
  return keepPassageOrder(ranked);
}

function shuffleWith(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Pick `count` questions for rung 1 from a pool: a random window three times
 * the size wanted (so two sessions in a row are not the same ten questions),
 * then the gentlest of that window, served easy to hard. Written items (short
 * answer, essay) cannot show a verdict the moment the student answers, so
 * they stay out of this rung while the pool has enough auto-marked questions;
 * a pool that is mostly written keeps them (never empty, never short).
 */
export function gentlePick(pool, count, { difficultyData = null, rng = Math.random } = {}) {
  const wanted = Math.max(1, Math.floor(count));
  if (!Array.isArray(pool) || pool.length === 0) return [];
  const autoMarked = pool.filter((q) => !isWritingType(q));
  const base = autoMarked.length >= wanted ? autoMarked : pool;
  const windowSize = Math.min(base.length, wanted * 3);
  const window = shuffleWith(base, rng).slice(0, windowSize);
  return gentleOrder(window, difficultyData).slice(0, wanted);
}
