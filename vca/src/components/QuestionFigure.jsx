// The picture of a question or of its explanation, with who made it. Its size is known before it arrives
// (build-bank.mjs), so the options under it do not move while a thumb is on its way to one of them. A tap opens it over
// the whole screen, where two fingers bring it closer.
import { useState } from 'react';
import { leavePage } from '../lib/scroll.js';
import { BigPicture, readyBigPicture } from './BigPicture.jsx';
import { Icon } from './Icon.jsx';

/** @param {{ src: string, size?: [number, number], alt: string, caption?: string, credit?: string, creditUrl?: string }} props */
export function QuestionFigure({ src, size, alt, caption, credit, creditUrl }) {
  const [open, setOpen] = useState(false);
  return (
    <figure className="q-fig">
      <button type="button" className="q-fig-open" style={size && { '--w': size[0], '--h': size[1] }} aria-label={`เปิดภาพขยาย: ${alt}`} onClick={() => { leavePage(); setOpen(true); }}>
        <img src={src} alt={alt} width={size?.[0]} height={size?.[1]} loading="lazy" decoding="async" onLoad={readyBigPicture} />
        <Icon name="expand" size={18} />
      </button>
      {open && <BigPicture picture={{ src, alt, width: size?.[0], height: size?.[1] }} foot={caption || credit ? <>{caption}{caption && credit && <br />}{credit}</> : null} onClose={() => setOpen(false)} />}
      {(caption || credit) && (
        <figcaption>
          {caption}
          {credit && <span>{creditUrl ? <a href={creditUrl} target="_blank" rel="noopener noreferrer">{credit}</a> : credit}</span>}
        </figcaption>
      )}
    </figure>
  );
}

/** The picture its explanation points at. */
export const WhyFigure = ({ q }) => (q.explainImage ? (
  <QuestionFigure src={q.explainImage} size={q.explainImageSize} alt={q.explainImageAlt || 'ภาพประกอบคำอธิบาย'} caption={q.explainImageCaption} credit={q.explainImageCredit} creditUrl={q.explainImageCreditUrl} />
) : null);

/** The picture a question is asked about. */
export const StemFigure = ({ q }) => (q.image ? (
  <QuestionFigure src={q.image} size={q.imageSize} alt={q.imageAlt || 'ภาพประกอบโจทย์'} caption={q.imageCaption} credit={q.imageCredit} creditUrl={q.imageCreditUrl} />
) : null);
