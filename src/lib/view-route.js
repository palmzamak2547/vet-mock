// @ts-check
// Readable URLs for stable, self-contained app destinations. Stateful flows
// (topic config, an active exam, results) intentionally stay out of this map:
// restoring only half their state would be worse than returning to Home.
// The profile hub is out too: it is a personal screen (streak, settings,
// install) with no shareable link, and lint:og requires a real 1200×630
// cover for every route here — which is a public asset nobody needs for a
// screen only its owner opens.
const VIEW_TO_PATH = Object.freeze({
  home: '/',
  'subject-select': '/app/study',
  'sr-session': '/app/review',
  dashboard: '/app/progress',
  'question-manager': '/app/questions',
  groups: '/app/groups',
  'leaderboard-global': '/app/leaderboard',
  schedule: '/app/schedule',
  scores: '/app/course-scores',
  videos: '/app/videos',
  about: '/app/about',
  privacy: '/app/privacy',
  feedback: '/app/feedback',
  'ig-cards': '/app/tools/cards',
  'year-select': '/app/year',
  'phase-select': '/app/phase',
  'reading-checklist': '/app/reading',
  library: '/app/library',

  atlas: '/app/atlas',
  tissues: '/app/tissues',
  words: '/app/words',
  faculty: '/app/faculty',
  'account-settings': '/app/account',
  'connect-apps': '/app/connect',
  'offline-game': '/app/game',
  mochi: '/app/mochi',
  pomodoro: '/app/focus',
  race: '/app/race',
  'pdf-annotate': '/app/tools/pdf',
  pinboard: '/app/pinboard',
  'image-occlusion': '/app/tools/image-occlusion',
  'phase-wrapped': '/app/wrapped',
  contribute: '/app/contribute',
  'review-queue': '/app/review-queue',
  bench: '/app/bench',
  admin: '/app/admin',
});

// Retired paths that still arrive from shared links, bookmarks and old
// release notes. Each opens the screen that now holds its feature; nothing
// writes them back into the address bar (appPathForView never returns one).
// /app/external-docs: the external-document reader moved onto the library's
// second tab, which LibraryView opens when it sees this path.
export const APP_PATH_ALIASES = Object.freeze({
  '/app/external-docs': 'library',
});

const PATH_TO_VIEW = new Map([
  ...Object.entries(VIEW_TO_PATH)
    .filter(([, path]) => path !== '/')
    .map(([view, path]) => /** @type {[string, string]} */ ([path, view])),
  ...Object.entries(APP_PATH_ALIASES),
]);

function normalizePath(pathname) {
  if (typeof pathname !== 'string' || !pathname) return '/';
  const withoutTrailingSlash = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return withoutTrailingSlash || '/';
}

export function appPathForView(view) {
  return VIEW_TO_PATH[view] || null;
}

export function viewForAppPath(pathname) {
  return PATH_TO_VIEW.get(normalizePath(pathname)) || null;
}

export function isAppPath(pathname) {
  const normalized = normalizePath(pathname);
  return normalized === '/app' || normalized.startsWith('/app/');
}

// A shelf deck open in the reader is named in its address. It used to live in
// App state only, so a reload, browser Forward, or iOS reloading a tab it had
// killed for memory landed on the empty "เปิด PDF" page. `page` is for links
// in (VetMock AI's "เปิดหน้า N"); the reader's own address leaves it out, so a
// reload resumes at the last page read. The slug pattern is the one
// /api/library-file accepts (Thai included). `ticket` is the open ticket a
// VetMock AI link carries (api/_lib/open-ticket.js): if the reader cannot find
// the deck, its open and download still reach the file through it.
const READER_SLUG = /^[a-z0-9฀-๿][a-z0-9฀-๿-]{0,160}$/;
const TICKET_SIG = /^[A-Za-z0-9_-]{20,100}$/;

/**
 * @param {string} slug
 * @param {number | null} [page]
 * @param {{ vt: string, ve: number | string } | null} [ticket]
 */
export function readerUrl(slug, page = null, ticket = null) {
  const query = new URLSearchParams({ doc: slug });
  if (typeof page === 'number' && Number.isInteger(page) && page > 1) query.set('page', String(page));
  if (ticket) { query.set('vt', ticket.vt); query.set('ve', String(ticket.ve)); }
  return `${VIEW_TO_PATH['pdf-annotate']}?${query}`;
}

