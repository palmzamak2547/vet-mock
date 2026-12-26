// What a student has measured, drawn over the film in the film's own pixels:
// a length, an angle, the Norberg angle, the vertebral heart score. The sums
// are in lib/film/measure.js. Dots and words keep their size on the screen.
import { angleAt, isWhole, lengthWords, norbergOf } from '../../lib/film/measure.js';
import { OnFilm } from './FilmStage.jsx';

const Line = ({ from, to, ...rest }) => <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} {...rest} />;
const along = (a, b, share) => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });

/** Words beside a line, on the side of it that faces up, `share` of the way along it. */
function Beside({ from, to, share = 0.5, children }) {
  const long = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  let up = { x: (to.y - from.y) / long, y: -(to.x - from.x) / long };
  if (up.y > 0 || (up.y === 0 && up.x < 0)) up = { x: -up.x, y: -up.y };
  const side = Math.abs(up.x) < 0.35 ? 'middle' : up.x > 0 ? 'start' : 'end';
  return <OnFilm at={along(from, to, share)}><text x={up.x * 12} y={up.y * 12} dy="0.3em" textAnchor={side}>{children}</text></OnFilm>;
}

/** The angle at `corner`, as an arc with its degrees inside the opening, or beyond `b` when the opening has no room. */
function Arc({ corner, a, b, beyond = false, round = 26 }) {
  const from = Math.atan2(a.y - corner.y, a.x - corner.x);
  let turn = Math.atan2(b.y - corner.y, b.x - corner.x) - from;
  if (turn > Math.PI) turn -= 2 * Math.PI;
  if (turn < -Math.PI) turn += 2 * Math.PI;
  const at = (angle, r) => ({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
  const start = at(from, round);
  const end = at(from + turn, round);
  const word = beyond ? at(from + turn, 24) : at(from + turn / 2, round + 22);
  const words = <text x={word.x} y={word.y} dy="0.35em" textAnchor="middle">{`${angleAt(corner, a, b).toFixed(0)}°`}</text>;
  return (
    <>
      <OnFilm at={corner}>
        <path d={`M${start.x} ${start.y}A${round} ${round} 0 0 ${turn > 0 ? 1 : 0} ${end.x} ${end.y}`} />
        {!beyond && words}
      </OnFilm>
      {beyond && <OnFilm at={b}>{words}</OnFilm>}
    </>
  );
}

function Mark({ mark, spacing }) {
  const p = mark.points;
  if (mark.kind === 'length') {
    if (p.length < 2) return null;
    const { value, unit } = lengthWords(Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), spacing?.mm);
    return <><Line from={p[0]} to={p[1]} /><Beside from={p[0]} to={p[1]}>{`${value} ${unit}`}</Beside></>;
  }
  if (mark.kind === 'angle') {
    return <>{p[1] && <Line from={p[0]} to={p[1]} />}{p[2] && <><Line from={p[1]} to={p[2]} /><Arc corner={p[1]} a={p[0]} b={p[2]} /></>}</>;
  }
  if (mark.kind === 'norberg') {
    // The two hips open toward each other: on a small screen the numbers between them ran together.
    const hips = isWhole(mark) ? norbergOf(p) : null;
    return (
      <>
        {p[1] && <Line from={p[0]} to={p[1]} strokeDasharray="7 5" />}
        {hips && <><Line from={p[0]} to={hips.rims.left} /><Line from={p[1]} to={hips.rims.right} />
          <Arc corner={p[0]} a={p[1]} b={hips.rims.left} beyond /><Arc corner={p[1]} a={p[0]} b={hips.rims.right} beyond /></>}
      </>
    );
  }
  return (
    <>
      {p[1] && <><Line from={p[0]} to={p[1]} /><Beside from={p[0]} to={p[1]} share={0.18}>L</Beside></>}
      {p[3] && <><Line from={p[2]} to={p[3]} /><Beside from={p[2]} to={p[3]} share={0.18}>S</Beside></>}
      {p[5] && <g className="vmx-desk-ruler"><Line from={p[4]} to={p[5]} /></g>}
    </>
  );
}

/** `kind` is the tool in hand: what other tools have drawn steps back. */
export default function FilmMarks({ marks, spacing, held, kind }) {
  return marks.map((mark, i) => (
    <g key={i} className="vmx-desk-mark" data-back={(kind && kind !== mark.kind) || undefined}>
      <Mark mark={mark} spacing={spacing} />
      {mark.points.map((at, j) => (
        <OnFilm key={j} at={at}>
          <circle className="vmx-desk-dot" r="5" data-ruler={(mark.kind === 'vhs' && j > 3) || undefined} data-held={(held?.mark === i && held.point === j) || undefined} />
        </OnFilm>
      ))}
    </g>
  ));
}
