// The one list of screens, for every tool that looks at them: the four sites, each screen's address,
// the states it can be in, and the sizes, themes, looks and engines a screen is judged at.
//
//   tests/e2e/lib/routes.js, defect-sweep, route-sweep   the main app's routes
//   scripts/screens.mjs                                  pictures and the detectors, any site
//   scripts/screen-hunt.mjs, scripts/design-sheets.mjs   the main app's pictures
//   .github/workflows/screens.yml, nightly-screens.yml   before and after of a pull request, the nightly look
//
// A new page is one row here; a new site is one entry in SITES. tests/unit/screens-registry.test.mjs
// reads each site's own router and fails when a page or a site is missing. How to add one: docs/DELIVERY.md.
import { APP_VIEW_ROUTES } from '../../src/lib/view-route.js';

// Phones first: 390 x 664 is what an iPhone 13 shows of a page in Safari with both bars drawn.
export const SIZES = {
  phone: { width: 390, height: 664, touch: true },
  'phone-small': { width: 320, height: 568, touch: true },
  'phone-zoom': { width: 260, height: 442, touch: true }, // a phone at 150% text: the browser lays the page out narrower
  'phone-wide': { width: 480, height: 960, touch: true }, // a large phone, or display zoom turned down
  'phone-side': { width: 844, height: 390, touch: true },
  tablet: { width: 820, height: 1180, touch: true },
  'tablet-side': { width: 1180, height: 820, touch: true },
  'tablet-mini': { width: 1133, height: 687, touch: true }, // an iPad mini on its side, under Safari's bar
  desktop: { width: 1280, height: 800, touch: false },
  wide: { width: 1920, height: 1080, touch: false },
};
export const SCHEMES = ['light', 'dark'];
export const ENGINES = ['chromium', 'webkit', 'firefox'];

// What a student can change about how the main app looks, on top of light and dark. Each is a set of
// saved preferences; `text` is the browser's own text size in per cent (on a phone, Chromium alone
// can enlarge every line as a phone does; elsewhere it is the size of the root).
export const LOOKS = {
  plain: {},
  classic: { design: 'classic' },
  english: { lang: 'en' },
  forest: { palette: 'forest' },
  ocean: { palette: 'ocean' },
  plum: { palette: 'plum' },
  cherry: { palette: 'cherry' },
  mono: { palette: 'mono' },
  christmas: { season: 'christmas' },
  'text-200': { text: 200 },
};

// ---------------------------------------------------------------------------------------------
// vetmock.com. Views App.jsx renders that have no address of their own, and why.
export const NOT_ROUTED = {
  landing: 'the front door at / for a visitor with no year (the visitor persona of / and of year-scoped routes)',
  auth: 'sign-in screen, opened from a button; this bundle has no backend to sign in to',
  'topic-select': 'needs a chosen subject: a step of the practice flow',
  config: 'needs a chosen subject and topic: a step of the practice flow',
  exam: 'needs a running set',
  results: 'needs a finished set',
  review: 'needs a finished set',
  wrapup: 'needs a chosen paper wrap-up, opened from Home',
  notes: 'needs a chosen subject; reached from a topic',
  knowledge: 'the wiki reader, served at /wiki/* (opened below as an extra route)',
  wiki: 'the wiki reader, served at /wiki/* (opened below as an extra route)',
  profile: 'a personal hub opened from the bar; view-route.js explains why it has no link',
  'card-studio': 'the card studio, opened from the card on the profile, which has no address either',
  'group-detail': 'needs a signed-in account and a chosen group',
  lab: 'Imaging Practical, opened at /#lab (an extra route below)',
  'mock-exam': 'retired; renders the fallback only',
  'mock-results': 'retired; renders the fallback only',
};

// Addresses that are routes but not views of APP_VIEW_ROUTES: [view App shows, path].
export const EXTRA_ROUTES = [
  ['knowledge', '/wiki'],
  ['lab', '/#lab'],
];

export const ROUTES = [...Object.entries(APP_VIEW_ROUTES), ...EXTRA_ROUTES];

