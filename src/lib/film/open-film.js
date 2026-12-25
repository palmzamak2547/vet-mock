// The page's side of film-worker.js: open a DICOM file, ask for it in some
// light, close it.

/** One worker for one film. `Worker` can be handed in by a test. */
export function openFilm(file, makeWorker = () => new Worker(new URL('./film-worker.js', import.meta.url), { type: 'module', name: 'film' })) {
  const worker = makeWorker();
  const waiting = new Map();
  let next = 0;
  let closed = false;

  const settle = (id, how, value) => {
    const entry = waiting.get(id);
    if (!entry) return;
    waiting.delete(id);
    entry[how](value);
  };
  const failAll = (why) => { for (const id of [...waiting.keys()]) settle(id, 'reject', new Error(why)); };
  worker.addEventListener('message', ({ data }) => {
    if (!data?.film) return;
    if (data.failed) settle(data.id, 'reject', new Error(data.failed));
    else settle(data.id, 'resolve', data.value);
  });
  // The worker's own file did not come (offline, or an old page after a release).
  worker.addEventListener('error', (event) => failAll(event?.message || 'the film reader did not start'));

  const ask = (message, transfer = []) => new Promise((resolve, reject) => {
    if (closed) { reject(new Error('closed')); return; }
    next += 1;
    waiting.set(next, { resolve, reject });
    worker.postMessage({ ...message, id: next }, transfer);
  });

  const opened = file.arrayBuffer().then((buffer) => ask({ film: 'open', buffer }, [buffer]));

  // While a finger moves the light, asks come faster than pictures: the newest
  // one waits and the ones between are dropped.
  let painting = false;
  let queued = null;
  const paintNow = (job) => {
    painting = true;
    ask({ film: 'paint', ...job.light }).then(job.resolve, job.reject).finally(() => {
      painting = false;
      const then = queued;
      queued = null;
      if (then) paintNow(then);
    });
  };

  return {
    opened,
    /** A picture in this light, or null when a newer ask took its place. */
    paint(light) {
      return new Promise((resolve, reject) => {
        const job = { light, resolve, reject };
        if (!painting) { paintNow(job); return; }
        queued?.resolve(null);
        queued = job;
      });
    },
    close() {
      if (closed) return;
      closed = true;
      queued?.resolve(null);
      queued = null;
      failAll('closed');
      worker.terminate();
    },
  };
}
