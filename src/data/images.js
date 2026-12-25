// Sample SVG illustrations. Replace with real photo URLs when you have them.
const encodeSvg = (s) => `data:image/svg+xml;utf8,${encodeURIComponent(s)}`;

// Q60 asks which cell dominates in estrus; the caption that named the
// cells ("angular cornified cells") printed the key above the options (B48).
export const IMG_CYTO = encodeSvg(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 240'>
<rect width='400' height='240' fill='#fdf8ef'/>
<text x='20' y='30' font-family='serif' font-size='14' fill='#2b2419'>Vaginal cytology - Estrus</text>
<polygon points='60,80 90,70 110,90 100,120 70,120 55,100' fill='#e8b8b8' stroke='#c26d6d' stroke-width='1.5'/>
<polygon points='150,70 185,75 195,105 170,130 135,115 130,90' fill='#e8b8b8' stroke='#c26d6d' stroke-width='1.5'/>
<polygon points='230,90 265,80 280,110 265,140 230,135 215,110' fill='#e8b8b8' stroke='#c26d6d' stroke-width='1.5'/>
<polygon points='310,75 345,85 355,115 335,145 305,135 295,105' fill='#e8b8b8' stroke='#c26d6d' stroke-width='1.5'/>
<polygon points='90,160 130,155 145,185 125,210 85,205 70,180' fill='#e8b8b8' stroke='#c26d6d' stroke-width='1.5'/>
<polygon points='200,170 235,165 245,195 225,220 195,215 185,190' fill='#e8b8b8' stroke='#c26d6d' stroke-width='1.5'/>
</svg>`);