const PROJECT = '{project}'; // the project a Research visit makes first (tests/e2e/lib/sites.js)
const PANES = [
  'import', 'codebook', 'data', 'design', 'prev', 'assoc', 'table1', 'report', 'lab', 'models', 'survival', 'measure',
  'merge', 'reshape', 'aggregate', 'compute', 'clean', 'compare', 'sampling', 'figures',
];

// Every site. `screens` rows are { id, path, name?, as? }: `name` is the page's name in the site's own
// router (id when it is the same), `as` the person looking ('student' unless said: signed in, with
// history; 'visitor': a first visit). `off` names the router's pages with no row, each with its reason.
export const SITES = {
  vetmock: {
    host: 'vetmock.com', dir: '.', dist: 'dist-connected', router: 'src/lib/view-route.js',
    looks: Object.keys(LOOKS),
    screens: [
      { id: 'landing', path: '/', as: 'visitor' },
      ...ROUTES.map(([view, path]) => ({ id: view, path })),
      { id: 'wiki-article', name: 'knowledge', path: '/wiki/com5/rabies' },
      // public/blog: plain HTML that never loads the app.
      { id: 'blog', path: '/blog/index.html', still: true },
      { id: 'blog-review', path: '/blog/spaced-repetition.html', still: true },
      { id: 'blog-clip', path: '/blog/clip-summary.html', still: true },
      { id: 'blog-about', path: '/blog/about-vetmock.html', still: true },
    ],
    off: NOT_ROUTED,
  },
  vca: {
    host: 'vca.vetmock.com', dir: 'vca', dist: 'vca/dist-screens', router: 'vca/src/router.js',
    looks: ['plain'], clean: true,
    screens: [
      { id: 'first-visit', name: 'home', path: '/', as: 'visitor' },
      { id: 'home', path: '/' },
      { id: 'practice', path: '/practice' },
      { id: 'mock', name: 'practice', path: '/practice?mode=mock' },
      { id: 'session', path: '/session' },
      { id: 'result', path: '{result}' },
      { id: 'bank', path: '/bank' },
      { id: 'domain', path: '/d/swine' },
      { id: 'question', path: '{question}' },
      { id: 'library', path: '/library' },
      { id: 'progress', path: '/progress' },
      { id: 'exam', path: '/exam' },
      { id: 'about', path: '/about' },
      { id: 'community', path: '/community' },
      { id: 'compose', path: '/community/new' },
      { id: 'post', path: '{post}' },
      { id: 'chat', path: '/chat' },
      { id: 'chat-room', name: 'chat', path: '/chat/lobby' },
      { id: 'profile', path: '/me' },
      { id: 'profile-other', name: 'profile', path: '/u/mintra_vet' },
      { id: 'not-found', name: 'notFound', path: '/no-such-page' },
    ],
    off: { auth: 'where Google and LINE send a student back; it has no screen of its own to look at' },
  },
  ai: {
    host: 'ai.vetmock.com', dir: 'ai', dist: 'ai/dist', router: null, // one page, no router: its states are its screens
    looks: ['plain'], clean: true,
    screens: [
      { id: 'wall', path: '/', as: 'visitor' },
      { id: 'chat-empty', path: '/' },
      { id: 'chat-answer', path: '/', act: 'ask' },
      { id: 'chat-quiz', path: '/', act: 'quiz' },
      { id: 'chat-error', path: '/', act: 'fail' },
    ],
    off: {},
  },
  research: {
    host: 'research.vetmock.com', dir: 'research', dist: 'research/dist', router: 'research/src/router.js',
    looks: ['plain'], clean: true,
    screens: [
      { id: 'landing', path: '/', as: 'visitor' },
      { id: 'welcome', name: 'projects', path: '/app', as: 'visitor' },
      { id: 'projects', path: '/app' },
      { id: 'project', path: `/app/p/${PROJECT}` },
      ...PANES.map((pane) => ({ id: `pane-${pane}`, name: 'project', pane, path: `/app/p/${PROJECT}/${pane}` })),
      { id: 'openepi', name: 'openEpi', path: '/app/tools/openepi' },
      { id: 'sample-size', name: 'sampleSize', path: '/app/tools/sample-size' },
      { id: 'power', path: '/app/tools/power' },
      { id: 'randomise', path: '/app/tools/randomise' },
      { id: 'methods', path: '/methods' },
      { id: 'cite', path: '/cite' },
      { id: 'guide', path: '/guide' },
      { id: 'licenses', path: '/licenses' },
      { id: 'not-found', name: 'notFound', path: '/no-such-page' },
    ],
    off: { result: 'one saved analysis: its address holds a random id, reached from the report pane' },
  },
};

