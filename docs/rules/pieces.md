# Shared pieces

Each of these exists once, on purpose. Use the piece; do not write a second one. When a piece lacks something a
screen needs, add it to the piece. A new shared piece gets its row here in the same pull request.

## On screen

| You need | Use | Good to know |
|---|---|---|
| Anything that covers the screen: a dialog, a sheet, a floating note | `src/components/OverPage.jsx` | hangs it on `<body>`; inside a card with a backdrop-filter or a transform, `position: fixed` counts from the card |
| A way to close a panel or sheet | `src/components/CloseButton.jsx` | 44 px, says "ปิด" |
| A way back to the page before | `src/components/BackBar.jsx` | In the default look it puts its button in the header bar |
| An icon | `src/components/NavIcon.jsx` | Line icons by `name`. No emoji as an icon |
| Where a button or a link leads | `Way` in `src/components/NavIcon.jsx` | `<Way />` on, `<Way to="back" />` back, `<Way to="external" />` out to another site. Never a typed → ← ↗ › |
| The mark for "opens here, in place" | `<span className="vmx-turn" aria-hidden="true" />` | It turns when the `details` around it opens |
| Text taken from slides or a PDF | `readGlyphs(text)` in `scripts/lib/slide-glyphs.mjs` | Old Thai fonts keep raised marks where no font of ours draws them; `readable-glyphs.test.mjs` reads every source |
| Loading, error or "nothing yet" for a whole panel | `src/components/StatePanel.jsx`, `src/components/EmptyState.jsx` | A failed read is an error, never "nothing yet" |
| To say that the signal, or the account, is out of reach | `src/components/NetNote.jsx`, from `SyncStatusNotice.jsx` | Over the page for 7 seconds, then a mark in the header bar. Only a device that cannot read or keep the student's work is told in the page itself |
| A course's picture | `src/components/SubjectCover.jsx`, the pictures in `src/data/subject-covers.js` | A phone takes the 320 px copy |
| A member's face | `src/components/Face.jsx`; with a name beside it, `src/components/MemberFace.jsx` | The student's own is drawn at once, a classmate's upload once its row is on screen. A share card never draws an upload |
| A page of a library document, as a picture | `src/components/PagePicture.jsx` with `usePageLayers()` | Draws nothing when the page has no picture or the reader may not see it, so no caller asks first |
| A ranking of people | `src/components/Board.jsx` (`rows`, `me`), with `src/styles-board.css` | The first three on a podium from three rows up, the rest as bars as long as the score; the reader's own row is green |
| A share as a ring, a week as columns, a course as a line | `src/components/charts/` (`RingMeter`, `WeekColumns`, `TrendLine`), colours (`--chart-*`) in `src/styles.css` | One scale in a frame, and the number always written beside the drawing |
| A drill on a screen of its own, one bar on top | `src/components/DrillShell.jsx` (over `OverPage`) | takes the title, how far the round is, Back and the cross; give the pages inside it `useBackCloses` each, so Back leads one step at a time |
| An organ or a bone shown where it lies | `src/components/OrganPlate.jsx`, pictures and outlines in `src/data/name-plates.generated.js` | drawn from the Atlas models by `node scripts/atlas-figure.mjs --plates`; add a picture or a part in `src/data/name-plates.js`, never by hand in the generated file |
| The real picture of what an answer names | `src/components/EvidenceSlot.jsx` (draws the slide and `AnswerPicture.jsx`) | a new row of the library reaches the answers by a rule in `src/lib/question-pictures.js` |
| A picture brought closer with fingers, a mouse or a trackpad | One picture over the whole screen: `src/components/BigPicture.jsx` (lazy). A row of them with words: `src/components/PictureRoom.jsx`. The picture alone in a page: `src/components/PictureStage.jsx` | Give its width and height; `thumb` stands in its place until the large file has come; `finer` answers with a sharper copy when it is near. The zoom stops at two screen units to one pixel of the sharpest file, so nothing is shown as blocks, and a small photograph is made crisp on the device (`src/lib/crisp/`) |
| The same on VCA, VetMock AI or Research | `src/lib/family/PictureSheet.jsx`, loaded with `lazy`; Back through `src/lib/family/back.js` | |
| Anything else that is brought closer | `src/hooks/useZoom.js` (its hand is `src/lib/zoom/hand.js`, the sums `src/lib/zoom/view.js`); only a wheel and a trackpad: `src/lib/zoom/wheel.js` | Never a pinch of your own, nor a scroll box with a larger picture in it: there two fingers size the whole page. `tests/e2e/zoom.spec.js` drives it with fingers (`tests/e2e/lib/fingers.js`) |
| A wall of the picture library's tiles | `src/components/TissueTile.jsx` in `.vmx-tis-wall`; those a picture is easily taken for: `kinOf(id)` in `src/lib/tissues.js` | `PictureRoom` shows them under an enlarged picture ("เทียบกับ") |
| Boxes over a picture: laid, moved, tapped open | `src/components/OcclusionStage.jsx` (under the hand), `src/components/OcclusionPicture.jsx` (standing still), the sums in `src/lib/occlusion-boxes.js` | places are shares of the picture (0 to 1), so a deck fits every screen |
| Drawing on a picture | `src/components/ImageAnnotator.jsx` with a `sheet` (`src/data/drawing-sheets.generated.js`), `src` or `mode="sketch"`; `src/lib/kept-drawings.js` | The picture stands whole on its stage; two fingers bring it closer; what is drawn on a sheet is kept until the page is left |
| What a word means | `src/lib/words.js` (`WORDS`, `findWords`, `wordOf`), shown by `src/components/WordCard.jsx`; in a question the card of `src/components/TermPopup.jsx` | Written once: a card in `src/data/glossary.js`, a chapter's word in `src/data/vetwiki-glossary-zoonoses.js`, its picture as `pictures: ['<row id>']` beside it. A link to a word is `/app/words#<id>` |
| The name of a lab picture (tissue, microbe, parasite, lesion, real organ) | `tissueOf(src)` in `src/lib/tissues.js`, rows in `src/data/tissues.js`, `src/data/microbes.js`, `src/data/lesions.js` and `src/data/specimens.js`, a new shelf in `SHELVES` | after adding a picture run `npm run regen:media` and `npm run regen:tissues`; `tissuePath(id)` opens the library at it |
| How much of a topic is answered right | `src/lib/topic-progress.js` (`topicProgress`) | The latest answer decides. Hand it the same narrowing as the count beside it, so no ring passes its own number |
| How long ago something was | `timeAgo(when)` in `src/lib/time-ago.js` | Within a week in minutes, hours or days, then the date. Its English is known (`time-ago.test.mjs`) |
| A place to go: a line icon over its name | `src/components/HomeTile.jsx` (the menu and the quick places on Home) | What the place holds is said to a screen reader and on hover, never printed under it |
| What a round of review holds, and the week to come | `src/components/ReviewPack.jsx` (`PackToday`, `DueWeek`), counts from `src/lib/review-week.js` | One card drawn for each card of the round, over 50 a bar. The same colour means "can be reviewed now" in both |
| The run and the last seven days, small | `src/components/WeekGlance.jsx` | Once on a page. The large one is `WeekColumns` |
| A course's picture, small and round | `src/components/CourseMark.jsx` | |
| Whose source it is (WOAH, JAVMA) | `src/components/SourceMark.jsx` | The names are in `src/lib/vetwiki/source-mark.js`: only names in use, never made-up initials |
| A real logo of an app or an owner | `public/brand/<name>.svg` | Read the owner's rules first, then a row in `public/brand/ATTRIBUTION.md` |
| Resting above the bottom bar | `bottom: calc(var(--vmx-bottom-nav-h, 0px) + env(safe-area-inset-bottom, 0px) + …)` | The variable is the bar's top edge, 0 where there is no bar |
| A radiograph with marks on it | `src/components/film/FilmStage.jsx` | Marks are drawn in the film's own pixels and stay sharp at every distance |
| A DICOM file opened, lit and measured | `src/components/film/FilmDesk.jsx`; reading in `src/lib/film/open-film.js` (one worker per film), sums in `src/lib/film/measure.js` and `pixels.js` | A plain canvas, never WebGL: a phone whose chip cannot smooth floating point textures shows a black film |
| Where a value lies beside its normal range | `src/components/film/FilmScale.jsx` | The range and its source stand in words below it |
| An answer in the student's own words: typed, by hand, spoken, a photo | `src/components/AnswerDesk.jsx`, the pad `HandwritingInput.jsx`, ink kept by `src/lib/ink-drafts.js` | give it a `draftKey` and a React `key` of the question, so nothing of one question reaches the next |
| A 3D specimen under the finger, its parts in colour and by name | `src/views/AtlasView.jsx`, the scene `src/components/AtlasScene.jsx`, colours and peel order in `src/data/atlas-tints.js`, the finding game in `src/lib/atlas-find.js` | The camera frames the clearing (`--at`, `--ar`, `--ab`, `--al`): a new panel sets those, never the size of the canvas |
| A picture of a part of an animal, for a question or a page | `node scripts/atlas-figure.mjs --specimen=<id> --parts=<ids> --out=<file>` | Drawn from the Atlas's own geometry; the credit it prints goes beside the picture |
| A picture to choose and frame | `src/components/PhotoSheet.jsx`, the sums in `src/lib/crop-frame.js` | |
| A picture file from the device, upright and shrunk | `src/lib/open-picture.js` (`openPicture` a canvas, `pictureToKeep` a small JPEG address) | never keep the raw file in localStorage: one phone photograph fills it |
| A part of the page that may fail to load | `src/components/OptionalFeature.jsx` with `lazyWithRetry` (`src/lib/lazy-retry.js`) | A bare `lazy()` is refused by `tests/unit/lazy-guard.test.mjs` |
| A question or a notice that needs an answer | `confirmDialog`, `alertDialog` (`src/lib/dialog.js`) | Dialogs of your own use `src/hooks/useModalFocus.js`: focus, Escape and Back, which closes the top one and leaves the page. A sheet opened with `useBackCloses` passes `ownBack` |
| A menu that hangs from a button | `src/hooks/useDropdownAnchor.js` | STABILITY.md, section 11 |
| Settings chosen for the student, with "ปรับเอง" | `src/lib/decide.js`, `src/components/DecideLines.jsx` | [DECIDE-FOR-STUDENT.md](../DECIDE-FOR-STUDENT.md) |
| The ไทย / EN switch | `src/components/LangSwitch.jsx` | See "Two languages" in [design.md](design.md) |
| A picture to share or save | `src/lib/share-card/kit.js`, `src/components/ShareCardPanel.jsx` | [design.md](design.md), "Share cards and canvas" |
| A bar, header or menu shared by the four sites | `src/lib/family/` | VCA imports it as `@vetmock/…`, declared in `VETMOCK_SHARED` |

