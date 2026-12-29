# Screens and words

Everything a student sees. The tokens and components are in [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md).

## Rule 11. Design is part of every change a student can see

Palm, 2026-11-14: "การจัดวางlayoutต่างๆ จิตวิทยาการออกแบบที่เข้าใจผู้ใช้ การเก็บความpolish พวกนี้ต้องฝั่งรากลงในทุกๆจุดครับ ทั้งจุดเก่าและใหม่". Polish had been a later pass that never reached the old screens. It is a gate now, like a test.
- **State the design with the change.** The pull request says what the layout is and why each element is there, in terms of how a student reads, decides or remembers, and covers four states: loading, empty, error, offline.
- **More than a fix: show before building.** Contact sheets at phone width, drawn on real content, go to Palm first; motion goes as a prototype he can play. Offer the bold version and let him choose.
- **An old screen is left better.** A task that touches a screen for any reason also fixes the layout and polish problems seen there, and lists them in the pull request.
- **Pictures and structure before a wall of text:** a table, a timeline, a real figure where the facts form one. Never invented or generated medical imagery.
- **Words are design.** Plain Thai that a tired student gets on the first read, one idea per line, calm, each thing said once. Terms come from `src/data/glossary.js`. No middle dot as a separator: a comma, a line break or a table.
- **Before it ships:** walk the real path on a production build, phone and desktop. A heading that can carry Thai has line-height `--lh-heading` (1.45; it was 1.2 until 24 Dec 2026, and that cut the marks) and letter-spacing 0; look at each one at 2x.

## Sizes to look at

390 x 664 first (the real first screen of a phone's browser), then 480 (a large phone), 320, 1133 x 687 (an iPad mini on its side) and 1280. Light and dark. A phone's text at 150% is a page 260 px wide (`--size=phone-zoom`, `tests/e2e/zoomed-text.spec.js`). `npm run screens` takes the pictures, `--look=classic` takes the other design.

## Two languages

Students switch the whole site between ไทย and EN, so every new Thai word on screen needs its English in the same change.

- The dictionary is `src/data/ui-en.js`, read by `src/lib/ui-translate.js` once English is chosen. The build cuts it in two, the words of Home and the landing page first (`scripts/english-first-plugin.mjs`). It replaces whole text nodes: write a sentence as one template string, not as pieces of JSX, and put two sentences or a list of names in spans of their own.
- A key holds `{0}` for numbers in order and `{a}` to `{h}` for any text. An element with its own `lang` is left as it is.
- The words of the questions are in `src/data/question-en/<course>.js`, written with `node scripts/question-en.mjs` (`status` lists the courses that are done, `write` refuses a translation that lost a number). `auto <course>` (or the workflow "Question English", from a phone) does the same through a model: it only counts until `--go` is given, because it costs money, and it holds back every question that fails the checks or that a second reading finds changed in meaning (`scripts/lib/question-en-auto.mjs`). A course may go in by pieces: the questions still in Thai alone stand in `src/data/question-en/waiting.json`, which the script writes and the unit tests hold to the truth.
- In an entry, `{b?subject:subjects}` picks the word for the number in {b}, and `{=a}` keeps a person's own words as they were written. An element that shows a name, a note or a title someone typed carries `translate="no"` (`nameWords` for a member's name).
- `tests/e2e/ui-language.spec.js` counts the Thai left on each English page. The landing page has its own words in `src/views/landing/dict.js`.

## Thai letters need height

A line of Thai that is too tight cuts the tone marks or runs them into the line above. Headings use `--lh-heading` (1.45 for Sarabun; the serif of VCA needs 1.42). A default for headings goes in `:where(...)`: `:root[data-design="glass"] :is(h1, …)` outranks a class of its own and once flattened every heading on the site.

## Charts and pictures

Palm, 24 Dec 2026: "ตอนนี้แอบ text เยอะ ลองหารูป/กราฟ/ตาราง บลาๆ ที่อ่านง่าย และนำสายตา มีลูกเล่นต่างๆมาดูครับ".

