// Which browser specs a change to a file calls for (scripts/check.mjs reads it). One row a part of the site, in the
// words of the people who work on it. A spec is named without `.spec.js`; `atlas*` stands for every spec that begins so.
//
// A row is a lesson: a spec is here because a change to those files once broke it, or because it reads what they draw.
// When a red run on CI names a spec this table did not, add it. tests/unit/check-areas.test.mjs holds every name and
// path to a file that exists.
//
//   files    what belongs to the part (globs as in AGENTS.md's table)
//   specs    run on `engines`, by default Chromium at phone size; CI runs all four engines
//   engines  more than that, where a part is known to differ between browsers (perf-budget and signed-in-screens
//            always run on both sizes of Chromium: BOTH below)
//   sites    the sister sites that show it too
const PHONE = 'chromium-mobile'; const SAFARI = 'webkit-mobile'; const FIREFOX = 'firefox-desktop'; const DESKTOP = 'chromium-desktop';
export const ENGINES = [PHONE, SAFARI, FIREFOX, DESKTOP];
/** Specs whose desktop half has caught what the phone's did not. */
export const BOTH = new Set(['perf-budget', 'signed-in-screens']);

export const AREAS = [
  { name: 'home', files: ['src/views/HomeView.jsx', 'src/components/{NextActionCard,FeatureMenu,HomeQuickGrid,HomeTile,WeekGlance,ExamCountdown,DailyGoalCard,StreakHeatmap,StreakMoment,PanicCard,UpdateNote}.jsx', 'src/lib/{daily-plan,home-plan-wait,exam-countdown}.js', 'src/styles-heatmap.css', 'src/styles-update-note.css', 'src/styles-panic.css'],
    specs: ['home-glance', 'counts-first', 'counts-agree', 'learning-plan', 'action-rows', 'study-loop-navigation', 'schedule-study-loop', 'phase-wrapped-home', 'phase-advance', 'panic-config', 'update-note', 'long-lists', 'less-text', 'quiet-screens', 'first-load-lazy', 'signed-in-screens', 'perf-budget'] },
  { name: 'shell', files: ['src/App.jsx', 'src/main.jsx', 'src/app/**', 'vite.config.js', 'src/components/{AppScreen,TopLoadingBar,OptionalFeature,ErrorBoundary,Footer,BottomNav,Sidebar,BackBar}.jsx', 'src/lib/{nav,view-route,app-flow}.js'],
    specs: ['smoke', 'perf-budget', 'first-load-lazy', 'deep-links', 'back-place', 'screen-basics', 'mobile-compat', 'system-polish', 'exam-start-lifecycle', 'counts-first', 'optional-feature-failure', 'signed-in-screens'] },
  { name: 'header and theme', files: ['src/components/{HeaderBar,UserMenu,ThemePanel,ThemePicker,LangSwitch,Wordmark,ToolsMenu,XpChip}.jsx', 'src/lib/{design-preference,theme-pref}.js', 'src/styles-glass-shell.css'],
    specs: ['header-bar', 'header-no-overlap', 'theme-panel-focus', 'design-preference', 'first-load-lazy', 'ui-sound', 'landing-render-ready', 'motion-integration', 'panels-in-view', 'profile-nav', 'tools-in-the-bar', 'page-keeps-its-look'] },
  { name: 'dialogs, Back and the place on a page', files: ['src/lib/{case-entry,entry-place,dialog,header-back}.js', 'src/hooks/{useModalFocus,useBackCloses,useBackInBar,useEntryState,useSheetDrag}.js', 'src/components/{OverPage,DialogHost,ConfirmDialog,OverlayPending}.jsx', 'src/lib/family/{back,launcher}.js'],
    engines: [PHONE, SAFARI, FIREFOX], sites: ['vca', 'ai'], specs: ['back-closes', 'back-place', 'pages-come-back', 'over-page', 'exam-question-navigation', 'update-and-intent', 'share-cards', 'landing-navigation', 'case-sheet-paper-end', 'pinboard-summary-return', 'pinboard-recovery', 'scope-sheet', 'palette-*', 'smoke', 'admin-recovery'] },
  { name: 'lost files', files: ['src/lib/{chunk-error,lazy-retry}.js', 'src/lib/family/{lost-file,boot-guard}.js', 'src/lib/family/boot-guard-plugin.mjs'],
    engines: [PHONE, SAFARI, FIREFOX], sites: ['vca', 'research'], specs: ['lost-pieces', 'lost-first-file', 'optional-feature-failure', 'offline-first-visit', 'pages-come-back'] },
  { name: 'set-up of a set', files: ['src/views/{ConfigView,YearSelectView,PhaseSelectView,SubjectSelectView}.jsx', 'src/components/{LadderStrip,ScopeSheet,DecideLines}.jsx', 'src/lib/{practice-ladder,decide,decide-signals,exam-pool,set-time,scope-choice}.js', 'src/styles-scope.css', 'src/styles-phase.css'],
    specs: ['counts-first', 'counts-agree', 'decide-for-student', 'exam-scope', 'past-only', 'panic-config', 'exam-start-lifecycle', 'exam-run-period', 'phase-advance', 'scope-sheet', 'connected-study', 'smoke'] },
  { name: 'exam', files: ['src/views/{ExamView,ReviewView,ResultsView}.jsx', 'src/hooks/useExamSession.js', 'src/hooks/utils.js', 'src/components/{Question,ExamMap,QuestionPaper,ExamClock,MatchDragDrop,TfcControls,HandwritingInput,FlagChip,SmartGrader,AiGradePanel,AnswerReveal,AnswerDesk,ClozeCard,ScoreBurst,MissedAnswers}.jsx', 'src/lib/{option-shuffle,exam-clock,exam-recovery,parked-resume,exit-set,fill-stem,match-stem,question-language,explain-fold,rich-blocks,missed}.js', 'src/lib/richtext.jsx', 'src/styles-{review,exam-map,missed}.css'],
    engines: [PHONE, SAFARI], specs: ['connected-study', 'exam-clock', 'exam-header-balance', 'exam-question-navigation', 'exam-start-lifecycle', 'instant-feedback', 'true-false-verdict', 'matching-answer-key', 'written-answers', 'answer-desk', 'question-tables', 'question-language', 'question-powers', 'explanation-page', 'signs', 'results-peak-end', 'review-pagination', 'flag-chip-own-question', 'stem-typesetting', 'media-box', 'smoke'] },
  { name: 'pictures and zoom', files: ['src/lib/zoom/**', 'src/lib/crisp/**', 'src/hooks/useZoom.js', 'src/components/{ZoomableImage,BigPicture,PictureRoom,PictureStage,PhotoSheet,OwnPhoto,OrganPlate,SlideFigures,AnswerPicture,AnswerEvidence,EvidenceSlot,PagePicture,OcclusionStage}.jsx', 'src/lib/{question-pictures,evidence-pdf,open-picture,shape-fit}.js', 'src/styles-{pictures,photo,page-picture,evidence}.css', 'src/lib/family/{PictureSheet.jsx,picture-sheet.css}'],
    engines: [PHONE, SAFARI], sites: ['vca', 'ai'], specs: ['zoom', 'media-box', 'answer-picture', 'answer-evidence', 'tissues', 'wrap-up-slide', 'film-*', 'image-occlusion*', 'drawing-*', 'sr-card-content', 'connected-study', 'back-closes', 'profile-picture', 'private-notes-reader'] },
  { name: 'picture library', files: ['src/views/TissuesView.jsx', 'src/components/{TissueDrill,NamePartDrill,DrillShell,OSCEDrill}.jsx', 'src/lib/{tissues,name-part}.js', 'src/data/{tissues,microbes,lesions,specimens}*.js', 'src/styles-drills.css'],
    specs: ['tissues', 'answer-picture', 'atlas-visible-dog', 'zoom', 'update-note', 'ui-language'] },
  { name: 'word list', files: ['src/views/WordsView.jsx', 'src/components/{WordCard,LetterSkyline,TermPopup,TermLinkedRichText}.jsx', 'src/lib/words.js', 'src/data/{glossary,glossary-related.generated,vetwiki-glossary-zoonoses}.js', 'src/styles-words.css'],
    engines: [PHONE, SAFARI], specs: ['words', 'term-*', 'update-note', 'ui-language'] },
  { name: 'review by rounds', files: ['src/views/SRSessionView.jsx', 'src/hooks/{sm2,sr-filter}.js', 'src/lib/{fsrs,sr-scheduler,own-card,cloze}.js', 'src/components/{ClozeEditor,TypedReview}.jsx', 'src/lib/bank-outline.js', 'scripts/regen-bank-outline.mjs', 'src/lib/q-count-tables.js'],
    specs: ['sr-card-content', 'counts-first', 'counts-agree', 'decide-for-student', 'progress-drills', 'schedule-study-loop', 'signed-in-screens'] },
  { name: 'progress', files: ['src/views/DashboardView.jsx', 'src/components/WeakSpots.jsx', 'src/components/charts/**', 'src/lib/{progress-charts,study-progress,subject-progress,topic-progress}.js', 'src/styles-progress.css', 'src/styles-charts.css'],
    specs: ['progress-drills', 'counts-first', 'zoomed-text', 'big-text', 'scope-sheet', 'paper', 'less-text', 'dashboard-import-lifecycle', 'learning-identity'] },
  { name: 'topic page', files: ['src/views/TopicSelectView.jsx', 'src/components/{TopicClips,PredictSet,LecturerSets,RelatedDocs,SubjectCover,CourseMark}.jsx', 'src/lib/{set-topics,subject-words}.js', 'src/styles-topic.css', 'src/styles-predict.css'],
    specs: ['less-text', 'quiet-screens', 'topic-scope', 'reading-progress-agrees', 'past-only', 'score-table', 'lecturer-row', 'subject-covers', 'course-docs', 'question-paper'] },
  { name: 'reading list and notes', files: ['src/views/{NotesView,ReadingChecklistView}.jsx', 'src/components/{NoteList,HighlightToCard,ReadingEffects,TapeLayer}.jsx', 'src/lib/{note-shape,tape,reading-layout}.js', 'src/styles-{notes,note-list,reading}.css'],
    engines: [PHONE, SAFARI], specs: ['notes-*', 'reading-checklist-scope', 'reading-progress-agrees', 'read-aloud*', 'paper', 'zoom'] },
  { name: 'VetWiki', files: ['src/views/KnowledgeView.jsx', 'src/components/{WikiShelves,WikiMap,WikiGlossary,WikiEvidence,WikiRelatedDocs,WikiTopicCard,ConflictNote,SourceMark,TermPopup,TermLinkedRichText}.jsx', 'src/lib/vetwiki/**', 'src/styles-wiki*.css', 'src/styles-{conflict,source-mark}.css', 'src/data/glossary*.js'],
    specs: ['wiki-*', 'notes-wiki-phone', 'term-card', 'first-tip', 'long-lists', 'less-text', 'quiet-screens', 'update-note', 'back-place', 'pages-come-back', 'first-load-lazy', 'feature-categories', 'lost-pieces', 'mochi-presence', 'perf-budget', 'profile-nav', 'study-loop-navigation', 'paper'] },
  { name: 'library and documents', files: ['src/views/LibraryView.jsx', 'src/components/{DocSaveButton,ExternalDocsSection,PaperSource}.jsx', 'src/lib/library*.js', 'src/lib/{course-docs,external-doc-client,doc-download,load-pdfjs,pdf-range-source,page-layers}.js', 'src/lib/reader/**', 'src/views/PdfAnnotateView.jsx', 'src/components/{PdfPage,PdfThumbnailSidebar,LassoLayer}.jsx', 'src/lib/ink/**', 'src/styles-{library,pdf-ink,external-doc}.css'],
    engines: [PHONE, SAFARI], specs: ['library*', 'shelf-first', 'course-docs', 'page-layers', 'pdf-*', 'update-and-intent', 'external-doc-recovery', 'private-notes-reader', 'signed-in-screens'] },
  { name: 'search box', files: ['src/components/{CommandPalette,PaletteShell,PaletteFrame}.jsx', 'src/lib/{search-key,omni-ask,omni-intents,omni-sources,thai-search,palette-handoff}.js', 'src/styles-palette.css'],
    engines: [PHONE, SAFARI], specs: ['palette-*', 'subject-search', 'vca-entry', 'back-closes', 'instructor-profile'] },
  { name: 'atlas', files: ['src/views/AtlasView.jsx', 'src/atlas-main.jsx', 'src/components/Atlas*.jsx', 'src/lib/atlas*.js', 'src/data/atlas-*.js', 'src/styles-atlas*.css', 'atlas.html'],
    engines: [PHONE, SAFARI, DESKTOP], specs: ['atlas*', 'first-load-lazy'] },
  { name: 'film room', files: ['src/components/film/**', 'src/components/{lab,case}/**', 'src/lib/{film,dicom}/**', 'src/views/LabView.jsx', 'src/data/film-cases.js', 'src/styles-{film,film-desk,case}.css'],
    specs: ['film-*', 'contrast-reading', 'case-*', 'imaging-production-headers', 'zoom'] },
  { name: 'drawing and covered pictures', files: ['src/components/{ImageAnnotator,TemplateLibrary,ImageOcclusionEditor,ImageOcclusionCard,OcclusionPicture,OcclusionPlay}.jsx', 'src/views/ImageOcclusionView.jsx', 'src/lib/{image-occlusion,occlusion-boxes,crop-frame}.js', 'src/styles-{annotator,occlusion}.css', 'public/templates/**'],
    engines: [PHONE, SAFARI], specs: ['drawing-*', 'image-occlusion*', 'studio-lasso-notebook', 'design-preference'] },
  { name: 'lecturers', files: ['src/views/FacultyView.jsx', 'src/components/{InstructorModal,InstructorPortrait,InstructorProfile,LecturerNames}.jsx', 'src/lib/{academic-rank,lecturer-name,lecturer-people,instructor-lookup}.js', 'src/styles-{faculty,instructor,portrait}.css'],
    specs: ['faculty-phone', 'instructor-profile', 'instructor-portraits', 'lecturer-row', 'ui-language'] },
  { name: 'clips', files: ['src/views/VideoView.jsx', 'src/components/{ClipStudy,SummaryModal,VideoNotePanel}.jsx', 'src/lib/video-*.js', 'src/styles-{clip,summary}.css'],
    specs: ['video-*', 'summary-pdf-export', 'pinboard-summary-return', 'long-lists'] },
  { name: 'recap', files: ['src/views/WrapUpView.jsx', 'src/components/{WrapBoard,WrapDeck,WrapParts,WrapSlide,ReviewPack}.jsx', 'src/lib/wrap-*.js', 'src/styles-{wrap,wrapped}.css', 'src/views/PhaseWrappedView.jsx'],
    specs: ['wrap-up-*', 'phase-wrapped-home', 'even-rows'] },
  { name: 'schedule', files: ['src/views/{ScheduleView,ScoresView}.jsx', 'src/components/{MonthCalendar,WeekTimetable,TimetableSheet,AcademicCalendar,CalendarFollow}.jsx', 'src/lib/{schedule-month,exam-calendar,exam-timetable,study-reminder}.js', 'src/data/schedule.js', 'src/styles-schedule.css'],
    specs: ['schedule-*', 'exam-timetable', 'study-reminder', 'connect-apps', 'home-glance'] },
  { name: 'groups and rankings', files: ['src/views/{GroupsView,GroupDetailView,LeaderboardView,RaceView,BenchView}.jsx', 'src/components/{Board,MemberCards,MemberFace,NightRankCard,StudyBuddiesPanel,ScreeningBench}.jsx', 'src/styles-{board,buddy,bench}.css'],
    specs: ['signed-in-screens', 'custom-studio-group', 'bench-table-fits', 'long-lists', 'database-failure', 'page-keeps-its-look'] },
  { name: 'profile and cards', files: ['src/views/{ProfileView,AccountSettingsView,IgCardStudioView}.jsx', 'src/components/{ProfilePicture,StudentCard,ShareCardPanel,ShareCardSheet,ShareSetSheet,IdentityEditor,Face,FaceLarge}.jsx', 'src/lib/share-card/**', 'src/lib/{card-style,own-face,profile-picture,photo-send}.js', 'src/styles-{profile,card}.css'],
    specs: ['profile-hub', 'profile-nav', 'profile-picture', 'student-profile', 'share-cards', 'custom-studio'] },
  { name: 'own questions', files: ['src/views/{QuestionManagerView,StudioView}.jsx', 'src/styles-studio.css', 'src/components/{OwnQuestionList,SharedSetCard}.jsx', 'src/lib/{own-question,question-quality}.js', 'src/styles-own-questions.css'],
    specs: ['own-questions', 'question-manager-data', 'custom-studio', 'custom-studio-group', 'flag-chip-own-question'] },
  { name: 'game, focus and Mochi', files: ['src/views/{OfflineGameView,PomodoroView,MochiView}.jsx', 'src/components/{OfflineGame,PomodoroTimer,PomodoroChick,FocusBackdrop,MascotStill,MascotSquad3DViewer,Mochi*}.jsx', 'src/lib/{pomodoro,pomodoro-run,mochi-live,mochi-presence,mochi-reactions}.js', 'src/lib/squad/**', 'src/styles-mochi.css'],
    specs: ['mochi-*', 'motion-integration', 'long-lists', 'mobile-compat', 'screen-basics', 'rest-pages', 'perf-budget'] },
  { name: 'landing', files: ['src/views/LandingView.jsx', 'src/views/landing/**', 'src/components/christmas/**', 'src/styles-landing.css', 'src/lib/{seasonal-theme,winter-night}.js'],
    engines: [PHONE, SAFARI, DESKTOP], specs: ['landing-*', 'christmas-greeting', 'family-links', 'smoke'] },
  { name: 'privacy, about, connected apps', files: ['src/views/{PrivacyView,AboutView,FeedbackView,ContributeView,ConnectAppsView}.jsx', 'src/styles-{privacy,about,contribute,connect,pages}.css'],
    specs: ['privacy-page', 'connect-apps', 'less-text', 'rest-pages', 'ui-language'] },
  { name: 'read aloud and voice', files: ['src/lib/{tts*,read-aloud*,voice-choices,audio-unlock}.js', 'src/components/{ReadAloudBar,ReadAloudListen,VoiceSettings,VoiceInputButton}.jsx', 'src/styles-{listen,voice}.css'],
    specs: ['read-aloud*', 'voice-settings', 'ui-sound'] },
  { name: 'calculator', files: ['src/components/VetCalculator.jsx', 'src/components/vetcalc/**', 'src/lib/vet-calc.js', 'src/styles-vetcalc.css'], specs: ['vet-calculator', 'back-closes'] },
  { name: 'pinboard', files: ['src/views/PinboardView.jsx', 'src/lib/pinboard.js', 'src/components/PinButton.jsx'], specs: ['pinboard-*', 'study-loop-navigation'] },
  { name: 'words and languages', files: ['src/data/ui-en.js', 'src/lib/{ui-lang,ui-translate,content-lang,thai-keep,thai-text}.js'], specs: ['ui-language', 'question-language', 'phone-lines'] },
  { name: 'the look of every page', files: ['src/styles.css', 'src/styles-glass.css', 'src/styles-glass-light.css', 'src/styles-motion-*.css', 'src/lib/motion-kit/**'],
    engines: [PHONE, SAFARI], specs: ['screen-basics', 'mobile-compat', 'zoomed-text', 'big-text', 'phone-lines', 'even-rows', 'layout', 'less-text', 'quiet-labels', 'motion-kit', 'restyle-scope', 'page-keeps-its-look', 'panels-in-view'] },
  { name: 'paper', files: ['src/styles-print.css', 'src/lib/family/paper.js', 'src/lib/print-document.js'], sites: ['ai', 'research'], specs: ['paper', 'summary-pdf-export', 'question-paper'] },
  { name: 'offline and updates', files: ['src/lib/{app-lifecycle,update-safety,origin-move,persist-storage}.js', 'public/sw.js'], engines: [PHONE, SAFARI], specs: ['connectivity-status', 'offline-first-visit', 'service-worker-*', 'update-and-intent', 'data-recovery'] },
  { name: 'sign-in and the wall', files: ['src/views/{AuthView,ChulaGateView}.jsx', 'src/hooks/{useAuth,useChulaWall}.js', 'src/lib/{chula,gate-public-views,sign-in-problem,auth-storage,supabase}.js', 'src/styles-gate.css'],
    engines: [PHONE, SAFARI], specs: ['chula-wall', 'signed-in-screens', 'landing-navigation'] },
  { name: 'upkeep', files: ['src/views/{AdminView,ReviewQueueView}.jsx', 'src/styles-admin.css', 'src/components/Admin*.jsx', 'src/lib/admin-api.js'], specs: ['admin-recovery', 'database-failure', 'signed-in-screens'] },
  { name: 'way to VCA', files: ['src/components/VcaEntry.jsx', 'src/styles-vca-entry.css', 'src/lib/vca-library.js'], specs: ['vca-entry', 'home-glance'] },
  { name: 'articles', files: ['public/blog/**'], specs: ['blog', 'paper'] },
  { name: 'release note', files: ['src/data/changelog/**'], specs: ['update-note'] },
  // The sister sites, each with its own suites.
  { name: 'VCA', files: ['vca/**', 'src/lib/{question-metadata,option-shuffle,reason-lines,content-lang,thai-keep,stored-json,share-link,clipboard,custom-question-ids}.js', 'src/lib/richtext.jsx', 'src/lib/zoom/**', 'src/lib/crisp/**', 'src/hooks/useZoom.js'], sites: ['vca'], specs: [] },
  { name: 'VetMock AI', files: ['ai/**'], sites: ['ai'], specs: [] },
  { name: 'Research', files: ['research/**'], sites: ['research'], specs: [] },
  { name: 'shared by the sites', files: ['src/lib/family/family.js', 'src/lib/family/FamilyMenu.jsx', 'src/lib/family/return-path.js', 'src/lib/family/{hand-file,apkg,zip-write,sqlite-write,line-share}.js'], sites: ['vca', 'ai', 'research'], specs: ['family-links'] },
];

