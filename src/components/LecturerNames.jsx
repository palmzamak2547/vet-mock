import { onlyInThai } from '../lib/lecturer-name.js';

/* A lecturer's name in running text. A name is not in the browser's Thai dictionary, so a line may
   break inside it ("เห|ตระกูล"). Each part of the name stays in one piece and the line breaks at the
   spaces. A person is one phrase, read whole by the English of the site. The title stands in a span of its own (`t`),
   so a card too narrow for it can show the name alone. */
const TITLE = /^((?:(?:ผศ|รศ|ศ|อ)\.)?(?:กิตติคุณ)?(?:น\.สพ\.|สพ\.ญ\.|นพ\.)?(?:ดร\.)?)(.*)$/;
const word = (part) => {
  const [, title, rest] = part.match(TITLE);
  return title ? [<span key="t" className="t">{title}</span>, rest] : part;
};
export default function LecturerNames({ name }) {
  return String(name || '').split(' และ ').map((person, n) => [
    n > 0 && ' และ ',
    <span key={person} data-phrase="" lang={onlyInThai(person) ? 'th' : undefined}>
      {person.split(/(\s+)/).map((part, i) => (
        /\S/.test(part) ? <span key={i} style={{ display: 'inline-block', maxWidth: '100%' }}>{word(part)}</span> : part
      ))}
    </span>,
  ]);
}
