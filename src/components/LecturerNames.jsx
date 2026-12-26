/* A lecturer's name in running text. A name is not in the browser's Thai dictionary, so a line may
   break inside it ("เห|ตระกูล"). Each part of the name stays in one piece and the line breaks at the
   spaces. */
export default function LecturerNames({ name }) {
  return (
    <span lang="th">
      {String(name || '').split(/(\s+)/).map((part, i) => (
        /\S/.test(part) ? <span key={i} style={{ display: 'inline-block', maxWidth: '100%' }}>{part}</span> : part
      ))}
    </span>
  );
}
