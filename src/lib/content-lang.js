// The language a piece of content is marked with (its `lang`): English only when it holds no Thai.
// The English interface (ui-translate.js) leaves an element with a `lang` of its own as it is written.
export const langOf = (text) => (/[\u0E00-\u0E7F]/.test(text) || !/[A-Za-z]/.test(text) ? 'th' : 'en');
