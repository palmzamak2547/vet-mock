# Page layers: any page of any document, at once

Palm, 25 Dec 2026: every layer of VetMock, its assistant and whatever comes later should be able to draw any picture
and any slide of any document freely, smoothly and at once, and the same for every document that arrives in future.

Until now a page existed in one form only, inside its PDF. To show slide 41 the reader had to fetch and open the
file; the assistant could quote its words and not show it; a search hit was three lines of text. Answer evidence was
the exception: a slide an answer rests on had its picture ready in a folder, and drew in one request.

This does for every page what answer evidence does for the cited ones, in the same folder, with the same picture.

## The layers of a document

A document is its file's hash: `library_docs.sha256_16`. A page is the pair (hash, page number). Nothing else names
a page: not a slug, which can change, nor a title.

| Layer | Where | Who may read it |
|---|---|---|
| The file | R2 `vetmock-library`, through `/api/library-file` | members |
| The words, for search | `library_doc_pages`, through `library_search` | members (the function asks the wall) |
| The picture of each page, 1280 px and 320 px | `slides.vetmock.com/e/<secret>/<hash>/pNNN.webp`, `tNNN.webp` | whoever was given the address: members |
| The lines of each page with their boxes | `<hash>/text.json` | the server |
| The size of each page and the boxes of its figures | `<hash>/pages.json` | the server, and members through `/api/evidence-pass?pages=<hash>` |
| What a page means: the question it answers, the topic it teaches, the tissue it shows | `src/data/evidence/`, `library_doc_links`, `src/data/tissues*` | as each of them says |

`have.txt` in the same folder names the documents that have their layers, so nobody asks for a picture that is not
there. `pages.json` is written last: a folder that has it is whole.

## Drawing from it

| From | Call |
|---|---|
| A page of the app | `usePageLayers()` once, then `<PagePicture sha16 page ready />`; `sharp` where it stands wide enough to be read |
| The reader, while the file is on its way | `src/components/OpeningPage.jsx`: the page it will open at |
| Any other browser code | `pagePicture(sha16, page, 'small' or 'full')`, `documentPages(sha16)` in `src/lib/page-layers.js` |
| A function, the assistant | `pagesOnHand`, `pagePictureUrl`, `pageLines`, `pageRecord` in `api/_lib/page-layers.js` |
| An answer of VetMock AI | `api/_lib/ai/library.js` puts `picture` on a source and on a file, for a member's session only |

A page without its layers, a visitor outside the wall and a device offline all get the same answer: no picture, and
the words stand as they always did. No caller needs a case for it.

## A new document

`scripts/page-layers.py run --data ROOT --go` reads which PDFs a member is served, leaves out what is done, and makes
and sends the rest. It is the last step after `npm run mcv:sync` and `library-pages.py load`. It is resumable, it
writes nothing to the database, and without `--go` it only counts. `prune` takes away the folder of a document that is
served no more, because it was taken off the shelf or held for personal data.

A document held for personal data (`pii_held`) is never drawn: a page's picture shows what its text would have.

## What it weighs

Counted on 26 Dec 2026 in the library, read only: 1,782 PDFs with 70,697 pages are served to members.

| | Measured on three decks (192 pages) | For the whole library |
|---|---|---|
| Both pictures of a page | 64 to 109 KB, 74 KB on average | about 5.3 GB |
| Time to make a page, one core | 104 to 193 ms | about 2.2 hours, or 35 minutes on four |

The three decks are test files, not the library's own. `plan --data ROOT --sample 20` makes twenty real ones on the
disk and says what the rest would weigh, before anything is sent.

## Not done yet

- The pictures are not in the folder yet: `run` needs the R2 token, which only the owner's machine has.
- The assistant shows a slide beside its source. Reading the picture itself, for a slide that is all figure, comes next.
- Word, PowerPoint and image files on the shelf have no pages of their own. They need turning into PDF first.
