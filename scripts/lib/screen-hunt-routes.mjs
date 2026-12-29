// The main app's screens as [label, path, view], for screen-hunt.mjs and design-sheets.mjs: read from the
// one registry (scripts/lib/screens.mjs). A route outside APP_VIEW_ROUTES carries no view name here,
// which is how those tools have always named its pictures.
import { EXTRA_ROUTES, SITES } from './screens.mjs';

const extra = new Set(EXTRA_ROUTES.map(([view]) => view));
export const screenHuntRoutes = SITES.vetmock.screens
  .filter((s) => s.as !== 'visitor')
  .map(({ id, path, still }) => (id === 'wiki-article' ? ['wiki article', path] : still || extra.has(id) ? [`route ${path}`, path] : [`route ${path}`, path, id]));
