# Where things live

One row per part of the app, then the generated files, then the constants.

## What VetMock is and what it runs on

- What VetMock is: คลังข้อสอบสัตวแพทย์ จุฬา, a standalone vet study platform with its own brand for Thai-speaking veterinary students (Vet 86 and later years; cohorts are data, not a fixed landing audience, and user totals need a fresh measurement). It may consume cuvetsmo-source and cuvetsmo-mcp and is not part of the council site; it never rebuilds the knowledge backend (cuvetsmo-source), MCP (cuvetsmo-mcp), AI inference (shared ai-chat) or the full clinical DICOM workstation (cuvetsmo-imaging), and its Imaging Practical stays deliberately narrow, with advanced workflows in Imaging Pro at https://imaging.cuvetsmo.com (archive: Ecosystem role; Project At a Glance).
- Stack and hosting: React 18 + Vite 6.4.6 + Supabase (auth/DB) + PWA, plain JSX app code with TS only at the edges (`supabase/functions/*`); the files in `scripts/typecheck-files.json` are type-checked from their JSDoc by `npm run typecheck` (in `lint:data`), and a file joins with one line there plus `// @ts-check`. Node: `.node-version` is what CI and the machines run, `engines` the floor (docs/HANDOVER.md, "เวอร์ชัน Node"). Vercel auto-deploys `main`; `api/*.js` are serverless functions; `vercel.json` also CSP-rewrites `/venipuncture/*` to a separate app and `/wiki/*` + `/app/*` to the SPA. https://vetmock.com serves the study app, Research runs at https://research.vetmock.com, and the legacy vetmock.vercel.app keeps the migration relay; recheck the dated release record before changing an origin (archive: Project At a Glance).
- The longer architecture map is [PROJECT_KNOWLEDGE_BASE.md](../PROJECT_KNOWLEDGE_BASE.md); decisions with their reasons are in `DECISIONS.md`, known risks in `RISKS.md`, regression guardrails in `STABILITY.md`.
- Off-repo, on Palm's laptop only: the MycOS vault `C:\Users\palmz\OneDrive\Desktop\MycOS\projects\vetmock\` (with `MycOS/people/palm.md` and `MycOS/_meta/communication-style.md`) and the local skill `C:\Users\palmz\.codex\skills\vetmock-project-operations\SKILL.md` (archive: Detailed Context (in MycOS vault)). It is additional context when available, not a requirement for another host.

## Where Things Live

