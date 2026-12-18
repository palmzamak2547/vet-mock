// ============================================================
// useSelectedPhase — the paper a student studies for, kept current
// ============================================================
// The pick is saved (vmx-selected-phase) so a return visit opens where the
// student left off. Saved on its own it never moved: a กลางภาค picked in
// September still scoped every set in late October, with the final four
// weeks away. phaseState (lib/current-phase.js) settles it on load and every
// minute while the app is open. Automatic picks follow the timetable, and
// the anchor records whether the student chose a filter explicitly.
//
// Returns the phase every view narrows by (null when nothing is narrowed),
// the setter for a pick, and the whole state for the lines that explain it.
// ============================================================
import { useCallback, useEffect, useState } from 'react';
import { storage } from './useStorage.js';
import { phaseAnchor, phaseState } from '../lib/current-phase.js';
import { YEARS } from '../data/curriculum.js';

export const PHASE_KEY = 'vmx-selected-phase';
export const PHASE_ANCHOR_KEY = 'vmx-phase-anchor';
// A paper can end while the app is open (the zoonoses midterm ends 11:30).
const TICK_MS = 60_000;

// A scaffold year (ปี 6, rotations) has no papers to narrow by or announce.
const settle = (stored, year, now = new Date()) => phaseState(stored, year, now,
  { phased: !YEARS.find((y) => y.id === Number(year))?.scaffold });
const same = (a, b) => a.saved === b.saved && a.anchor === b.anchor && a.phase === b.phase
  && a.filtered === b.filtered && a.reason === b.reason && a.status === b.status && a.current === b.current;

export function useSelectedPhase(year) {
  const [state, setState] = useState(() => settle(
    { saved: storage.get(PHASE_KEY, null), anchor: storage.get(PHASE_ANCHOR_KEY, null) },
    year,
  ));
  useEffect(() => {
    const tick = () => setState((s) => {
      const next = settle(s, year);
      // An earlier move stays announced until the next pick, or until the
      // phase changes another way (a different year).
      const stay = next.phase === s.phase;
      const kept = next.advancedFrom ? next
        : { ...next, advancedFrom: stay ? s.advancedFrom : null, movedBecause: stay ? s.movedBecause : null };
      return same(kept, s) && kept.advancedFrom === s.advancedFrom ? s : kept;
    });
    tick();
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [year]);
  useEffect(() => {
    storage.set(PHASE_KEY, state.saved);
    storage.set(PHASE_ANCHOR_KEY, state.anchor);
  }, [state.saved, state.anchor]);
  // A year switch settles its accompanying pick against the destination year.
  const setPhase = useCallback((next, { manual = false, forYear = year } = {}) => setState((s) => {
    const saved = typeof next === 'function' ? next(s.filtered ? s.phase : null) : next;
    const now = new Date();
    return settle({ saved, anchor: phaseAnchor(now, { manual }) }, forYear, now);
  }), [year]);
  return [state.filtered ? state.phase : null, setPhase, state];
}
