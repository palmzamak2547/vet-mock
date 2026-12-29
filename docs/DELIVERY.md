# Delivery: from a fix to students

One page. Rules for branches and merging are in `docs/GITFLOW.md`, the CI details in
`docs/CONTRIBUTING-CI.md`.

## The pipe

| Step | What happens | Where |
|---|---|---|
| Draft pull request | Lints, unit suite, bundle budgets. When VCA, AI or Research is touched, that site's own unit and browser suites. Before and after pictures in one comment; a fault on a screen of VCA, AI or Research fails the check `clean` | `smoke-e2e.yml` (`build`, `unit`), `screens.yml`, `vca.yml`, `ai.yml`, `research-r-parity.yml` |
| Ready | One build, every runner tests those bytes: Chromium, WebKit, Firefox, the database tests, the clock windows | `smoke-e2e.yml` |
| Merge | `build` and a first look on two phones when the pull request tested these very files, else the same checks again; docs-only since the live commit runs no browser | `smoke-e2e.yml`, `ci-docs-only.mjs` |
| Live | Vercel promotes main once `build` and `smoke` pass | Vercel |
| After | The live site is read once on a phone, signed out: right commit, the front page's question, the sign-in button behind which the app opens, its largest files byte for byte, a wiki page; VCA and AI in the same run, since Vercel records no deployment of theirs. The whole suite runs on main behind it when the first look let it through | `after-deploy.yml` |
| Nights | Every screen of the four sites in another size, theme, look and engine; what is new goes in one issue | `nightly-screens.yml` |
| Every 6 h | Health, home pages, sitemap | `production-watch.yml` |

A red automation opens an issue (`scheduled-red.yml`); a red main is rerun once, then opens one
(`main-rerun-once.yml`). The next green run closes the issue, so an open one is a red that stands.

A checkout that stands still is given up after a minute and asked for again: every job checks out with two steps, and
the second runs only when the first did not end well. On 25 Dec 2026 `git fetch` stood still without a word until its
job ran out of time, on main (#517) and again on a pull request with git's own limit for slow downloads set (#520). A
normal checkout takes 5 to 20 s. Tried on GitHub against a server that never answers: given up at 60 s, the second
checkout done 4 s later. The second ask is given up after three minutes and fails its job. Until 26 Dec it
had no limit: at 289e53eb both asks stood still, the job ran out of its ten minutes, which GitHub calls cancelled, and
`main-rerun-once.yml` reruns only what failed. The release waited 15 minutes for a rerun by hand.

## When production is broken

    npm run rollback              # what is live, what would come back; changes nothing
    npm run rollback -- --go      # does it, in seconds (Vercel CLI signed in, or VERCEL_TOKEN)
    npm run live:check            # reads the four live sites; writes nothing

After a rollback Vercel stops promoting main by itself. Fix or revert on main, then Undo Rollback in the
Vercel project. A database migration is not rolled back.

## A risky feature

Ship it off, look at it on your own phone, open it with one line: `src/lib/flags.js`. A flag never guards
data or a permission.

## A new page

1. Add its row to the site in `scripts/lib/screens.mjs`. `tests/unit/screens-registry.test.mjs` fails until
   it is there, or until `off` says why it cannot be opened.
2. If the page needs something a student made first, make it in `tests/e2e/lib/sites.js`.
3. `npm run screens -- --site=<site> --only=<id> --size=phone,phone-wide,phone-small,phone-zoom,tablet-mini,tablet,desktop --scheme=light,dark --scan --build`
   and look at the pictures.
4. If the page shows something of the student's (an account, a history, the year's questions), add its path to
   `STILL` in `tests/e2e/signed-in-screens.spec.js`: nothing on it may move when that arrives. Hold the place from
   the first frame, with the words that will be there drawn unseen, not with a height guessed in pixels.
5. A stylesheet stays when the student goes on to the next page, so a class name belongs to one stylesheet.
   `tests/e2e/page-keeps-its-look.spec.js` puts every stylesheet beside every page of the registry and names the class.

The pictures on pull requests, the nightly look and the sweeps read that row; there is no second list.
A site marked `clean` there has nothing left for the detectors (`tests/e2e/lib/defects.js`), and the pull
request that adds a fault to one of its screens fails. The same reading by hand: `--strict` in place of `--scan`.
Mark a new site `clean` from its first day.

## A new site

1. Its folder with `index.html` and `vercel.json`, and an entry in `SITES` and `DRAWS` (`scripts/lib/screens.mjs`).
2. How to open it, in `VISITS` (`tests/e2e/lib/sites.js`): answer its database and API there, never the real ones.
3. How to build it for pictures, in `BUILDS` (`scripts/screens.mjs`).
4. Its first pages, in `STEPS` (`scripts/live-check.mjs`), and its Vercel project in `ENVIRONMENTS` (`scripts/rollback.mjs`).

5. `<!--boot-guard-->` above the app's script in its `index.html`, `bootGuard()` in its `vite.config.js` (inline only where its policy allows it), and `reloadLost` in its error screen (`src/lib/family`): what a student sees when a file is lost on the way.

The unit suite fails until 1, 2, 4 and 5 are done.

## How long it takes

Measured on real runs. "Before" is six runs of 20 to 22 Dec 2026.

| | Before | After 23 Dec 2026 |
|---|---|---|
| One full run | 15.5 to 17.9 min | 11.1 to 12.9 min |
| Runner time a run | 160 to 167 min | 139 to 154 min |
| Merge to live, app change | 20.5 min (#463) | 11.2 to 16.3 min over nine releases, half of them under 13.4 (#462, #464, #465, #467 to #471, #473) |
| Merge to live, files a green pull request tested | the same 20.5 min | 3:27 to 5:28 on 26 Dec 2026 (#541, #542, #544; the release before them, #540, took 14:32) |
| Ready to live, files a green pull request tested | about 35 min | 17:07 to 19:37 on 26 Dec 2026 in the rounds that needed no fix after ready (#542, #548, #549, #550, #552); #555 took 22:27 for the pictures; the goal is 20 |
| Pictures of a pull request that touches all four sites | 17:17 (#555) | see the next one that does: the sites are read beside each other since 5.376.3 |
| Merge to live, docs only | 16.6 to 17.2 min | no browser run |
| Tests an engine | 730 | 730 |

A round is slow when it waits for a runner: the account runs 20 jobs at once, and one full run has about
26. Merge one pull request at a time when you can. Dependabot's runs take three browsers at a time, so a
week's updates cannot hold up a deployment.

## Weighed and left as it is

Measured on 26 Dec 2026. Look again when a number here has changed.

| Idea | What the numbers say |
|---|---|
| Run only the browser tests a change needs | 67 of the last 80 merges touch `src/`, and 61 of those touch a file every page loads (`App.jsx`, `styles.css`, the curriculum, the English dictionary, the release note). A choice by file would pick the whole suite 9 times in 10. What does pay is in place: `changed specs` first, no browser for docs, a first look on main for files already tested |
| Pay for more runners at once | In nine runs with one pull request at a time no job waited longer than 17 seconds. More room only helps rounds that overlap |
| Stop committing the files a script makes (`q-counts.js`, the share bank, the exam counts) | Since they hold one row a topic and no totals (#297, 16 Nov 2026), 154 pairs of merges that stood close together changed the same file: 111 merge by themselves, none conflicts, and in the other 43 the later change built on the earlier one's rows. Making them at build time would put the functions of the live site at risk for nothing |
