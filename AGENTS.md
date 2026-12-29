# AGENTS.md: VetMock project guide

One page that every change starts from. The rules of each area are in [docs/rules/](docs/rules/), what is true and wanted right now is in [MEMORY.md](MEMORY.md), and every other document is listed in [docs/README.md](docs/README.md).

VetMock is a Thai-first study platform for veterinary students, most of them on an iPhone. React 18, Vite and Supabase, plain JSX, a PWA on Vercel. Four sites, one repository:

| Site | Folder | What it is |
|---|---|---|
| vetmock.com | `src/`, `api/`, `public/` | Questions, exams, review, notes, VetWiki, the library |
| vca.vetmock.com | `vca/` | Practice for the licensing exam. Read `vca/ARCHITECTURE.md` |
| ai.vetmock.com | `ai/`, `api/_lib/ai/` | The assistant. Read `ai/ARCHITECTURE.md` |
| research.vetmock.com | `research/` | Statistics on the student's own device. Read `docs/research/M1-DESIGN.md` |

## Start here

1. Read this page and [MEMORY.md](MEMORY.md).
2. Claim the work in GitHub issue #253, take your own worktree from `origin/main` ([docs/WORKING-LANES.md](docs/WORKING-LANES.md)).
3. Run `npm run rules -- <the paths you will touch>`: it names the rule files of those paths. With no path it reads your branch's own changes. Read those files before the first edit.
4. Look for the piece before writing one: [docs/rules/pieces.md](docs/rules/pieces.md).

## Critical rules

The numbers are fixed, because code and tests point at them. The full text is in the file named at the end of each.

### 1. Never mention agent tooling or generative assistance in public content
- ❌ Changelog entries, tooltips, blog articles, About page, public commit trailers
- ⛔ NO `Co-Authored-By` agent trailer in this repo — vet-mock is public
- Keep public copy focused on the product and verifiable contributors.
### 2. The changelog holds only what a student can notice
One file per release, `src/data/changelog/<version>.js`, made by `npm run release:new -- minor|patch` when the pull request opens. A title and at most two sentences, no causes. Its proof goes in `docs/releases/<version>.md`. Tests, tools and docs take no number. [shipping](docs/rules/shipping.md)
### 3. Backticks close a template literal
The video summaries are large template literals: indent code, never fence it. [content](docs/rules/content.md)
### 4. Commits
An imperative title of 72 characters or fewer, and a body that says why. [shipping](docs/rules/shipping.md)
### 5. Quote a key that starts with `-` or a digit
[content](docs/rules/content.md)
### 6. Counts come only from `npm run stats`
Never copy a total from a plan, a note or a release into a claim about today. [content](docs/rules/content.md)
### 7. Notes have one loader map, `src/data/note-corpus.js`
A section's body holds five shapes and nothing else. [content](docs/rules/content.md)
### 8. Imported JSON is untrusted
It passes `src/lib/user-data-schema.js` before any setter runs. [library](docs/rules/library.md)
### 9. A build, a push or a merge is not proof of production
Main's checks green for that commit, the Vercel deployment a success, then one look at the live site. Never a polling loop. [shipping](docs/rules/shipping.md)
### 10. Midterm and final never mix
Scope belongs to the topic, and a question inherits it. Unknown is never filtered out. [exam-scope](docs/rules/exam-scope.md)
### 11. Design is part of every change a student can see
Judge at 390 x 664 first. Pictures and structure before a wall of text. Loading, empty, error and offline are designed too. [design](docs/rules/design.md)
### 12. A fix lands with the guard that makes the bug impossible
The guard is shown failing on the old code. A baseline, a budget, an allow list or a timeout is never loosened to get through. [testing](docs/rules/testing.md)

## Before you touch

`npm run rules` reads this table, and `tests/unit/project-docs.test.mjs` checks every row of it. A line that ends with "(archive: …)" names the section of [docs/history/agents-notes.md](docs/history/agents-notes.md) it came from: read that section before relying on its numbers.

