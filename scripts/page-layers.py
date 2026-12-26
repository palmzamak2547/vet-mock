"""Every page of every library document as a picture, its lines of text and its figures (docs/PAGE-LAYERS.md).

  python -I scripts/page-layers.py make <file.pdf>... --out DIR     the layers of files on this disk
  python -I scripts/page-layers.py plan --data ROOT [--sample 20]   what is missing, what it weighs, nothing sent
  python -I scripts/page-layers.py run  --data ROOT --go [--limit N] [--workers 4]
  python -I scripts/page-layers.py prune --data ROOT [--go]         folders of documents that are served no more
  python -I scripts/page-layers.py selftest

One document is one folder, named by the first 16 characters of its file's sha256:
  pNNN.webp    the page, 1280 px across (a tall page: 1800 px at most down), what answer evidence has always shown
  tNNN.webp    the page, 320 px across, for a list or a strip of pages
  text.json    {v, p: [[[x, y, w, h, words], ...], ...]}: the lines of each page, boxes in thousandths of the page
  pages.json   {v, n, p: [[w, h, figures, ok], ...]}: the size of each picture, the boxes of the figures on it, and
               whether its text reads clean. It is written last, so a folder that has it is whole.

run asks the database (read only) which PDFs a member is served, leaves out the ones that have their layers, and
sends the rest to R2 beside the pages answer evidence put there. A run that stops goes on from where it was. It
changes nothing in the database. Without --go it is a plan.

ROOT is the evidence pipeline's folder, outside every checkout: folder.txt holds the secret folder's name.
Env for plan, run and prune: SUPABASE_ACCESS_TOKEN, CLOUDFLARE_API_TOKEN, R2_ACCOUNT_ID.
"""
import concurrent.futures as cf
import hashlib
import importlib.util
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
V = 1
WIDTH, LONG_SIDE, QUALITY = 1280, 1800, 72     # the same three as scripts/evidence/pages.py: one picture, two users
THUMB, THUMB_QUALITY = 320, 60
BUCKET = 'vetmock-evidence'
FIG_MIN, FIG_MAX = 0.03, 0.92                  # of the page: a smaller picture is an ornament, a larger one the page itself
TEMPLATE_SHARE = 0.3                           # a picture in one place on this many pages is the deck's template


def beside(name, path):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, path))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def arg(name, default=None):
    for i, a in enumerate(sys.argv):
        if a == f'--{name}' and i + 1 < len(sys.argv):
            return sys.argv[i + 1]
        if a.startswith(f'--{name}='):
            return a.split('=', 1)[1]
    return default


# ---------- one document ----------
def per_mille(box, w, h):
    x0, y0, x1, y1 = max(0, box[0]), max(0, box[1]), min(w, box[2]), min(h, box[3])
    left, top = round(x0 / w * 1000), round(y0 / h * 1000)
    return [left, top, round(x1 / w * 1000) - left, round(y1 / h * 1000) - top]


def merge(boxes, gap=8):
    """Boxes that touch or overlap are one figure: a photograph pasted in strips, a label laid on its picture."""
    out = [list(b) for b in boxes]
    joined = True
    while joined:
        joined = False
        for i in range(len(out)):
            for j in range(i + 1, len(out)):
                a, b = out[i], out[j]
                if a[0] - gap <= b[0] + b[2] and b[0] - gap <= a[0] + a[2] and a[1] - gap <= b[1] + b[3] and b[1] - gap <= a[1] + a[3]:
                    x, y = min(a[0], b[0]), min(a[1], b[1])
                    out[i] = [x, y, max(a[0] + a[2], b[0] + b[2]) - x, max(a[1] + a[3], b[1] + b[3]) - y]
                    del out[j]
                    joined = True
                    break
            if joined:
                break
    return sorted(out, key=lambda b: (b[1], b[0]))


def figures(placed):
    """[[(box, picture), ...] of a page, ...] -> the figures of each page, without the deck's own template.

    The template is the same picture at the same place: another photograph in the place of the last one is a figure."""
    seen = {}

    def key(b, picture):
        return (picture, *(round(v / 10) for v in b))
    for page in placed:
        for k in {key(*one) for one in page}:
            seen[k] = seen.get(k, 0) + 1
    often = {k for k, n in seen.items() if len(placed) >= 4 and n / len(placed) >= TEMPLATE_SHARE}
    out = []
    for page in placed:
        own = [b for b, picture in page if key(b, picture) not in often and b[2] > 0 and b[3] > 0]
        out.append([b for b in merge(own) if FIG_MIN <= b[2] * b[3] / 1e6 <= FIG_MAX])
    return out


