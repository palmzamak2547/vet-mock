#!/usr/bin/env node
// ============================================================
// lint-side-edges.mjs: no box is marked by a coloured edge on one side
// ============================================================
// Usage: node scripts/lint-side-edges.mjs
//
// A card with a thick bar down its left side is a look VetMock does not
// use: mark a box by an icon, a tint or its place (docs/DESIGN_SYSTEM.md).
// This reads the stylesheets and components of the four sites for a side
// border thicker than a hairline, and for a shadow drawn on one side.
// A hairline (1 px) that divides two columns is fine.
// ============================================================

import fs from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const SITES = ['src', 'vca/src', 'ai/src', 'research/src'];

// Drawings, not marks on a box: the file, words of the rule or line, and what it draws.
export const DRAWN = [
  ['src/styles-source-mark.css', 'vmx-srcmark.is-book', 'the spine of a small drawn book'],
  ['src/styles-wiki-shelves.css', '4px 0 0 var(--clr-border)', 'sheets of paper lying under the open one'],
  ['src/styles-motion-kit.css', '.vm-book::after', 'the fold in the middle of an open book'],
  ['src/components/ThemePicker.jsx', '-21px 0 var(--clr-border)', 'one dot drawn three times'],
];

const SIDE = /border-(left|right|inline-start|inline-end)(?:-width)?\s*:\s*(?:max\()?\s*([\d.]+)(px|pt|em|rem)([^;}]*)/gi;
const JSX_SIDE = /border(?:Left|Right|InlineStart|InlineEnd)(?:Width)?\s*:\s*[^,}\n]*?(?:['"`]|\s)([\d.]+)(px|pt|em|rem)?\b/g;
// `inset 3px 0 0 colour`, `-3px 0 0 colour`: a bar on one side, as no blur and no height is given.
const SHADOW = /^['"`]?(?:inset\s+)?(-?[\d.]+)px 0(?:px)?(?: 0(?:px)?){0,2} (?!0|-?[\d.]+px)(?:var|#|rgb|color|[a-z])/i;

const thick = (n, unit) => (unit === 'pt' ? n > 1 : unit === 'em' || unit === 'rem' ? n > 0.08 : n > 1);
const shadows = (text) => [...text.matchAll(/(?:box-shadow|boxShadow)\s*:\s*([^;}\n]*)/gi)].flatMap(([, value]) => value.split(/,(?![^(]*\))/))
  .some((one) => Math.abs(Number(SHADOW.exec(one.trim())?.[1] || 0)) > 1);

// A chevron or a corner has a top or bottom line of the same kind, a triangle has transparent sides, and a dashed line
// parts a ticket from its stub.
function sideBorder(rule) {
  if (/transparent/.test(rule) || /border-(?:top|bottom)(?:-width)?\s*:\s*(?!0|none)/i.test(rule)) return false;
  return [...rule.matchAll(SIDE)].some((m) => thick(Number(m[2]), m[3]) && !/dashed|dotted/.test(m[4]));
}

/** @returns {{line: number, text: string}[]} */
export function sideEdges(source, isCss) {
  const found = [];
  if (!isCss) {
    source.split('\n').forEach((text, at) => {
      if (/transparent/.test(text)) return;
      if ([...text.matchAll(JSX_SIDE)].some((m) => thick(Number(m[1]), m[2])) || shadows(text)) found.push({ line: at + 1, text: text.trim().slice(0, 140) });
    });
    return found;
  }
  const css = source.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  for (const m of css.matchAll(/([^{};]*)\{([^{}]*)\}/g)) {
    if (!sideBorder(m[2]) && !shadows(m[2])) continue;
    const start = m.index + m[1].length - m[1].trimStart().length;
    found.push({ line: css.slice(0, start).split('\n').length, text: `${m[1].trim()} { ${m[2].trim()} }`.replace(/\s+/g, ' ') });
  }
  return found;
}

function* files(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (/\.(css|jsx|tsx)$/.test(entry.name)) yield path;
  }
}

export function scan(root = ROOT) {
  const bad = [];
  for (const site of SITES) {
    const dir = join(root, site);
    if (!fs.existsSync(dir)) continue;
    for (const path of files(dir)) {
      const name = relative(root, path);
      const source = fs.readFileSync(path, 'utf8');
      for (const hit of sideEdges(source, path.endsWith('.css'))) {
        if (DRAWN.some(([file, what]) => file === name && hit.text.includes(what))) continue;
        bad.push(`${name}:${hit.line}  ${hit.text.slice(0, 160)}`);
      }
    }
  }
  return bad;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const bad = scan();
  if (bad.length) {
    console.error(`lint:side-edges: ${bad.length} box(es) marked by an edge on one side. Use an icon, a tint or the layout (docs/DESIGN_SYSTEM.md).`);
    for (const line of bad) console.error(`  ✘ ${line}`);
    process.exit(1);
  }
  console.log('lint:side-edges: no box is marked by an edge on one side');
}
