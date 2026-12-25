# VetMock Gitflow — one main, many harnesses

This repo runs with several agents and the owner committing into the same tree,
often at the same time. The rules here consolidate what already lived in
AGENTS.md's durable rules and docs/CONTINUOUS-IMPROVEMENT.md into one place, so
a harness does not have to re-derive them (or learn them by causing a regression).

---

## 1. Releases are pull requests; a merge to `main` is the deploy

Release pipeline v2 (owner-approved 2026-10-20), simplified on 2026-10-22 (owner decision, at the top
of [rules/shipping.md](rules/shipping.md)): CI is the gate. Before v2 sessions negotiated push order and version numbers by message
and each ran a ~70 min local gate; now:

1. **Worktree from origin/main.** `git worktree add C:/dev/vetmock-<lane> -b <prefix>/<lane> origin/main`,
   its own `npm ci` (and `npm ci` in research/ when you touch research/).
2. **Release note as its own file, numbered when the pull request opens.** User-observable work runs
   `npm run release:new -- minor` (or `patch`): it writes `src/data/changelog/<version>.js` with the
   next number free on origin/main and in every open pull request. Take it when you open the pull
   request and keep it. A collision (an add/add conflict on that file) is resolved by taking another:
   run `release:new` again and move the entry into the new file. There is no queue and no renumbering
   at merge (9 Nov 2026): Home announces every release a device has not seen
   (`src/lib/changelog-seen.js`), newest first, so the order releases merge in does not matter.
   Until then it announced only the highest number, so a lower one merged later was never
   announced, and numbered pull requests queued one at a time, each merging main and running CI
   again to take its number at merge. Proof goes in `docs/releases/<version>.md`, in the release's
   own pull request or in one weekly docs pull request, never a docs pull request of its own.
   `package.json`'s version is not bumped. Nothing else is edited by every release, so two
   releases do not conflict.
