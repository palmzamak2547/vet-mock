// The pieces every page of the clinical calculator is made of: a field with its unit, an answer with its sum
// written out, a small table, a syringe filled to the volume.
import { useId } from 'react';
import { show, syringeFor } from '../../lib/vet-calc.js';

export function Field({ label, unit, value, onChange, placeholder }) {
  const id = useId();
  return (
    <div className="vmx-calc-field">
      <label htmlFor={id}>{label}</label>
      <span className="vmx-calc-input" style={unit ? { '--u': unit.length } : undefined}>
        <input id={id} type="number" inputMode="decimal" min="0" step="any" value={value} placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)} />
        {unit && <span aria-hidden="true">{unit}</span>}
      </span>
    </div>
  );
}

/** A number that answers the page. Without one it says what is still missing, never a dash. */
export function Answer({ label, value, unit, sum, missing = 'ใส่ตัวเลขด้านบน', small = false }) {
  const has = value !== null && value !== undefined && value !== '';
  return (
    <div className={`vmx-calc-answer${small ? ' is-small' : ''}${has ? '' : ' is-waiting'}`}>
      <span className="vmx-calc-answer-label">{label}</span>
      {has
        ? <span className="vmx-calc-answer-value"><b translate="no">{typeof value === 'number' ? show(value) : value}</b> <span>{unit}</span></span>
        : <span className="vmx-calc-answer-value"><span>{missing}</span></span>}
      {sum && <span className="vmx-calc-sum">{sum}</span>}
    </div>
  );
}

/** A slot in a written-out sum: the student's number once it is there, the name of it until then. */
export const Slot = ({ value, name }) => (value > 0 || value === 0 ? <b translate="no">{show(value)}</b> : <i>{name}</i>);

export const Note = ({ children }) => <div className="vmx-calc-note">{children}</div>;

/** Choices side by side, one of them on. */
export function Choice({ label, options, value, onChange }) {
  return (
    <div className="vmx-calc-choice" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

const TICKS = 10;
/** The volume in the smallest common syringe that holds it. */
export function Syringe({ ml }) {
  const size = syringeFor(ml);
  if (!(ml > 0)) return null;
  if (!size) return <p className="vmx-calc-syringe-note">{`มากกว่า 50 mL ต้องดูดหลายครั้ง`}</p>;
  const [x0, x1] = [40, 230];
  const at = x0 + ((x1 - x0) * ml) / size;
  return (
    <figure className="vmx-calc-syringe">
      <svg viewBox="0 0 320 56" role="img" aria-label={`ไซริงจ์ ${size} mL ดูดถึงขีด ${show(ml)} mL`}>
        <path className="needle" d="M4 28h24" />
        <path className="hub" d="M28 22h12v12H28z" />
        <rect className="fluid" x={x0} y="14" width={Math.max(1, at - x0)} height="28" />
        <rect className="barrel" x={x0} y="13" width={x1 - x0} height="30" rx="4" />
        {Array.from({ length: TICKS - 1 }, (_, i) => {
          const x = x0 + ((x1 - x0) * (i + 1)) / TICKS;
          return <path key={x} className="tick" d={`M${x} 14v${(i + 1) % 5 === 0 ? 12 : 7}`} />;
        })}
        <path className="plunger" d={`M${at} 15v26M${at} 28H${at + 76}M${at + 76} 16v24`} />
      </svg>
      <figcaption>{`ไซริงจ์ ${size} mL`}</figcaption>
    </figure>
  );
}
