import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const landing = read('../../src/views/LandingView.jsx');
const landingBody = read('../../src/views/landing/LandingBody.jsx');
const landingMotion = read('../../src/views/landing/useLandingMotion.js');
const quests = read('../../src/components/QuestsPanel.jsx');
const executableLandingMotion = landingMotion.replace(/\/\/.*$/gm, '');

test('landing scroll state stays observer-driven and free of pointer-frame physics', () => {
  assert.match(landing, /new IntersectionObserver/);
  assert.match(executableLandingMotion, /new IntersectionObserver/);
  assert.doesNotMatch(landing, /addEventListener\(['"]scroll/);
  assert.doesNotMatch(executableLandingMotion, /addEventListener\(['"]scroll|pointermove|lp-rail|lp-spotlight/);
});

test('landing chrome uses the canonical icon component instead of interface emoji', () => {
  assert.match(landing, /<NavIcon name=\{muted \? 'speaker-off' : 'speaker'\}/);
  assert.match(landing, /<NavIcon name=\{theme === 'dark' \? 'sun' : 'moon'\}/);
  assert.match(landing, /<NavIcon name=\{mobileOpen \? 'close' : 'menu'\}/);
  assert.doesNotMatch(landing, /🔇|🔊|🌙|☀️|☰|✕/);
  assert.doesNotMatch(landingBody, /🔖/);
});

test('quest action controls keep tactile classes and the 44px touch floor', () => {
  const buttons = quests.match(/<button\b[^]*?>/g).map((b) => b.replace(/=>/g, ''));
  assert.equal(buttons.length, 3, 'take a reward, start a task, take the bonus');
  // vmx-btn is 44 px tall in styles.css; the width is held by tests/e2e/home-glance.spec.js.
  for (const b of buttons) assert.match(b, /vmx-btn[^]*vmx-press/);
  assert.doesNotMatch(quests, /style=|all:\s*['"]unset|linear-gradient|#[0-9a-fA-F]{3,6}\b/);
  // A picture is a line icon, never an emoji (until 5.357.0 each task led with one).
  assert.doesNotMatch(quests, /\p{Extended_Pictographic}/u);
});
