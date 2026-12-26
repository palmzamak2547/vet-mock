// Where a question comes from ("สไลด์ หน้า 4") is written under it by the page, and read in English through the dictionary
// of the interface, not through the question's own English. This says which of those lines have none there yet.
import UI_EN from '../../src/data/ui-en.js';
import { humanSource } from '../../src/lib/source-label.js';
import { readableSource, sourceLineAfterAnswer } from '../../src/lib/source-line.js';
import { compileDictionary, translateString } from '../../src/lib/ui-translate.js';
import { THAI } from './question-en.mjs';

const dict = compileDictionary(UI_EN);
export const thaiSourceLines = (questions) => [...new Set(questions.flatMap((q) => [sourceLineAfterAnswer(q), q.source && readableSource(humanSource(q.source))]))]
  .filter((line) => line && THAI.test(translateString(line, dict) ?? line));
