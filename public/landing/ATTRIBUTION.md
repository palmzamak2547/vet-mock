# Landing images: sources and rights

## vetxray-canine-cardiomegaly-*.webp

Canine lateral thoracic radiograph, labelled "cardiomegaly" by the dataset's annotators.
From VetXRay: 9,882 manually annotated canine and feline thoracic radiographs, Zenodo,
https://doi.org/10.5281/zenodo.19051776 (record https://zenodo.org/records/19051776).
License: Creative Commons Attribution 4.0 International (CC BY 4.0),
https://creativecommons.org/licenses/by/4.0/

Changes: rendered from the DICOM held for the Practical Imaging Lab (case
`vetxray-canine-cardiomegaly`) with the file's own window, resized to 1600 and 960 px
wide and saved as WebP. No identifiers are present in the file or the pixels. The label is
the dataset's annotation; the landing page says so and does not add a diagnosis of its own.

## Fonts

`/fonts/noto-serif-thai-var.woff2` is the Thai subset of Noto Serif Thai (variable weight
300 to 900), SIL Open Font License 1.1, see `/fonts/noto-serif-thai-OFL.txt`.

## horse-xray.webp, dog-xray.webp

Stills of the two skulls the page draws from its own 3D models, made by
`npm run landing:pictures` with the page's renderer, at the pose each one turns from.

- Horse: Edinburgh University skull from a CT scan, the Atlas model
  `equine-skull-edinburgh`. Source, licence and changes: `/atlas/ATTRIBUTION.md`.
- Dog: NIH 3D, 3DPX-000282, from a CT scan, the Atlas model `canine-skull-nih282`,
  public domain (CC0 1.0).

## app-*-light.webp, app-*-dark.webp

Five screens of VetMock itself on a phone, made by `npm run landing:pictures` from a local
build with a modelled student. The numbers in them belong to nobody. Our own work.
