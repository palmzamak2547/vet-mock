// The articles at /blog/ (public/blog): plain HTML that the app's own lints never see. Every number and
// colour they show is held here against the code it speaks of.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { initCard, previewInterval, updateCard } from '../../src/hooks/sm2.js';
import { SITES } from '../../scripts/lib/screens.mjs';

const dir = new URL('../../public/blog/', import.meta.url);
const read = (name) => fs.readFileSync(new URL(name, dir), 'utf8');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.html'));
const pages = files.map((name) => [name, read(name)]);
const AGAIN = 0, HARD = 1, GOOD = 2, EASY = 3;

/** The days a question comes back, counted from the first try, when it is forgotten on `lostOn`. */
function visits(lostOn, until) {
  let card = updateCard(initCard('q'), GOOD);
  const days = [];
  for (let day = card.interval; day <= until; day += card.interval) {
    days.push(day);
    card = updateCard(card, day === lostOn ? AGAIN : GOOD);
  }
  return days;
}

test('the 60 days of one question are the days the review gives', () => {
  const grids = [...read('spaced-repetition.html').matchAll(/<ol class="days"[^>]*>([\s\S]*?)<\/ol>/g)].map((m) => [...m[1].matchAll(/<li(?: class="(\w+)")?>(\d*)<\/li>/g)]);
  assert.equal(grids.length, 2);
  for (const [i, lostOn] of [undefined, 7].entries()) {
    assert.equal(grids[i].length, 60);
    const drawn = grids[i].flatMap(([, look, n], at) => {
      if (!look) return [];
      assert.equal(Number(n), at + 1, 'a number stands in its own cell');
      return [[at + 1, look]];
    });
    const real = visits(lostOn, 60);
    assert.deepEqual(drawn, real.map((day) => [day, day === lostOn ? 'miss' : 'on']));
    assert.match(read('spaced-repetition.html'), new RegExp(`</b> กลับมา ${real.length} ครั้ง`));
    assert.match(read('spaced-repetition.html'), new RegExp(`</b>: back ${real.length} times`));
  }
});

test('each button brings the card back when the page says', () => {
  const bars = read('spaced-repetition.html').match(/<ul class="bars">([\s\S]*?)<\/ul>/)[1];
  const drawn = Object.fromEntries([...bars.matchAll(/--n:(\d+);--of:15"><span>(\w+)<\/span><i><\/i><b>(\d+) /g)].map(([, n, name, said]) => { assert.equal(n, said); return [name, Number(n)]; }));
  const card = [GOOD, GOOD].reduce(updateCard, initCard('q'));
  assert.equal(card.interval, 6, 'the card of the figure');
  assert.deepEqual(drawn, { Again: previewInterval(card, AGAIN), Hard: previewInterval(card, HARD), Good: previewInterval(card, GOOD), Easy: previewInterval(card, EASY) });
  const [good, easy] = [GOOD, EASY].map((grade) => previewInterval(updateCard(card, grade), GOOD));
  assert.ok(easy > good, '"later than Good from the next"');
});

test('a class at 1.5x and 2x lasts what the bars say', () => {
  const bars = read('clip-summary.html').match(/<ul class="bars">([\s\S]*?)<\/ul>/)[1];
  assert.deepEqual([...bars.matchAll(/--n:(\d+);[\s\S]*?<b>(\d+) /g)].map((m) => [Number(m[1]), Number(m[2])]), [120, 120 / 1.5, 60, 2 + 6 + 2].map((n) => [n, n]));
});

test('every line stands in both languages', () => {
  for (const [name, html] of pages) {
    const body = html.slice(html.indexOf('<body>'));
    const spoken = [...body.matchAll(/<(\w+)[^>]* lang="(th|en)">/g)].map((m) => `${m[1]} ${m[2]}`);
    assert.ok(spoken.length > 10, name);
    for (let i = 0; i < spoken.length; i += 2) assert.equal(spoken[i + 1], spoken[i].replace(' th', ' en'), `${name}: pair ${i / 2 + 1}`);
    const english = [...body.matchAll(/<(\w+)[^>]* lang="en">([\s\S]*?)<\/\1>/g)].map((m) => m[2]);
    assert.deepEqual(english.filter((s) => /[\u0E00-\u0E7F]/.test(s)), [], name);
    const bare = body.replace(/<(\w+)[^>]* (?:lang="th"|data-lang="th")[^>]*>[\s\S]*?<\/\1>/g, '').replace(/<[^>]*>/g, '');
    assert.doesNotMatch(bare, /[\u0E00-\u0E7F]/, `${name}: Thai outside a pair`);
  }
});

test('the article about VetMock names its maker once in each language, and no other page repeats the link', () => {
  const links = (html) => [...html.matchAll(/<p lang="(th|en)"><a href="(https:\/\/anuthindanoi\.com[^"]*)">([^<]*)<\/a>/g)].map((m) => m.slice(1));
  assert.deepEqual(links(read('about-vetmock.html')), [['th', 'https://anuthindanoi.com/th/', 'อนุทิน ดาน้อย'], ['en', 'https://anuthindanoi.com/', 'Anuthin Danoi']]);
  for (const [name, html] of pages) assert.equal(html.split('anuthindanoi.com').length - 1, name === 'about-vetmock.html' ? 2 : 0, name);
});

test('the words follow the site: no emoji, typed arrows, dashes or dots as separators', () => {
  for (const [name, html] of pages) {
    const body = html.slice(html.indexOf('<body>')).replace(/<[^>]*>/g, ' ');
    assert.doesNotMatch(body, /[\u2014\u2013\u00B7\u2190-\u21FF\u2600-\u27BF]|\p{Extended_Pictographic}/u, name);
    assert.doesNotMatch(html, /<style|\bstyle="(?!--)/, `${name}: looks belong to blog.css`);
  }
});

test('blog.css keeps the site’s own colours and draws no coloured left edge', () => {
  const css = read('blog.css');
  const site = fs.readFileSync(new URL('../../src/styles.css', import.meta.url), 'utf8');
  const colours = (text) => Object.fromEntries([...text.matchAll(/(--clr-[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  const block = (text, open) => text.slice(text.indexOf(open), text.indexOf('}', text.indexOf(open)));
  for (const [mine, theirs] of [[":root {", ':root'], [":root[data-theme='dark'] {", '[data-theme="dark"] {']]) {
    const want = colours(block(site, theirs));
    for (const [name, value] of Object.entries(colours(block(css, mine)))) if (name !== '--clr-sage-on') assert.equal(value, want[name], `${mine} ${name}`);
  }
  assert.doesNotMatch(css, /border-(left|inline-start)|gradient/);
});

test('every article is on the list of screens, in the sitemap and dated the same everywhere', () => {
  const listed = SITES.vetmock.screens.filter((s) => s.still).map((s) => s.path.replace('/blog/', ''));
  assert.deepEqual([...listed].sort(), [...files].sort());
  const map = fs.readFileSync(new URL('../sitemap.xml', dir), 'utf8');
  for (const [name, html] of pages) {
    if (name === 'index.html') continue;
    const day = html.match(/article:modified_time" content="([\d-]+)"/)[1];
    assert.match(map, new RegExp(`/blog/${name}</loc>\\s*<lastmod>${day}</lastmod>`), name);
    assert.ok(html.includes(`"dateModified": "${day}"`), name);
  }
});
