// The drawings of questions, each written as lines and words and not as a picture, so scripts/explain-figures.mjs can
// draw them as sharp as a screen wants. Each one says what the figure of the original question says, and nothing more.
const INK = '#2b2118', SOFT = '#6b5a45', WATER = '#2f6690', BLOOD = '#b03a2e', LEAF = '#4a7a4a';

const defs = (...colours) => `<defs>${colours.map((c) => `<marker id="a${c.slice(1)}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.4" markerHeight="5.4" orient="auto-start-reverse"><path d="M0 .6 9.4 5 0 9.4z" fill="${c}"/></marker>`).join('')}</defs>`;
const tip = (c, both) => `marker-end="url(#a${c.slice(1)})"${both ? ` marker-start="url(#a${c.slice(1)})"` : ''}`;
const line = (d, c = INK, w = 2, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const say = (x, y, words, { size = 15, c = INK, weight = 600, at = 'middle', more = '' } = {}) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${c}" text-anchor="${at}" ${more}>${words}</text>`;
const lines = (x, y, rows, look = {}, step = 18) => rows.map((words, i) => say(x, y + i * step, words, look)).join('');
const sheet = (h, body) => `<svg viewBox="0 0 336 ${h}" width="336" height="${h}" font-family="Sarabun">${body}</svg>`;

// One smooth line through points, the way a pen goes. `/` begins another line, and a line that ends where it began closes.
const pen = (text, size, w = 3.2) => text.trim().split(/\s*\/\s*/).map((stroke) => {
  const at = stroke.split(/\s+/).map((point) => point.split(',').map((n) => Number(n) * size));
  const closed = at.length > 3 && at[0].join() === at.at(-1).join(), last = at.length - 1;
  const near = (i) => (closed ? at[(i + last) % last] : at[Math.max(0, Math.min(last, i))]);
  const go = at.slice(1).map((to, i) => [0, 1].map((k) => at[i][k] + (to[k] - near(i - 1)[k]) / 6).concat([0, 1].map((k) => to[k] - (near(i + 2)[k] - at[i][k]) / 6), to).map((n) => n.toFixed(1)).join(' '));
  return line(`M${at[0].map((n) => n.toFixed(1)).join(' ')}C${go.join(' ')}${closed ? 'z' : ''}`, INK, w);
}).join('');

/** A foal's forelegs from the front beside two plumb lines (question 694081). */
const forelegs = () => sheet(566, `<g transform="translate(16 6)">${line('M79 8v542M203 8v542', '#8a7a62', 1.4)}
  ${pen(`60,25 55,80 57,150 72,260 82,340 82,390 72,445 72,500 92,555 97,620 101,690 98,725 112,775 113,805 102,865 / 383,25 383,80 394,150 378,260 368,340 368,390 378,450 376,500 358,555 350,620 343,680 350,725 340,765 344,800 360,865
  / 225,150 188,178 172,215 155,280 142,350 128,405 129,438 145,485 145,510 129,545 129,600 132,655 152,700 156,730 152,770 158,800 172,822 188,865 / 225,150 270,180 285,220 295,265 303,320 318,380 320,430 304,475 304,510 318,545 320,600 314,655 295,700 294,730 302,765 300,800 285,822 270,865
  / 111,826 128,817 150,814 170,820 / 287,820 306,814 328,817 346,826`, 0.632)}${line('M14 547h282', INK, 3.6)}</g>`);

/** The incisors and canines of a horse from the side (question 694136). */
const incisors = () => sheet(338, `<g transform="translate(2 2)">${pen(`487,8 540,62 585,135 612,198 624,260 624,330 612,385 575,442 520,505 455,548 335,592 230,617 120,627
  / 30,98 62,135 90,170 / 90,170 108,163 132,172 152,199 145,222 128,236 104,212 90,170 / 152,199 188,190 235,195 272,214 301,238
  / 301,238 325,226 400,245 438,262 459,300 465,388 / 301,238 305,290 309,324 326,331 352,320 388,336 465,388 / 461,304 488,264 515,252 555,253 578,268 588,291 587,350 577,404 560,430 530,406 500,391 465,388 / 588,288 606,270 623,258 / 587,350 582,400 566,436
  / 5,344 50,356 100,362 130,350 152,333 / 152,335 164,296 185,273 205,287 216,316 190,336 152,335 / 216,316 240,345 270,365 305,373 / 305,373 326,342 352,320 / 465,388 420,406 380,427 345,425 322,398 305,373
  / 465,388 441,425 421,468 415,492 460,508 492,498 540,457 566,434 / 463,508 465,530 458,549`, 0.525, 3)}${pen('332,285 334,311 / 389,290 394,324 / 520,335 510,378 / 560,342 556,386 / 608,350 602,382 / 345,372 372,365 / 476,462 498,440 / 497,512 555,466 / 173,294 170,330 / 119,186 116,209', 0.525, 2)}</g>`);

/** The hindquarters of a dog with three points to feel for: A, B and C (question 694314). */
const hindquarters = () => sheet(530, `<g transform="translate(4 4)">${pen(`2,40 90,31 160,17 225,11 285,28 345,62 385,102 408,142 417,185 / 417,185 424,240 436,300 462,358 505,402 566,434 / 416,212 411,255 418,310 442,372 490,418 566,452 / 418,325 432,400 455,475 498,548 540,598 549,668 551,740 558,810 558,850 535,882 500,888 472,873 472,850 492,828 512,803 512,752 498,700 478,652 430,602 372,532 318,455 296,410 265,350 228,302 185,278 166,285
  / 2,347 60,326 120,303 166,285 / 166,285 186,318 188,378 222,440 268,500 306,545 342,575 360,615 372,680 377,735 372,765 340,780 318,802 326,824 362,832 398,826 414,800 416,740 415,660 420,625 426,600`, 0.574)}
  ${[['B', 246, 106], ['A', 316, 122], ['C', 362, 190]].map(([letter, x, y]) => say(x * 0.574, y * 0.574 + 7, letter, { size: 22, c: BLOOD, weight: 700 })).join('')}</g>`);

/** A bay horse from the front with one white mark in the middle of its forehead (question 207498). */
const face = () => {
  const COAT = '#8a5a3a', SHADE = '#6d4429', DEEP = '#2f211a';
  const both = (shape) => `${shape}<g transform="matrix(-1 0 0 1 336 0)">${shape}</g>`;
  return sheet(420, `
  ${both(`<path d="M122 102C104 84 100 46 112 16C132 34 146 62 150 92z" fill="${COAT}" stroke="${DEEP}" stroke-width="2.4" stroke-linejoin="round"/><path d="M124 88C114 72 111 52 115 36C127 50 134 68 137 84z" fill="${DEEP}" opacity=".72"/>`)}
  <path d="M168 78C136 76 112 92 104 118C96 144 92 164 98 186C104 210 116 236 122 266C127 292 126 318 122 340C118 366 132 394 168 396C204 394 218 366 214 340C210 318 209 292 214 266C220 236 232 210 238 186C244 164 240 144 232 118C224 92 200 76 168 78z" fill="${COAT}" stroke="${DEEP}" stroke-width="2.6"/>
  ${both(`<path d="M99 187C104 210 116 236 122 266C127 292 126 318 123 338C136 322 139 290 133 262C127 236 117 212 113 190z" fill="${SHADE}"/><path d="M128 190C140 222 146 262 146 310" fill="none" stroke="${SHADE}" stroke-width="5" stroke-linecap="round"/>`)}
  <path d="M122 336C117 366 132 395 168 396C204 395 219 366 214 336C204 322 188 316 168 316C148 316 132 322 122 336z" fill="${DEEP}" opacity=".82"/>
  ${both(`<path d="M134 352C132 338 142 332 150 338C156 344 152 356 144 362C138 364 135 360 134 352z" fill="#120b08"/><path d="M130 350C129 334 142 326 153 335" fill="none" stroke="#7b6558" stroke-width="2.4" stroke-linecap="round"/>`)}
  <path d="M146 378q22 9 44 0" fill="none" stroke="#7b6558" stroke-width="2.4" stroke-linecap="round"/>
  ${both(`<path d="M97 166C101 153 113 149 125 158C122 172 110 178 99 176z" fill="#160d08"/><path d="M96 162C102 148 117 145 129 157" fill="none" stroke="${DEEP}" stroke-width="3.4" stroke-linecap="round"/><circle cx="108" cy="160" r="2.8" fill="#fff"/>`)}
  <path d="M168 130C175 137 184 145 185 156C184 167 177 175 168 182C159 175 152 167 151 156C152 145 161 137 168 130z" fill="#fffdf8"/>
  <path d="M136 82C140 60 196 60 200 82C202 98 192 112 184 126C182 116 178 110 175 104C172 116 168 124 160 132C160 120 157 112 154 106C150 114 146 118 141 122C139 108 134 96 136 82z" fill="${DEEP}"/>`);
};

/** How long a fish is, three ways, and how far round (question 105129). */
const measures = () => {
  const TOTAL = BLOOD, FORK = LEAF, STANDARD = WATER, GIRTH = '#9a6a08', BODY = '#8a9c80', EDGE = '#41513b';
  const span = (y, to, c, words, wide) => `${line(`M16 ${y}H${to}`, c, 2.4, tip(c, true))}<rect x="${168 - wide / 2}" y="${y - 14}" width="${wide}" height="27" rx="8" fill="${c}"/>${say(168, y + 5, words, { size: 15, c: '#fff', weight: 700 })}`;
  const drop = (x, from, to, c) => line(`M${x} ${from}V${to}`, c, 1.8, 'stroke-dasharray="1 5"');
  return sheet(446, `${defs(TOTAL, FORK, STANDARD)}
  ${say(168, 20, 'Common Measurements', { size: 18, weight: 700 })}
  ${lines(168, 44, ['In Freshwater Rules only Total Length is used.', 'The measurement is taken flat, not along', 'the curve of the fish.'], { size: 14, weight: 400 }, 18)}
  ${span(110, 324, TOTAL, 'Total Length', 104)}${lines(168, 142, ['Note: Mouth should be shut and', 'tail fin pinched closed.'], { size: 14, weight: 400 }, 17)}
  ${drop(12, 112, 330, SOFT)}${drop(326, 112, 236, TOTAL)}${drop(294, 240, 330, FORK)}${drop(262, 240, 368, STANDARD)}
  <g stroke="${EDGE}" stroke-width="2" stroke-linejoin="round"><path d="M258 224C284 226 306 230 326 238C306 246 284 250 258 252z" fill="#c9d3c2" stroke-dasharray="3 3"/>
  <path d="M256 226C274 214 292 202 308 196C302 212 295 226 294 238C295 252 302 266 308 280C292 274 274 262 256 250z" fill="#62745a"/>
  <path d="M92 196C100 178 116 172 128 176L150 186C162 172 186 168 200 180L212 206zM150 286C158 304 176 306 186 298L190 276zM206 270C212 286 228 288 236 278L238 262z" fill="#62745a"/>
  <path d="M12 240C30 214 74 190 126 190C180 190 226 214 262 230V248C226 262 180 288 126 288C74 288 32 270 12 240z" fill="${BODY}"/>
  <path d="M78 206C66 224 66 256 80 276M12 240C22 244 32 246 40 245" fill="none"/><path d="M96 246C110 240 126 246 134 258C120 264 104 260 96 246z" fill="#62745a"/></g>
  ${line('M86 232C140 226 200 234 258 239', '#56674f', 5, 'opacity=".7"')}<circle cx="48" cy="226" r="7" fill="#f3ecd9" stroke="${EDGE}" stroke-width="1.6"/><circle cx="48" cy="226" r="3.6" fill="#1d241a"/>
  <path d="M146 180C164 200 164 278 146 298" fill="none" stroke="${GIRTH}" stroke-width="5.4" stroke-linecap="round"/><path d="M146 180C132 200 132 278 146 298" fill="none" stroke="${GIRTH}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 7"/>
  ${span(334, 292, FORK, 'Fork Length', 98)}${span(372, 260, STANDARD, 'Standard Length', 126)}
  <rect x="140" y="${391}" width="56" height="25" rx="8" fill="${GIRTH}"/>${say(168, 409, 'Girth', { size: 15, weight: 700, c: '#fff' })}${say(168, 436, 'The distance around the fattest part of the fish', { size: 14, weight: 400 })}`);
};

/** Growth in one band under the surface of a tube of broth (question 212060). */
const tube = () => sheet(330, `${defs(WATER)}
  <path d="M136 64v216a32 32 0 0 0 64 0V64z" fill="#eef6fa" stroke="${SOFT}" stroke-width="2.4"/>
  <path d="M137.4 128v152a30.6 30.6 0 0 0 61.2 0V128z" fill="#f3e2b0"/>
  <ellipse cx="168" cy="128" rx="30.6" ry="4.4" fill="#faf0cf" stroke="#d9c48a"/>
  <path d="M137.4 184q15-6 30.6 0t30.6 0v13q-15 6-30.6 0t-30.6 0z" fill="#b98d2f"/>
  <path d="M146 78v196" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".55"/>
  <rect x="128" y="18" width="80" height="50" rx="8" fill="#9c5a2c"/>${[142, 155, 168, 181, 194].map((x) => line(`M${x} 26v34`, '#7d4520', 2.4)).join('')}
  ${line('M262 190h-50', WATER, 4, tip(WATER))}`);

/** Water and blood pass each other in a gill, each with its own figures (question 105145). */
const counterCurrent = () => sheet(330, `${defs(INK)}
  ${say(108, 24, 'Water', { size: 18, c: WATER, weight: 700 })}${say(228, 322, 'Blood', { size: 18, c: BLOOD, weight: 700 })}
  <path d="M76 40h64v220h22l-54 46-54-46h22z" fill="${WATER}"/><path d="M196 298h64V80h22l-54-46-54 46h22z" fill="${BLOOD}"/>
  ${[[100, 90], [70, 60], [40, 30], [15, 5]].map(([w, b], i) => { const y = 104 + i * 48; return `${say(108, y, w, { size: 20, c: '#fff', weight: 700 })}${say(228, y, b, { size: 20, c: '#fff', weight: 700 })}${line(`M146 ${y - 8}q22-14 43 0`, INK, 2, tip(INK))}`; }).join('')}`);

/** Four ranges of temperature on one thermometer (questions 207248 and 207249). */
const temperatures = () => {
  const at = { 45: 104, 20: 190, 7: 262 };
  return sheet(344, `${defs(INK)}
  <path d="M74 32a16 16 0 0 1 32 0v244a30 30 0 1 1-32 0z" fill="#fff" stroke="${SOFT}" stroke-width="2.6"/><circle cx="90" cy="301" r="22" fill="${BLOOD}"/><path d="M90 60v240" stroke="${BLOOD}" stroke-width="14" stroke-linecap="round"/>
  ${Array.from({ length: 12 }, (_, i) => line(`M112 ${48 + i * 20}h${i % 3 ? 9 : 16}`, SOFT, 2)).join('')}
  ${Object.entries(at).map(([t, y]) => `${line(`M136 ${y}h26M238 ${y}h84`, '#cdbb98', 2, 'stroke-dasharray="1 6"')}${say(200, y + 7, `${t} °C`, { size: 20, weight: 700 })}`).join('')}
  ${line('M200 78V24', INK, 2.6, tip(INK))}${line('M200 122V166', INK, 2.6, tip(INK, true))}${line('M200 208v32', INK, 2.6, tip(INK, true))}${line('M200 280v48', INK, 2.6, tip(INK))}
  ${[['D', 60], ['C', 155], ['B', 234], ['A', 314]].map(([letter, y]) => `<circle cx="280" cy="${y - 1}" r="19" fill="${INK}"/>${say(280, y + 6, letter, { size: 20, c: '#fff', weight: 700 })}`).join('')}`);
};

/** What becomes of heme in birds, fishes and mammals (question 105147). */
const heme = () => {
  const step = { size: 12.5, weight: 700, c: SOFT }, note = { size: 14, weight: 400 };
  const way = (x) => `${say(x, 222, '(REDUCTION)', step)}${line(`M${x} 230v18`)}${say(x, 264, 'Bilirubin', { weight: 700 })}${lines(x, 281, ['(Unconjugated,', 'yellow and', 'insoluble in', 'water)'], note, 16)}${line(`M${x} 337v14`)}${say(x, 366, '(CONJUGATION)', step)}${line(`M${x} 374v14`)}${say(x, 404, 'Bilirubin', { weight: 700 })}${lines(x, 421, ['(Conjugated,', 'yellow and', 'soluble in', 'water)'], note, 16)}${line(`M${x} 477v16`)}`;
  return sheet(562, `
  ${say(168, 18, 'Hemoglobin', { weight: 700 })}${line('M168 25v32M168 40h60')}${say(234, 45, 'Globin', { at: 'start' })}${say(168, 72, 'Heme', { weight: 700 })}${line('M168 79v32M168 95h-60')}${say(102, 100, 'Fe', { at: 'end' })}
  ${say(168, 127, 'Biliverdin (green)', { weight: 700, c: LEAF })}${line('M6 138h324', '#cdbb98', 2)}
  ${lines(32, 158, ['AVES,', 'REPTILE,', 'AMPHIBIA'], { size: 12.5, weight: 700 }, 16)}${say(189, 166, 'PISCES', { size: 13.5, weight: 700 })}${say(289, 166, 'MAMMAL', { size: 13.5, weight: 700 })}
  ${line('M32 200v293')}${line('M189 174v34')}${line('M289 174v34')}
  ${line('M189 188h-61v294h61', INK, 3.6)}${lines(90, 296, ['PRIMARY', 'PATHWAY', 'IN MOST', 'SPECIES'], { size: 12.5, weight: 700 }, 16)}
  ${way(189)}${way(289)}
  ${say(32, 511, 'Bile', { weight: 700 })}${say(32, 528, '(Green)', { size: 14, c: LEAF })}${say(189, 511, 'Bile', { weight: 700 })}${lines(189, 528, ['(Green in', 'most species)'], { size: 14, c: LEAF }, 17)}${say(289, 511, 'Bile', { weight: 700 })}${say(289, 528, '(Yellow)', { size: 14, c: '#9a7410' })}`);
};

/** Nitrogen in a fish pond, from feed to ammonia, nitrite and nitrate (question 204046). */
const nitrogen = () => {
  const UP = '#6a4c93';
  const ion = (x, y, words, fill, c = '#fff') => `<circle cx="${x}" cy="${y}" r="25" fill="${fill}"/>${say(x, y + 6, words, { size: 16, weight: 700, c })}`;
  const sub = (n) => `<tspan font-size="11" dy="4">${n}</tspan>`, sup = (n, back = 4) => `<tspan font-size="11" dy="${-back - 6}">${n}</tspan>`;
  const no3 = `NO${sub(3)}${sup('−')}`, no2 = `NO${sub(2)}${sup('−')}`, nh3 = `NH${sub(3)}`, nh4 = `NH${sub(4)}${sup('+')}`;
  const weed = (x) => [[0, 0], [-9, 8], [9, 6]].map(([dx, dy]) => line(`M${x + dx} 430q-7-14 0-26t0-26t0-${22 - dy}`, LEAF, 5)).join('');
  const germs = (x, y) => [[0, 0], [30, 0], [15, -11], [45, -11], [60, 0]].map(([dx, dy]) => `<rect x="${x + dx}" y="${y + dy}" width="27" height="10" rx="5" fill="#a8622d" stroke="#6e3d18" stroke-width="1.2"/>`).join('');
  return sheet(470, `${defs(UP, BLOOD, LEAF, INK)}
  ${ion(62, 34, no3, '#2f7d3b')}${say(62, 76, 'Nitrate', { size: 14 })}
  ${line('M54 128V84', UP, 2.6, tip(UP))}${line('M72 84v44', BLOOD, 2.6, tip(BLOOD))}${say(82, 95, 'Nitrification', { size: 14, weight: 700, c: UP, at: 'start' })}${say(82, 111, 'Denitrification', { size: 14, weight: 700, c: BLOOD, at: 'start' })}${say(82, 127, `(low O${sub(2)}<tspan dy="-4">)</tspan>`, { size: 14, weight: 700, c: BLOOD, at: 'start' })}
  ${ion(62, 156, no2, '#e0a526', INK)}${say(62, 198, 'Nitrite', { size: 14 })}
  <path d="M92 143h92v-9l22 22-22 22v-9H92z" fill="${BLOOD}"/>${say(142, 161, 'Toxic to fish', { size: 14, weight: 700, c: '#fff' })}
  ${line('M88 204l37 41', BLOOD, 2.6, tip(BLOOD))}${line('M113 257l-37-41', UP, 2.6, tip(UP))}
  ${ion(144, 272, nh3, WATER)}${say(144, 314, 'Ammonia', { size: 14 })}
  ${line('M14 58C4 160 6 270 18 356', LEAF, 2.6, tip(LEAF))}${line('M42 206c-10 50-12 100-10 150', LEAF, 2.6, tip(LEAF))}${line('M116 288c-34 20-52 40-60 68', LEAF, 2.6, tip(LEAF))}
  ${weed(24)}${weed(56)}${lines(8, 448, ['Plants uptake', 'nitrogen compounds'], { size: 14, at: 'start' }, 16)}
  ${lines(222, 22, ['Low', 'water pH'], { size: 14, weight: 700 }, 16)}${lines(302, 22, ['High', 'water pH'], { size: 14, weight: 700 }, 16)}
  <rect x="190" y="46" width="64" height="62" rx="8" fill="#fff" stroke="${WATER}" stroke-width="1.6"/><rect x="270" y="46" width="64" height="62" rx="8" fill="#fff" stroke="${BLOOD}" stroke-width="1.6"/>
  ${ion(222, 77, nh4, WATER)}${ion(302, 77, nh3, WATER)}${line('M245 77h34', BLOOD, 1.8, tip(BLOOD, true))}${say(222, 125, 'ionized', { size: 14 })}${say(302, 125, 'unionized', { size: 14 })}
  ${line('M168 250C200 220 212 180 218 136', BLOOD, 2.6, tip(BLOOD))}
  <path d="M288 134h28v92h10l-24 24-24-24h10z" fill="${BLOOD}"/>${say(302, 186, 'Toxic to fish', { size: 14, weight: 700, c: '#fff', more: 'transform="rotate(90 302 181)"' })}
  <g transform="translate(228 254)" stroke="#41513b" stroke-width="1.6" stroke-linejoin="round"><path d="M36 17C42 3 62-3 80 5L82 14zM48 50C52 60 62 64 70 60L66 50z" fill="#62745a"/><path d="M2 10C12 19 19 26 27 28C41 7 78 3 99 25C104 30 104 33 99 38C78 60 41 56 27 36C19 38 12 45 2 54C9 40 9 24 2 10z" fill="#8a9c80"/>${[40, 50, 60, 70].map((x) => line(`M${x} ${x < 45 ? 19 : 14}q5 18 0 ${x < 45 ? 27 : 36}`, '#56674f', 2.6)).join('')}<path d="M80 18q-6 13 0 27" fill="none"/><circle cx="90" cy="27" r="2.8" fill="#1d241a" stroke="none"/></g>
  ${line('M220 280l-40-4', INK, 2.6, tip(INK))}
  ${[[262, 340], [276, 336], [290, 341], [269, 352], [283, 352]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.4" fill="#a8622d"/>`).join('')}${say(302, 350, 'Feed', { size: 14, at: 'start' })}
  ${line('M240 312l-26 74', INK, 2.6, tip(INK))}${say(232, 386, 'Die, waste', { size: 14, at: 'start' })}
  ${germs(152, 412)}${germs(244, 412)}${line('M178 392l-26-68', UP, 2.6, tip(UP))}`);
};

export const DRAWINGS = { 'milk-meat-hygiene-212060': tube, q105145: counterCurrent, 'milk-temperature-scale': temperatures, q105147: heme, 'aquatic-clinic-204046': nitrogen, q694081: forelegs, q694136: incisors, q694314: hindquarters, q207498: face, q105129: measures };