| What | Where |
|------|-------|
| Routing/state | `src/App.jsx` + `src/lib/view-route.js` (`view` state; readable stable `/app/*` routes) |
| Decide for the student | `src/lib/decide.js` (engine) + one file per decision in `src/lib/decisions/` (`practice.setup`, `sr.setup`, `phase.firstRun`, `home.mode`, listed in its `index.js`) + `src/lib/decide-signals.js`; rules and how to add one in `docs/DECIDE-FOR-STUDENT.md` |
| Views (lazy) | `src/views/*.jsx` |
| VetMock Research | `research/` is a separate Vite app/origin; `docs/research/M1-DESIGN.md` + `M2-DESIGN.md` define contracts. Computation and datasets stay on device; optional auth has its own session. Its full unit suite + build run as gate phase E when `research/` moves. |
| VetMock VCA | `vca/` is a separate Vite app/origin (vca.vetmock.com) for licensing-exam practice. It reads `src/data` read-only through `vca/scripts/build-bank.mjs`; map a new subject in `vca/src/data/domains.js` or exclude it with a reason (its unit suite fails otherwise). Each domain is built as a small index plus shards of 12 questions (`vca/src/lib/bank-index.js`, `vca/scripts/bank-shards.mjs`): read questions only through `vca/src/lib/bank.js` (indexes to draw, then just the shards drawn), never a whole domain, and keep a failed load out of any pending map (`.finally`, not the second argument of `.then`). Its service worker keeps the bank in a cache of its own so hundreds of shards cannot evict the app. Its community (accounts, board, chat) is `vca/src/online/` plus the `vca` schema, off until configured. See `vca/README.md` and `vca/ARCHITECTURE.md`. |
| Mochi / Motion | `src/components/Mochi.jsx` + `src/lib/mochi-presence.js` embed contextual companions in existing views; one device preference hides all; 3D stays on demand in `/app/mochi`. A question set shows no Mochi, before or after an answer (the verdict stamp went in 5.189.2); focused drawing/imaging workspaces stay clear. |
| Motion in real flows | `MotionFeedback.jsx` owns visual responses on real controls; `ReadingEffects.jsx` enhances actual Notes/VetWiki text; `FocusBackdrop.jsx` + `StudyBreak.jsx` follow Pomodoro state. Global settings live in ThemePicker. See `docs/motion-kit-real-usage.md`; preview actions are never evidence of a real save or answer. |
| Vercel serverless functions | `api/*.js` (wiki-explain, study-coach, grade-summary, tts, library-file/blob, send-feedback, …) · shared model chain in `api/_lib/llm.js`, output guards in `api/_lib/grounding.js` |
| Gitflow / parallel-harness discipline | `docs/GITFLOW.md` |
| DB schema | `supabase/migrations/*.sql` is the schema source of truth |
| Supabase edge functions | `supabase/functions/*` (LINE auth, account deletion — TS) |
| Question banks / loader | `src/data/questions-*.js` + `bank-registry.generated.js` |
| VCA source inventory | `src/data/vca-materials.js` + `src/lib/vca-library.js`; verified R2 copies and original Drive provenance; recovery in `docs/vca-archive.md` |
| Notes / shared lazy loader | `src/data/notes-*.js` + `src/data/note-corpus.js` |
| VetWiki | `src/lib/vetwiki/` + `wiki/` editorial/review layer |
| JSON validation | `src/lib/user-data-schema.js` |
| User-data durability | `src/lib/user-data-sync.js` + Supabase replica |
| Video summaries | `src/data/video-summaries-*.js` + metadata barrel |
| Changelog (homepage banner) | `src/data/changelog/<version>.js`, one file per release (Rule 2); releases before pipeline v2 in `src/data/changelog.js` |
| Environment variables | `docs/ENV.md` and `.env.example`, generated from `scripts/lib/env-list.mjs` (`lint:env` fails on a name the code reads that the list lacks) |
| Packages an app imports | its own `package.json` (`lint:deps` fails on a hoisted borrow) |
| Curriculum / subjects / topics | `src/data/curriculum.js` |
| Voice settings | `src/lib/read-aloud-store.js` (`vmx-tts-prefs`, `v: 2`) is the one owner of speed, tone and the chosen device voices; on the device only, never through sync. Tone and the voice choice apply to the device voice only; stored clips and the cloud voice take speed only. Which voice reads is `readerSource` in `src/lib/tts.js`, shared by the reader, the dialog and its sample. |
| Styles (all CSS) | `src/styles.css` + `src/styles-glass-shell.css` (shared glass background) + `src/styles-glass.css` (glass materials for app chrome) + `src/styles-page-picture.css` (a document's page as a picture) + `src/styles-library.css` (`.vmx-lib-*`, LibraryView) + `src/styles-landing.css` + `src/styles-admin.css` (`.ad-*`, the back-office only) + `src/styles-atlas.css` (AtlasView) + `src/styles-drills.css` (`.vmx-drill-*`, `.vmx-plate`, `.vmx-osce-*`: the two drills of the progress page, loaded with them) + `src/styles-pictures.css` (`.vmx-pic-*`, `.vmx-tis-*`: a picture on the whole screen and the tissue library) + `src/styles-motion-kit.css` (MotionLoader, MotionSurface, StudyBreak) + `src/styles-pages.css` (pages that are a list: years, score weights, reading list) + `src/styles-film.css` (`.vmx-film-*`, `.vmx-lab-*`: the Practical Imaging Lab, loaded with it) + `src/styles-film-desk.css` (`.vmx-desk-*`, `.vmx-facts-*`: the DICOM light box and the list of what a file says, loaded with them) + `src/styles-mochi.css` (the Mochi page, loaded with it) + `src/styles-buddy.css` (BuddySelector, PomodoroTimer, MascotSquad3DViewer) + `src/styles-note-list.css` (`.vmx-note-*`: the lists of a note, NoteList) + `src/styles-wiki-article.css` (an article's rail, evidence, end and sources, loaded with every article) + `src/styles-wiki-shelves.css` (the index's shelves and featured book, loaded with them) + `src/styles-wiki-map.css` (WikiMap, loaded when it opens) + `src/styles-wiki-related.css` (WikiRelatedDocs) + `src/styles-wiki-glossary.css` (WikiGlossary) + `src/styles-connect.css` (`.vmx-conn-*`, ConnectAppsView) + `src/styles-gate.css` (`.vmx-gate-*`, the Chula sign-in wall) + `src/styles-instructor.css` (`.vmx-person-*`, InstructorModal, loaded with it) + `src/styles-clip.css` (`.vmx-clip-*`, ClipStudy and TopicClips, the video library) + `src/styles-atlas-labels.css` (AtlasLabels, chunk-scoped) + `src/styles-evidence.css` (`.vmx-evi-*`, AnswerEvidence, chunk-scoped) + `src/styles-wrap.css` (`.vmx-deck-*`, `.vmx-wrap-slide*`, the wrap-up's revision deck and slide frame, chunk-scoped) + `src/styles-photo.css` (`.vmx-photo-*`, the sheet to choose and frame a picture, and a classmate's picture opened large; loaded with them) + `src/styles-profile.css` (`.vmx-hub-*`, `.vmx-id-*`, `.vmx-acct-*`, `.vmx-actfig-*`: the profile hub, the identity editor and first-run step, the account page, the board's own line; chunk-scoped) + `src/styles-schedule.css` (ScheduleView, WeekTimetable, AcademicCalendar) + `src/styles-review.css` (`.vmx-srs-*`, the review planner and session, SRSessionView) + `src/styles-card.css` (StudentCard: the hub card, the studio preview, group member cards) + `src/styles-studio.css` (StudioView, the card studio, chunk-scoped) + `src/styles-voice.css` (`.vmx-voice-*`, VoiceSettings, the read-aloud voice settings, chunk-scoped) + `src/styles-listen.css` (`.vmx-read-row`, `.vmx-read-head`, ReadAloudListen, the listen buttons on review, spaced review, the daily question and the wrap-up) + `src/styles-case.css` (`.vmx-case-sheet*` and the tool buttons: the case reader's full-screen sheet and its tools, loaded with CaseTools, chunk-scoped; the case pane and its marks are `.vmx-case-*` in styles.css) + `src/styles-pdf-ink.css` (`.vmx-lasso-*`, `.vmx-nb-*`, `.vmx-tape*`: the PDF reader's lasso, notebooks and tape, PdfAnnotateView, chunk-scoped) + `src/styles-scope.css` (`.vmx-scope-*`, ScopeSheet) + `src/styles-palette.css` (`.vmx-omni-*`, what the search box finds, CommandPalette, chunk-scoped; its dialog and first row are in styles.css, on screen before it) + `src/styles-predict.css` (`.vmx-predict-*`, PredictSet, a predicted paper on the topic screen, chunk-scoped) + `src/styles-source-mark.css` (`.vmx-mark`, SourceMark, in VetWiki and the library, chunk-scoped) |
| Back-office (one account) | `src/views/AdminView.jsx` at `/app/admin`; reads `src/lib/admin-api.js` (RPCs gated by `is_admin()`), flags from `src/lib/question-quality.js`; schema in `supabase/migrations/20260915121049_admin_backoffice_v1.sql` |
| Answer evidence (the slide under a revealed answer) | `src/data/evidence/<subject>.generated.js` + `src/lib/evidence.js` + `components/EvidenceSlot.jsx` (in the card) and `AnswerEvidence.jsx` (lazy); images in R2 behind `api/evidence-pass.js`; pipeline `scripts/evidence/`; `docs/ANSWER-EVIDENCE.md` |
| Page layers (every page of every document: picture, lines, figures) | `src/lib/page-layers.js` + `components/PagePicture.jsx`, `OpeningPage.jsx`; `api/_lib/page-layers.js` for functions; made by `scripts/page-layers.py`. Read `docs/PAGE-LAYERS.md` |
| Media registry (every picture a question or a note shows, measured) | `src/data/media-registry.generated.json` + `media-sizes.generated.js` (the card, through `src/lib/media-size.js`) + `slide-image-sizes.generated.js` (`SlideFigures.jsx`); `scripts/media-registry.mjs` (`regen:media`, `lint:media`), `scripts/lib/media.mjs`; `docs/MEDIA.md` |
| Static blog (SEO) | `public/blog/*.html` |
| SEO config | `public/{robots.txt,sitemap.xml}` + `index.html` meta |
| Scripts (transcript, lint, ping) | `scripts/*.{mjs,cjs}` |
| Tests | `tests/unit/*.test.mjs` (node --test) · `tests/e2e/` (Playwright) |

