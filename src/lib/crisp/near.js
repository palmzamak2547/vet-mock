// The crisp copy of a picture that the screen shows larger than its own points: made on this device from the file that is
// already here, so it costs no download. Asked for by components/PictureStage.jsx and family/PictureSheet.jsx.

/** A larger picture is sharp as it is, and four times its points would be much for a phone's memory. */
const MOST = 1_100_000;

const helper = () => new Worker(new URL('./crisp-worker.js', import.meta.url), { type: 'module', name: 'crisp' });

/** Paints the crisp copy of `img` on `canvas`, once `before()` lets it. Answers false where there is none to make: the
 *  picture stays as it is. */
export async function paintCrisp(img, canvas, signal, { before, makeWorker = helper } = {}) {
  const { naturalWidth: width = 0, naturalHeight: height = 0 } = img || {};
  if (!width || !height || width * height > MOST || signal.aborted) return false;
  // Read from a canvas of its own, kept in the computer's memory: fetching points back from the graphics card is slow.
  const table = document.createElement('canvas'), pen = table.getContext('2d', { willReadFrequently: true });
  table.width = width;
  table.height = height;
  const read = () => {
    // A picture may be clear in places; it stands on white wherever it is enlarged.
    pen.fillStyle = 'white';
    pen.fillRect(0, 0, width, height);
    pen.drawImage(img, 0, 0, width, height);
    // Another site's picture may be shown but not read: this throws, and the caller leaves it as it is.
    return pen.getImageData(0, 0, width, height).data;
  };
  let data = read();
  // Safari, when it is busy, draws nothing for a picture that is already on the screen: a while later it does.
  for (let again = 0; again < 10 && data.every((v) => v === 255); again += 1) {
    await new Promise((resolve) => { setTimeout(resolve, 100); });
    if (signal.aborted) return false;
    data = read();
  }
  table.width = 0;
  const worker = makeWorker();
  try {
    const made = await new Promise((resolve, reject) => {
      worker.onmessage = (event) => resolve(event.data);
      worker.onerror = () => reject(new Error('the crisp copy was not made'));
      signal.addEventListener('abort', () => resolve(null), { once: true });
      worker.postMessage({ data, width, height }, [data.buffer]);
    });
    if (!made) return false;
    await before?.();
    if (signal.aborted) return false;
    canvas.width = made.width;
    canvas.height = made.height;
    canvas.getContext('2d').putImageData(new ImageData(made.data, made.width, made.height), 0, 0);
    return true;
  } finally { worker.terminate(); }
}
