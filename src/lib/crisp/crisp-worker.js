// Does the sums of sums.js away from the page, so a finger on the picture never waits for them.
import { coloured, crisp } from './sums.js';

self.onmessage = ({ data }) => {
  const made = coloured(data.data) ? crisp(data) : null;
  self.postMessage(made, made ? [made.data.buffer] : []);
};
