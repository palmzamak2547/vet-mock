import { APP_VIEW_ROUTES } from '../../src/lib/view-route.js';

export const screenHuntRoutes = [
  ...Object.entries(APP_VIEW_ROUTES).map(([view, url]) => [`route ${url}`, url, view]),
  ['route /wiki', '/wiki'],
  ['wiki article', '/wiki/com5/rabies'],
  ['route /#lab', '/#lab'],
];
