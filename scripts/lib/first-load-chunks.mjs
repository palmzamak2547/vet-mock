// The main app's first load: index.html's entry chunk and the chunks it imports statically, by the names
// Rollup gives them (vite.config.js manualChunks and entry names). vite.config.js leaves these files out of a
// lazy chunk's preload list; scripts/perf-budget.mjs fails the build when this list and the manifest disagree.
export const FIRST_LOAD_CHUNKS = ['main', 'app-lifecycle', 'vendor-react', 'storage-gc', 'text-helpers'];

// 'assets/text-helpers-PHW5U-YG.js' -> 'text-helpers': the name before Vite's 8-character content hash.
export const chunkName = (file) => /(?:^|\/)([^/]+)-[\w-]{8}\.(?:js|css)$/.exec(file)?.[1] ?? null;
