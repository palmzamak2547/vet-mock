# Shipping: branches, checks, releases, proof

From a branch to students. The long forms are [GITFLOW.md](../GITFLOW.md), [CONTRIBUTING-CI.md](../CONTRIBUTING-CI.md) and [DELIVERY.md](../DELIVERY.md).

## CI is the release gate (owner decision, 22 Oct 2026)

Palm asked why VetMock ships slowly. Measured that day: no merge after 06:29 while six finished changes waited for the machine-wide lock (other projects' 35-45 min gates) or the 4 GB free-RAM floor; CI already runs everything the local gate runs plus WebKit, Firefox and Postgres, free on GitHub; and the local gate had not caught the recent red runs (#42 failed in a spec it never touched, #48 on WebKit, which the local gate does not run).
- No long local gate before a pull request: CI is the gate. Since 16 Nov 2026 the pre-push hook runs the lints of `npm run gate:push` (about a minute; `VMX_GATE=full git push` adds the unit suite, and `npm run gate:push` runs every step: lints, unit, build, size budgets, contrast, and the spec files the branch changed on Chromium and WebKit), the same script as CI's first job, which runs the unit suite before any browser runner; the rules for contributors are [docs/CONTRIBUTING-CI.md](../CONTRIBUTING-CI.md). One-off bypass: `VMX_SKIP_GATE=1 git push` (logged).
- Since 22 Oct 21:35 (Palm, for every project) no run waits on `C:\dev\heavy-gate.lock` or a free-RAM floor, also where an older note still says to take it. Every gate step and production check stays.
- The main ruleset no longer requires an up-to-date branch, and the Queue workflow is disabled (its bot updates left runs in `action_required`; #45 sat 215 min). A pull request merges when its own checks pass; rebase only when GitHub reports a conflict.
- After each merge, watch main's push CI for that commit: red means fix forward or revert at once.
- VetMock does not use `C:\dev\heavy-gate.next` (Tipjai's turn file).

## Production state and the claim record

- Production state is proven in each release's proof chain, `docs/releases/<version>.md` (Rule 2); the record from before pipeline v2 is [docs/history/LAUNCH_READINESS.md](../history/LAUNCH_READINESS.md) (dated proof, blockers, validation limits). The current source version is the newest release file in `src/data/changelog/` (before pipeline v2, the top entry of `src/data/changelog.js`); `package.json`'s version is no longer bumped. Prove a release live by Rule 9 before calling it current (archive: Project At a Glance). The commit vetmock.com serves is in its HTML: `curl -s https://vetmock.com/ | grep -o 'vmx-build" content="[0-9a-f]*'` (a Vercel build only).
- The dated session notes that sat in AGENTS.md until 2026-10-29 are in [docs/history/agents-notes.md](../history/agents-notes.md), verbatim and newest first; what still binds from them is in these files, `docs/rules/`. One claim record for every harness: `work/loop-20260930/COORDINATION.md` (see Gitflow below). Preserve the primary checkout's unrelated work, and never infer another harness's acknowledgement from a branch (archive: Current coordination checkpoint — production 5.133.3).

## Rule 2. Changelog (`src/data/changelog/<version>.js`) shows ONLY user-observable changes

- ✅ New features (UI, content, fixes that affect usage)
- ❌ SEO / build / refactor / infrastructure → git history only
- ❌ Root causes and mechanism: no "สาเหตุคือ…", no model or quota talk. Each change is a title plus at most two sentences, 300 characters at most, on what the student will notice. `tests/unit/changelog-voice.test.mjs` enforces the voice from 5.124.0 and the length after 5.128.0.
- **One file per release, numbered when its pull request opens** (since 9 Nov 2026): `npm run release:new -- minor` (or `patch`) writes a file named `<version>.js` in `src/data/changelog/` with the next free number, checked against origin/main and every open pull request, so no session negotiates numbers and two releases never edit the same lines; since rule 7 only the main session takes one. Take the number when you open the pull request, and keep it. Renumbering is written down in one place: `src/data/changelog/README.md`; `lint:release-number` (in `lint:data`) fails when a branch's new release number is already main's. There is no queue and no renumbering at merge: Home announces every release a device has not seen (`src/lib/changelog-seen.js`), so a lower number that merges after a higher one is still announced, once. Fill in its headline and changes; kinds and scopes are in changelog.js's header. Releases from before pipeline v2 stay in `src/data/changelog.js`; `src/data/changelog-all.js` merges both.
- Home reads `src/data/recent-releases.generated.js` (numbers, and the headline of what is news), its update note `latest-changelog.generated.js` once it is opened (`src/components/UpdateNote.jsx`), and the sidebar's version `latest-release.generated.js` (the first load carries no notes), derived and gitignored with `changelog-releases.generated.js` (build, dev and the unit suite write them; `npm run regen:changelog` by hand). It carries the 12 newest releases by version (`RECENT_CHANGELOG`, the fields the note shows), so a release that lands behind 12 newer numbers is never announced. `lint:changelog-latest` validates names, uniqueness, shape.
- The release's proof chain goes in `docs/releases/<version>.md`, not LAUNCH_READINESS.md. It rides in the release's own pull request or in one weekly docs pull request; there are no separate per-release docs pull requests.

## Rule 4. Commit conventions

- Imperative title (≤72 chars)
- Body explains *why*
- Never add an agent co-author trailer
- Use HEREDOC for multi-line:
  ```bash
  git commit -m "$(cat <<'EOF'
  Title

  Body...

  (no agent co-author trailer — public repo)
  EOF
  )"
  ```

## Rule 9. Production proof is multi-step

- A build or push is not production proof. Require exact-SHA GitHub Build + Smoke E2E, successful Vercel Production deployment, and a live flow against `vetmock.com`.
- Push one real commit; avoid burst pushes and empty redeploy commits.

## Gitflow & parallel harnesses

Full rules: [docs/GITFLOW.md](../GITFLOW.md). The short form:
- **Releases are pull requests, and CI is the gate** (top of this file). Branch from origin/main in your own worktree, push the branch, `gh pr create`, then `gh pr merge --squash --auto`; no local gate first. CI runs the full matrix on the PR and GitHub squash-merges it when its own checks pass (no up-to-date rule, no Queue workflow; rebase only on a reported conflict). No messages about push order or version numbers.
- **Draft while in progress** (CI economy, 9 Nov 2026). Open work that will take more pushes as a draft (`gh pr create --draft`): a draft runs Build only, never the e2e matrix or Annotation PostgreSQL. When it is done, mark it ready once (`gh pr ready`, then `gh pr merge --squash --auto`): that runs the full set once, and every later push runs it as before. A draft's commit has no `smoke` result on purpose, so it cannot merge on a stale one (`smoke-e2e.yml` explains). A pull request that is finished when opened is opened ready.
- **A merge to `main` is the deploy.** Vercel builds main only and promotes once Build and smoke pass on that SHA; watch that run and fix forward or revert when it goes red. Never push to main directly, never `vercel --prod`. A merge is not production proof.
- **Disjoint file ownership across harnesses.** Check the one claim record (`work/loop-20260930/COORDINATION.md`) and the working tree before touching a file; shared surfaces need explicit hunk ownership. Never stage or commit another lane's files or untracked work — stage exact paths only.
- **Competing lanes use separate worktrees**, each with its own `npm ci` after lockfile changes (a node_modules junction silently bundles the primary checkout's packages).
- **Integrate with the checklist**, not from memory: recheck main, build, applicable gates, exact-path staging, one push, verify the live journey, update the claim record.
- **From a fix to students, rollback, and adding a page or a site:** [docs/DELIVERY.md](../DELIVERY.md). A new page is one row in `scripts/lib/screens.mjs`; the unit suite fails without it.
- **Several contributors at once, on any machine:** [docs/WORKING-LANES.md](../WORKING-LANES.md); GitHub issue #253 is the claim record across machines (read before you start, comment to claim).
- **Bad commit on main → revert forward.** Never force-push or rewrite history.

## Common Commands

```bash
npm run dev               # Vite dev server (predev regenerates latest-changelog)
npm run build             # Production build + wiki prerender (CI builds every pull request: run it here only to debug)
npm run preview           # Preview built dist
npm run check             # Before a push: lints, units, budgets and the browser specs of what changed, side by side
                         # (docs/rules/testing.md, One command)
npm run look              # Pages as a signed-in student, several sizes on one sheet; --audit measures, --time clocks
npm run test:unit         # Node contract suite (tests/unit/*.test.mjs)
npm run typecheck         # JSDoc type check of scripts/typecheck-files.json (in lint:data)
npm run gate:push        # Before a push (the pre-push hook runs it; CI's build job runs the same script):
                         # every lint of scripts/lint-data.list, unit in UTC, build, perf:budget, lint:dist,
                         # then the spec files the branch adds or changes on chromium-desktop + webkit-mobile.
                         # A green tree is remembered. Bypass once: VMX_SKIP_GATE=1 git push. docs/CONTRIBUTING-CI.md
npm run test:unit:clock  # The unit suite in UTC with the clock at 17:05 and 23:55 UTC, month end, 29 Feb (CI job)
npm run gate             # Local gate, optional since 2026-10-22 (CI is the release gate): data lints +
                         # unit in Bangkok/UTC (+ SQL harnesses when a DB-touching file moved and pglite
                         # is reachable), build, contrast, Research (auto when research/ changed since
                         # origin/main), then every e2e spec on Chromium desktop + phone (~13 min).
                         # Not smoke + changed specs: PR #42 went red in a spec it never touched.
npm run gate:full        # Same, with the full four-profile e2e here (~65 min on this machine)
npm run gate:fast        # gate:full with the two e2e steps concurrent
npm run release:new      # -- minor|patch: a release file in src/data/changelog/ with the next free number
npm run gate:data        # Fast data/unit diagnosis; does not replace the full release gate
npm run gate:serial      # Root steps plus the Research suite and build as one && chain; no SQL harnesses (the orchestrator decides those)
npm run test:e2e          # Cross-browser Playwright suite
npm run test:e2e:prod     # Live flows against vetmock.com
npm run lint:all          # All generated/data/content integrity gates — a SUBSET of the gate:
                         # no unit suite, no build, no e2e. The release gate is CI on the pull request
npm run stats             # Authoritative current inventory
npm run stats:check       # Fail if README/docs inventory drifted
npm run lint:questions    # Detect bias issues (release gate: 0 errors; warnings tracked separately)
npm run fix:questions     # Auto-balance answer position
npm run fix:length        # Auto-trim trailing parentheticals from correct option
npm run regen:changelog   # Write the derived changelog modules by hand
npm run fetch:videos      # Fetch YouTube transcripts to data-cache/transcripts/
npm run flat:transcript   # Flatten transcript JSON → text (with timestamps)
npm run ping:indexnow     # Notify Bing/Yandex/Naver after deploy
```
Gate flags (`node scripts/gate.mjs ...`): `--with-research` (force the Research phase), `--with-sql` / `--no-sql` (the pglite SQL harnesses — auto-run when a file under `supabase/migrations/`, the RPC-backed libs or a harness script moved; without a reachable pglite module the gate prints why and CI postgres remains the concurrent-lock proof), `--audit` (append a warn-only dependency audit that never changes the verdict). A mid-run working-tree change is a failure, never green: `gate` is the proof of the tree.

## From earlier handoffs

- Recheck main before integration; assign collaborators disjoint files/hunks and retain other lanes' edits. Stage exact files only. Push one coordinated real commit; a main push is the deploy, so do not add vercel --prod or an empty redeploy commit.
- Keep Claude Code, Grok and other harnesses on the same claim record, work/loop-20260930/COORDINATION.md, following docs/CONTINUOUS-IMPROVEMENT.md. Local .claude/work records are inputs; no acknowledgement is claimed without a reply.