/** { slug, page, ticket? } named by a reader address's query, or null. */
export function readerTarget(search) {
  let query;
  try { query = new URLSearchParams(search || ''); } catch { return null; }
  const slug = (query.get('doc') || '').trim();
  if (!READER_SLUG.test(slug)) return null;
  const page = Number(query.get('page'));
  const vt = query.get('vt') || '';
  const ve = Number(query.get('ve'));
  const ticket = TICKET_SIG.test(vt) && Number.isInteger(ve) && ve > 0 ? { vt, ve } : null;
  return { slug, page: Number.isInteger(page) && page > 1 ? page : null, ...(ticket ? { ticket } : {}) };
}

/**
 * A /app/* address that names nothing: not a route, not a retired alias, and
 * not the bare /app door. App.jsx puts the student on Home for these, and
 * tells them so instead of changing screens silently.
 */
export function isUnknownAppPath(pathname) {
  const normalized = normalizePath(pathname);
  return normalized.startsWith('/app/') && !viewForAppPath(normalized);
}

// Views whose CONTENT is filtered by the student's year. A visitor who has
// never picked one must be asked before any of these is drawn, because the
// app would otherwise present the default cohort's year as the visitor's own
// ("พร้อมฝึกสำหรับ ปี 5" to someone who never said they are in year 5).
//
// The phase picker prints the year and counts that year's subjects; the
// reading list lists that year's subjects and topics to tick.
//
// Deliberately NOT year-scoped, so a link posted in a group chat still opens
// for a stranger: the open-shelf library, video shelf, VetWiki, the faculty
// directory, about/feedback. Those either show every year at once or none.
const YEAR_SCOPED_VIEWS = new Set([
  'home',
  'subject-select',
  'dashboard',
  'leaderboard-global',
  'sr-session',
  'phase-select',
  'reading-checklist',
]);

/**
 * Has this visitor actually chosen a year?
 *
 * `vmx-selected-year` is absent for a brand-new browser and holds the STRING
 * 'null' once useLocalStorage has written its initial value back — both mean
 * "not chosen". Any other parseable value is a real choice.
 */
export function hasPickedYear(storedRaw) {
  if (storedRaw === null || storedRaw === undefined) return false;
  try {
    return JSON.parse(storedRaw) !== null;
  } catch {
    return false;
  }
}

/**
 * The front door for a visitor who has not picked a year yet, or null when
 * they may proceed to `view` as-is.
 *
 * Returns 'landing' the very first time (the marketing front door, which is
 * what "/" already does) and 'year-select' afterwards.
 */
/**
 * @param {string} view
 * @param {{ storedYearRaw?: string | null, seenLanding?: boolean }} [state]
 */
export function frontDoorFor(view, { storedYearRaw, seenLanding } = {}) {
  if (hasPickedYear(storedYearRaw)) return null;
  if (!YEAR_SCOPED_VIEWS.has(view)) return null;
  return seenLanding ? 'year-select' : 'landing';
}

/**
 * Whether this visit opens on Home or the landing page, whose words are a file of their own. App decides what opens
 * (`initialView`); this says yes only where nothing can send the visit elsewhere: a plain first look at the bare
 * address, with a year chosen (Home) or nothing chosen yet (the landing page). Anything else waits for all words.
 */
export function opensOnFirstPage(win = window) {
  try {
    return win.location.href === `${win.location.origin}/` && /** @type {PerformanceNavigationTiming} */ (win.performance.getEntriesByType('navigation')[0]).type === 'navigate'
      && (hasPickedYear(win.localStorage.getItem('vmx-selected-year')) || !win.localStorage.getItem('vmx-seen-landing'));
  } catch { return false; }
}

/**
 * The same door inside the app. The bar, the rail, a Home card or the palette
 * reach these views without a page load, so frontDoorFor never sees them; App
 * asks here whenever the view changes. `selectedYear` is App's stored pick,
 * null until one is made. The visitor is already past the landing, so the
 * answer is the year picker, or null when `view` may be drawn as it is.
 */
export function yearGateFor(view, selectedYear) {
  return selectedYear == null && YEAR_SCOPED_VIEWS.has(view) ? 'year-select' : null;
}

export const YEAR_SCOPED_VIEW_IDS = YEAR_SCOPED_VIEWS;

export const APP_VIEW_ROUTES = VIEW_TO_PATH;
