// ============================================================
// vet-calc — the arithmetic behind the clinical calculator
// ============================================================
// VetCalculator.jsx draws the fields; the numbers a student copies onto a
// fluid sheet or a syringe come from here, so they can be pinned by a test
// that runs the same code the screen does.
// ============================================================

// Round to N decimals; null when the input cannot make a number, so the
// screen shows a dash rather than NaN.
export const round = (n, d = 1) => (Number.isFinite(n) ? +n.toFixed(d) : null);

const num = (v) => (typeof v === 'number' ? v : parseFloat(v));

/** Fluid plan for a dehydrated patient.
 *
 *  The deficit is replaced over the correction window the student picks.
 *  Maintenance (60 mL/kg/day) and the ongoing-loss estimate are daily
 *  volumes, so they run over 24 hours whatever the window is. The COM III
 *  final item 1371 (questions-com3.js, a 4 kg cat at 7% corrected over 4 h)
 *  sets the pump the same way: deficit 280 mL ÷ 4 h = 70, plus the hourly
 *  maintenance 8, = 78 mL/h. The herd-health calf-diarrhoea case sums the
 *  three daily volumes D + M + O over 24 h (questions-herd-health-rum.js).
 *
 *  Dividing the daily maintenance by a 12-hour window, as the calculator
 *  once did, gave a 4 kg cat at 7% 43.3 mL/h instead of 33.3.
 */
export function fluidPlan({ bw, dehydPct, hours = 24, ongoing = 0 } = {}) {
  const w = num(bw);
  const dehyd = num(dehydPct);
  const hr = num(hours);
  const og = num(ongoing) || 0;
  const deficit = Number.isFinite(w) && Number.isFinite(dehyd) && w > 0 && dehyd >= 0 ? round(w * dehyd * 10, 0) : null;
  const maint = Number.isFinite(w) && w > 0 ? round(w * 60, 0) : null;
  const total = deficit !== null && maint !== null ? deficit + maint + og : null;
  const windowOk = Number.isFinite(hr) && hr > 0;
  // During the window: the deficit share plus the daily volumes' hourly share.
  const ratePerHr = total !== null && windowOk ? round(deficit / hr + (maint + og) / 24, 1) : null;
  // Once the deficit is replaced only the daily volumes are left to run.
  const rateAfter = maint !== null ? round((maint + og) / 24, 1) : null;
  return { deficit, maint, total, ratePerHr, rateAfter };
}

/** Constant rate infusion: how much drug goes into the bag so that a given
 *  pump rate delivers the target µg/kg/min. */
export function criPlan({ bw, target, stock, bag, rate } = {}) {
  const w = num(bw);
  const t = num(target);
  const s = num(stock);
  const b = num(bag);
  const ml = num(rate);
  // Required mg/hr at target dose = BW(kg) × target(µg/kg/min) × 60 / 1000
  const mgPerHr = Number.isFinite(w) && Number.isFinite(t) && w > 0 && t > 0 ? round(w * t * 60 / 1000, 3) : null;
  // Concentration needed in the bag so that the pump rate delivers mgPerHr.
  const concNeeded = mgPerHr !== null && Number.isFinite(ml) && ml > 0 ? round(mgPerHr / ml, 3) : null;
  // Drug volume (mL) to add to the bag = (concNeeded × bag) / stock
  const drugMl = concNeeded !== null && Number.isFinite(s) && Number.isFinite(b) && s > 0 && b > 0
    ? round((concNeeded * b) / s, 2)
    : null;
  return { mgPerHr, concNeeded, drugMl };
}

// The worked example printed under the CRI tab. The note renders these
// numbers from criPlan, so the example can never disagree with the tab.
export const CRI_EXAMPLE = Object.freeze({ drug: 'dopamine', bw: 20, target: 5, stock: 40, bag: 250, rate: 10 });

/** Resting energy, kcal a day, by both formulas; `use` is the one that fits the weight: the straight line for
 *  2 to 30 kg, the curve outside it. */
