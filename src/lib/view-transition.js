export function canStartViewTransition() {
  if (typeof document === 'undefined' || !document.startViewTransition) return false;
  // WebKit can crash while snapshotting a large view on iOS. Desktop Chromium
  // also reports AppleWebKit, so exclude the Chromium-family user agents.
  const ua = window.navigator?.userAgent || '';
  return !/AppleWebKit/i.test(ua) || /\b(?:Chrome|Chromium|Edg|EdgA|OPR|SamsungBrowser)\//i.test(ua);
}

// The marker identifies an appearance swap in either direction, including
// Glass to Classic. A superseded snapshot must not clear a newer marker.
let appearance;
export function startTransition(apply, isAppearance = false) {
  const root = document.documentElement;
  try {
    if (isAppearance) root.dataset.vmxAppearanceTransition = '';
    const transition = document.startViewTransition(apply);
    if (isAppearance) appearance = transition;
    transition.updateCallbackDone?.catch(isAppearance ? apply : () => {});
    transition.finished?.catch(() => {}).then(() => {
      if (isAppearance && appearance === transition) delete root.dataset.vmxAppearanceTransition;
    });
    transition.ready?.catch(() => {});
  } catch {
    if (isAppearance) delete root.dataset.vmxAppearanceTransition;
    apply();
  }
}