| Paths | Read | It covers |
|---|---|---|
| `src/views/**` `src/components/**` `src/styles*.css` `src/data/ui-en.js` `public/art/**` | [design](docs/rules/design.md) | UI and study flow, Quiet screens, Two languages, Charts and pictures, Share cards and canvas, Mochi |
| `src/components/**` `src/hooks/**` `src/lib/**` `src/views/**` | [pieces](docs/rules/pieces.md) | The one component, hook or helper for each need |
| `src/data/**` `src/lib/vetwiki/**` `wiki/**` `public/figures/**` | [content](docs/rules/content.md) | Content and banks, VetWiki, evidence, pictures, video summaries |
| `src/data/curriculum.js` `src/data/exam-*` `src/lib/exam-*` `src/lib/current-phase.js` `src/data/semester.js` | [exam-scope](docs/rules/exam-scope.md) | Exam scope and timetable |
| `src/lib/user-data-*` `src/lib/library*` `src/lib/annotation-sync.js` `api/library-*` `scripts/*library*` `scripts/mcv-*` | [library](docs/rules/library.md) | Library and sync, imports, open documents, MyCourseVille |
| `supabase/**` `src/lib/chula*` `src/lib/admin-api.js` `src/lib/identity-write.js` `src/views/AdminView.jsx` `api/*.js` | [accounts](docs/rules/accounts.md) | Chula sign-in wall, Accounts and owner-only items, Admin and succession |
| `ai/**` `api/_lib/ai/**` `api/ai-*` `src/lib/tts*` `src/lib/read-aloud*` | [ai](docs/rules/ai.md) | AI, Read-aloud |
| `vite.config.js` `perf-budgets.json` `src/App.jsx` `src/main.jsx` `src/app/**` | [performance](docs/rules/performance.md) | Performance, which file a module lands in |
| `tests/**` `playwright.config.js` | [testing](docs/rules/testing.md) | E2E and CI, habits that save a round |
| `.github/**` `scripts/**` `package.json` `src/data/changelog/**` `docs/releases/**` | [shipping](docs/rules/shipping.md) | Gitflow, CI is the release gate, releases, commands |
| `mobile/**` `src/lib/native-app.js` `scripts/app-bundle-manifest.mjs` | [android](docs/rules/android.md) | Android |

Where a part of the app lives, what is generated, and the constants: [docs/rules/code-map.md](docs/rules/code-map.md).

Before a larger piece of work:

| Work | Read |
|---|---|
| Writing or editing questions | [docs/QUESTION-STANDARD.md](docs/QUESTION-STANDARD.md), `ADDING-QUESTIONS.md`, `wiki/guides/content-pipeline.md` |
| A lecture summary | [docs/SUMMARY-CHECK-STANDARD.md](docs/SUMMARY-CHECK-STANDARD.md) |
| A new exam subject, from timetable to release | [docs/EXAM-SUBJECT-PIPELINE.md](docs/EXAM-SUBJECT-PIPELINE.md) |
| Provenance, citations, counts, `question-metadata.js` or the gate's shape | [docs/DATA-INTEGRITY-ROADMAP.md](docs/DATA-INTEGRITY-ROADMAP.md): fix the data and add a guard, never loosen a predicate |
| Styling | [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) with `docs/css-token-baseline.json` |
| A new page or a new site | [docs/DELIVERY.md](docs/DELIVERY.md) |
| Dialogs, routes, dates, touch targets, popovers | `STABILITY.md` |

## From a change to students

1. Open the pull request as a draft. A draft runs the lints, the unit suite, the build and the before and after pictures.
2. Run `npm run check`: lints, units, budgets and the browser specs of what you touched. For a fix also `npm run check -- --old`: its tests must fail on the old code. Look at the pages with `npm run look`.
3. Mark it ready once. Merge by squash when `build`, `smoke`, `Annotation PostgreSQL`, `VCA` and `Research R parity` are green.
4. A merge to `main` is the deploy. Watch that run, then read the live site once: `npm run live:check`.
5. Red on main: fix forward or revert. Production broken: `npm run rollback`.

Never push to `main`, never `vercel --prod`, never force-push another person's branch, never stage a file that is not yours. The long form: [docs/rules/shipping.md](docs/rules/shipping.md).

## Commands

```bash
npm run dev             # the app on this machine
npm run build           # production build
npm run rules           # which rule files this change needs
npm run check           # everything this change calls for, side by side: --list --old --specs= --within=
npm run look            # pages as a signed-in student, several sizes on one sheet: --at= --audit --time --old
npm run test:unit       # the unit suite
npm run test:e2e        # Playwright, four engines
npm run lint:all        # every lint and integrity check
npm run screens         # pictures of any screen: --site --only --size --scheme --look --at
npm run hunt:walk       # presses whatever is there for a minute and reads every step: --size --engine --seed
npm run release:new     # -- minor|patch
npm run live:check      # reads the four live sites, writes nothing
npm run rollback        # what would come back; add -- --go to do it
```

The full list with what each one covers: [docs/rules/shipping.md](docs/rules/shipping.md).

## Where to write things down

One fact, one home. Everything else links to it.

| What you learned | Where it goes |
|---|---|
| A rule for the next person who edits an area | its file in `docs/rules/`, one line, with the test that holds it |
| What the owner wants or decided, what is open, what waits for a person | `MEMORY.md` |
| Why the architecture is the way it is | `DECISIONS.md` |
| What a release changed, how it was measured and what was not checked | `docs/releases/<version>.md` |
| A long guide or a standard | `docs/<NAME>.md`, with its row in `docs/README.md` |
| A dated audit, plan or handoff that is over | `docs/history/` |

This page stays under 14 KB and MEMORY.md under 10 KB; the tests hold both. When something must go in, something moves out.

## Talking with Palm

Palm prefers Thai with English keywords, the way a vet student writes, concise and direct, with tables and an emoji where they help (in chat; never as an icon in the product), action over long plans, and a plain word when something is a bad idea. Avoid long paragraphs, "I think…", "It seems…", and asking for permission again and again.
