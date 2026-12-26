// What the two halves of ui-en.js are to the type check (scripts/english-first-plugin.mjs makes them in a build).
declare module '*/ui-en.js?first' {
  const words: Record<string, string | { one: string, other: string }>;
  export default words;
}
declare module '*/ui-en.js?rest' {
  const words: Record<string, string | { one: string, other: string }>;
  export default words;
}