// What each site draws with beyond its own folder. Tests, docs and an API route change no screen by themselves.
const DRAWS = {
  vetmock: [/^src\//, /^public\//, /^index\.html$/, /^vite\.config\.js$/],
  vca: [/^vca\/(src|public)\//, /^vca\/(index\.html|vite\.config\.js)$/, /^src\/lib\/(family|richtext|option-shuffle|question-metadata)/],
  ai: [/^ai\/(src|public)\//, /^ai\/(index\.html|vite\.config\.js)$/, /^src\/lib\/family/],
  research: [/^research\/(src|public)\//, /^research\/(index\.html|vite\.config\.js)$/, /^src\/lib\/family/],
};
/** The sites whose screens a change to these files can alter. */
export const sitesTouched = (files) => Object.keys(SITES).filter((site) => files.some((f) => DRAWS[site].some((re) => re.test(f))));

// The deep sweep's four sizes (tests/e2e/defect-sweep.spec.js), under the names its baseline was counted
// with. The other sizes are the nightly look's.
export const SWEEP_SIZES = ['phone', 'tablet', 'tablet-side', 'desktop']
  .map((name) => ({ id: `${SIZES[name].width}x${SIZES[name].height}`, ...SIZES[name] }));

/** The sizes a narrowed sweep asks for, `480x960,1133x687`: any size, on the list or not. A size that was not on it opened no page and read as "0 findings". */
export function sweepSizes(asked) {
  if (!asked) return SWEEP_SIZES;
  return asked.split(',').map((text) => {
    const id = text.trim();
    const [, width, height] = /^(\d{3,4})x(\d{3,4})$/.exec(id) || [];
    if (!width) throw new Error(`a size is written 390x664, not "${id}"`);
    const same = (s) => s.width === +width && s.height === +height;
    return SWEEP_SIZES.find(same) || { id, width: +width, height: +height, touch: true, ...Object.values(SIZES).find(same) };
  });
}

// Every other night a phone in WebKit, which is what most students hold; the nights between go round the rest.
const NIGHT_SIZES = ['phone', 'desktop', 'phone', 'phone-small', 'phone-wide', 'tablet', 'phone', 'wide', 'phone', 'phone-side', 'phone-zoom', 'phone-wide', 'tablet-side', 'phone', 'tablet-mini'];
const NIGHT_ENGINES = ['webkit', 'chromium', 'webkit', 'firefox'];

/**
 * What the nightly look opens on a given night (a day number): one round a site and two for the main app,
 * each a different size, theme, look and engine from the night before.
 */
export function nightRounds(day) {
  const at = (list, n) => list[((n % list.length) + list.length) % list.length];
  return Object.entries(SITES).flatMap(([site, { looks }], i) => {
    const round = (n) => {
      const lap = Math.floor(n / NIGHT_SIZES.length); // turns the pairs over, so a size is not always met by the same engine
      return { site, size: at(NIGHT_SIZES, n), scheme: at(SCHEMES, Math.floor(n / 2) + lap), engine: at(NIGHT_ENGINES, n + 2 * lap), look: at(looks, n) };
    };
    // The main app has the most looks and students, so it gets a second round.
    return site === 'vetmock' ? [round(day), round(day + 5)] : [round(day + i)];
  });
}

/** The work's result, or an error once `ms` have passed: for what has no limit of its own. */
export function within(ms, work) {
  let timer;
  return Promise.race([work, new Promise((_, no) => { timer = setTimeout(() => no(new Error(`no answer within ${ms / 1000} s`)), ms); })])
    .finally(() => clearTimeout(timer));
}
