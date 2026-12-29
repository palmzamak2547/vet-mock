# VetMock — Design System (current spec)

> Status 2026-09-30: the source tokens remain canonical. Candidate 5.133.2 adds
> left-aligned SR passages and clear loading/retry/partial-review states; its
> current visual and contrast evidence belongs in the release's own proof, `docs/releases/<version>.md`.
> The production review date below is historical, not a claim that every surface
> has been re-audited against the latest release.

> Last verified against production: **v5.56.0 · 2026-08-31**. Notes loading,
> offline error/retry, backup previews, and JSON validation dialogs follow the
> same Thai-first hierarchy, shared dialog focus behavior, semantic colours,
> and 44px interaction floor as the rest of the product.

> The living token spec. Supersedes `design-system/MASTER.md` (stale — dead line
> numbers / resolved sections). Source of truth is `src/styles.css :root`.
> Identity: **warm accessible editorial** — cream paper, sage ink, restrained
> flat controls and Thai-first hierarchy. Not a
> gamified/gradient/glass SaaS look; the only glass/glow is quarantined to the
> marketing landing under `.lp-`.

## Colour (semantic — theme-aware)
Never hardcode a hex in JSX for a themed surface; use a token so dark mode +
the 5 palettes flip it. `[data-theme="dark"]` inverts; `[data-palette=*]` swaps
only the accent so bg/ink contrast never breaks.

| Token | Light | Role |
|---|---|---|
| `--clr-bg` | `#f6efe4` | app background (cream) |
| `--clr-surface` | `#fdf8ef` | cards / raised |
| `--clr-surface-2` | `#f0e6d2` | muted / hover |
| `--clr-ink` | `#2b2419` | primary text |
| `--clr-ink-soft` | `#5c4f3d` | secondary text |
| `--clr-sage` | `#4a6b4a` | **primary accent / actions** |
| `--clr-rose` | `#c26d6d` | danger / warning |
| `--clr-gold` | `#b88940` | highlight / streak |
| `--clr-border` | `#d8c9a8` | hairlines |
| `--clr-{sage,gold,rose}-text` | — | AA-contrast text-on-surface variants |

Interaction tokens (`--vmx-color-*`, `--vmx-surface*`, `--vmx-text*`) are
**harmonized to the palette above** (2026-07-24 — they used to be a cold
Duolingo blue/slate scheme that clashed). `--vmx-color-learning` = the sage
primary; shared buttons use stable 1px borders and never change layout depth
when pressed.

Status must **not be colour-only** — pair with icon/text (correct/incorrect,
flagged, unanswered).

## Scale tokens (added 2026-07-24 — Phase 1 foundation)
Additive. Existing code + magic values still work; new/migrated code uses these.

- **Spacing** (4px grid): `--space-0..16` → `0,4,8,12,16,20,24,32,40,48,64`.
- **Radius**: `--r-sm 8` · `--r-md 12` · `--r-lg 16` · `--r-xl 20` · `--r-pill 999`.
  (Collapses the 9 ad-hoc values; `--vmx-radius-control/card` remains as a
  compatibility alias for legacy views.)
- **Elevation**: `--shadow-sm`, `--shadow-md` (existing).
- **Z-index ladder** — always use a token, never a fresh magic number:
  `--z-base 0` · `--z-raised 10` · `--z-sidebar 100` · `--z-fab 600` ·
  `--z-nav 700` · `--z-modal 1000` · `--z-overlay 1100` · `--z-toast 1500` ·
  `--z-skip 9999`. (Modal 1000 / skip 9999 match the existing CSS.)
- **Motion**: `--dur-fast 120ms` · `--dur 180ms` · `--dur-slow 300ms` ·
  `--ease-out cubic-bezier(.22,1,.36,1)` (the "float, don't bounce" ease) ·
  `--ease-in-out cubic-bezier(.4,0,.2,1)`. Honour `prefers-reduced-motion`
  (never blanket-disable info-carrying motion — animate a safe fallback).
- **Touch**: `--touch-min 44px` (already enforced in rules; now a token).

## Typography
Thai-first. Base stack `'Sarabun','IBM Plex Sans Thai','Fraunces',system-ui`
(set on `.vmx-app` and `html,body`). Core UI headings and controls use Sarabun;
the brand wordmark alone keeps `Fraunces`. Numbers are Sarabun too, big ones
included (its digits are all one width). Mono (keys and codes only, never a
number: its zero has a dot) = `JetBrains Mono`. Wiki reference titles carry **no emoji** and no
study annotations (see `lib/vetwiki/schema.js wikiTitle`). *Consolidated 2026-09-03: self-hosted woff2 in `public/fonts/`
(`npm run fonts:convert`), Google Fonts no longer serves Sarabun; only the six
wired weights exist.*

