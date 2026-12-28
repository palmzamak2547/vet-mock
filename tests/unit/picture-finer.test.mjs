// A page of a book is drawn again with more pixels when a student brings it so near that the first drawing would blur
// (src/components/PictureStage.jsx), once, and never for a picture that has pixels enough.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { bundleModule, findAll, installDom, mountElement, reactProps, stubModule } from './helpers/mini-dom.mjs';

let dom, bundle, mod;
before(async () => {
  dom = installDom();
  globalThis.window.devicePixelRatio = 3;
  bundle = await bundleModule({
    prefix: 'picture-finer-',
    contents: "export { default as PictureStage } from './src/components/PictureStage.jsx';\nexport { hand } from './src/hooks/useZoom.js';",
    plugins: [
      stubModule(/\.css$/, ''),
      stubModule(/hooks\/useZoom\.js$/, 'export const hand = { now: { k: 0.3 }, fit() {}, show() {} };\nexport const useZoom = (asked) => { hand.asked = asked; return hand; };\nexport default useZoom;'),
    ],
  });
  mod = bundle.mod;
});
after(() => { bundle?.dispose(); dom?.restore(); });

const pictures = (container) => findAll(container, (n) => n.tagName === 'IMG').map((n) => n.getAttribute('src'));

test('a page brought near is drawn once more, with the pixels the screen now asks for', async (t) => {
  let asks = 0;
  const picture = { src: '/page.webp', width: 960, height: 540, finer: async () => { asks += 1; return 'blob:sharper'; } };
  const { container } = await mountElement(t, mod, dom.document, mod.createElement(mod.PictureStage, { picture, label: 'สไลด์' }));
  const [img] = findAll(container, (n) => n.tagName === 'IMG');
  await mod.act(async () => { reactProps(img).onLoad({ target: { naturalWidth: 1280, naturalHeight: 720 } }); });
  const look = (k) => mod.act(async () => { mod.hand.now = { k }; mod.hand.asked.onLook?.(); });
  await look(0.5); // 960 x 0.5 x 3 = 1,440 pixels of the screen for 1,280 of the file
  assert.equal(asks, 0);
  await look(1);
  assert.equal(asks, 1);
  assert.deepEqual(pictures(container), ['/page.webp', 'blob:sharper']);
  await look(2);
  assert.equal(asks, 1);
});
