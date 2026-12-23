# Smoke e2e: the measurements behind its shape until 23 Dec 2026

The comment that opened `.github/workflows/smoke-e2e.yml` until 23 Dec 2026, kept word for word. The
shape it describes (18 runners cut by test count, each building the app for itself, all waiting for the
`build` job) was replaced that day; the workflow's own header says what runs now, and why.

Smoke e2e — Palm 2026-05-24
============================================================
Catches TDZ-class blank-page regressions BEFORE they hit prod.
Runs on every push to main + every PR touching src/ or scripts.

Strategy: build the actual prod bundle (`npm run build`), serve
it via `npm run preview` (vite preview is what `playwright.config.js`
`webServer` boots), point Playwright at it. This way we test the
REAL minified bundle that ships, not the dev-mode unminified one
(TDZ bugs only surface after minification — see hotfix f01f9a4).

4 projects: Chromium desktop/mobile, WebKit mobile, and Firefox desktop.
Linux Firefox uses a virtual display and Mesa software graphics. A pixel
probe fails early if that backend is unavailable, before Atlas assertions.

2026-09-23 (STAB-14): three runners at once instead of one runner doing
the two browser steps back to back. The one job took 18-23 min (median
22.4): about 2 min of setup, 4.7 min of Chromium, then 11.3 min of
WebKit + Firefox on one worker. Now Chromium runs on its own runner and
the software-GL engines run on runners of their own, each still one worker
with the whole machine to itself, which is the property that made them
stable.

2026-10-13: "--shard=1/2" over --project=webkit-mobile --project=firefox-desktop
never split the pair. Shards cut the ordered test list, which is every WebKit
test and then every Firefox one, so half 1 ran all 311 WebKit tests and half 2
all 311 Firefox ones. Green runs of half 1 took 9.7-15.1 min against its
16-minute cap (two of the last seven at 15.1), so one failed attempt and its
retry ran it out of time: on 5.146.0 a 120 s and a 30 s failure, each passing
on retry, turned the required check red. Each engine is now cut on its own.

2026-10-14: every shard about 40% of its cap or less, so a slow runner and a
retried test still fit. Measured on 262880db: chromium (both projects, one
runner) 10.6 of 14 min, and 12.2-12.3 in three of the five runs before it;
WebKit half 1 9.1 of 16 (its Atlas WebGL specs come first and are slow on
Mesa). Chromium now runs one project per runner, WebKit in thirds, Firefox
(6.7 and 5.9) stays in halves. Add a shard when one passes about 40%.

2026-11-11: chromium is in halves too. Measured on run 43002929162 (whole job
minutes, Playwright suite step in brackets): chromium desktop 12.8 (9.2; the
connected bundle and specs take the rest), chromium mobile 9.9 (8.4), webkit
thirds 10.6 (8.3), 10.6 (8.2) and 7.5 (5.9), firefox halves 8.2 (6.9) and
10.8 (9.3). Playwright's own globalTimeout in CI is 13 minutes
(playwright.config.js), so chromium desktop was a minute from turning every
pull request red with more specs landing. The rule: split a job when its tests
pass 9 of the 13 minutes. Each new runner repeats checkout, npm ci, the browser
install and the build, about 4 minutes, so this adds 2 runners and about 8
job-minutes a run (about 76 to about 84) while the slowest job drops from 12.8
to about 11 (firefox half 2, then chromium desktop half 1 with the connected
specs at about 9). tests/unit/smoke-matrix.test.mjs fails if a runner is added
or removed without this list, or if `smoke` stops waiting for the e2e matrix.
Runners: chromium desktop, third 1; chromium desktop, third 2; chromium
desktop, third 3; chromium mobile, third 1; chromium mobile, third 2; chromium
mobile, third 3; webkit, seventh 1; webkit, seventh 2; webkit, seventh 3;
webkit, seventh 4; webkit, seventh 5; webkit, seventh 6; webkit, seventh 7;
firefox, fifth 1; firefox, fifth 2; firefox, fifth 3; firefox, fifth 4;
firefox, fifth 5.

