// Element.animate with an easing the browser may not know.
//
// The springs in ./springs.js are baked into CSS `linear(...)` curves. A stylesheet that
// meets an unknown curve just ignores the declaration, but Element.animate throws a
// TypeError instead (Safari before 17.2, Chrome before 113, Firefox before 112), and a
// throw inside a React effect takes the whole screen down. On 10 Dec 2026 that is how
// the Chula sign-in screen failed for students on older iPhones: the address's glyphs
// asked for the control spring and Safari answered "Type error".
//
// animateSafely tries the curve as given, then the same motion on a cubic-bezier that
// overshoots a little like the spring, and finally gives up quietly: the element is
// left in its settled state, which every caller treats as the readable default.
//
// Pure, no DOM of its own: safe to import from a component, a script or a test.

/** A cubic-bezier close to the control spring: about the same settle and a small overshoot. */
export const SPRING_FALLBACK_EASING = 'cubic-bezier(0.34, 1.3, 0.64, 1)';

/**
 * @param {{ animate?: Function } | null | undefined} el
 * @param {Keyframe[] | PropertyIndexedKeyframes} keyframes
 * @param {KeyframeAnimationOptions} options
 * @param {string} [fallbackEasing]
 * @returns {Animation | null} the running animation, or null when none could start
 */
export function animateSafely(el, keyframes, options, fallbackEasing = SPRING_FALLBACK_EASING) {
  if (!el || typeof el.animate !== 'function') return null;
  try {
    return el.animate(keyframes, options);
  } catch {
    try {
      return el.animate(keyframes, { ...options, easing: fallbackEasing });
    } catch {
      return null;
    }
  }
}
