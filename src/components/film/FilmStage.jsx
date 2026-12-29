// The light box a film stands on. It is moved and brought closer by hand
// (hooks/useZoom.js). `over` is drawn on top in the film's own pixels, by
// an SVG as large as the window, so lines and numbers stay sharp and keep
// their size at every distance. Used by the case room (FilmRoom.jsx) and by a
// DICOM file (FilmDesk.jsx).
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { useZoom } from '../../hooks/useZoom.js';
import NavIcon from '../NavIcon.jsx';
import '../../styles-film.css';

const FilmStage = forwardRef(function FilmStage({ film, label, onTap, onGrab, onLook, twice, over, children, className = '', aside }, ref) {
  const stage = useRef(null);
  const layer = useRef(null);
  const marks = useRef(null);
  const act = useZoom({ stage, layer, marks, film: film && { width: film.width, height: film.height, holds: film.width }, onTap, onGrab, onLook, twice });
  useImperativeHandle(ref, () => act, [act]);
  return (
    <div className={`vmx-film-box ${className}`}>
      <div
        ref={stage}
        className="vmx-film-stage"
        role="application"
        aria-label={label}
        tabIndex={0}
      >
        <div ref={layer} className="vmx-film-layer" style={film ? { width: film.width, height: film.height } : undefined}>{children}</div>
        {film && <svg className="vmx-film-over" aria-hidden="true"><g ref={marks}>{over}</g></svg>}
      </div>
      {aside}
      <button type="button" className="vmx-film-whole" aria-label="ดูทั้งฟิล์ม" onClick={() => act.fit()}><NavIcon name="fullscreen" size={22} /></button>
    </div>
  );
});

export default FilmStage;

/** A group that stands on one spot of the film and stays as large on the screen as it is drawn. */
export function OnFilm({ at, children, ...rest }) {
  return <g transform={`translate(${at.x} ${at.y})`} {...rest}><g className="vmx-film-same">{children}</g></g>;
}