2026-11-11, later: WebKit in quarters and Firefox in thirds. Measured on run
43028284316, the first with chromium in halves (job minutes, then the
Playwright suite step's minutes in brackets): webkit thirds 12.4 (10.2), 10.0
(7.9) and 9.2 (7.4); firefox halves 9.9 (8.3) and 9.2 (7.7); chromium desktop
half 1 9.9 (5.9, plus 1.8 for the connected specs), the other chromium halves
5.0-5.3 (3.8-4.0). By the rule above webkit third 1 and firefox half 1 were
past 9 of the 13 minutes' worth of tests or close to it, with about eight more
specs landing this week. Two more runners (11 in all) at about 4 minutes of
setup each: about 8 more job-minutes a run. WebKit's 25.5 suite minutes over
four is about 6.4 a quarter and Firefox's 16.0 over three about 5.3 a third
(shards cut the test list, not the minutes, so one can run longer), and the
slowest job should be about 9.9 (chromium desktop half 1).

2026-11-30: chromium in thirds, WebKit in sevenths, Firefox in fifths.
Over the twelve runs of 29 Nov from 14:01 to 21:20 UTC (Playwright suite step
minutes), a WebKit quarter passed 9 of the 13 minutes in ten runs (quarter 1
took 8.7-13.1) and a Firefox third in ten (7.8-11.5). Quarter 1 ran out of the
13 minutes on run 46311621673: 169 tests passed or skipped, one did not run.
Each split was then priced from per-test durations: a shard's tests
(playwright test --list --shard) summed over the e2e-durations reports of 14
runs, which came 0.1-0.3 minutes under every measured step on runs
46314924556 and 46316682166. The slowest WebKit sixth took 5.9-9.0, and sixth
1 took 9.1 on its first run (46316682166) with no retries: its tests ran 8.9
minutes there and 6.3 on run 46314924556. So WebKit went on to sevenths,
slowest 5.4-7.7. The slowest Firefox quarter took 7.4-9.5 (past 9 in three
runs), the slowest fifth 6.2-7.8. Chromium runs two workers, so its shards
were priced at each run's own minutes per summed test minute: over 15 runs a
chromium desktop half passed 9 in three (its own run time 6.5-9.2), and the
slowest third would take 4.5-6.5. A chromium mobile half never passed 9
(slowest 6.3-8.9 over 16 runs), but the slower half took 8.3 or more in seven
of them, 8.9 on run 46321802199: on a runner as slow as WebKit sixth 1's,
whose tests took 1.4 times as long as on main's run, it would take about 12.5
of the 13. So chromium mobile went to thirds as well, slowest 4.3-6.5. Seven
more runners (18 in all) at about 4 minutes of setup each: about 28 more
job-minutes a run.

The job named `smoke` below is what Vercel and branch protection wait for;
it passes only when every runner passed.

2026-11-09 (CI economy, Palm through the main session): a draft pull request
runs none of the heavy work here. In the week to 9 Nov this workflow ran 131
times, 7 runners of about 9 minutes each, many of them on pushes to pull
requests still in progress. A draft gets the build job only (build.yml until 16 Nov, the cheap
signal). Marking it ready for review (`ready_for_review`) runs this workflow
once, and every push after that runs it as before. The PostgreSQL boundary
job moved here from build.yml on the same day, so marking a pull request
ready reran only what its draft skipped. Since 16 Nov the build job is in this
workflow too and runs again when a draft is marked ready (see the job).

2026-11-16: one workflow, in the order that answers soonest. Measured 9-15 Nov
on 100 pull requests: 47.5% of first pushes green, median 2 pushes, 84 rounds
lost, 51 of them to things a two-to-five-minute check finds (unit, a spec the
pull request changed, size budget, env contract, lints). So: `build` (the
push gate, scripts/push-gate.mjs, also run before a push by the pre-push
hook) first; then `changed specs` (the spec files the change adds or changes,
on all four engines); then the eleven e2e runners. `unit (clock windows)`,
`Annotation PostgreSQL` and `changes` run beside them. Nothing left the gate:
`smoke` still needs every runner, and now the changed specs and the clock
windows as well.

On a draft the job that reports `smoke` runs under another name, so the
commit has no result named `smoke` at all. A skipped job passes a required
check: if a draft's `smoke` had been skipped (or passed) under its own name,
`gh pr ready` followed at once by `gh pr merge --auto` could merge on that
stale result before the run that marking it ready starts had created its
own. With no result the ruleset waits for that run. `Annotation PostgreSQL`
keeps its name and is skipped on a draft, which is safe only because of
this: `smoke` cannot pass before the ready run's e2e has, and by then the
same run has replaced the draft's skipped `Annotation PostgreSQL`.