def make(data, out, pages_py):
    """The layers of one PDF written into out/<sha16>/. Returns [sha16, pages, bytes of the pictures]."""
    import fitz
    from PIL import Image
    sha = hashlib.sha256(data).hexdigest()[:16]
    home = os.path.join(out, sha)
    if os.path.exists(os.path.join(home, 'pages.json')):
        rec = json.load(open(os.path.join(home, 'pages.json'), encoding='utf-8'))
        if rec.get('v') == V:
            return sha, rec['n'], sum(os.path.getsize(os.path.join(home, f)) for f in os.listdir(home) if f.endswith('.webp'))
    os.makedirs(home, exist_ok=True)
    doc = fitz.open(stream=data, filetype='pdf')
    cache, text, placed, sizes, weight = {}, [], [], [], 0
    for page in doc:
        w, h = page.rect.width, page.rect.height
        lines, ok = pages_py.page_lines(doc, page, cache)
        text.append([[*per_mille(l[:4], w, h), l[4]] for l in lines] if ok else [])
        boxes = []
        for info in page.get_image_info(hashes=True):
            r = fitz.Rect(info['bbox']) * page.rotation_matrix
            r.normalize()
            if r.x1 > 0 and r.y1 > 0 and r.x0 < w and r.y0 < h:
                boxes.append((per_mille(r, w, h), info['digest'].hex()))
        placed.append(boxes)
        z = min(WIDTH / w, LONG_SIDE / max(w, h))
        pix = page.get_pixmap(matrix=fitz.Matrix(z, z), alpha=False)
        img = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
        n = page.number + 1
        for name, picture, quality in ((f'p{n:03d}', img, QUALITY),
                                       (f't{n:03d}', img.resize((THUMB, max(1, round(img.height * THUMB / img.width))), Image.LANCZOS), THUMB_QUALITY)):
            path = os.path.join(home, name + '.webp')
            picture.save(path, 'WEBP', quality=quality, method=4)
            weight += os.path.getsize(path)
        sizes.append([img.width, img.height, ok])
    rec = {'v': V, 'n': doc.page_count, 'p': [[w, h, figs, ok] for (w, h, ok), figs in zip(sizes, figures(placed))]}
    for name, value in (('text.json', {'v': V, 'p': text}), ('pages.json', rec)):   # pages.json last: it says the rest is here
        with open(os.path.join(home, name + '.tmp'), 'w', encoding='utf-8') as f:
            json.dump(value, f, ensure_ascii=False, separators=(',', ':'))
        os.replace(os.path.join(home, name + '.tmp'), os.path.join(home, name))
    return sha, doc.page_count, weight


# ---------- the library ----------
def secret_folder(root):
    folder = (os.environ.get('VMX_EVIDENCE_FOLDER') or open(os.path.join(root, 'folder.txt'), encoding='utf-8').read()).strip()
    if not re.fullmatch('[0-9a-f]{32}', folder):
        sys.exit('ROOT/folder.txt must hold the 32 hex characters of the image folder')
    return folder


def r2(method, key, body=None, headers=None):
    u = (f"https://api.cloudflare.com/client/v4/accounts/{os.environ['R2_ACCOUNT_ID']}/r2/buckets/{BUCKET}/objects/"
         f"{urllib.parse.quote(key, safe='/')}")
    for attempt in range(4):
        req = urllib.request.Request(u, data=body, method=method, headers={'Authorization': 'Bearer ' + os.environ['CLOUDFLARE_API_TOKEN'], **(headers or {})})
        try:
            with urllib.request.urlopen(req, timeout=120) as res:
                return res.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if attempt == 3 or e.code in (401, 403):
                raise
        except urllib.error.URLError:
            if attempt == 3:
                raise
        time.sleep(2 * (attempt + 1))


def served(library):
    """The PDFs a signed-in member can open (the two statuses of the library's own rule): never one held for personal data, never one taken off the shelf."""
    return library.sql("select d.sha256_16 as sha, min(d.storage_key) as key, max(d.page_count) as pages from library_docs d "
                       "where d.status in ('public', 'restricted') and d.text_status is distinct from 'pii_held' and d.text_status is not null "
                       "and d.text_status <> 'unreadable' and d.mime = 'application/pdf' and d.storage_provider = 'r2' "
                       "and d.sha256_16 is not null group by 1 order by 3 nulls last, 1")


