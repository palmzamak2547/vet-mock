// What was drawn on a sheet or on the blank board, kept until the page is left: closing the board to look something up
// in the note is not throwing the drawing away. A question's own picture starts clean each time, so that marks of an
// earlier round do not stand on it in the next one.
const kept = new Map();

export const drawingOn = (key) => kept.get(key) || [];
export const keepDrawing = (key, strokes) => { if (strokes.length) kept.set(key, strokes); else kept.delete(key); };
export const isDrawnOn = (key) => { const strokes = drawingOn(key); return strokes.length > 0 && !strokes.at(-1).clear; };
