import { test, expect } from './fixtures.js';
import { scanPage } from './lib/defects.js';

// What the sweep, the nightly look and the picture job call a fault (tests/e2e/lib/defects.js), each beside its
// nearest innocent twin. A twin that is reported teaches people to ignore the list; a fault that is not
// reported reaches a student. The page is its own: nothing of the app is read here.
const row = (id, html) => `<section id="${id}" style="position:relative;height:120px;margin:0 0 40px">${html}</section>`;
const PAGE = `<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>
  *{box-sizing:border-box} body{margin:0;font:16px/1.6 sans-serif} button{font:inherit;border:1px solid;padding:0}
  .reach{position:relative} .reach::after{content:"";position:absolute;inset:-12px}
  .card{position:relative;width:200px;height:100px} .card>button{border:0}.card>button::after{content:"";position:absolute;inset:0}
  .bar{position:sticky;top:0;height:50px;background:#fff;z-index:2}
</style></head><body>
<div class="bar"><button style="width:200px;height:44px">แถบที่ลอยอยู่</button></div>
${row('small', '<button style="width:26px;height:26px">ก</button>')}
${row('reach', '<button class="reach" style="width:26px;height:26px;margin:20px">ข</button>')}
${row('card', '<div class="card"><button style="width:60px;height:21px">ชื่อการ์ด</button></div>')}
${row('piled', '<p style="position:absolute;top:0;left:20px;margin:0">ข้อความชั้นล่าง</p><p style="position:absolute;top:4px;left:24px;margin:0">ข้อความชั้นบน</p>')}
${row('cut', '<div style="width:120px;overflow:hidden;white-space:nowrap"><span>ข้อความยาวที่ถูกกล่องตัดกลางคำ</span></div>')}
${row('row', '<div style="width:120px;overflow:hidden"><div style="overflow-x:auto;white-space:nowrap"><span>ข้อความยาวที่เลื่อนไปอ่านต่อได้เอง</span></div></div>')}
${row('sliced', `<div style="height:76px;overflow:hidden"><div>${'<p style="margin:0;line-height:30px">แถวในตาราง</p>'.repeat(6)}</div></div>`)}
${row('rolls', `<div style="height:76px;overflow:hidden"><div style="height:76px;overflow-y:auto">${'<p style="margin:0;line-height:30px">แถวในตาราง</p>'.repeat(6)}</div></div>`)}
${row('deep', `<div style="height:76px;overflow:hidden"><div style="height:100px;overflow-y:auto">${'<p style="margin:0;line-height:30px">แถวในตาราง</p>'.repeat(6)}</div></div>`)}
${row('tight', '<h2 style="width:150px;margin:0;font-size:20px;line-height:1.2">ผู้ป่วยที่ปู่เลี้ยงไว้ดื้อที่สุดในบ้าน</h2>')}
${row('roomy', '<h2 style="width:150px;margin:0;font-size:20px;line-height:1.45">ผู้ป่วยที่ปู่เลี้ยงไว้ดื้อที่สุดในบ้าน</h2>')}
${row('unfilled', '<p>เหลืออีก {count} ข้อ</p>')}
${row('formula', '<p>พิมพ์แบบนี้ <code>100 * {OD}</code></p>')}
${row('edge', `<div style="overflow-x:clip"><div style="display:flex;gap:10px">${'<button style="flex:none;width:60px;height:44px">ค</button>'.repeat(7)}</div></div>`)}
${row('strip', `<div style="overflow-x:auto"><div style="display:flex;gap:10px">${'<button style="flex:none;width:60px;height:44px">ฆ</button>'.repeat(7)}</div></div>`)}
${row('parked', '<div style="overflow:hidden;height:60px"><div style="translate:100% 0"><button style="width:60px;height:44px">ง</button></div></div>')}
${row('late', '<div style="height:1200px"></div><div style="overflow:hidden;height:60px"><span style="display:block;font-size:40px;line-height:60px;translate:0 60%">รอเลื่อนมาถึง</span></div>')}
</body></html>`;

test('each fault is reported and its innocent twin is not', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.setContent(PAGE);
  const read = async () => {
    const found = await page.evaluate(scanPage, { touch: true });
    const at = await page.evaluate(() => [...document.querySelectorAll('section')].map((el) => { const r = el.getBoundingClientRect(); return [el.id, r.top + scrollY, r.bottom + scrollY]; }));
    return found.map((f) => { const y = f.a.rect.y; const home = at.find(([, top, end]) => y >= top - 1 && y < end); return `${f.detector} ${home?.[0] ?? 'elsewhere'}`; });
  };
  const found = [...new Set(await read())].sort();
  expect(found).toEqual(['clipped cut', 'clipped deep', 'clipped sliced', 'clipped tight', 'off-screen edge', 'overlap piled', 'raw unfilled', 'target small']);
  // The bar lies on whatever the page has scrolled under it, and that is what a bar does.
  await page.evaluate(() => scrollTo(0, document.getElementById('small').offsetTop - 10));
  expect((await read()).filter((f) => f.startsWith('overlap') && !f.endsWith('piled'))).toEqual([]);
});

test('a sheet covers the page\'s own bars: only a bar that stands above it is read with it', async ({ page }) => {
  const sheet = (bar) => `<!doctype html><html lang="th"><body style="margin:0;font:16px/1.6 sans-serif">
    <nav style="position:fixed;inset:auto 0 0;z-index:${bar};height:56px;background:#fff"><button style="width:90px;height:56px">หน้าแรก</button></nav>
    <div style="position:fixed;inset:0;z-index:1000;display:flex;align-items:flex-end">
      <div role="dialog" aria-modal="true" style="position:relative;z-index:10;width:100%;background:#eee;padding:6px"><button style="width:120px;height:44px">เรื่องถัดไป</button></div>
    </div></body></html>`;
  await page.setViewportSize({ width: 390, height: 664 });
  const piled = async (bar) => { await page.setContent(sheet(bar)); return (await page.evaluate(scanPage, { touch: true })).filter((f) => f.detector === 'overlap').length; };
  expect(await piled(700)).toBe(0);
  expect(await piled(1100)).toBeGreaterThan(0);
});