def ledger(root):
    path = os.path.join(root, 'layers.json')
    return json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}


def keep(root, have):
    path = os.path.join(root, 'layers.json')
    with open(path + '.tmp', 'w', encoding='utf-8') as f:
        json.dump(have, f)
    os.replace(path + '.tmp', path)


def directory(have):
    """The list a browser reads once: the first 8 characters of each document that has its layers, end to end."""
    return ''.join(sorted(s[:8] for s, v in have.items() if v == V)).encode()


HELD = {'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable'}


def send(root, folder, sha, workers=8):
    home = os.path.join(root, 'layers', sha)
    names = sorted(os.listdir(home), key=lambda n: (n == 'pages.json', n))

    def put(name):
        body = open(os.path.join(home, name), 'rb').read()
        r2('PUT', f'e/{folder}/{sha}/{name}', body, HELD if name.endswith('.webp') else {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=86400'})
        return len(body)
    with cf.ThreadPoolExecutor(workers) as ex:
        total = sum(ex.map(put, names[:-1]))
    return total + put(names[-1])


def work(job):
    """One document in a process of its own: a broken file ends its own reading, not the run."""
    root, row = job
    library, pages_py = beside('library_pages', 'library-pages.py'), beside('evidence_pages', 'evidence/pages.py')
    try:
        data = library.r2_get(row['key'])
        sha, n, weight = make(data, os.path.join(root, 'layers'), pages_py)
        return row['sha'], n, weight, '' if sha == row['sha'] else f'the file is {sha}, the shelf says {row["sha"]}'
    except Exception as e:  # noqa: BLE001 the run goes on, and says which one it could not read
        return row['sha'], 0, 0, str(e)[:160]


def run(root, go):
    evidence = beside('evidence_pages', 'evidence/pages.py')
    evidence.assert_private(root)
    library = beside('library_pages', 'library-pages.py')
    have = ledger(root)
    rows = served(library)
    todo = [r for r in rows if have.get(r['sha']) != V]
    pages = sum(r['pages'] or 0 for r in todo)
    print(f'{len(rows)} documents served, {len(todo)} without their layers, {pages:,} pages')
    if not go:
        sample = int(arg('sample', '0'))
        if not sample or not todo:
            print('nothing was read and nothing was sent; --sample 20 makes twenty of them on this disk to weigh the rest')
            return
        step = max(1, len(todo) // sample)
        todo = todo[::step][:sample]
    todo = todo[:int(arg('limit', '0')) or None]
    folder = secret_folder(root) if go else None
    started, done, seen, weight = time.time(), 0, 0, 0
    with cf.ProcessPoolExecutor(int(arg('workers', '4'))) as ex:
        for sha, n, size, wrong in ex.map(work, [(root, r) for r in todo]):
            if wrong:
                print(f'  {sha}: {wrong}', flush=True)
                continue
            if go:
                send(root, folder, sha)
                have[sha] = V
                keep(root, have)
            done, seen, weight = done + 1, seen + n, weight + size
            print(f'  {done}/{len(todo)} {sha} {n} pages, {size / 1048576:.1f} MB', flush=True)
    if seen:
        print(f'{seen:,} pages in {time.time() - started:.0f} s, {weight / seen / 1024:.0f} KB a page; the {pages:,} would be {weight / seen * pages / 1e9:.1f} GB')
    if go:
        r2('PUT', f'e/{folder}/have.txt', directory(have), {'Content-Type': 'text/plain', 'Cache-Control': 'public, max-age=3600'})


def prune(root, go):
    library = beside('library_pages', 'library-pages.py')
    have, wanted = ledger(root), {r['sha'] for r in served(library)}
    gone = sorted(s for s in have if s not in wanted)
    print(f'{len(gone)} documents have layers and are served no more')
    if not go or not gone:
        return
    if len(gone) > 50 and '--many' not in sys.argv:
        sys.exit('that is more than 50: look at why first, then add --many')
    folder = secret_folder(root)
    for sha in gone:
        rec = json.loads(r2('GET', f'e/{folder}/{sha}/pages.json') or '{"n":0}')
        # pages.json goes first: from then on no reader is told that the folder is there.
        for name in ['pages.json', 'text.json', *(f'{k}{n:03d}.webp' for n in range(1, rec['n'] + 1) for k in 'pt')]:
            r2('DELETE', f'e/{folder}/{sha}/{name}')
        del have[sha]
        keep(root, have)
        print(f'  {sha} taken away, {rec["n"]} pages')
    r2('PUT', f'e/{folder}/have.txt', directory(have), {'Content-Type': 'text/plain', 'Cache-Control': 'public, max-age=3600'})
    print('purge the cache of slides.vetmock.com in Cloudflare: its edge keeps the pictures otherwise')


# ---------- selftest ----------
def selftest():
    import shutil
    import tempfile
    import fitz
    from PIL import Image
    assert per_mille([0, 0, 480, 270], 960, 540) == [0, 0, 500, 500]
    assert per_mille([-10, 0, 1000, 540], 960, 540) == [0, 0, 1000, 1000], 'a picture that runs over the page ends at its edge'
    assert merge([[0, 0, 100, 100], [105, 0, 100, 100], [400, 400, 50, 50]]) == [[0, 0, 205, 100], [400, 400, 50, 50]]
    logo, photo = [10, 10, 300, 200], [500, 300, 300, 300]
    assert figures([[(logo, 'a'), (photo, 'b')], *[[(logo, 'a')]] * 3]) == [[photo], [], [], []], 'the template is not a figure'
    assert figures([[(logo, 'a'), (photo, n)] for n in 'bcde']) == [[photo]] * 4, 'another photograph at the same place is a figure'
    assert figures([[([0, 0, 1000, 1000], 'a')]]) == [[]], 'a scanned page is not a figure of itself'
    assert directory({'b' * 16: V, 'a' * 16: V, 'c' * 16: 0}) == b'aaaaaaaabbbbbbbb'
    home = tempfile.mkdtemp()
    try:
        buf = io.BytesIO()
        Image.new('RGB', (400, 300), (200, 80, 80)).save(buf, 'PNG')
        doc = fitz.open()
        for n in range(2):
            page = doc.new_page(width=960, height=540)
            page.insert_text((96, 108), f'Slide {n + 1}: rumen', fontsize=32)
            if n:
                page.insert_image(fitz.Rect(480, 135, 840, 405), stream=buf.getvalue())
        data = doc.tobytes()
        pages_py = beside('evidence_pages', 'evidence/pages.py')
        sha, n, weight = make(data, home, pages_py)
        rec = json.load(open(os.path.join(home, sha, 'pages.json'), encoding='utf-8'))
        text = json.load(open(os.path.join(home, sha, 'text.json'), encoding='utf-8'))
        assert (n, rec['n'], len(rec['p'])) == (2, 2, 2) and weight > 0
        assert rec['p'][0] == [1280, 720, [], True], rec['p'][0]
        assert rec['p'][1][2] == [[500, 250, 375, 500]], rec['p'][1]
        assert text['p'][1][0][4] == 'Slide 2: rumen' and 95 <= text['p'][1][0][0] <= 105
        assert sorted(os.listdir(os.path.join(home, sha))) == ['p001.webp', 'p002.webp', 'pages.json', 't001.webp', 't002.webp', 'text.json']
        assert Image.open(os.path.join(home, sha, 't002.webp')).size == (320, 180)
        stamp = os.path.getmtime(os.path.join(home, sha, 'p001.webp'))
        assert make(data, home, pages_py)[:2] == (sha, 2) and os.path.getmtime(os.path.join(home, sha, 'p001.webp')) == stamp, 'made once'
    finally:
        shutil.rmtree(home)
    print('page-layers selftest: ok')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    root = arg('data')
    if cmd == 'selftest':
        selftest()
    elif cmd == 'make' and arg('out'):
        tool = beside('evidence_pages', 'evidence/pages.py')
        for path in [a for a in sys.argv[2:] if a.lower().endswith('.pdf')]:
            t = time.time()
            sha, n, weight = make(open(path, 'rb').read(), arg('out'), tool)
            print(f'{sha} {n} pages, {weight / n / 1024:.0f} KB a page, {(time.time() - t) / n * 1000:.0f} ms a page  {os.path.basename(path)}')
    elif cmd in ('plan', 'run') and root:
        run(root, cmd == 'run' and '--go' in sys.argv)
    elif cmd == 'prune' and root:
        prune(root, '--go' in sys.argv)
    else:
        sys.exit(__doc__)
