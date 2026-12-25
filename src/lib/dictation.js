// dictation.js: what the browser's speech recognition reports, as text to add once.
//
// Two browsers, two habits. Desktop Chrome and Safari list one result per sentence and mark it final once.
// Chrome on Android, asked to go on listening, marks every guess of the same sentence final ("สวัสดี", "สวัสดีครับ",
// "สวัสดีครับผม"), so a sentence was written three times. There it listens to one sentence at a time (`continuous`
// off) and starts again by itself, and whatever grows out of the one before replaces it.

export const oneAtATime = (agent = globalThis.navigator?.userAgent || '') => /Android/i.test(agent);

/** The finished sentences of a session, a guess and the longer guess that grew out of it counted once. */
export function finished(results, from = 0) {
  const said = [];
  for (let i = from; i < results.length; i += 1) {
    if (!results[i].isFinal) continue;
    const text = results[i][0].transcript.trim();
    const last = said.at(-1);
    if (!text || last?.startsWith(text)) continue;
    if (last && text.startsWith(last)) said.pop();
    said.push(text);
  }
  return said.join(' ');
}

/** What is being heard and may still change. */
export function hearing(results) {
  let text = '';
  for (let i = 0; i < results.length; i += 1) if (!results[i].isFinal) text += results[i][0].transcript;
  return text.trim();
}
