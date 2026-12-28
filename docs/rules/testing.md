# Tests and CI

What the suites need, what each browser is known to do, and how a guard is written. Also [CONTRIBUTING-CI.md](../CONTRIBUTING-CI.md) and `wiki/operations/testing-and-ci.md`.

## Rule 12. How a bug becomes impossible

Every fix lands with the smallest guard that fails if the bug returns: a unit test, a lint or an e2e assertion, in the same pull request, and the guard is shown failing on the old code before the fix makes it pass. A guard is never loosened to get a release through; a known failure goes on an explicit list that can only shrink. The structural guards (11 Nov 2026):
- **Release numbers**: `lint:release-number` (`scripts/lint-release-number.mjs`, in `lint:data`) fails when a branch's new release number is already main's; renumbering is in `src/data/changelog/README.md`.
- **Every screen** (on demand until it gates, after 4 Dec): `npm run test:e2e:sweep` runs `tests/e2e/route-sweep.spec.js`, which opens every route of `APP_VIEW_ROUTES` as a student and a visitor at phone width, asserts which screen (or which expected redirect) each visit drew through the `data-view` on `#main`, and fails on console errors, failed requests, a blank main, a screen still loading, sideways scroll or printed `undefined`/`NaN`/`null`; a view App.jsx renders with no row in its table fails it. Its `KNOWN` list only shrinks. The default e2e run skips it.
- **Scores**: `tests/unit/scoring-invariants.test.mjs` checks marking, totals, shuffling, answer order, resume and the server's re-score against an independent count over seeded random papers, and every bank question against its own key.

## E2E and CI

