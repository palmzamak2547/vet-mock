const PITCH = { C: 523.25, D: 587.33, E: 659.25, G: 783.99 };
const SOUNDS = {
  select: { length: 0.035, peak: 0.18 },
  correct: { length: 0.22, peak: 0.5, notes: [[PITCH.D, 0, 0.035], [PITCH.G, 0.071, 0.043]] },
  wrong: { length: 0.18, peak: 0.4, notes: [[PITCH.C / 2, 0, 0.044]] },
  done: { length: 0.45, peak: 0.5, notes: [[PITCH.C, 0, 0.05], [PITCH.E, 0.09, 0.055], [PITCH.G, 0.18, 0.075]] },
  'focus-start': { length: 0.16, peak: 0.5, notes: [[720, 0, 0.045]] },
  'focus-end': { length: 0.22, peak: 0.6, notes: [[880, 0, 0.065]] },
  'break-end': { length: 0.18, peak: 0.5, notes: [[540, 0, 0.05]] },
};
const PARTIALS = [[1, 1, 1], [2.76, 0.35, 2.5], [5.4, 0.12, 4]];
const CIRCLE = 2 * Math.PI;
const ramp = (fraction) => fraction >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * fraction);

export const UI_SOUND_IDS = Object.keys(SOUNDS);

export function renderSound(id, sampleRate) {
  const { length, peak, notes } = SOUNDS[id];
  const buffer = new Float32Array(Math.round(length * sampleRate));
  if (notes) {
    for (const [hz, delay, decay] of notes) {
      const start = Math.round(delay * sampleRate);
      for (const [ratio, amplitude, speed] of PARTIALS) {
        if (hz * ratio >= sampleRate / 2) continue;
        const step = CIRCLE * hz * ratio / sampleRate;
        const damping = Math.exp(-speed / (decay * sampleRate));
        // A damped sine follows from its previous two samples.
        const recurrence = 2 * Math.cos(step) * damping;
        const tail = damping * damping;
        let previous = 0;
        let sample = amplitude * Math.sin(step) * damping;
        for (let i = start + 1; i < buffer.length; i++) {
          buffer[i] += ramp((i - start) / (0.003 * sampleRate)) * sample;
          const next = recurrence * sample - tail * previous;
          previous = sample;
          sample = next;
        }
      }
    }
  } else {
    // A fixed seed keeps the soft strike identical on repeat.
    let noise = 42;
    for (let i = 1; i < buffer.length; i++) {
      const t = i / sampleRate;
      noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
      const strike = (noise / 2147483648 - 1) * 0.15 * Math.exp(-t / 0.002);
      buffer[i] = ramp(t / 0.003) * (Math.sin(CIRCLE * 1800 * t) * Math.exp(-t / 0.004) + strike);
    }
  }
  let max = 0;
  for (let i = 1; i < buffer.length - 1; i++) {
    buffer[i] *= ramp((buffer.length - 1 - i) / (0.005 * sampleRate));
    max = Math.max(max, Math.abs(buffer[i]));
  }
  const scale = max > 0 ? peak / max : 1;
  for (let i = 1; i < buffer.length - 1; i++) buffer[i] *= scale;
  if (buffer.length) buffer[buffer.length - 1] = 0;
  return buffer;
}
