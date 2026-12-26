// Home's side column is sticky, and a sticky box is a layer of its own. A sheet drawn inside it is
// painted in that layer, under the side menu of a wide screen: the daily question opened behind the
// menu, and the menu took the tap that closes it. Whatever opens from the column is drawn on the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const home = read('src/views/HomeView.jsx');

test('nothing opened from the side column of Home is drawn inside it', () => {
  assert.match(read('src/styles.css'), /\.vmx-vitals-rail \{ position: sticky;/);
  const start = home.indexOf('className="vmx-vitals-rail"');
  const rail = home.slice(start, home.indexOf('</aside>', start));
  const names = [...new Set([...rail.matchAll(/<([A-Z]\w+)/g)].map((m) => m[1]))];
  assert.ok(names.includes('DailyQRow') && names.includes('PWAInstallChip'), names.join());
  let sheets = 0;
  for (const name of names) {
    // A piece written in HomeView.jsx itself, or its own file.
    const own = home.indexOf(`\nfunction ${name}(`);
    const file = home.match(new RegExp(`(?:import ${name} from |const ${name} = lazyWithRetry\\(\\(\\) => import\\()'\\.\\./([^']+)'`))?.[1];
    const code = own > 0 ? home.slice(own, home.indexOf('\n}\n', own)) : file?.endsWith('.jsx') ? read(`src/${file}`) : '';
    for (const at of code.matchAll(/className="vmx-modal-overlay|<\w+(?:Modal|Sheet|Dialog)\b/g)) {
      sheets += 1;
      assert.match(code.slice(Math.max(0, at.index - 160), at.index), /createPortal\(/, `${name} opens a sheet inside the column`);
    }
  }
  assert.ok(sheets >= 2, `${sheets} sheets found`);
});