- Since 16 Nov 2026 `Smoke e2e` is the one workflow behind the required checks (build.yml joined it): `build` (scripts/push-gate.mjs) runs first, `changed specs` (the spec files the change adds or changes, as many as fit in 100 seconds, all four engines, `--fail-on-flaky-tests`) next, and the e2e matrix starts only when both passed; `unit (clock windows)` runs beside it and `smoke` waits for all of them. Only a test listed in `tests/e2e/unsteady.json` may pass on its retry (`scripts/e2e-unsteady.mjs`); the list can only shrink (`tests/unit/e2e-unsteady.test.mjs`). The steps of `lint:data` are the lines of `scripts/lint-data.list` (alphabetical after lint:untracked, so two new lints merge cleanly). Measurements behind it: docs/CONTRIBUTING-CI.md.
- A docs-only pull request (only `docs/` and root markdown) skips the e2e runners and Annotation PostgreSQL and waits on Build only. A draft skips them too, through the `changes` job of `smoke-e2e.yml` (Annotation PostgreSQL lives there since 9 Nov, so marking a draft ready reruns nothing Build already ran); `pull_request` includes `ready_for_review`, and on a draft the job behind `smoke` runs under another name so the commit carries no `smoke` result: a skipped `smoke` would pass the required check, and `gh pr ready` plus `gh pr merge --auto` could merge on it before the ready run started. Smoke e2e gives each engine runners of its own (`matrix.project`, eleven since 11 Nov: chromium desktop and mobile in halves, WebKit in quarters, Firefox in thirds): keep each shard near 40% of its cap, and split a job when its tests pass 9 of Playwright's 13-minute CI `globalTimeout` (chromium desktop was at 12.8); the header of `smoke-e2e.yml` lists the runners with their measured minutes and `smoke-matrix.test.mjs` fails when that list, the matrix and `smoke`'s `needs` disagree. A red run is diagnosed from its log and fixed, never only rerun; read a trace before changing anything for an intermittent one; a retry-flaky pass is no zero-flake proof, and the 10-06 cold-render latency (guest matrix 18 passed, 4 failed, 2 unrun) still has no proven cause, so no blanket green and no raised timeout (archive: Bug sweep and e2e flakes; Night release 5.144.0, the 5.146.0 CI note; Active connected engineering candidate; Released pin recovery; Previous study polish).
- A push to main whose tree a green pull request run already tested goes live on `build` and the `first look` (`smoke.spec.js` on a phone, Chromium and WebKit), and the whole suite runs behind the deployment (26 Dec 2026; `smoke-matrix.test.mjs` holds the rules). The record is the artifact `e2e-tested-tree-<tree>`; no record, or a lookup that failed, runs everything first. So main is only quick when the pull request was up to date with main when its checks ran. What was given up is known: of 83 such trees watched since 17 Nov, one was red on main and two never started their browsers. A red run behind a deployment opens "main is red" like any other, and only a run of the whole suite closes it: fix it forward the same day.
- A spec that focuses, types or presses keys in a view it has just navigated to first awaits `expect(page.locator('#main')).toBeFocused()`. Dialog keys are wired in a layout effect (`useModalFocus`) and focus moves stay passive; after a key closes something, assert it closed (archive: Night release 5.144.0, the 5.146.0 CI and 14 Oct notes).
- WebKit refuses a request a page starts while its next document is pending: keep the online ping `keepalive` (`connectivity-status.spec.js` guards it) and never hide that error with a filter; ignore "Cache API operation failed: Context is stopped" by its exact text only; watch a held navigation through request and console events. Lazy chunks started in that window still show ErrorBoundary's card on the leaving page (not fixed) (archive: Night release 5.144.0, the WebKit 14 Oct note).
- Helpers and stubs: typed counts use `setPracticeCount(page, n)` (`tests/e2e/fixtures.js`) and dated seeds read `PINNED_NOW`; wait two frames before a scroll, which `ViewEntry`'s reset otherwise undoes; tests that load WikiShelves stub `(^|/)Mochi\.jsx$`, and tests that read the wiki index as a list set `vmx-wiki-layout` to `list`; harnesses that bundle Question.jsx stub `useMotionPreferences` and `haptics`; keep ErrorBoundary's heading "หน้านี้ขัดข้อง" (specs assert its absence) and find the palette with `getByRole('combobox', { name: 'ค้นหาใน VetMock' })` (archive: Bug sweep and e2e flakes; Night release 5.144.0; Mochi driven by inputs 5.160.0; Polish sweep 5.149.1).
- The local gate's phase D takes `%TEMP%\vetmock-gate-e2e.lock` (`acquireGateLock`; `VMX_GATE_LOCK` moves it) and ad-hoc e2e runs do not, so hold them while another session's gate runs (archive: Night release 5.144.0, the 5.149.0 note).
- Tests that read the clock or measure boxes: the e2e suite pins 25 Sep, so screens bound to the final period are walked at the real date by hand (a route walk on 7 Nov found none broken). A unit test that takes "today" from the host's midnight fails under `TZ=UTC` from 00:00 to 07:00 Bangkok whenever the code counts Bangkok days: pass one fixed Bangkok instant (#169, every Build red from 00:19 on 8 Nov). A size compared across a moment uses the layout box (`offsetWidth`/`offsetHeight`), not `boundingBox()`, which includes an entering panel's last transform frames (351.68747 against 351.6875 px, #169). Never run two `npm run test:unit` at once on one machine: `gate.test.mjs` spawns real gates and both suites stall (release 5.192.1).
- Prove serving with one request, never a loop: polling `vetmock.com` with curl every 20 s for 10 minutes (8 Nov, 00:50) got Vercel's system DDoS mitigation (`sys_dos_mitigation`) to answer that machine 403 `X-Vercel-Mitigated: challenge` on every path, WebFetch too, while ai and research stayed 200 and Attack Mode and Bot Protection were off (`vercel firewall overview`, read only, from the primary checkout). Wait on GitHub's "Vercel – vetmock" commit status, then read `vmx-build` once (release 5.192.1).
- Research and Imaging: Research keeps derived saves atomic, privacy through transformations and exports, the codebook reference in OLS and a separate frozen-interpretation hash (legacy snapshots keep their data-hash check), with inherited hiding as the default; native R parity tolerates 5e-8 for the iterative nls fixture only. The existing moderate advisories sit in the Imaging chain (Cornerstone/vtk; the upstream sprintf advisory has no patched version): never claim dependency zero or replace the Imaging major version without its own verification (archive: Research staged release preparation; Active connected engineering candidate; Night release 5.144.0, the CI note; System stability candidate).

## One command

`npm run check` runs what a change calls for, side by side: the lints, every unit test, the size budgets, and the browser specs of the parts it touches (`scripts/lib/check-areas.mjs`; a new page or stylesheet gets its row there, and `tests/unit/check-areas.test.mjs` fails until it has one). The options stand at the top of `scripts/check.mjs`. The four that answer a question no other command does:

| Question | Command |
|---|---|
| Do the new and edited tests fail on the code this branch left, and for the right reason? | `npm run check -- --old` |
| Does this test hold on a busy machine? Anything that calls Back is asked | `npm run check -- --specs=<name> --repeat=30 --load=3` |
| Does it hold where letters are wider, as on CI? Anything that counts lines or fits words | `npm run check -- --specs=<name> --no-font` |
| What does the page look like to a student who has used it for a year, and how long do they wait? | `npm run look -- <pages> [--hold] [--audit] [--time] [--old]` |

## Habits that save a round

Each of these cost a red run or a wrong conclusion in December 2026.

- **Run a changed spec on `chromium-mobile`, `webkit-mobile` and `chromium-desktop` before the pull request is ready.** Desktop is the one that gets forgotten.
- **Changed a word on screen? The tests may still ask for the old one**, in `tests/e2e` and `tests/unit`, in Thai and in English: `npm run check -- --only=words` names the places.
- **A new release file is read by tests of its own.** Run `tests/e2e/update-note.spec.js`: the headline of the newest release stands on Home.
- **Run `node scripts/perf-budget.mjs` after a build, and `tests/e2e/perf-budget.spec.js`,** before the pull request is ready. A number in `perf-budgets.json` is never edited by hand: a budget is the measured value plus 3%, `tests/unit/perf-budget.test.mjs` checks it, and `node scripts/perf-budget.mjs --write` lowers it.
- `toHaveCount(0)` passes at once on a page that is still empty and on a folded `details`. Wait for something that must be there first, or open it.
- Before a tap on something that animates, wait for `el.getAnimations({ subtree: true })` to be empty. In Chromium and Firefox a view transition owns every tap for its 180 ms.
- When a test holds back a file the page asks for before its load event, use `page.goto(url, { waitUntil: 'commit' })`.
- A goto waits for the page's own files however long they take, and 4 s longer for another host's (Google Fonts): `tests/e2e/outside-hosts.js`. A test must never need another host to answer.
- A spec that opens a page of a year seeds `vmx-selected-year`, `vmx-seen-landing` and `vmx-consent` in `page.addInitScript`. `vmx-lang` holds JSON: `JSON.stringify('en')`.
- `/?qset=…` (`encodeQuizSet`) opens an exam straight away. The exam ignores a second move within 120 ms: leave 300 ms between two taps on "next". A walk over a random set goes on with `passQuestion(page)` (`fixtures.js`): a written question left blank asks first.
- Thai on screen is split into spans, so look for a short piece of it. Test titles are fixed text, never a value of the run. A text read from the page to compare with later is read once the page has its own words, not the ones it shows while loading.
- Linux WebKit draws no backdrop blur and breaks lines inside Thai words. Neither is a bug of ours, and neither is proof about an iPhone.
- When a round is red, let the other jobs finish before the next push: one push then answers all of them.
- `tests/e2e/fixtures.js` pins the calendar to 25 Sep 2026. A season, an exam week or "days left" is looked at with a pinned clock of its own: `node scripts/screens.mjs --at=<ISO time>`.

- **A test must not hang on whether a page has come in time.** After a tap that opens something, wait for what it opens, then act. `wiki-shelves.spec.js` pressed Back before the picture was there; the day pages came sooner it failed, and the wait showed a real bug (5.410.0).
- **Read why a test is red before changing either side.** Failing only beside other tests is still a bug: find what it waits for.
- Assert gaps, never a height that hangs on the font. Before words are measured: `Promise.all([document.fonts.load('600 14px Sarabun', 'Aก'), document.fonts.ready])`. A box inside an opening dialog is read with `offsetHeight`; `getBoundingClientRect()` gives the scaled one.
- Look at pages as the signed-in student with a full account (`tests/e2e/lib/student.js`, `friends.js`), with touch at phone and tablet sizes. A guest, or a student with too little data, hid two faults the owner found on a phone.
- Times are measured over HTTP/2 with brotli on a slowed processor (`npm run look -- --time`). Over plain HTTP the files come in another order.

## What each browser does

- Safari and Firefox stop every download of a page the moment another page is asked for. A `lazy()` piece then fails, and a reload that answers the failure calls the trip off: leave through `leaveFor` (`src/lib/case-entry.js`).
- Safari keeps a chunk that failed failed for the life of the document. Only a new document helps (`src/lib/family/lost-file.js`).
- Safari on an iPhone sends no `beforeunload` and does not focus a tapped button. Modelled in a test by a `mousedown` listener, once and in capture, that calls `preventDefault()`.
- Back passes over a history entry on a page nobody has touched. Tap something first, and push an entry only from a tap.
- Firefox can fire a timer up to 1 ms before `Date.now()` says so: a stub flips a flag of its own, it never compares clocks.
- Safari and Firefox drop a `page.goto` that starts while the app itself is moving. For a page that redirects use `waitUntil: 'commit'`.
- Safari asks for a `loading="lazy"` picture inside `display: none`. The `load` event of a file reaches `document` in capture, never `window`.
- Firefox here has no WebGL, and mobile WebKit no mouse wheel. Two fingers: `tests/e2e/lib/fingers.js`; lifting one of the two needs `told: true`.
- Every engine anchors the scroll: a box that grows above the first visible line moves the page, not the line.

## From earlier handoffs

- tests/e2e/fixtures.js owns the pinned calendar; projects use Asia/Bangkok. Specs that drive page.clock must opt out explicitly. Keep broad gates quiet and run day-boundary units in UTC too. A rerun must retain the first failure record.
- Use a worktree's own npm ci after lockfile changes; a node_modules junction can silently bundle the primary checkout's packages. Read the gate process exit code, not a filter's exit code. Scope PLAYWRIGHT_PORT to E2E only.
- Fixture semantics are part of the oracle: honor authored exact-zero and non-pinned separation evidence with strict input/shape/signal guards. The real method must return null inference/G14 on separation. Never repair replay drift by globally widening tolerance or replacing the reference numbers.
