export function canStartViewTransition() {
  if (typeof document === 'undefined' || !document.startViewTransition) return false;
  // WebKit can crash while snapshotting a large view on iOS. Desktop Chromium
  // also reports AppleWebKit, so exclude the Chromium-family user agents.
  const ua = window.navigator?.userAgent || '';
  return !/AppleWebKit/i.test(ua) || /\b(?:Chrome|Chromium|Edg|EdgA|OPR|SamsungBrowser)\//i.test(ua);
}
