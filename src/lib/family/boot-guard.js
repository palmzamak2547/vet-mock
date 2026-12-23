// What a page shows when its first files never arrive. Runs before the app of each of the four sites
// (boot-guard-plugin.mjs puts it there) and knows nothing of it.
//
// A browser never asks again for a module that failed, so one file lost on a weak signal left an empty page
// for good: no word, no button, on any of the sites (found 23 Dec 2026). Now the page is loaded again once by
// itself, which also picks up a deploy that replaced the files; after that it says so and offers a button.
// Once the app draws, this only waits: React takes everything off the page when a screen fails with nothing to
// catch it (Research, whose workspace file was lost), and then the same help comes. Old browsers read it too:
// no new syntax.
(function (w, d) {
  var KEY = 'vmx-boot-again';
  var AGAIN_MS = 60000; // one reload by itself in this time, so a file that is really gone cannot loop
  var LATE_MS = 15000;
  var started = false; // the app stands on the page now
  var dropped = false; // a file of the app was lost on this visit
  var leaving = false;
  var box = null;

  function saved(key) { try { return w.localStorage.getItem(key) || ''; } catch (e) { return ''; } }
  var english = /^"?en"?$/.test(saved('vmx-lang')) || /"lang":"en"/.test(saved('vmx-research-prefs-v1'));
  var WORDS = english ? {
    lost: ['This page did not load', 'The connection dropped while it was loading.'],
    offline: ['You are offline', 'This page opens by itself when you are back online.'],
    late: ['Taking longer than usual', 'The connection may be slow. You can wait or try again.'],
    broken: ['This page did not open', 'Try again. If it still does not open, update your browser.'],
    again: 'Try again'
  } : {
    lost: ['เปิดหน้านี้ไม่ครบ', 'เน็ตหลุดระหว่างโหลด'],
    offline: ['ยังไม่มีอินเทอร์เน็ต', 'กลับมาออนไลน์แล้วหน้านี้จะเปิดให้เอง'],
    late: ['โหลดนานกว่าปกติ', 'เน็ตอาจช้าอยู่ รอต่อหรือลองใหม่ก็ได้'],
    broken: ['เปิดหน้านี้ไม่สำเร็จ', 'ลองใหม่อีกครั้ง ถ้ายังไม่ได้ ให้อัปเดตเบราว์เซอร์'],
    again: 'ลองใหม่'
  };

  // __vmxMoving: the old address is handing a student's work to the new one, and the page stays empty meanwhile.
  function idle() { return started || leaving || w.__vmxMoving; }
  function reload() { leaving = true; w.location.reload(); }
  function put(tag, css, text) { var el = d.createElement(tag); el.style.cssText = css; if (text) el.textContent = text; return el; }

  function show(kind) {
    if (idle() || !d.body) return;
    if (kind === 'lost' && w.navigator.onLine === false) kind = 'offline';
    if (box) box.parentNode.removeChild(box);
    var theme = d.documentElement.getAttribute('data-theme');
    box = put('div', 'position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px 24px calc(24px + env(safe-area-inset-bottom));'
      + 'background:Canvas;color:CanvasText;color-scheme:' + (theme === 'dark' || theme === 'light' ? theme : 'light dark')
      + ';font:16px/1.6 Sarabun,Anuphan,system-ui,sans-serif;text-align:center');
    box.setAttribute('role', 'alert');
    box.id = 'vmx-boot-guard';
    var card = put('div', 'max-width:320px');
    card.appendChild(put('p', 'margin:0;font-size:20px;font-weight:600', WORDS[kind][0]));
    card.appendChild(put('p', 'margin:4px 0 20px', WORDS[kind][1]));
    var button = put('button', 'min-height:48px;padding:0 28px;border:0;border-radius:12px;background:CanvasText;color:Canvas;font:inherit;font-weight:600;cursor:pointer', WORDS.again);
    button.type = 'button';
    button.onclick = reload;
    card.appendChild(button);
    box.appendChild(card);
    d.body.appendChild(box);
  }

  function lost(kind) {
    if (idle()) return;
    var last = Date.now();
    try { last = Number(w.sessionStorage.getItem(KEY)) || 0; } catch (e) { /* storage refused: no way to count, so no reload */ }
    if (w.navigator.onLine === false || Date.now() - last < AGAIN_MS) { show(kind); return; }
    // A second's pause: long enough for a signal to come back, and for a page that is being left to be gone.
    w.setTimeout(function () {
      if (idle()) return;
      try { w.sessionStorage.setItem(KEY, String(Date.now())); } catch (e) { show(kind); return; }
      reload();
    }, 1000);
  }

  w.addEventListener('error', function (e) {
    var el = e.target;
    var url = String(el === w ? e.filename : (el && (el.src || el.href)) || '');
    if (url.indexOf(w.location.origin + '/assets/') !== 0) return;
    if (el === w) { w.setTimeout(function () { if (!box) show('broken'); }, 3000); return; } // the app itself threw: too old a browser
    dropped = true;
    if (el.tagName === 'SCRIPT' ? el.type === 'module' : el.tagName === 'LINK' && el.rel === 'stylesheet') lost('lost');
  }, true);
  w.addEventListener('pagehide', function () { leaving = true; });
  w.addEventListener('pageshow', function () { leaving = false; });
  w.addEventListener('online', function () { if (box && !idle()) reload(); });
  w.setTimeout(function () { if (!box) show('late'); }, LATE_MS);

  d.addEventListener('DOMContentLoaded', function () {
    var root = d.getElementById('root');
    if (!root || !w.MutationObserver) { started = true; return; }
    function look() {
      var was = started;
      // What the page itself wrote there to say it is opening (data-boot, atlas.html) is not the app.
      started = root.childNodes.length > 0 && !root.querySelector('[data-boot]');
      if (started && box) { box.parentNode.removeChild(box); box = null; }
      if (was && !started) lost(dropped ? 'lost' : 'broken');
    }
    new w.MutationObserver(look).observe(root, { childList: true });
    look(); // the app may have drawn before this: its script runs ahead of DOMContentLoaded
  });
})(window, document);
