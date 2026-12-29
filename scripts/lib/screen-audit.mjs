// What a page can be asked about its own look, from inside: each function runs in the browser through page.evaluate,
// so it closes over nothing. `audit` names faults (scripts/screen-hunt.mjs lists its kinds), `measure` gives numbers.
export function audit() {
  const vw = document.documentElement.clientWidth;
  const THAI = /[฀-๿]/;
  const describe = (el) => {
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.') : '';
    const text = (el.innerText || el.getAttribute('aria-label') || el.getAttribute('alt') || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 50);
    return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${cls ? `.${cls}` : ''}${text ? ` "${text}"` : ''}`;
  };
  const shown = (el) => {
    if (!el.checkVisibility || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) return false;
    if (r.right <= 0 || r.left >= vw) return false; // moved off screen on purpose (a skip link until focused)
    if (el.closest('[inert], [aria-hidden="true"]')) return false;
    return true;
  };
  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const out = [];
  const push = (kind, detail, examples = []) => out.push({ kind, detail, examples: examples.slice(0, 8), count: examples.length || 1 });

  // placeholder words and middle dots, in what a reader sees
  const text = document.body.innerText || '';
  const ctx = (i, len) => text.slice(Math.max(0, i - 40), i + len + 40).replace(/\s+/g, ' ');
  const placeholders = [];
  for (const m of text.matchAll(/รอเติม|\bTODO\b|\bFIXME\b|Lorem ipsum|\[object Object\]|(?<![\w.-])(?:undefined|NaN|null)(?![\w-])|\{\{|(?:^|[\s(])N(?=\s?(?:ข้อ|คน|หัวข้อ|วัน|ครั้ง|นาที|ชั่วโมง|เรื่อง|ชุด|บท)(?![฀-๿]))/g)) {
    placeholders.push(`${m[0].trim()} in "${ctx(m.index, m[0].length)}"`);
  }
  if (placeholders.length) push('placeholder', `${placeholders.length} placeholder word(s)`, [...new Set(placeholders)]);
  const dots = [];
  for (const m of text.matchAll(/[·∙・]/g)) dots.push(`"${ctx(m.index, 1)}"`);
  if (dots.length) push('middot', `${dots.length} middle dot(s)`, [...new Set(dots)]);
  const commas = [];
  for (const m of text.matchAll(/[^\s,] +,/g)) commas.push(`"${ctx(m.index, m[0].length)}"`);
  // A comma in a node of its own, drawn apart from the glyph before it on the same line (a flex gap or
  // a margin leaves no space character for the text scan to read).
  {
    const nodes = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent.trim() && n.parentElement && shown(n.parentElement)) nodes.push(n);
    const glyph = (node, at) => { const r = document.createRange(); r.setStart(node, at); r.setEnd(node, at + 1); return r.getBoundingClientRect(); };
    for (let i = 1; i < nodes.length; i += 1) {
      const n = nodes[i];
      const at = n.textContent.search(/\S/);
      if (n.textContent[at] !== ',') continue;
      const p = nodes[i - 1];
      const end = p.textContent.search(/\s*$/) - 1;
      if (end < 0) continue;
      const a = glyph(p, end);
      const b = glyph(n, at);
      if (Math.abs(a.top - b.top) < 4 && b.left - a.right > 3) commas.push(`${Math.round(b.left - a.right)}px gap: "${p.textContent.trim().slice(-20)}" then "${n.textContent.trim().slice(0, 20)}"`);
    }
  }
  if (commas.length) push('comma', `${commas.length} comma(s) set off from the word before`, [...new Set(commas)]);

  // Thai under 14 px
  const small = new Map();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!THAI.test(n.textContent)) continue;
    const el = n.parentElement;
    if (!el || !shown(el)) continue;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 13.95) small.set(el, size);
  }
  if (small.size) push('thai-small', `${small.size} Thai text box(es) under 14 px`, [...small].map(([el, s]) => `${s}px ${describe(el)}`));

  // controls left at the browser's own typeface (no `font: inherit` and no family of their own): their
  // Thai is shaped in the system font, not the app's
  const appFont = getComputedStyle(document.body).fontFamily;
  const uaFont = [...document.querySelectorAll('button, input, select, textarea')]
    .filter((el) => shown(el) && !/Sarabun|Plex|Lato|mono/i.test(getComputedStyle(el).fontFamily) && getComputedStyle(el).fontFamily !== appFont)
    .map((el) => `${getComputedStyle(el).fontFamily.slice(0, 30)} ${parseFloat(getComputedStyle(el).fontSize)}px ${describe(el)}`);
  if (uaFont.length) push('ua-font', `${uaFont.length} control(s) in the browser's default font`, uaFont);

  // tap targets
  const tiny = [];
  for (const el of document.querySelectorAll('a[href], button, [role="button"], [role="tab"], [role="link"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="radio"], input:not([type="hidden"]), select, textarea, summary')) {
    if (!shown(el)) continue;
    const cs = getComputedStyle(el);
    if (el.tagName === 'A' && cs.display === 'inline') {
      const parentText = (el.parentElement?.innerText || '').trim();
      if (parentText.length > (el.innerText || '').trim().length + 3) continue; // a link inside a sentence
    }
    let r = el.getBoundingClientRect();
    if ((el.type === 'checkbox' || el.type === 'radio') && el.closest('label')) r = el.closest('label').getBoundingClientRect();
    if (r.width < 44 || r.height < 44) tiny.push(`${Math.round(r.width)}x${Math.round(r.height)} ${describe(el)}`);
  }
  if (tiny.length) push('tap-small', `${tiny.length} control(s) under 44 px`, tiny);

  // pictures that failed
  const broken = [...document.images].filter((img) => (img.currentSrc || img.getAttribute('src')) && img.complete && img.naturalWidth === 0)
    .map((img) => `${img.currentSrc || img.getAttribute('src')} ${describe(img)}`);
  if (broken.length) push('image', `${broken.length} picture(s) failed to load`, broken);

  // clipped text
  const scrollsX = (el) => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if ((o === 'auto' || o === 'scroll') && a.scrollWidth > a.clientWidth + 1) return true; } return false; };
  const clipped = [];
  const lowContrast = [];
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => {
    for (let a = el; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      if (cs.filter !== 'none' || cs.mixBlendMode !== 'normal') return null;
      const c = parse(cs.backgroundColor);
      if (c && c.a >= 0.85) return c;
      if (c && c.a > 0.05) return null; // translucent layer over something unknown
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };
  for (const el of document.body.querySelectorAll('*')) {
    if (!ownText(el) || !shown(el)) continue;
    if (el.closest('svg, canvas, video, [contenteditable="true"], .vmx-skip-link')) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if ((cs.overflowX === 'hidden' || cs.overflowX === 'clip') && el.scrollWidth > el.clientWidth + 1 && cs.textOverflow !== 'ellipsis') {
      clipped.push(`cut sideways by ${el.scrollWidth - el.clientWidth}px: ${describe(el)}`);
    } else if ((cs.overflowY === 'hidden' || cs.overflowY === 'clip') && el.scrollHeight > el.clientHeight + 2 && cs.webkitLineClamp === 'none' && cs.position !== 'absolute') {
      clipped.push(`cut at the bottom by ${el.scrollHeight - el.clientHeight}px: ${describe(el)}`);
    } else if ((r.right > vw + 1 || r.left < -1) && cs.position !== 'fixed' && !scrollsX(el)) {
      clipped.push(`past the screen edge (${Math.round(r.left)}..${Math.round(r.right)} of ${vw}): ${describe(el)}`);
    }
    const fg = parse(cs.color);
    const bg = bgOf(el);
    if (fg && bg && fg.a >= 0.6 && parseFloat(cs.opacity) === 1) {
      const mix = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
      const [hi, lo] = [lum(mix), lum(bg)].sort((x, y) => y - x);
      const ratio = (hi + 0.05) / (lo + 0.05);
      if (ratio < 3) lowContrast.push(`${ratio.toFixed(2)}:1 ${describe(el)}`);
    }
  }
  if (clipped.length) push('clipped', `${clipped.length} text box(es) clipped`, clipped);
  if (lowContrast.length) push('contrast', `${lowContrast.length} text box(es) under 3:1`, lowContrast);

  const over = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth;
  if (over > 1) push('overflow', `the page scrolls ${over}px sideways`);
  return out;
}

