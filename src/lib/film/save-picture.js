// The film as it stands on the screen, with what was measured on it, as one
// PNG. An SVG loaded as a picture knows nothing of the page's stylesheet, so
// each drawn part takes the look it has now along with it.

const LOOK = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'paint-order', 'opacity', 'font', 'transform', 'vector-effect', 'visibility', 'display'];

function pictureOf(svg, width, height) {
  const copy = svg.cloneNode(true);
  const from = svg.querySelectorAll('*');
  copy.querySelectorAll('*').forEach((el, i) => {
    const look = getComputedStyle(from[i]);
    // Some browsers read a `transform` attribute into the computed style, others do not: the attribute stays as it is.
    const names = el.hasAttribute('transform') ? LOOK.filter((name) => name !== 'transform') : LOOK;
    el.setAttribute('style', names.map((name) => `${name}:${look.getPropertyValue(name)}`).join(';'));
    el.removeAttribute('class');
  });
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(width));
  copy.setAttribute('height', String(height));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml;charset=utf-8' }));
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('the marks could not be drawn'));
    image.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}

/** `stage` is the light box on the page, `film` the canvas in it, `view` where it stands; `credit` is written under it. */
export async function filmPicture({ stage, film, view, size, credit = '' }) {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const dense = Math.max(2, window.devicePixelRatio || 1);
  const foot = credit ? 28 : 0;
  const out = document.createElement('canvas');
  out.width = Math.round(width * dense);
  out.height = Math.round((height + foot) * dense);
  const pen = out.getContext('2d');
  pen.scale(dense, dense);
  pen.fillStyle = 'black';
  pen.fillRect(0, 0, width, height + foot);
  pen.save();
  pen.beginPath();
  pen.rect(0, 0, width, height);
  pen.clip();
  pen.drawImage(film, view.x, view.y, size.width * view.k, size.height * view.k);
  const marks = stage.querySelector('svg');
  if (marks?.querySelector('circle')) pen.drawImage(await pictureOf(marks, width, height), 0, 0, width, height);
  pen.restore();
  if (credit) {
    pen.fillStyle = 'white';
    pen.font = `13px ${getComputedStyle(document.body).fontFamily}`;
    pen.textBaseline = 'middle';
    pen.fillText(credit, 10, height + foot / 2, width - 20);
  }
  return new Promise((resolve, reject) => { out.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no picture came out'))), 'image/png'); });
}

export function keepFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
