// The question the page of answers opens at, asked for by the map on the results page (null: open on the misses).
// Read as often as React draws the page before it stands (a first draw can be thrown away), cleared once it does.
let asked = null;

export const reviewKey = (q) => `${q.subject}:${q.id}`;
export const askReviewAt = (key) => { asked = key; };
export const reviewAskedAt = () => asked;
