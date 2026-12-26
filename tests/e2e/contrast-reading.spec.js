import { test, expect } from './fixtures.js';
import * as D from './lib/defects.js';

// The sweep reads colours off the page. It could not read a colour written as oklab(…), which is how a browser
// gives back every see-through surface of the site, so a label on a glass bar was held against the page under it:
// false alarms on the bars, and pale words on a glass card never noticed.
test('the contrast check sees a glass surface, however its colour is written', async ({ page }) => {
  await page.setContent(`<style>
    body { margin: 0; background: #141210; font: 16px sans-serif }
    div { padding: 20px; background: color-mix(in oklab, #fdf8ef 95%, transparent) }
    header { position: relative; padding: 20px }
    header::before { content: ""; position: absolute; inset: 0; background: #fdf8ef; z-index: -1 }
    main { position: relative; z-index: 0 }
  </style><main><div style="color:#5c4f3d">reads well</div><div style="color:#d8cdb8">too pale</div><header style="color:#5c4f3d">on its own bar</header></main>`);
  const { findings, measured } = await page.evaluate(D.scanContrast, {});
  expect(findings.map((f) => f.a.text)).toEqual(['too pale']);
  expect(measured).toBe(2);
});
