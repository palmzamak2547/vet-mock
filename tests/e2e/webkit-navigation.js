// A goto or reload that WebKit fails with its "internal error" is tried once more; fixtures.js says where
// and why. Any other failure, and a second internal error, stand. note() keeps each sighting. goBack and
// goForward are left alone: if the step was taken before the error, a second try would take another one.
export function retryInternalNavigation(page, note) {
  for (const name of ['goto', 'reload']) {
    const real = page[name].bind(page);
    page[name] = async (...args) => {
      try {
        return await real(...args);
      } catch (error) {
        if (!/WebKit encountered an internal error/.test(String(error))) throw error;
        note(`${name}: ${String(error).split('\n')[0].slice(0, 160)}`);
        return real(...args);
      }
    };
  }
  return page;
}