**Signs.** `✓ ✗ ◐ ≥ ≤ ≠ ≈ − μ CO₂ 10⁶ ↔ ⇒ ♀ ♂ ★` are part of the site's type
on all four sites: `public/fonts/sarabun-signs-{400,600}.woff2`, under 4 KB each, asked
for only by a page that shows one (`unicode-range`). Type them as plain characters.
A sign that is missing is added in `scripts/sign-font.py` (`npm run fonts:signs`);
`tests/unit/sign-font.test.mjs` fails when a question types one the files lack.

**Where Thai lines end.** Thai has no spaces, so the browser cuts words with a
dictionary of its own, and it cuts compounds (`พื้น/ฐาน`, `โปรโต/ซัว`) as two.
- Content (questions, explanations, VetWiki, glossary) goes through `RichText`
  or `keepWords` (`lib/richtext.jsx`), which holds the words of
  `lib/thai-keep.js` in one piece. A word seen cut there is added to that list.
- Interface text is never split into spans: the English layer looks up whole
  text nodes. It is ruled by `text-wrap-style` in `styles.css`: `pretty` for
  running text, `balance` for headings and names, `auto` for buttons and labels.
  Write `text-wrap-style`, not `text-wrap`: the short form also resets an
  inherited `white-space: nowrap`.

## Accessibility invariants (preserve — do not regress)
44px touch floor · `.vmx-skip-link` · `:focus-visible` (incl. the WebKit
programmatic-focus outline fix) · `prefers-reduced-motion` blocks · iOS 16px
inputs (no zoom) · `env(safe-area-inset)` on app/modals/FABs ·
`overflow-x:clip` safety net · wide tables in `overflow-x:auto`. Target WCAG 2.2 AA.

## Components (state today → target)
Strong: flat buttons (`.vmx-btn*`), `BackBar`, `ViewFallback` skeleton,
`vmx-modal-overlay`, `useModalFocus`, `StatePanel`, feature cards. Dialogs use
`data-vmx-modal="true"` so nested focus/Escape ownership is deterministic;
remote loading/empty/error views reuse `StatePanel`. **Debt** (Phase 1-3): legacy
views still contain thousands of inline `style={{}}` declarations; shared shell
and core study views migrate to named classes first. Eight duplicate card families → one `.vmx-card`
base; a row that opens something is one button (`.vmx-acct-line`, `.vmx-group-line`), never a card with a button in it; long-list skeleton
patterns can still converge further.

## Rules
1. New visual value → a token, never a magic number.
2. Themed surface → a `--clr-*` var, never a JSX hex.
3. New stacking layer → a `--z-*` token.
4. New motion → a `--dur/--ease` token + reduced-motion fallback.
5. Interactive control → ≥ `--touch-min`, visible focus, non-colour state.
6. No gradients/glass/glow/emoji-as-icon in the app (marketing `.lp-` excepted).
7. No box is marked by a coloured line down one side, on any of the four sites (Palm, 25 Dec 2026). An icon, a tint or the
   layout says what a box is; `lint:side-edges` keeps the line out.

## Feature stylesheets

`src/styles-vca-entry.css` styles the licensing practice link only on VCA topic selection. The CC0 engraving is decorative and the Thai link remains readable without it.

`src/styles-vetcalc.css` loads with the clinical calculator, `src/styles-contribute.css` with the question form and the review queue, `src/styles-panic.css` with the exam-week card of a topic page.
`src/styles-bench.css` loads with the screening bench controls and charts.
`src/styles-external-doc.css` loads with the Library's external document reader.
`src/styles-faculty.css` loads with the Faculty directory.
`src/styles-portrait.css` loads with InstructorPortrait, wherever a lecturer's portrait is drawn.
`src/styles-glass-light.css` loads with the glass pointer highlight on fine-pointer desktops.
`src/styles-heatmap.css` and `src/styles-progress.css` load with the Progress page.
`src/styles-charts.css` loads with every page that draws columns or a line (`src/components/charts/`). The ring, a course's round picture (`src/components/CourseMark.jsx`) and the chart colours (`--chart-*`) are in `src/styles.css`, since Home draws them too.
`src/styles-source-mark.css` loads where a source shows its mark (`src/components/SourceMark.jsx`): VetWiki and the library.
`src/styles-conflict.css` loads with the box that shows two sources that disagree (`src/components/ConflictNote.jsx`), in VetWiki and the summary reader.
`src/styles-words.css` loads with the glossary (`WordsView`): its skyline of letters, its list and a word's own card.
`src/styles-missed.css` loads with the list of missed questions beside a score (`src/components/MissedAnswers.jsx`).
`src/styles-topic.css` loads with a course's page of topics (`TopicSelectView`): its cards, bars and key.
`src/styles-wrapped.css` loads with the story of a term (`PhaseWrappedView`), `src/styles-annotator.css` with drawing on a picture (`ImageAnnotator`).
`src/styles-pdf-ink.css` loads with the PDF reader: its shell, tools, pages and page list, and the lasso, notebooks and tape.
`src/styles-summary.css` loads with the video summary reader and sets its Glass header layout.
`src/styles-phase.css` loads with the exam period picker.
`src/styles-exam-map.css` loads with the map of a set (`src/components/ExamMap.jsx`): beside the question from 1024 px, in a dialog below that.
`src/styles-scope.css` loads with the sheet that changes the class year and the exam period (`components/ScopeSheet.jsx`).

