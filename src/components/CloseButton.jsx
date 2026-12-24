import NavIcon from './NavIcon.jsx';

/** The way out of a dialog, a sheet or a card: one look and 44 px everywhere, named for a screen reader. */
export default function CloseButton({ onClick, label = 'ปิด', className = '', size = 20 }) {
  return (
    <button type="button" className={`vmx-x${className ? ` ${className}` : ''}`} onClick={onClick} aria-label={label} title={label}>
      <NavIcon name="close" size={size} />
    </button>
  );
}
