// The tools of the DICOM light box as line icons, on the 24 px grid of
// NavIcon.jsx. They stay here because that file loads with every page.
const LINES = {
  case: <><path d="M6.5 3.5h11v17h-11z" /><path d="M9.5 8h5M9.5 12h5M9.5 16h3" /></>,
  light: <><circle cx="12" cy="12" r="7.5" /><path d="M12 4.5v15" /><path d="M12 8.5h5.5M12 12h7.4M12 15.500h5.5" /></>,
  negative: <><path d="M4.5 4.5h15v15h-15z" /><path d="M4.5 19.5 19.5 4.5v15z" fill="currentColor" /></>,
  length: <><path d="M5 19 19 5" /><path d="m2.8 16.8 4.4 4.400M16.8 2.800l4.4 4.4" /></>,
  angle: <><path d="M19 5 5 19h15" /><path d="M12.5 11.500a9.5 9.5 0 0 1 2.7 7.5" /></>,
  norberg: <><circle cx="6.5" cy="15" r="3" /><circle cx="17.5" cy="15" r="3" /><path d="M6.5 15h11M6.5 15 3.5 5M17.5 15l3-10" /></>,
  vhs: <><path d="M12 20S4.5 15.3 4.5 9.800A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7.5 1.800C19.5 15.3 12 20 12 20Z" /><path d="m9 16 5-7M9 10.500l5.5 4" /></>,
};
export default function FilmToolIcon({ name }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{LINES[name]}</svg>;
}
