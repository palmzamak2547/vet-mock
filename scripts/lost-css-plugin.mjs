// The build's own loader notes a stylesheet as asked for before it has arrived, and never asks twice. One lost on a
// weak signal stayed lost for the life of the page: the page that needs it either could not open or opened bare.
// Here a stylesheet that fails is taken out of that note, with its dead <link>, so the next load asks again.
const HELPER = 'vite/preload-helper';
const FAILS = /\(\) => rej\(new Error\(`Unable to preload CSS for \$\{dep\}`\)\)/;

export function forgetLostCss() {
  return {
    name: 'vmx-forget-lost-css',
    apply: 'build',
    transform(code, id) {
      if (!id.includes(HELPER) || !code.includes('Unable to preload CSS')) return null;
      if (!FAILS.test(code) || !/\bseen\b/.test(code)) this.error('the build\'s stylesheet loader has changed: scripts/lost-css-plugin.mjs has to be read again');
      return { code: code.replace(FAILS, (rej) => rej.replace('() => ', '() => { delete seen[dep]; link.remove(); ') + '; }'), map: null };
    },
  };
}
