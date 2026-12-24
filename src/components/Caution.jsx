import NavIcon from './NavIcon.jsx';

/** A warning in a line of text: the triangle the rest of the app draws, beside
 *  words that wrap clear of it. An emoji here was a colour picture whose shape
 *  changed from phone to phone, and a screen reader read its name first. */
export default function Caution({ children, className = '' }) {
  return (
    <span className={`vmx-caution ${className}`.trim()}>
      <NavIcon name="caution" size={16} />
      <span>{children}</span>
    </span>
  );
}