export function rer(bw) {
  const w = num(bw);
  if (!(w > 0) || !Number.isFinite(w)) return { linear: null, allometric: null, use: null };
  return { linear: round(30 * w + 70, 0), allometric: round(70 * w ** 0.75, 0), use: w >= 2 && w <= 30 ? 'linear' : 'allometric' };
}

/** A dose from mg/kg, and the volume to draw when the strength is known. */
export function dosePlan({ bw, dose, conc } = {}) {
  const w = num(bw); const d = num(dose); const c = num(conc);
  const mg = w > 0 && d > 0 && Number.isFinite(w * d) ? round(w * d, 2) : null;
  return { mg, ml: mg !== null && c > 0 && Number.isFinite(c) ? round(mg / c, 2) : null };
}

/** The smallest common syringe that holds `ml`, or null when it takes more than one. */
export const syringeFor = (ml) => (ml > 0 ? [1, 3, 5, 10, 20, 50].find((size) => ml <= size) ?? null : null);

export const BLOOD_ML_PER_KG = Object.freeze({ dog: 90, cat: 66 });

/** Packed cells that lift the PCV: BW × blood volume × (target − now) ÷ donor. `lower` when the target is not above
 *  the PCV of now: there is nothing to give, and the sum used to print a volume below zero. */
export function transfusionPlan({ bw, species = 'dog', now, target, donor } = {}) {
  const w = num(bw); const n = num(now); const t = num(target); const d = num(donor);
  if (!(w > 0) || !(n >= 0) || !(t >= 0) || !(d > 0)) return { ml: null, lower: false };
  if (t <= n) return { ml: null, lower: true };
  return { ml: round(w * BLOOD_ML_PER_KG[species] * (t - n) / d, 0), lower: false };
}

export const INSULIN_U_PER_KG_DAY = Object.freeze({ dog: 2.2, cat: 1.1 });

/** Regular insulin for a day's infusion in ketoacidosis. */
export function insulinPlan({ bw, species = 'dog' } = {}) {
  const w = num(bw);
  return w > 0 && Number.isFinite(w) ? round(w * INSULIN_U_PER_KG_DAY[species], 2) : null;
}

export const BSA_K = Object.freeze({ dog: 10.1, cat: 10 });

/** Body surface, m², and a dose written per m². */
export function bsaPlan({ bw, species = 'dog', dose } = {}) {
  const w = num(bw); const d = num(dose);
  const m2 = w > 0 && Number.isFinite(w) ? round(BSA_K[species] * w ** (2 / 3) / 100, 3) : null;
  return { m2, mg: m2 !== null && d > 0 && Number.isFinite(d) ? round(m2 * d, 2) : null };
}

/** One amount in the other units: [value, unit, note]. */
export const UNITS = Object.freeze({
  mass: { from: 'mg', rows: (v) => [[round(v * 1000, 2), 'µg'], [round(v / 1000, 4), 'g'], [round(v / 64.8, 4), 'grain']] },
  volume: {
    from: 'mL',
    rows: (v) => [[Math.round(v * 20), 'หยด', '20 หยดต่อ mL'], [Math.round(v * 60), 'หยดเล็ก', '60 หยดต่อ mL'], [round(v / 1000, 4), 'L'], [round(v / 5, 2), 'ช้อนชา', '5 mL']],
  },
  weight: { from: 'kg', rows: (v) => [[round(v * 2.2046, 2), 'lb'], [round(v * 1000, 0), 'g'], [round(v * 35.274, 1), 'oz']] },
  temp: { from: '°C', rows: (v) => [[round(v * 9 / 5 + 32, 1), '°F'], [round(v + 273.15, 1), 'K']] },
  rate: {
    from: 'mL/hr',
    rows: (v) => [[round(v * 20 / 60, 1), 'หยด/นาที', '20 หยดต่อ mL'], [round(v, 1), 'หยดเล็ก/นาที', '60 หยดต่อ mL'], [round(v / 60, 2), 'mL/min']],
  },
});

/** 1200 → "1,200"; the decimals stay. */
export const show = (n) => (n === null || n === undefined || !Number.isFinite(n) ? '' : n.toLocaleString('en-US', { maximumFractionDigits: 4 }));