// How much there is to read, and how even it is: the numbers behind "too much text" and "looks uneven". Not faults by
// themselves; compare a page with the others, and before with after.
export function measure() {
  const vw = innerWidth, vh = innerHeight, css = getComputedStyle; const root = document.querySelector('.vmx-app') || document.body;
  const seen = (el) => el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false;
  const all = [...root.querySelectorAll('*')].filter((el) => !el.closest('svg, script, style, noscript, .vmx-sr-only') && seen(el));
  const texts = all.map((el) => ({ el, box: el.getBoundingClientRect(), style: css(el), text: [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('').replace(/\s+/g, ' ').trim() }))
    .filter((t) => t.text.length > 1 && t.box.width > 2 && t.box.height > 2 && t.box.left < vw && t.box.right > 0);
  const first = texts.filter((t) => t.box.top < vh && t.box.bottom > 0);
  const uniq = (list) => [...new Set(list)].sort((a, b) => a - b).join(' ');
  const perLine = texts.filter((t) => t.text.length > 90 && t.style.whiteSpace !== 'nowrap').map((t) => {
    const node = [...t.el.childNodes].find((n) => n.nodeType === 3 && n.data.trim().length > 60); if (!node) return 0;
    const range = document.createRange(); range.selectNodeContents(node);
    return Math.round(node.data.trim().length / new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size);
  });
  const boxes = all.filter((el) => { const r = el.getBoundingClientRect(), s = css(el); return r.width > 60 && r.height > 30 && (parseFloat(s.borderTopWidth) > 0 || !/, 0\)$|^transparent$/.test(s.backgroundColor)); });
  const icons = [...root.querySelectorAll('button, a[href]')].filter(seen).filter((el) => { const r = el.getBoundingClientRect(); return r.top < vh && r.bottom > 0 && r.width > 0 && !(el.innerText || '').trim(); });
  return {
    'letters on the first screen': first.reduce((n, t) => n + t.text.length, 0),
    'letters a line, at most': Math.max(0, ...perLine),
    'sizes px': uniq(texts.map((t) => Number(parseFloat(t.style.fontSize).toFixed(1)))),
    weights: uniq(texts.map((t) => Number(t.style.fontWeight))),
    corners: uniq(boxes.map((el) => parseFloat(css(el).borderTopLeftRadius)).filter((n) => n > 0 && n <= 60)),
    'keys without words, first screen': icons.length,
    screens: Number((document.documentElement.scrollHeight / vh).toFixed(1)),
  };
}
