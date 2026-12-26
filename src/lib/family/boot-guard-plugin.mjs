// Puts boot-guard.js where every entry page asks for it: the comment <!--boot-guard--> in its head, above the
// app's own script. vetmock.com takes the code in the page, so it costs no request and cannot be lost itself;
// the other three allow no script inside a page (their Content-Security-Policy) and take it as a file.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const SOURCE = fileURLToPath(new URL('./boot-guard.js', import.meta.url));
export const MARK = '<!--boot-guard-->';
export const FILE = 'boot-guard.js';

/** @param {{ transform: (code: string, name: string, options: object) => Promise<{ code: string }>, inline?: boolean }} options */
export function bootGuard({ transform, inline = false }) {
  const code = async () => (await transform(fs.readFileSync(SOURCE, 'utf8'), FILE, { minify: true, target: 'es5', legalComments: 'none', charset: 'utf8', sourcemap: false })).code.trim();
  const serve = (server) => {
    server.middlewares.use((req, res, next) => {
      if ((req.url || '').split('?')[0] !== `/${FILE}`) { next(); return; }
      code().then((body) => { res.setHeader('Content-Type', 'text/javascript'); res.end(body); }, next);
    });
  };
  return {
    name: 'vmx-boot-guard',
    transformIndexHtml: {
      order: 'pre',
      async handler(html, { path }) {
        const app = html.indexOf('<script type="module"');
        const at = html.indexOf(MARK);
        if (at < 0 || at > app) throw new Error(`${path}: ${MARK} has to stand above the app's script`);
        return html.replace(MARK, inline ? `<script>${await code()}</script>` : `<script src="/${FILE}"></script>`);
      },
    },
    ...(inline ? {} : {
      configureServer: serve,
      async generateBundle() { this.emitFile({ type: 'asset', fileName: FILE, source: await code() }); },
    }),
  };
}