- Choose the form first: one number is a big number, a share is a bar or a ring, a change over days is columns or a line, many named shares are a ranked list of bars, facts with the same parts are a table.
- One axis for one unit. Two units are two charts.
- One hue for "how much". A second hue only when it names a second thing, and then the label or the shape says it too.
- Words and numbers are in the ink colours; only the mark carries the hue. Label the one or two values that matter, not every bar.
- A tap shows the exact value, on a target of 44 px or more, and the value is also readable without the tap (`aria-label`, a table or a list).
- Only numbers we have. A chart with nothing to show is not drawn.

## UI and study flow

- **A finger has no hover.** A phone keeps `:hover` on what was tapped until the next tap. The build writes every `:hover` rule for a mouse only (`src/lib/family/hover-gate-plugin.mjs`, all four sites), so write it as usual and let nothing exist only under it; what a finger presses dims while pressed (`styles.css`, each site's `base.css`). `public/blog/blog.css` passes no build: write `@media (hover: hover)` there by hand (`tests/e2e/finger-leaves-no-mark.spec.js`).
- Nothing of the shell is fixed over a page: a page too short to scroll cannot be moved out from under it. A tool of every page goes in the header (`tests/e2e/tools-in-the-bar.spec.js`).
- A choice a student makes before studying is decided for them in `src/lib/decide.js` (Palm, 11 Nov 2026: "ใช้จิตวิทยาตัดสินใจสิ่งที่ดีที่สุด...ให้แทน จะได้ไม่รก"): one line `จัดให้แล้ว:` with the value and a short why, the action under it, and every option inside one disclosure (`ปรับเอง`, `โหมดอื่น`: a real `<button aria-expanded aria-controls>`, closed by default, its open state kept per device). Add a registry entry, never a one-off default in a view (`docs/DECIDE-FOR-STUDENT.md`).
- Yours wins: a row the student changes is remembered through the engine (`vmx-decide:*`, or the planner's own `vmx-sr-*` keys) and the line then reads `ตั้งไว้แล้ว: ... ตามที่คุณตั้งไว้`; `กลับไปใช้ค่าที่จัดให้` forgets it. A rule is pure (time and storage passed in) and `tests/unit/decide.test.mjs` holds a table per decision.
- A default may not change what a student who never opens the disclosure gets without the owner's call: `practice.setup` wraps `ladderPreset`, `phase.firstRun` only skips the phase screen when the timetable names a paper (Rule 10 unchanged), and an exam (`สอบจริง`, `จำลองสนามสอบ`) keeps its rows in view.
- A line says `จัดให้แล้ว` only when the screen is exactly the app's decision; otherwise its rows open on arrival. Rows are remembered only from a set the app decided (never Panic, a curated pool or an exam), counts are shown only once counted, and time reads วันนี้ / พรุ่งนี้ / ใกล้สอบ, never a day count (`docs/DECIDE-FOR-STUDENT.md`, step 4).
- Never decided silently: anything that changes scoring, deletes or overwrites data, or hides content keeps an explicit confirmation. e2e reaching a tucked row opens it first (`openAdjust` in `tests/e2e/fixtures.js`; `setPracticeCount` does).
- Thai text is 14 px or more app-wide (`--text-sm`, phone `.vmx-btn-sm` and the bottom nav labels are 14 px); `--text-xs` (11 px) is for Latin-only micro labels. Lecturer lines go through `topicLecturerLabel`. A failed lazy screen is recognised by `src/lib/chunk-error.js`. One nav list (`lib/nav.js`), one buddy (`lib/buddy.js`, `hooks/useBuddy.js`), one practice ladder (`lib/practice-ladder.js`: rung 1 is `gentlePick`; measured difficulty only from `DIFFICULTY_MIN_ATTEMPTS`); the how-to (`src/data/how-to.js`) fails a unit test when a quoted button disappears; the theme follows the phone until a pick (`lib/theme-pref.js`) (archive: Polish sweep 5.149.1; Night release 5.144.0, the owner-review and 5.144.3 notes).
- React traps: never feed a wall-clock value read during render into an effect's deps (keep the clock in state the tick writes); a hook that reads matchMedia in useState reads it again after subscribing; the video shelf writes its history entry in the same task as the change, never from a [filter] effect; never give an app component a class that index.html's inline screens already style (archive: Night release 5.144.0, the 5.144.1 to 5.144.4 notes).
- A one-shot view intent (LibraryView's q and subject, `takeViewIntent`/`consumeViewIntent` for SubjectSelect and TopicSelect, a pending clip) is captured during render and consumed only as the identical value after commit, so a discarded render keeps its destination and a newer one survives. Id 0 is a valid id and ids may be strings (archive: Released Library filter handoff; Active Notes feature intent; Active summary-pin return; Released pin recovery).
- Silent failures (sweep of 7 Nov, release 5.192.1): a PostgREST builder (`supabase.rpc()`, `.from()`) is thenable with no `.catch()` or `.finally()`, so chaining one throws before the request (the contribute screen failed every load); await it and read `{ error }`. A loader that fails answers null or throws, never `[]`, so the screen says it did not load and offers a retry instead of "nothing found" (library in-document search, passkeys, past reviews, wrap-ups through `importFresh`). `location.hash` is percent-encoded: decode it before `getElementById` (over half the VetWiki section ids hold Thai). A count Home hands to another screen for one session (the daily plan's review size) travels in sessionStorage and never overwrites the saved preference. The exam's Back guard pushes an entry: leaving through its dialog parks the set (`writeInflightRef`) and drops that entry with `history.back()`, every popstate re-renders so labels read the entry they stand on, and a popstate into an `exam` entry whose set is gone goes Home. An app's own browser drops `<a download>` without a word: share the file or say where to save it, never "saved".
- A student's public name and picture have one write path, `saveIdentity` in `src/lib/identity-write.js` (profiles first, only `username` and `avatar_emoji`, then the metadata mirror); every screen reads `profiles`. Never offer the email's local part as a name (a Chula address's is the student number); the name rules are `src/lib/public-identity.js`, and what the database does not enforce yet is in `docs/releases/5.228.0.md` "Database steps, final" (migrations 20261115140000 to 140300, applied by hand in that order; `scripts/test-profile-names-db.mjs` holds the database rules to the app's). The level is one function of what follows the account (`shownXp` in `src/lib/xp.js`: history, SR reviews, metadata `xp_extra` for quest points and a one-time carry); never show a device-only number beside it.

## Quiet screens (Palm, 11 Nov 2026: "เรื่องพวกป้ายย้อนแย้ง อย่าให้มันเยอะไปจนน่ารำคาญนะครับ จุดอื่นๆด้วย ดูดีๆ")

Seven rules for anything on screen that is not the content a student came for; the audit and the before/after counts are in `docs/releases/5.226.0/quiet-screens.md`.
1. A fact appears once per screen (the exam clock rule is said at its switch only; "ลองทำ 1 ข้อแรก" on the plan card only).
2. A hint shows once ever, then lives behind a "?" or the how-to; nothing is "once a day". `lib/first-tip.js`: any `vmx-first-tip` entry means seen; one hint per feature and surface (`how-to-content.test.mjs`).
3. Provenance and bookkeeping (source, dates, course codes, counts, version) live in one folded row per page or per section: VetWiki's "แหล่งอ้างอิง" per section, the topic screen's "ที่มาและตารางสอนของแต่ละหัวข้อ", the subject screen's "สัดส่วนคะแนนและรูปแบบข้อสอบ". Never on a picker card, never a library count on an index.
4. A warning stays only if it changes what the student does next: a lecture-evidence disagreement is marked once, at its section (`ConflictNote`), not on rows, shelves, contents or headers (`wiki-index-conflict-chip.test.mjs`); a topic note stays on its card only as `lecturerNoteKind: 'caveat'` (`topic-note-caveats.test.mjs` holds the scope wordings to the flag); tuition shows on Home only in its last 14 days (`getHomeMilestone`).
5. A chip is a decision or a verdict ("เป็นข้อสอบเก่า 36%", not "ข้อสอบเก่า 31/87, 36%"). A new notice ships with its storage key, its cap and its end condition: Home's update chip is `vmx-update-chip-day`, news only (a `feature` or `content` change), one Home visit a day, no count, ended by closing the note (`changelog-seen.js`).
6. A long list opens on the student's own year or course, and the rest stands folded behind its count: a page under three and a half screens, never everything at once (`tests/e2e/long-lists.spec.js`).
7. What is read together stands together, and a blank is filled only with what the task needs: on a wide screen a question, its picture and its reason share one side, the options and the way on the other, swappable for either hand (`tests/e2e/exam-wide.spec.js`).
Never cut under these rules: a disputed-answer marker, the exam timer, "หมดเวลาข้อ N" and the submit confirmation, sync, offline and storage-failure notices, delete and overwrite confirmations, the verdict and the answer row, scope caveats, the exam countdown, the clinical disclaimer once per article, the consent card.

## Share cards and canvas

- Every share picture goes through `src/lib/share-card` and `components/ShareCardPanel.jsx`, is checked with `layoutProblems` (e2e reads `data-layout`), and takes colours from `kit.js` PALETTES only and friezes from `src/data/art.js` CARD_PLATES. Thai line breaks live in `src/lib/canvas-wrap.js`; Chromium's Thai dictionary is smaller than Node's, so check a wrap change by drawing cards in the browser as well as with the unit tests. WebKit paints a variable font's default weight: since 5.169.2 the kit's `paintsSerifWeight()` detects it by ink once per card and `card.text` strokes the Thai runs of a serif text at 600 or more (`fauxBold`; an explicit `embolden` still wins), and the stroke counts in the layout box (archive: Night release 5.144.0, the 5.145.0 note; Printable exam timetable 5.167.0).
- Covers are generated: edit `scripts/og/plates.mjs`, run `node scripts/og/prepare-art.mjs --from <originals>` for new art, then `node scripts/render-og-covers.mjs`. Never hand-edit `public/og/*.png`, its ATTRIBUTION.md or `public/art/wiki-tree.webp` (`node scripts/og/wiki-tree.mjs`); `lint:og` holds each preview to 150 KB (archive: Night release 5.144.0, the 5.145.0, 5.147.0 and 5.149.0 notes).
- Course bookplates are `src/data/subject-covers.js` and `SubjectCover.jsx` (`tests/e2e/subject-covers.spec.js`). Keep the ignored original PNGs apart from the shipped WebP, and Windows device names out of asset paths (archive: Subject covers source checkpoint).

## Mochi

- `MochiLive.jsx` takes a still `pose` and one `play` state; `src/lib/mochi-live.js` plays it on the lazy 2D rig and ends on that still's frame; reduced motion, a failed chunk or a Mochi below the fold keep the still. Since 5.189.2 its one user is the result card: Palm had the verdict's Mochi stamp removed ("ดูแปลกตา"), and `src/lib/mochi-reactions.js` now gives the verdict only its run chip and haptic. The practice verdict panel is keyed per question (`key={compoundId}`) and is fresh only when that visit began unanswered (archive: Mochi driven by inputs 5.160.0).
- Haptics (`src/lib/haptics.js`) fire only after a tap, never in a hidden tab, behind the `haptics` motion preference; inside the Android app `window.VetMockApp.haptic(kind)` takes over. One rest place: `HOME_MENU_HIDDEN` keeps `pomodoro` and `offline-game` off the menu, the `mochi` card (พักใจ) opens both, and the three view ids stay. Never name the apps studied in the teardowns in this public repo. Next in this lane: the Mochi contact sheets (`capture-slots.mjs`), then streak care (freeze earned by study, repair window, one streak place) and URLs for every main screen (archive: Mochi driven by inputs 5.160.0; Night release 5.144.0, the 5.144.5 note).

## From earlier handoffs

- Keep user data, IDs, accessibility, clinical/source accuracy and existing motion quality intact. A measured improvement needs comparable evidence; fewer tokens, a passing build or a happy-path HTTP response cannot establish completion.
- A view that loads QB itself must invalidate its question memo when QB appends; parent qbReady/qbRevision may stay unchanged after a failed background load. Start review from the fresh scoped registry, and label any cached-card fallback.