/** What every screen of the main app must still do. Run when a change is used by so many parts that naming them says nothing. */
export const EVERYWHERE = ['smoke', 'screen-basics', 'mobile-compat', 'signed-in-screens', 'back-closes', 'ui-language', 'perf-budget'];

/** `a/{b,c}.js` as `a/b.js` and `a/c.js`. */
export function expandBraces(glob) {
  const m = /^(.*?)\{([^{}]+)\}(.*)$/.exec(glob);
  return m ? m[2].split(',').flatMap((part) => expandBraces(`${m[1]}${part}${m[3]}`)) : [glob];
}

/** The spec files a name stands for: `palette-*` is every one that begins so. */
export function specsNamed(name, all) {
  const files = all.map((f) => f.replace(/\.spec\.js$/, ''));
  return (name.endsWith('*') ? files.filter((f) => f.startsWith(name.slice(0, -1))) : files.filter((f) => f === name)).map((f) => `${f}.spec.js`);
}

/** The specs that need the build with a database address in it: the list in smoke-e2e.yml, so there is one list. */
export function connectedSpecs(workflow) {
  const step = workflow.slice(workflow.indexOf('name: Run the connected specs'));
  return [...step.slice(0, step.indexOf('\n      - name:', 10)).matchAll(/tests\/e2e\/([\w-]+\.spec\.js)/g)].map((m) => m[1]);
}