A new sheet over a page opens through `src/hooks/useBackCloses.js`, so Back closes it, and takes its head's drag from `src/hooks/useSheetDrag.js`.

## Fields and labels (5.339.1)
- Every text field, select and textarea starts from one zero-specificity rule beside the font rule in
  `src/styles.css` (border, radius, fill, ink). A screen adds what differs and never restates the base.
  `tests/e2e/screen-basics.spec.js` fails on a field that still wears the browser's own look.
- A label that can carry Thai is `--vmx-sans`, untracked, never uppercase; `--vmx-mono` is for digits and
  codes. `tests/unit/thai-label-typography.test.mjs` reads every file in `src/views` and `src/components`.
- A row of buttons that is a list, not a Back/Next pair, is `.vmx-btn-row.is-stack`: the main button is
  first in markup and stays on top on a phone.

## Action rows (5.235.0)
An action row is any place a screen pairs a way back with a primary action,
or puts a primary action under a form. `.vmx-btn-row` places every one of
them; a screen never sets its own `justify-content`, `flex-direction` or order
inline. Measured at four sizes: phone 390 x 664, iPad portrait 820 x 1180,
iPad landscape 1180 x 820, desktop 1280 x 800 (the owner studies on the iPad
in landscape; 390 and 1280 alone missed it).

- The way back is first, at the left. The primary action is last, at the
  right, and ends at the right edge of the content it acts on. A row with a
  primary action alone puts it at the right; a way back alone stays left.
- In markup the order is back, then secondary, then primary. Never put the
  primary first and let CSS move it.
- On a phone (640 px and under) the row stacks with the primary on top, full
  width, or (`.is-bar`) stays one line with the back short and the primary
  taking the rest of the width. The primary is never the leftmost of two.
- A secondary disclosure (`ปรับเอง`) belongs to the summary it adjusts: it sits
  inside the summary card, so the screen reads summary, adjust, act. It never
  sits between the content and the row, and never under the primary as if it
  were a third button.
- When the settings above can run longer than one screenful, the row is
  sticky (`.is-bar` inside `.vmx-config-actions`): it stays at the bottom edge
  of the content area, above the bottom bar on a phone, on the page's own
  background. In flow at the end, so it never covers the last setting, and
  nothing in it changes size when a count arrives (5.227.6).