## Generated files

Generated files — never hand-edit; the matching `lint:*` or `regen:*` script owns them: `bank-registry.generated.js`, `docs/content-inventory.md`, notes/wiki/citation registries (`regen:notes-registry`, `regen:wiki-registry`, `regen:citation-index`, `regen:wiki-runtime`), question delivery + q-counts, `instructor-index.generated.js` (`regen:instructor-index`, after the faculty directory changes: the topic screen and the palette read this name index through `src/data/instructor-index.js`, and only FacultyView and an opened profile import `src/data/instructors.js`).

## Constants

| Item | Value |
|------|-------|
| Product entry / study runtime | `vetmock.com` (legacy `vetmock.vercel.app` has the migration relay) |
| Research domain | `research.vetmock.com` |
| VCA domain | `vca.vetmock.com` (Vercel project `vetmock-vca`, rooted at `vca/`) |
| GitHub repo | `palmzamak2547/vet-mock` |
| IndexNow API key | `e1e4e0feff0c42b1a0cb1118045ff82f` |
| Google Search Console verification | `14yg3AaHe91BC8VgVxjhxTrJsHCgvDSUIKetsJozHX0` |
| Default subject filter | `'all'` |
| Current academic year | `5` (Vet 86, ภาคต้น 2569 — `CURRENT_YEAR` in `src/data/curriculum.js`) |
| Cohort | `Vet 86` (year 86 of Chula vet school) |