/** Who imports whom: a file's path to the files that name it in an import. `read(path)` gives a file's text. */
export function importersOf(paths, read) {
  const known = new Set(paths);
  const by = new Map();
  for (const from of paths) {
    for (const m of read(from).matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.{1,2}\/[^'"?]+)/g)) {
      const to = new URL(m[1], `file:///${from}`).pathname.slice(1);
      const hit = [to, `${to}.js`, `${to}.jsx`].find((p) => known.has(p));
      if (hit) by.set(hit, (by.get(hit) || new Set()).add(from));
    }
  }
  return by;
}

/**
 * The areas a change touches. A file that a row names belongs to that row; any other belongs to the rows of the
 * nearest files that import it, up to three steps away. A file so many parts use that more than `tooMany` rows would
 * come of it stands for the whole site instead.
 */
export function areasFor(paths, { match, importers = new Map(), areas = AREAS, tooMany = 6 }) {
  const rowsOf = (path) => areas.filter((row) => row.files.flatMap(expandBraces).some((glob) => match(glob, path)));
  const found = new Map(); const everywhere = [];
  for (const path of paths) {
    let rows = rowsOf(path); let layer = [path]; const seen = new Set(layer);
    for (let step = 0; !rows.length && step < 3 && layer.length; step += 1) {
      layer = [...new Set(layer.flatMap((p) => [...(importers.get(p) || [])]))].filter((p) => !seen.has(p));
      for (const p of layer) seen.add(p);
      rows = [...new Set(layer.flatMap(rowsOf))];
    }
    if (rows.length > tooMany) { everywhere.push(path); continue; }
    for (const row of rows) found.set(row, [...(found.get(row) || []), path]);
  }
  return { areas: [...found].map(([row, why]) => ({ ...row, why })), everywhere };
}
