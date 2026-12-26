// First: supplies .at(), Object.hasOwn and AbortSignal.timeout on iOS 14-15 before any module uses them.
import './lib/platform-compat.js'
// A direct Atlas link should not boot exam banks, account sync or the Home view.
// The same AtlasView is also lazy-loaded inside the main VetMock app.
import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import AtlasView from './views/AtlasView.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { useLocalStorage } from './hooks/useStorage.js';
import { THEME_SYSTEM, effectiveTheme, useSystemDark } from './lib/theme-pref.js';
import { startWebVitals } from './lib/web-vitals.js';
import { readUiLang, showInterfaceIn } from './lib/ui-lang.js';
import './lib/dom-compat.js';
import './lib/app-lifecycle.js';
import './styles.css';
import './styles-glass-shell.css';

// Atlas follows a design switched in another tab. atlas.html's boot script sets the first one; this
// listener stays local so the switch itself (lib/design-preference.js, view transitions) stays out of
// the atlas first load.
const followDesign = () => {
  const follow = (event) => {
    try {
      if (event && ((event.key !== 'vmx-design' && event.key !== null) || event.storageArea !== localStorage)) return;
      document.documentElement.dataset.design = localStorage.getItem('vmx-design') === 'classic' ? 'classic' : 'glass';
    } catch { /* Storage is blocked: the boot script's design stays. */ }
  };
  window.addEventListener('storage', follow);
  // Another tab can switch while Atlas loads, between the boot script and this subscription.
  follow();
  return () => window.removeEventListener('storage', follow);
};

function AtlasShell() {
  useEffect(followDesign, []);
  const [themePref, setThemePref] = useLocalStorage('vmx-theme', THEME_SYSTEM);
  const theme = effectiveTheme(themePref, useSystemDark());
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  return (
    <div className="vmx-app is-focus">
      <div className="vmx-stage" aria-hidden="true" />
      <a href="#main" className="vmx-skip-link">
        ข้ามไปเนื้อหาหลัก
      </a>
      {/* data-view: which view this is, for tests (tests/e2e/route-sweep.spec.js), as App.jsx sets it. */}
      <main id="main" data-view="atlas" className="vmx-main vmx-main--wide" tabIndex={-1}>
        <ErrorBoundary onReset={goAtlasHome}>
          <AtlasView
            goHome={goAtlasHome}
            theme={theme}
            onToggleTheme={() => setThemePref(theme === 'dark' ? 'light' : 'dark')}
          />
        </ErrorBoundary>
      </main>
    </div>
  );
}

const goAtlasHome = () => location.assign('/');
// Inside the app App.jsx hears this; this page has no other view, so the picture library is a page of its own.
window.addEventListener('vmx-open-library', ({ detail }) => location.assign(detail.path));

startWebVitals();
// The site's language reaches Atlas too: with English chosen, its dictionary arrives before the first
// frame, as in main.jsx. A failed fetch leaves Atlas in Thai, and a stalled one gets four seconds
// (main.jsx's MOVE_WAIT_MS): then Atlas opens and turns English when the dictionary arrives.
const english = readUiLang() === 'en' ? showInterfaceIn('en').catch(() => {}) : null;
(english ? Promise.race([english, new Promise((done) => setTimeout(done, 4000))]) : Promise.resolve()).then(() => {
  createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <AtlasShell />
    </React.StrictMode>,
  );
});
