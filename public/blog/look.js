// The theme and the language the student chose in the app, set before the first paint. The app keeps both in
// localStorage as JSON (vmx-theme, vmx-lang); the ไทย/EN pair here writes the same key, so the choice holds there too.
(function (d) {
  var root = d.documentElement;
  function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; } }
  var theme = read('vmx-theme');
  if (theme !== 'light' && theme !== 'dark') theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  root.setAttribute('data-theme', theme);
  root.style.colorScheme = theme;
  var titles = null;
  function speak(lang) {
    root.lang = lang === 'en' ? 'en' : 'th';
    var title = d.querySelector('title');
    if (title && !titles) titles = { th: title.textContent, en: title.getAttribute('data-en') };
    if (title && titles.en) title.textContent = titles[root.lang];
    d.querySelectorAll('[data-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === root.lang)); });
  }
  speak(read('vmx-lang'));
  d.addEventListener('DOMContentLoaded', function () {
    speak(root.lang);
    d.querySelectorAll('[data-lang]').forEach(function (b) {
      b.addEventListener('click', function () {
        var lang = b.getAttribute('data-lang');
        try { localStorage.setItem('vmx-lang', JSON.stringify(lang)); } catch (_) { /* this visit only */ }
        speak(lang);
      });
    });
  });
})(document);