- A list of equal choices (Results' secondary ways on, a toolbar) is not an
  action row: `.is-stack` starts it at the left and keeps DOM order.

## Guidelines — DO / DON'T
> Format after styles.refero.design (DESIGN.md written for agents). Every rule
> below was PAID FOR: it cites the measured incident that earned it. When one
> blocks you, read the incident before overriding the rule.

**DO**
- Give a navigation surface its own class family; never compose rows from
  `.vmx-btn`. *(2026-08-30: `.vmx-sidebar-item` declared `flex-start`, `.vmx-btn`
  declared `center` 800 lines later at equal specificity — source order won,
  icons scattered 14px, and the author before us had already lost this fight
  once, leaving `!important` on border but not justify.)*
- Keep text tokens at `opacity: 1`; say "secondary" with size, weight and
  letter-spacing. *(2026-08-30: opacity 0.65/0.6 on rail heading/version took
  AA-passing tokens to 3.2:1 and 2.87:1 — under the 4.5 floor, on the very
  request that said "ได้มาตรฐาน".)*
- Interface icons are line SVG in `NavIcon`; registry emoji are content, and
  the only acceptable FALLBACK so unmapped features degrade into view, not out
  of it. Two glyphs in one rail must be distinguishable at 17px (`wiki` vs
  `book` were near-identical; the library got `files`).
- One-shot brand/settle motion: `animation-fill-mode: backwards`, finish on
  the element's natural resting state, and gate to once per page LOAD, not per
  mount. *(2026-08-30: `both` held the final keyframe forever and a filling
  animation outranks transitions — the paw's hover did nothing while the pad
  and text still moved. Half-working is the kind that ships.)*
- Derive every navigation list from `lib/nav.js` or `feature-registry.js`.
  Two surfaces listing destinations independently WILL disagree — same class
  as the two streak numbers (freeze-aware vs naive walk) fixed 2026-08-30.
- Treat compact landing navigation as a modal contract, not an animation:
  keep the link tree mounted, close it with `visibility` + `inert`, pair the
  trigger with `aria-expanded`/`aria-controls`, move and return focus, contain
  Tab, close on Escape, lock the actual page scroller, and keep reduced-motion
  completion under 150ms. The fixed curtain sits below the sticky header so
  opening it never changes page height. CSS owns the responsive breakpoint;
  behavior observes whether the trigger is actually hidden and closes the
  curtain, rather than copying a pixel cutoff that can drift and strand body
  scroll lock after rotation. *(2026-08-31: the old conditional mobile row
  pushed the hero and owned none of those interaction states.)*
- Treat a duplicate JSX prop or a build warning as a behavior defect. The last
  prop wins, so `className="vmx-press"` followed by another `className` silently
  removed tactile feedback from the Quest claim action. Also avoid inline
  `all: unset` on a control that depends on component classes; it resets the
  same transition the class is trying to provide.
- Prefer an explicit `returnFocusRef` when a modal's launcher is known. Touch
  event heuristics remain a fallback, but WebKit may not deliver the same
  pointer path as desktop. Keep the launcher mounted when closing the modal;
  permanent banner dismissal is a separate action.
- Keep landing motion within its budget: CSS hover/press feedback and
  `IntersectionObserver` for discrete scroll state. This preserves location
  cues without scroll-frame React updates, pointermove transforms, injected
  progress rails, or cursor spotlights.
- Want a wash? Grain over gradient. Texture is what separates "watercolour on
  paper" from "SaaS mesh": static inline feTurbulence tile at 4-7% opacity
  over at most 2-3 brand-hue radials (technique studied on feralui.dev,
  rebuilt in-house — no request, no dependency, no animation).

**DON'T**
- Never animate the hero wash or add blur() orbs on first paint — the old
  four-colour animated mesh was removed for measured phone composite cost.
  The wash is STATIC; the grain tile is rasterised once and cached.
- The landing's pictures of the app and its two skull stills are made, not
  taken: `npm run landing:pictures` (`scripts/landing-pictures.mjs`) draws them
  from a local build with a modelled student. Run it again after one of those
  screens changes, and look at what it made.
- Never conditional-mount or push the landing menu into document flow. That
  deletes navigation from the closed DOM, shifts the page on open, and makes
  focus/scroll ownership an afterthought. Keep one mounted curtain and change
  only its interactive state.
- Never attach continuous scroll or pointer physics to a low-motion landing
  just to make it feel designed. If movement does not communicate hierarchy,
  feedback, or state, remove it instead of optimizing it.
- Never win a specificity fight with `!important` — restructure so the fight
  cannot exist (own class, no inherited role).
- Never render a decorative motion under `prefers-reduced-motion`, and never
  suppress POSITION under it either: the sidebar marker still lands on the
  active row (duration ~0), because where-you-are is information.
- Never hardcode an outgrowable product fact in copy or tests ("ปี 1, 2, 4, 5
  เปิดแล้ว", a draft badge that exists to disappear) — derive from the data
  the UI reads. *(2026-08-29: 23/25 CI runs red for a day; the failure email
  became noise and a real regression would have sailed through.)*
- Never let a required gate depend on a third party (youtube.com in the
  geometry audit) — abort those routes in the spec; a red gate nobody can fix
  teaches everyone to ignore the gate.


## Subject bookplates (2026-10-07)

- `src/data/subject-covers.js` maps curriculum IDs to one decorative print and its paper tone; shared `SubjectCover` renders it in Home and SubjectSelect. Names, counts, exam scope and availability remain live text.
- Use distinct restrained engravings, with transparent WebP silhouettes contained rather than cropped. The 9 matching Panic illustrations retain their original paths and behavior.
- The illustrated-card modifier reserves art height, preserves native buttons/focus, and uses theme tokens for the text surface. Failed art hides without removing the course action. No motion or new dependency.
- `npm run lint:art` enforces exact curriculum coverage, unique paths, existing WebP files, paper colors and the 120 KiB per-cover ceiling. Originals and the local visual gallery are in `work/subject-covers-20261007/`.

- Cover filenames must be portable: COM I–V use `companion-1.webp` through `companion-5.webp`. Windows device names remain reserved even with an extension; `lint:art` rejects them.
