// How ai.vetmock.com is opened with a student in it and no model behind it: for the screen pictures (tests/e2e/lib/sites.js)
// and for the site's own browser suite (ai/tests/e2e). It imports no package, so either checkout can load it.
import { cutOff, json } from './cut-off.js';
import { HOST, SESSION, UID } from './student.js';

export const ANSWER = `**Rabies** ในสุนัขมีระยะฟักตัวแปรผันมาก ขึ้นกับตำแหน่งแผลและปริมาณเชื้อ [1]

## ระยะของโรค
- **Prodromal** ราว 2 ถึง 3 วัน พฤติกรรมเปลี่ยน [1]
- **Paralytic** อัมพาต กลืนลำบาก น้ำลายไหล [1, 2]

| ระยะ | อาการเด่น | ระยะเวลาโดยประมาณ |
| --- | --- | --- |
| Prodromal | พฤติกรรมเปลี่ยน ซ่อนตัว | 2 ถึง 3 วัน |
| Paralytic | กรามห้อย กลืนลำบาก | 2 ถึง 4 วัน |`;
export const SOURCES = [
  { n: 1, kind: 'wiki', title: 'Rabies ในสุนัข', subtitle: 'COM5', subject: 'com5', url: 'https://vetmock.com/wiki/com5/rabies', snippet: 'ระยะฟักตัวขึ้นกับตำแหน่งที่ถูกกัดและปริมาณเชื้อ' },
  { n: 2, kind: 'note', title: 'Rabies: clinical signs', subtitle: 'โน้ต COM5', subject: 'com5', url: 'https://vetmock.com/', snippet: 'furious form และ paralytic form' },
  // a member's answer carries the slide it names (docs/PAGE-LAYERS.md)
  { n: 3, kind: 'library', title: 'Rabies and the dog', subtitle: 'สไลด์ COM5, หน้า 12', subject: 'com5', url: 'https://vetmock.com/app/tools/pdf?doc=modeled&page=12', snippet: 'incubation period 2 to 8 weeks', picture: 'https://slides.vetmock.com/e/00000000000000000000000000000000/aaaaaaaa00000001/t012.webp' },
];
export const FILES = { type: 'files', related: true, items: [{ slug: 'modeled', title: 'Rabies and the dog', description: '', format: 'PDF', kind: 'slide', kindLabel: 'สไลด์', subject: 'com5', subjectName: 'COM V', lecturer: '', year: 5, pages: 34, bytes: 4_000_000,
  page: 12, snippet: 'incubation period 2 to 8 weeks', open: SOURCES[2].url, file: SOURCES[2].url, download: SOURCES[2].url, picture: SOURCES[2].picture }] };
const SLIDE = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#fff"/><rect x="24" y="22" width="190" height="18" fill="#2b2419"/><rect x="24" y="62" width="272" height="8" fill="#b9b1a0"/><rect x="24" y="82" width="250" height="8" fill="#b9b1a0"/><rect x="24" y="108" width="120" height="50" fill="#7ba87b"/></svg>';
export const QUIZ = { type: 'quiz', title: 'COM5', questions: [
  { id: 'modeled-1', stem: 'เชื้อใดเป็นสาเหตุของโรคพิษสุนัขบ้า', options: ['Lyssavirus', 'Parvovirus', 'Morbillivirus', 'Coronavirus'], answer: 0, explain: 'Rabies virus อยู่ในสกุล Lyssavirus', subject: 'com5', url: 'https://vetmock.com/' },
] };
const stream = (events) => events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join('');

export const AI = {
  async open(context, { origin, as, now }) {
    const said = { mode: 'ask' };
    if (as !== 'visitor') await context.addInitScript(([key, session]) => { try { localStorage.setItem(key, JSON.stringify(session)); } catch { /* storage refused */ } }, ['vmx-ai-auth', SESSION]);
    await cutOff(context, origin, async (route, url) => {
      if (url.hostname === HOST) {
        if (url.pathname === '/rest/v1/rpc/chula_access_state') await json(route, { enforce: true, signed_in: as !== 'visitor', member: as !== 'visitor', uid: as === 'visitor' ? null : UID });
        else if (url.pathname.startsWith('/auth/v1/user')) await json(route, SESSION.user);
        else await json(route, url.pathname.startsWith('/auth/v1/') ? SESSION : []);
        return true;
      }
      if (url.hostname === 'slides.vetmock.com') { await route.fulfill({ contentType: 'image/svg+xml', body: SLIDE }); return true; }
      if (!url.pathname.startsWith('/api/')) return false;
      if (route.request().method() !== 'POST') await json(route, { ok: true });
      else if (said.mode === 'fail') await json(route, { error: 'unavailable_in_test', message: 'ระบบตอบไม่ได้ในตอนนี้ ลองอีกครั้ง' }, 503);
      else {
        const quiz = said.mode === 'quiz';
        await route.fulfill({ contentType: 'text/event-stream; charset=utf-8', body: stream([
          ['status', { phase: 'search', label: 'ค้นในคลัง VetMock' }],
          ['sources', { covered: true, items: quiz ? [] : SOURCES }],
          ['delta', { text: quiz ? 'โจทย์ฝึกจากคลัง 1 ข้อ ลองทำดู' : ANSWER }],
          ['cards', { items: [quiz ? QUIZ : FILES] }],
          ['check', { ungrounded: [], invalidCitations: [] }], ['done', { ms: 900, model: 'primary' }],
        ]) });
      }
      return true;
    });
    void now;
    return said;
  },
  async ready(page) { return page.evaluate(() => Boolean(document.querySelector('#root')?.innerText.trim())).catch(() => false); },
  async act(page, what, said) {
    said.mode = what;
    const box = page.locator('textarea').first();
    await box.fill('ระยะฟักตัวของโรคพิษสุนัขบ้าในสุนัขนานแค่ไหน แล้วดูอาการอย่างไร');
    await page.locator('button.send').first().click();
    await page.locator({ ask: 'table', quiz: 'text=Lyssavirus', fail: 'text=ระบบตอบไม่ได้ในตอนนี้' }[what]).first().waitFor({ timeout: 15_000 });
  },
};
