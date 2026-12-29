import { fileURLToPath } from 'node:url'
import { defineConfig, transformWithEsbuild } from 'vite'
import react from '@vitejs/plugin-react'
import { atlasLocalPlugin } from './scripts/atlas-local-plugin.mjs'
import { stripUnreadFieldsPlugin } from './scripts/strip-unread-fields.mjs'
import { FIRST_LOAD_CHUNKS, chunkName } from './scripts/lib/first-load-chunks.mjs'
import { bootGuard } from './src/lib/family/boot-guard-plugin.mjs'
import { hoverGate } from './src/lib/family/hover-gate-plugin.mjs'
import { forgetLostCss } from './scripts/lost-css-plugin.mjs'
import { englishFirst } from './scripts/english-first-plugin.mjs'
import { pdfWorkerPlugin } from './scripts/pdf-worker-plugin.mjs'
import { bankOutlinePlugin } from './scripts/bank-outline-plugin.mjs'

const atlasEntry = (server) => {
  server.middlewares.use((request, _response, next) => {
    if (/^\/app\/atlas\/?(?:\?|$)/.test(request.url || '')) request.url = `/atlas.html${(request.url || '').includes('?') ? (request.url || '').slice(request.url.indexOf('?')) : ''}`;
    next();
  });
};

export default defineConfig({
  // stripUnreadFieldsPlugin: question and wrap-up fields only the repository's scripts read stay
  // in src/ and out of what the browser downloads (scripts/strip-unread-fields.mjs).
  plugins: [bankOutlinePlugin(), stripUnreadFieldsPlugin(), react(), forgetLostCss(), englishFirst(), pdfWorkerPlugin(), bootGuard({ transform: transformWithEsbuild, inline: true }), atlasLocalPlugin(),{ name: 'atlas-entry', configureServer: atlasEntry, configurePreviewServer: atlasEntry },
    // The commit a Vercel build serves, so a live check reads it from the page instead of from a
    // version string that a release without a changelog entry never changes (5.180.0). Not in
    // atlas.html: its bytes are Atlas's offline revision, and a new revision on every deploy would
    // make each offline Atlas re-fetch and re-hash its whole shell.
    { name: 'build-sha', transformIndexHtml: (html, { path }) => (process.env.VERCEL_GIT_COMMIT_SHA && path === '/index.html' ? [{ tag: 'meta', attrs: { name: 'vmx-build', content: process.env.VERCEL_GIT_COMMIT_SHA }, injectTo: 'head' }] : []) }],
  // '@' resolves to src/. Nothing imports through it today; jsconfig.json
  // mirrors it for editors.
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // The DICOM reader (src/lib/film/film-worker.js) takes one file out of
  // Cornerstone's image loader: keep the package out of Vite's pre-bundle.
  optimizeDeps: {
    exclude: ['@cornerstonejs/dicom-image-loader'],
    // Its codecs' WASM glue files are UMD/CommonJS. Prebundle those deep
    // imports explicitly so `npm run dev` gets the same default-export interop
    // Rollup provides in production builds.
    include: [
      'dicom-parser',
      '@cornerstonejs/codec-libjpeg-turbo-8bit/decodewasmjs',
      '@cornerstonejs/codec-openjpeg/decodewasmjs',
      '@cornerstonejs/codec-charls/decodewasmjs',
      '@cornerstonejs/codec-openjph/wasmjs',
    ],
  },
  worker: { format: 'es', plugins: () => [pdfWorkerPlugin()] },
  css: { postcss: { plugins: [hoverGate()] } },
  build: {
    manifest: true,
    // Palm compat audit 2026-05-24: was 'esnext' which emits whatever
    // the latest spec supports — could include features iOS 14-15
    // doesn't parse (top-level await, logical assignment, etc.).
    // 'es2020' is the safest baseline that covers:
    //   • iOS Safari 14+ (~98% of iOS market)
    //   • Android Chrome 87+ (~99% of Android market)
    //   • Desktop Chrome/Edge/Firefox/Safari last 4 years
    // Keeps optional chaining / nullish coalescing native (no transpile
    // weight) but transpiles anything newer down to ES2020 syntax.
    target: 'es2020',
    // Keep visibility for any new multi-megabyte chunk. VetWiki's canonical
    // article renderer is intentionally lazy and tracked separately.
    chunkSizeWarningLimit: 2300,
    // ── Phase 1 perf rework (2026-05-17) ─────────────────────────
    // Vite's default behaviour is to emit <link rel="modulepreload">
    // for EVERY chunk in the entry's transitive load graph, including
    // chunks only reachable through React.lazy() dynamic imports.
    // That bloated first-paint preload to 3.88 MB even though the home
    // screen only needs ~500 KB of code.
    //
    // resolveDependencies trims the preload list per-entry. Filter out
    // chunks that load on demand later in the session (Q banks fetch when
    // the user actually starts a quiz —
    // currently they're statically imported via data/questions.js
    // barrel but Phase 2+3 will lazy them; preload-trim is harmless
    // in the interim because the static imports still work — just
    // without the eager-prefetch hint).
    //
    // Excluded chunks still ship + chunk-split as before; the browser
    // just fetches them when actually imported, not as a speculative
    // pre-warm. For statically-imported chunks (Q banks) it's neutral.
    modulePreload: {
      polyfill: true,
      resolveDependencies(_filename, deps, { hostId, hostType } = {}) {
        // The case pane's lazy parts (its hand, tools and sheet): every other chunk they import is loaded
        // with the pane already, and naming each one in the exam's own chunk cost it about 300 B gzip.
        if (/(^|\/)CasePane-[^/]*\.js$/.test(hostId || '')) return deps.filter((dep) => /\/(case-|Case)/.test(dep));
        // A lazy import that needs the app's entry chunk runs only in the main app, after index.html has
        // loaded the entry and its first load (atlas.html never reaches the entry; perf-budget.mjs checks
        // both), so naming those files again cost each such chunk about 100 B gzip.
        if (hostType === 'js' && deps.some((dep) => chunkName(dep) === 'main')) {
          deps = deps.filter((dep) => !FIRST_LOAD_CHUNKS.includes(chunkName(dep)));
        }
        const SKIP_PRELOAD_PATTERNS = [
          /vendor-atlas/,              // Anatomy viewer only
          /AtlasLabels/,               // Atlas label layer · fetched with the atlas page, never preloaded
          /data-q-/,                   // Q banks · 16 chunks · ~2 MB (Phase 2+3 will lazy them)
          /data-video-summaries/,      // VideoView only · 2 MB
          /data-notes-/,               // NotesView only · per-subject
          /data-instructors/,          // FacultyView and an opened profile · ~300 KB gzip
          /vendor-validation/,         // JSON import only · Dashboard/Q manager
        ];
        return deps.filter((dep) => !SKIP_PRELOAD_PATTERNS.some((re) => re.test(dep)));
      },
    },
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        atlas: fileURLToPath(new URL('./atlas.html', import.meta.url)),
      },
      output: {
        manualChunks(id) {
          // Vite's preload helper is imported by every chunk that lazy-loads.
          // Unclaimed, Rollup filed it inside data-video-summaries-barrel, so
          // each first load fetched the 40 KB summaries index (14 KB gzip)
          // for one small function. vendor-react loads on first paint anyway.
          if (id.includes('vite/preload-helper')) return 'vendor-react'
          // Dependency-free text helpers share one chunk: public-display (the header's
          // user menu, so the chunk comes with the app's first load), thai-text (Home),
          // search-key (Home's library and seven more screens) and fill-stem (the exam
          // and review views Home prefetches). Left to Rollup, the last three each took
          // a request on Home's first visit (perf-budget.spec.js). search-key and
          // fill-stem then sat in vendor-react, which put them on the Atlas's first
          // load too, though it uses neither (perf-budget.mjs, atlas).
          // The English of the interface in two files (scripts/english-first-plugin.mjs).
          if (/src\/data\/ui-en\.js\?(first|rest)/.test(id)) return id.endsWith('first') ? 'ui-en-first' : 'ui-en-rest'
          if (/src\/lib\/(public-display|thai-text|search-key|fill-stem)\.js/.test(id)) return 'text-helpers'
          // Every page that keeps what was open on it uses this one, 390 B; alone it was one more request on Home.
          if (id.includes('src/hooks/useEntryState.js')) return 'text-helpers'
          // Six more helpers that import nothing were a request each on Home's first visit, 0.2 to 0.5 KB apiece.
          // Only a file with no import of any kind, and none the Atlas uses, belongs here: the chunk belongs to the first load.
          if (/src\/lib\/(clipboard|content-lang|haptics|idb-touch|inapp|persist-storage|safe-url)\.js/.test(id)) return 'text-helpers'
          // Small ones that several views ask for but the first load does not, 0.4 to 0.7 KB each: one request for all,
          // and one name in the list of files the first load carries. The same rule: no static import, but of a file in the first load.
          // The rungs of the practice ladder are here too: the first load needs only the gentle order (lib/gentle-order.js).
          // What every share card is drawn and handed over with, one request. The card colours are the first load's own
          // (the look panel shows them), so they are named too, else this whole piece would come with it.
          if (/src\/lib\/share-card\/(kit|fonts|share)\.js/.test(id)) return 'share-kit'
          if (id.includes('src/lib/canvas-wrap.js')) return 'canvas-wrap'
          if (id.includes('src/lib/share-card/palettes.js')) return 'text-helpers'
          if (/src\/(lib\/(api-auth|empty-state-copy|install-guide|line-liff|practice-ladder|caution|review-jump|first-tip|family\/hand-file)\.js|components\/DecideLines\.jsx)/.test(id)) return 'view-helpers'
          // The student's own cards, two kinds of them: Home counts both and the review draws both. What they store with is
          // named too, else it would come along and every page that keeps something on the device would fetch the cards.
          if (/src\/lib\/(user-flashcards|image-occlusion|cloze)\.js/.test(id)) return 'own-cards'
          if (id.includes('src/lib/local-extras.js')) return 'local-extras'
          // How many questions a course has, and the sums over it: never asked for apart.
          if (/src\/(data\/q-counts|lib\/q-count-tables)\.js/.test(id)) return 'q-counts'
          // A course's picture: the list, the small copies and the plate that draws them are asked for together. The ring
          // stands with them: Home and the progress page draw both, and alone it was one more request on Home.
          if (/src\/(components\/(SubjectCover|charts\/RingMeter)\.jsx|lib\/subject-cover-src\.js|data\/subject-covers\.js)/.test(id)) return 'subject-cover'
          if (id.includes('node_modules')) {
            if (/[\\/]node_modules[\\/]three[\\/]/.test(id)) return 'vendor-atlas'
            // Runtime schemas are only needed when importing JSON in two lazy
            // views. Keep them out of the shared first-load vendor chunk.
            if (/[\\/]node_modules[\\/]valibot[\\/]/.test(id)) return 'vendor-validation'
            // pdf-lib writes the annotated PDF and is reached only from the
            // export button. Without its own chunk it lands in the shared
            // `vendor` bundle, which the app loads on first paint — so every
            // student would download half a megabyte for a button most of
            // them never press. Measured before this line existed: it was in
            // vendor-CIZ-5148.js. Its embedded fonts and PNG codec
            // (@pdf-lib/*, 115 KB of base64 fonts) go with it.
            if (/[\\/]node_modules[\\/]@?pdf-lib[\\/]/.test(id)) return 'vendor-pdf-write'
            // pdf.js reads the PDF and is imported only when one opens. It
            // was 362 KB of the 666 KB shared chunk every visit loaded. The
            // legacy build (Safari before 17.4 only) is a chunk of its own, so
            // no current browser downloads it.
            if (/[\\/]node_modules[\\/]pdfjs-dist[\\/]legacy[\\/]/.test(id)) return 'vendor-pdf-read-legacy'
            if (/[\\/]node_modules[\\/]pdfjs-dist[\\/]/.test(id)) return 'vendor-pdf-read'
            // Be SPECIFIC about react packaging — `includes('react')` was
            // too broad and matched any path containing the substring
            // (e.g. `use-sync-external-store`, `cmdk`, things that
            // *use* react). That created a circular dep where vendor →
            // vendor-react → vendor. Pin to react itself + reconciler +
            // scheduler only. Palm perf audit 2026-05-20.
            if (
              /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)
            ) return 'vendor-react'
            if (id.includes('@supabase')) return 'vendor-supabase'
            // The shared chunk loads at idle for every visitor (the Supabase
            // client and Vercel analytics import it), so it holds only the
            // small packages those loaders share. It used to be a catch-all
            // and grew to 666 KB of PDF and DICOM code. The DICOM decoders are
            // in the reader's own worker and in no chunk of the page.
            if (/[\\/]node_modules[\\/](tslib|iceberg-js|clsx|tailwind-merge|@vercel[\\/](analytics|speed-insights))[\\/]/.test(id)) return 'vendor'
            // Every other package is left to Rollup. Rollup pulls a static
            // dependency of a chunk above into that chunk, and a package two
            // of them share joins whichever runs first, so a shared package
            // needs a rule here (tslib is one). Anything else sits beside the
            // code that imports it.
            return undefined
          }
          // Question banks are heavy + only needed once user starts a quiz.
          // Splitting each into its own chunk lets the browser fetch them
          // in parallel over HTTP/2 (~6 simultaneous) and improves cache
          // granularity — editing 1 subject's Qs won't re-download the rest.
          if (id.includes('questions-com3-special')) return 'data-q-com3-special'
          if (id.includes('questions-com3')) return 'data-q-com3'
          if (id.includes('questions-com4')) return 'data-q-com4'
          if (id.includes('questions-com5')) return 'data-q-com5'
          // ⚠️ engprof1 (Y4 Sem 1) must match BEFORE engprof (Y4 Sem 2) —
          // both share the 'engprof' prefix; specific rule wins.
          if (id.includes('questions-engprof1')) return 'data-q-engprof1'
          if (id.includes('questions-engprof')) return 'data-q-engprof'
          if (id.includes('questions-exotic')) return 'data-q-exotic'
          // Y4 Sem 1 banks (added 2026-05-17)
          if (id.includes('questions-com1')) return 'data-q-com1'
          if (id.includes('questions-com2')) return 'data-q-com2'
          if (id.includes('questions-vet-imaging')) return 'data-q-vet-imaging'
          if (id.includes('questions-swine-repro')) return 'data-q-swine-repro'
          if (id.includes('questions-swine-herd')) return 'data-q-swine-herd'
          if (id.includes('questions-food-safety-y4')) return 'data-q-food-safety-y4'
          if (id.includes('questions-vet-juris')) return 'data-q-vet-juris'
          // Wave 3 (2026-05-17) — 2 new Y4 Sem 1 subjects flipped from scaffold
          if (id.includes('questions-surg1')) return 'data-q-surg1'
          if (id.includes('questions-herd-health-rum')) return 'data-q-herd-health-rum'
          if (id.includes('questions-repro-lect')) return 'data-q-repro-lect'
          if (id.includes('questions-poultry')) return 'data-q-poultry'
          if (id.includes('questions-cliapprum')) return 'data-q-cliapprum'
          if (id.includes('questions-practrum')) return 'data-q-practrum'
          // questions-vca-reviewed must match BEFORE questions-vca: one chunk
          // holding both exported them under short names, and the bank retry
          // (importBank) then read neither (lint:bank-chunks checks each bank).
          if (id.includes('questions-vca-reviewed')) return 'data-q-vca-reviewed'
          if (id.includes('questions-vca-2569')) return 'data-q-vca-2569'
          if (id.includes('questions-vca-super')) return 'data-q-vca-super'
          if (id.includes('questions-vca')) return 'data-q-vca'
          if (id.includes('questions-mahahon')) return 'data-q-mahahon'
          if (id.includes('questions-termpaper')) return 'data-q-termpaper'
          if (id.includes('questions-short')) return 'data-q-short'
          if (id.includes('questions-part1')) return 'data-q-part1'
          if (id.includes('questions-part2')) return 'data-q-part2'
          if (id.includes('questions-part3')) return 'data-q-part3'
          // Y5 banks — split per file so users only pay for what they study
          if (id.includes('questions-y5-final-mixed')) return 'data-q-y5-mixed'
          if (id.includes('questions-y5-patho')) return 'data-q-y5-patho'
          if (id.includes('questions-y5-osce-ruminant')) return 'data-q-y5-osce-rum'
          if (id.includes('questions-y5-osce-med')) return 'data-q-y5-osce-med'
          if (id.includes('questions-y5-swine-clinic')) return 'data-q-y5-swine'
          if (id.includes('questions-y5-repro-clinic')) return 'data-q-y5-repro'
          if (id.includes('questions-y5-vision-batch')) return 'data-q-y5-vision'
          if (id.includes('questions-y5-swine-final-recall')) return 'data-q-y5-swine-final-recall'
          if (id.includes('questions-y5-swine-final-marked')) return 'data-q-y5-swine-final-marked'
          if (id.includes('questions-y5-milk-meat-final-marked')) return 'data-q-y5-milk-meat-final-marked'
          if (id.includes('questions-y5-epid-final-marked')) return 'data-q-y5-epid-final-marked'
          if (id.includes('questions-y5-equine-final-recall')) return 'data-q-y5-equine-final-recall'
          if (id.includes('questions-y5-one-health-final-recall')) return 'data-q-y5-one-health-final-recall'
          if (id.includes('questions-y5-zoonoses-final-recall')) return 'data-q-y5-zoonoses-final-recall'
          if (id.includes('questions-y5-zoonoses-final-marked')) return 'data-q-y5-zoonoses-final-marked'
          if (id.includes('questions-y5-zoonoses-class-quiz')) return 'data-q-y5-zoonoses-class-quiz'
          if (id.includes('questions-y5-zoonoses-final-pack')) return 'data-q-y5-zoonoses-final-pack'
          // The English of a course's questions, one file a course, fetched only while the site is in English.
          const inEnglish = /data[\\/]question-en[\\/]([\w-]+)\.js/.exec(id)
          if (inEnglish) return `data-q-en-${inEnglish[1]}`
          // The shelf numbers of VetWiki: read by the page, by its shelves and by the card of a topic, which load apart.
          if (/vetwiki[\\/](?:shelf\.generated|thai-day)/.test(id)) return 'data-vetwiki-shelf'
          // กล่องศัพท์ท้ายบท VetWiki โหลดเฉพาะเมื่อเปิดบทที่มี
          if (id.includes('vetwiki-glossary-zoonoses')) return 'data-vetwiki-glossary-zoonoses'
          if (id.includes('questions-y5-aquatic-final-recall')) return 'data-q-y5-aquatic-final-recall'
          if (id.includes('questions-y5-milk-meat-final-recall')) return 'data-q-y5-milk-meat-final-recall'
          if (id.includes('questions-y5-avian-final-recall')) return 'data-q-y5-avian-final-recall'
          if (id.includes('questions-y5-epid-final-recall')) return 'data-q-y5-epid-final-recall'
          if (id.includes('questions-y5-equine-repro-final-predict')) return 'data-q-y5-equine-repro-final-predict'
          if (id.includes('questions-y5-fiqc-final-predict')) return 'data-q-y5-fiqc-final-predict'
          if (id.includes('questions-y5-epidem-final-predict')) return 'data-q-y5-epidem-final-predict'
          // The lecturer-string matcher is shared by the faculty directory and
          // by the slim name index (data/instructor-index.js). Unclaimed, Rollup
          // filed it inside data-instructors, so the index imported the 300 KB
          // (gzip) directory it exists to keep off the topic screen.
          if (id.includes('lib/instructor-lookup')) return 'instructor-lookup'
          if (id.includes('data/instructors')) return 'data-instructors'
          // Palm audit r4 (2026-05-24): video-summaries was a 2.2MB monolith.
          // scripts/split-video-summaries.cjs broke it into per-subject
          // files (video-summaries-<subject>.js). To get the lazy benefit,
          // each per-subject file must land in its OWN chunk — the
          // legacy catch-all rule `id.includes('video-summaries')` lumped
          // them back into one chunk. Match the per-subject filename
          // first; the bare barrel file (video-summaries.js exact) gets
          // its own tiny chunk too.
          if (/video-summaries-([a-z0-9-]+)\.js$/.test(id)) {
            const m = id.match(/video-summaries-([a-z0-9-]+)\.js$/);
            return `data-video-summaries-${m[1]}`;
          }
          if (/video-summaries(-meta)?\.js$/.test(id)) return 'data-video-summaries-barrel'
          // Notes data is only loaded when NotesView is opened
          if (id.includes('notes-com3')) return 'data-notes-com3'
          if (id.includes('notes-com4')) return 'data-notes-com4'
          if (id.includes('notes-com5')) return 'data-notes-com5'
          if (id.includes('notes-engprof')) return 'data-notes-engprof'
          if (id.includes('notes-exotic')) return 'data-notes-exotic'
          if (id.includes('notes-repro-lect')) return 'data-notes-repro-lect'
          if (id.includes('notes-poultry')) return 'data-notes-poultry'
          if (id.includes('notes-cliapprum')) return 'data-notes-cliapprum'
          if (id.includes('notes-practrum')) return 'data-notes-practrum'
          // Y5 notes — split per subject (top-3 added 2026-05-12)
          if (id.includes('notes-y5-zoonoses')) return 'data-notes-y5-zoonoses'
          if (id.includes('notes-y5-milk-meat-hygiene')) return 'data-notes-y5-milk-meat'
          if (id.includes('notes-y5-equine-medicine')) return 'data-notes-y5-equine'
          if (id.includes('notes-y5-swine-clinic')) return 'data-notes-y5-swine-clinic'
          if (id.includes('notes-y5-equine-repro')) return 'data-notes-y5-equine-repro'
        },
      },
    },
  },
})