3. **No long local gate before the pull request; the push gate runs by itself** (16 Nov 2026). `npm ci` installs a
   pre-push hook that runs the lints (about a minute; `VMX_GATE=full git push` adds the unit suite, and `npm run gate:push` runs the whole gate: every lint, the unit suite in UTC, the build with its size budgets, the
   contrast audits, and the spec files the branch changed on Chromium and WebKit). It is the same script as CI's first
   job, which runs the unit suite before any browser runner; bypass once with `VMX_SKIP_GATE=1 git push`. The rules are
   [CONTRIBUTING-CI.md](CONTRIBUTING-CI.md). What follows is why the long gate below stays optional. CI runs everything the local gate runs and more (WebKit,
   Firefox, Postgres), free on GitHub, while a local gate waited behind the machine-wide lock
   (`C:\dev\heavy-gate.lock`, held 35-45 min by other projects' gates) and the RAM floor: on 2026-10-22
   six finished changes sat unmerged for hours. Run a spec locally only to debug a CI failure.
   `npm run gate` stays for that, and for anyone who wants local evidence: phases A-C (data, unit in
   Bangkok and UTC, build, contrast and size budgets, Research when research/ changed), then every e2e spec on Chromium
   desktop and phone (about 13 min; it used to be smoke plus the specs a branch touched, and PR #42 went
   red in CI in a spec it never touched). Its ports are derived from the worktree path
   (`tests/e2e/local-port.js`). `npm run gate:full` runs the full four-profile matrix.
4. **Push the branch and open the PR.** `git push -u origin <branch>`, `gh pr create`, then
   `gh pr merge --squash --auto`. CI runs Build, Annotation PostgreSQL, Smoke e2e (17 runners),
   VCA and Research R parity (the last two do real work only when their files changed). A pull request
   that changes only `docs/` and root markdown skips the e2e runners and Annotation PostgreSQL (a
   `changes` job decides; `smoke` still reports), so it waits on Build alone. So does a push to main, when
   everything since the commit students have now is docs (`scripts/ci-docs-only.mjs`).
   **Work still in progress goes up as a draft** (`gh pr create --draft`; 9 Nov 2026). A draft runs
   Build only: Smoke e2e's `changes` job is skipped on a draft and with it the e2e runners and Annotation
   PostgreSQL (which moved from build.yml to smoke-e2e.yml for this). In the week to 9 Nov, 131 Smoke e2e
   runs of 7 runners each were spent, many on pushes still in progress. When the work is done, mark it
   ready once (`gh pr ready`, then `gh pr merge --squash --auto`): `ready_for_review` runs Smoke e2e
   once, and every later push runs it as before. Build does not rerun then, because marking ready
   changes no commit. On a draft the job behind `smoke` reports under another name, so the draft's
   commit has no `smoke` result: a skipped `smoke` would pass the required check, and merging right
   after `gh pr ready` could otherwise land before the e2e run had started.
   **After a push, mark it ready only once that push's runs show on the pull request.** Both send an
   event, GitHub starts the two in either order, and the ruleset counts a workflow's newest run only: a
   draft's run that starts last hides the full run's green `smoke`, and the merge waits for a check that
   never comes (#463 on 23 Dec 2026, #520 on 25 Dec). Re-running the green job does not help; the next
   push does.
5. **Merging.** The ruleset on `main` requires those five checks. It no longer requires the branch to be
   up to date with main, and the Queue workflow (deleted; GitHub's merge queue is not offered to a personal repository) used to run: its bot
   updates left runs waiting in `action_required` (#45 waited 215 min). A pull request merges when its
   own checks pass. Rebase, or merge main into the branch, only when GitHub reports a conflict.
6. **Deploy, then watch main.** The merge is a push to `main`: CI runs again on that SHA and Vercel
   promotes the production build once `build` and `smoke` pass. Watch that run; if it goes red, fix
   forward or `git revert` at once. Vercel builds nothing else: every project's Ignored Build Step
   skips non-production builds (`vercel.json`, `research/vercel.json`, `vca/scripts/vercel-ignore.sh`).
7. **Prove it** (unchanged): exact-SHA CI, the Vercel production deployment, the live flow on
   vetmock.com, recorded in `docs/releases/<version>.md` (in the release's own pull request or the
   weekly docs pull request, item 2). A merge is not proof. Main's push keeps the full e2e: the reuse
   shadow (docs/rules/testing.md, E2E and CI) found 2 red runs on main among 24 trees already tested green on
   their pull requests, so a pull request's result is not reused yet.
8. **Performance budgets** (2026-10-22). Smoothness must not regress, and the check must never be what flakes, so CI
   fails only on numbers a machine cannot move, and timings are measured by hand.
   - *CI enforces* `perf-budgets.json` (the measured number is written beside every budget): the gzip size of the
     JavaScript and CSS of the first load and of Home, the exam, results and the VetWiki index and article, read from
     the build's manifest (`npm run perf:budget`: a Build step and phase C of `npm run gate`); Home's request count
     and image bytes on a first visit; and layout shift (CLS) of Home, a practice set, its results and
     `/wiki/com5/rabies`, the median of 3 fresh visits against 0.01 (`tests/e2e/perf-budget.spec.js`, Chromium only,
     other hosts aborted). A page above 0.01 would be budgeted at its measured value and listed in docs/rules/performance.md as work
     to do; none is today.
   - *Changing a budget* needs a measured reason in the pull request body. Measure again (`node scripts/perf-budget.mjs
     --write`; for the browser numbers `UPDATE_PERF_BUDGETS=1 npx playwright test tests/e2e/perf-budget.spec.js
     --project=chromium-desktop --workers=1`, then `chromium-mobile`) and commit the file.
     `tests/unit/perf-budget.test.mjs` rejects a budget that is not its measured value plus the rule (3%, or 0.01 for
     CLS), so a looser number cannot be typed in. A breach is fixed at its cause, never rerun.
   - *`npm run perf`* is by hand, never in CI (a runner has no GPU, and headless Chromium times transform and opacity
     animations on the main thread): headed Chromium with the GPU, 4x CPU throttle, 390x844 touch, median of 5, plugged in
     (it refuses `--update` on battery) and with nothing heavy running beside it. It measures the slowest interaction (answer, next, the exam map, a tab bar
     navigation), LCP of Home and of an article, long tasks over 50 ms and frame times, against `perf-baseline.json`; a
     metric fails only above max(3 x its median absolute deviation, 5%, 2 ms) after the slower scenario is measured
     again. `npm run perf -- --update` records a new baseline after a change that moves timings on purpose.
     **A pull request that changes motion, an interaction or a heavy screen includes the table it prints** (also saved
     in `test-results/perf/last.md`); other releases need no local run (step 3).

### Platform features in use

| Feature | Where | Fallback |
|---|---|---|
| Dynamic `import()` | App views load on demand. The main navigation, selected rail shortcuts and landing Start buttons share their view import with pointer, touch and focus intent. | Activating a control loads its view on demand. The supported build requires dynamic imports. |
| Pointer Events | Pointer entry can warm a view. | Touch start and keyboard focus can warm it. Activation still requests the view. |
| Network Information API | View warming respects `navigator.connection.saveData`. | Warming still checks `navigator.onLine` when connection preferences are unavailable. |
| `requestIdleCallback` | Lazy view warming and consented Analytics and Speed Insights. | A timer queues the work. Analytics queues after the paint opportunity when animation frames are available. |
| `requestAnimationFrame` | Gives the shell a paint opportunity before consented analytics and coalesces wide-table scroll measurements. | Analytics queues from its effect and tables measure on the scroll event. |
| Passive event listeners | Wide tables and outside touches on the tools menu. | The same handlers run with ordinary listeners on older browsers. |
| `ResizeObserver` | Wide tables update their scrolling hint when the frame or its content resizes. | The table is measured on mount and when it scrolls. |
| `IntersectionObserver` | Subject covers mount near the viewport. | Covers mount immediately and use the image's native loading behavior. |
| Image `loading` and `decoding` hints | Subject covers and below-fold landing illustrations. | The browser uses its normal image loading and decoding. Explicit dimensions reserve space. |
| Font preload | The index and Atlas shells request Sarabun 400 and 600 from the HTML. | The stylesheet requests fonts when it uses them. |
| Module preload | Vite starts requesting the entry's static dependencies from the HTML. | Vite's entry fallback requests the dependencies. |
| `preconnect` | The index shell opens the Supabase connection ahead of the first request. | The browser opens the connection when needed. |
| `PerformanceObserver` | Local web-vitals sampling and resource timing. | The app works with the entries the browser exposes. |
| `document.startViewTransition` | Existing in-app and landing animations use it on supported engines. | Navigation commits directly. |
| `prefers-reduced-motion` | App and landing transitions respect the device preference. | The stored app motion setting still applies. |
| Back/forward cache and page lifecycle events | `pagehide`, `visibilitychange` and `pageshow` handle departure and restoration. | Back and Forward use normal document navigation when the browser cannot restore a cached page. |

Rules that stay:

- Never push to `main` directly, never `vercel --prod`, never an empty redeploy commit.
- A red check is fixed at its cause, never rerun hoping it passes; no timeout raise or
  `test.slow()` without a measured cause. CI warns on any e2e test over 40% of its timeout
  (`scripts/e2e-durations.mjs`, report artifact `e2e-durations-*` on every run).
- One PR is one squash commit on main. Keep a PR to one release; 88 commits in one push
  (5.143.0) once tripped GitHub's rate limit for Vercel's fetch (section 6).

## 2. Lanes and the one claim record

- All harnesses share **one** claim record: `work/loop-20260930/COORDINATION.md`
  (gitignored, local). Each claim states: objective, branch/base, owned files or
  hunks, current checks, blockers, next step.
- **File ownership is disjoint.** Before touching a file, read the claim record
  and the working tree. If another lane holds it, take a different slice or wait.
  Shared surfaces — `src/App.jsx`, `src/data/*`, `package.json`, sync and schema
  files — need explicit hunk ownership, not just file ownership.
- Reading another lane's record does not mean it acknowledged a handoff. Mark
  acknowledgement only after an actual reply; never infer another harness's
  activity from a branch, a process, or an absent objection.
- Untracked work belongs to whoever created it. Never sweep another lane's
  untracked files into your commit.

## 3. Worktrees for competing changes

When two lanes must edit overlapping or build-coupled files, separate them into
worktrees instead of serializing on one checkout:

```bash
git worktree add ../vet-mock-<lane> -b <lane-branch>
cd ../vet-mock-<lane> && npm ci   # the worktree's OWN install — always
```

- **A worktree runs its own `npm ci` after any lockfile change.** A node_modules
  junction into the primary checkout silently bundles the primary checkout's
  packages and produces results the worktree cannot reproduce.
- E2E ports are per worktree already (derived from its path); `PLAYWRIGHT_PORT` still
  overrides when two paths happen to hash alike.
- Integrate back to `main` with the standard checklist below; recheck `main`
  immediately before integrating, and retain the other lanes' edits when
  resolving any conflict.

## 4. Commit conventions

- Imperative title, ≤72 chars; body explains *why*.
- HEREDOC for multi-line bodies. **No agent co-author trailer — this is a
  public repo** (see Critical Rule 1).
- Quote object keys that start with `-` or a digit (Critical Rule 5).
- User-observable changes need a `src/data/changelog.js` entry (Critical Rule 2);
  refactor/SEO/build work lives in git history only.
- Split unrelated concerns into separate commits (e.g., visual icon pass in one
  component ≠ layout rework in another). Stage **exact files only** — `git add`
  paths, never `git add -A` in a shared checkout.

## 5. Integration checklist

Before a lane's pull request is set to auto-merge:

1. Branch from a fresh origin/main.
2. CI on the pull request is the gate; a red check is diagnosed at its cause (section 1).
3. Stage exactly your files; confirm `git status` shows no other lane's work staged.
4. A release note file from `npm run release:new` when the change is user-observable.
5. `gh pr merge --squash --auto`; after the merge, watch main's CI and Vercel for that exact SHA.
6. Verify the real user journey against the deployed URL; record the proof chain in
   `docs/releases/<version>.md` and update the claim record.

## 6. When something goes wrong

- **Bad commit already on `main`:** `git revert` it with a new commit. Never
  force-push `main`, never rewrite published history.
- **A lane's commit swept another lane's files:** stop, leave the tree alone,
  and reconcile on the claim record before any further push. Do not "fix" it
  with a second sweeping commit.
- **Gate failed after push:** the deploy is still live; revert forward (revert
  commit) rather than re-running the deploy hoping it passes.
- **Vercel reports `git_info_fail` for the push** (the deploy fails before any
  build step, e.g. "GitHub fetch error 403 secondary rate limit"): do not push
  again and do not add an empty commit. Create one production deployment of the
  same SHA through the Vercel API (`POST /v13/deployments` with a `gitSource`
  naming this repo, `ref: main` and that `sha`). It builds as usual but lands
  **STAGED**, not serving the domains, so promote it with
  `POST /v10/projects/{projectId}/promote/{deploymentId}`, confirm every
  production alias points at that deployment, then run the usual proof chain on
  the exact SHA. It replaces the failed deploy, so it is not a second deploy on
  top of a good one.

## 7. Dependency updates (since 14 Nov 2026)

Dependencies keep themselves current; nobody asks for an update by hand.

- **What updates itself.** Every Monday 09:00 Bangkok Dependabot (`.github/dependabot.yml`)
  proposes the minor and patch updates of the app and of `ai/`, `vca/`, `research/` and `mobile/`,
  runtime and development dependencies alike, plus the workflows' GitHub Actions. They come grouped:
  one pull request for runtime packages across every directory, one for build and test tools, one
  for actions. A version is proposed only once it is 3 days old (`cooldown`). Each pull request runs
  the full CI like any other.
- **What merges itself.** `.github/workflows/dependency-updates.yml` squash-merges a Dependabot pull
  request when `scripts/dependabot-merge-gate.mjs` allows it: Dependabot's own single commit, every
  update minor or patch, required checks green, open 48 hours, not a draft, and no exam near. It runs
  when a required workflow finishes on a Dependabot branch and once a day (10:23 Bangkok). After a
  merge it starts main's CI itself, because a merge made with the workflow's token starts no
  workflow on main, and Vercel promotes only a commit whose `build` and `smoke` passed. Each run's
  summary lists every open Dependabot pull request with the reason it merged or waits.
- **What waits for a person.** Every major update, as a pull request of its own; a pull request a
  person has pushed a commit to; any update whose level Dependabot did not state. The majors held
  until after the Year-5 finals (React 19, Vite 7+, pdf.js 6, Cornerstone 5, the Vercel analytics
  packages) are on the `ignore` list and are not proposed at all: delete a line there to have one
  proposed.
- **The exam rule.** Nothing merges itself from 7 days before an exam period starts until that period
  ends, Bangkok time. The periods are `midtermPeriod` and `finalPeriod` in `src/data/semester.js`,
  so a new term needs no edit here. In term 2569-1 the freeze runs 16 Nov to 4 Dec 2026, and with the
  48-hour wait nothing opened on or after 14 Nov merges before 5 Dec (proved by
  `tests/unit/dependabot-merge-gate.test.mjs`). A calendar date that does not parse stops every merge.
- **How to hold or pause.** One pull request: mark it draft (`gh pr ready <n> --undo`), or close it.
  The automatic merge: `gh workflow disable "Dependency updates"` (`enable` to resume); pull requests
  still open and wait. Everything: also set `open-pull-requests-limit: 0` on each entry of
  `.github/dependabot.yml`, or pause Dependabot under the repository's Settings, Code security.