## Behind the screen

| You need | Use | Good to know |
|---|---|---|
| To read JSON from localStorage | `readStoredJson` (`src/lib/stored-json.js`) | `tests/unit/stored-json-readers.test.mjs` lists the few exceptions |
| What the student opened to be there after Back | `src/hooks/useEntryState.js` | Every fold and "show more". Also what the page opened by itself |
| Back to land on the same place | `src/lib/entry-place.js` | App does it; a view only keeps its height the same |
| The student's own name and picture, before the server answers | `src/hooks/useOwnFace.js` (`src/lib/own-face.js`) | One record, only of the account signed in, gone at sign-out |
| "Today", or any day | `src/lib/study-day.js` | Bangkok's day, never the device's |
| Practice by day, sessions, the week | `src/lib/study-record.js` | |
| The numbers behind a chart: a week, a course over some days, the weak topics | `src/lib/progress-charts.js` | |
| How much of a course is done | `src/lib/subject-progress.js` | The same pool "เริ่มฝึก" serves |
| Which questions are still wrong | `src/lib/wrong-pool.js` | |
| The questions of a set, or their number | `buildExamPool` (`src/lib/exam-pool.js`) | A number beside a button comes from the pool the button opens |
| An error in Thai | `src/lib/errors.js` | Never the parser's or the server's own words |
| A feature that is not ready for everyone | `src/lib/flags.js` | Never guards data or a permission |
| A month with something on its days | `src/components/MonthCalendar.jsx`, days from `src/lib/schedule-month.js` | Only a day that holds something is a button; the page draws what a day opens |
| A list of a note or an article | `src/components/NoteList.jsx` | Reads the shape its lines have (`src/lib/note-shape.js`): names in a column, shares as bars, else a list |
| Where a source disagrees with the lecture | `src/components/ConflictNote.jsx` | Both sides, never one answer; what to say in the exam under them |
| How a finished set went | `src/components/SetSeen.jsx` (`SetMap`, `TopicScores`) | A cell per question, a bar per topic; styles stay in `src/styles.css` (the results page has no sheet of its own) |
| The questions a set was lost on, with what was answered and what is right | `src/components/MissedAnswers.jsx`, its words from `src/lib/missed.js` | On a screen of 760 px and more; a phone has the answers one tap away. A tap opens that answer |
| A tool above a long text, or a choice opened from one | `ReadTool`, `ReadPicker` in `src/components/ReadingEffects.jsx` | Icon over word, 44 px, one row; the notes and VetWiki share it |
| A screen of the app as a picture | `src/components/AppScreen.jsx` | The theme on the page, and only that one is asked for |
| A page's address | `src/lib/view-route.js` | A new page also takes a row in `scripts/lib/screens.mjs` |
| A new environment variable | `scripts/lib/env-list.mjs` | It writes `docs/ENV.md` and `.env.example` |
