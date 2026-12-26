// ============================================================
// VetCalculator — the clinical calculator
// ============================================================
// A sheet with the animal and its weight on top, once for every sum. Under it the sums as tiles: the ones that
// need nothing but the weight show their answer on the tile at once, the rest open a page of their own with the
// sum written out in the student's numbers. The arithmetic is lib/vet-calc.js, so a test runs what the screen
// shows. Loaded on the first open request (VetCalculatorHost in App.jsx); nothing here talks to a server.
// ============================================================

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import '../styles-vetcalc.css';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { useSheetDrag } from '../hooks/useSheetDrag.js';
import { useBackCloses } from '../hooks/useBackCloses.js';
import {
  fluidPlan, criPlan, CRI_EXAMPLE, rer, dosePlan, transfusionPlan, insulinPlan, bsaPlan, UNITS, show,
  BLOOD_ML_PER_KG, INSULIN_U_PER_KG_DAY, BSA_K,
} from '../lib/vet-calc.js';
import CloseButton from './CloseButton.jsx';
import { Field, Answer, Slot, Note, Choice, Syringe } from './vetcalc/parts.jsx';
import DrugShelf from './vetcalc/DrugShelf.jsx';
import CalcIcon from './vetcalc/CalcIcon.jsx';

const ANIMALS = [{ id: 'dog', label: 'สุนัข' }, { id: 'cat', label: 'แมว' }];
// The weight stays while the page is open, so a second look does not ask for it again.
let kept = { bw: '', species: 'dog' };

const n = (v) => parseFloat(v);

// ── Resting energy ─────────────────────────────────────────────
const CURVE = { w: 320, h: 130, left: 38, right: 8, top: 10, bottom: 24, kg: 60, kcal: 2000 };
const cx = (kg) => CURVE.left + ((CURVE.w - CURVE.left - CURVE.right) * Math.min(kg, CURVE.kg)) / CURVE.kg;
const cy = (kcal) => CURVE.top + (CURVE.h - CURVE.top - CURVE.bottom) * (1 - Math.min(kcal, CURVE.kcal) / CURVE.kcal);
const LINE = Array.from({ length: 60 }, (_, i) => i + 1);

function EnergyCurve({ bw, at }) {
  const path = (f) => LINE.map((kg) => `${cx(kg).toFixed(1)},${cy(f(kg)).toFixed(1)}`).join(' ');
  return (
    <figure className="vmx-calc-curve">
      <svg viewBox={`0 0 ${CURVE.w} ${CURVE.h}`} role="img" aria-label="พลังงานขณะพักตามน้ำหนัก 1 ถึง 60 กก. เส้นทึบคือสูตรเส้นตรง เส้นประคือสูตรยกกำลัง">
        <rect className="fits" x={cx(2)} y={CURVE.top} width={cx(30) - cx(2)} height={CURVE.h - CURVE.top - CURVE.bottom} />
        {[0, 1000, 2000].map((k) => (
          <g key={k}><path className="rule" d={`M${CURVE.left} ${cy(k)}H${CURVE.w - CURVE.right}`} /><text x={CURVE.left - 6} y={cy(k) + 4} textAnchor="end">{show(k)}</text></g>
        ))}
        {[2, 30, 60].map((kg) => <text key={kg} x={cx(kg)} y={CURVE.h - 6} textAnchor="middle">{kg}</text>)}
        <polyline className="linear" points={path((kg) => 30 * kg + 70)} />
        <polyline className="curve" points={path((kg) => 70 * kg ** 0.75)} />
        {at !== null && <circle cx={cx(bw)} cy={cy(at)} r="5" />}
      </svg>
      <figcaption><span className="linear">เส้นตรง</span><span className="curve">ยกกำลัง</span><span>{`แถบสี: 2-30 kg`}</span></figcaption>
    </figure>
  );
}

function Energy({ bw }) {
  const { linear, allometric, use } = rer(bw);
  const w = n(bw);
  const line = <><b>30</b> × <Slot value={w} name="น้ำหนัก" /> + <b>70</b></>;
  const curve = <><b>70</b> × <Slot value={w} name="น้ำหนัก" /><sup>0.75</sup></>;
  const first = use !== 'allometric';
  return (
    <>
      <Answer label="พลังงานขณะพัก (RER)" value={first ? linear : allometric} unit="kcal/วัน" sum={first ? line : curve} missing="ใส่น้ำหนักด้านบน" />
      <Answer small label={first ? 'สูตรยกกำลัง (allometric)' : 'สูตรเส้นตรง (linear)'} value={first ? allometric : linear} unit="kcal/วัน" sum={first ? curve : line} missing="" />
      <EnergyCurve bw={w} at={first ? linear : allometric} />
      <Note>
        <p>สูตรเส้นตรงใช้กับ 2-30 kg ต่ำหรือสูงกว่านั้นใช้สูตรยกกำลัง</p>
        <p>พลังงานที่ให้จริง = RER × illness factor (1.0-1.4) สัตว์ป่วยเริ่มที่ RER ก่อน แล้วค่อยเพิ่มถ้าน้ำหนักลด</p>
      </Note>
    </>
  );
}

// ── Fluids ─────────────────────────────────────────────────────
function Fluid({ bw }) {
  const [pct, setPct] = useState('');
  const [hours, setHours] = useState('24');
  const [ongoing, setOngoing] = useState('');
  const { deficit, maint, total, ratePerHr, rateAfter } = fluidPlan({ bw, dehydPct: pct, hours, ongoing });
  const loss = n(ongoing) > 0 ? n(ongoing) : 0;
  const parts = [['ที่ขาดไป', deficit], ['บำรุง', maint], ['เสียต่อเนื่อง', loss]].filter(([, ml]) => ml > 0);
  const window = n(hours) > 0 ? show(n(hours)) : null;
  return (
    <>
      <div className="vmx-calc-fields">
        <Field label="ขาดน้ำ (% dehydration)" unit="%" value={pct} onChange={setPct} placeholder="7" />
        <Field label="แก้ให้ครบใน" unit="ชม." value={hours} onChange={setHours} placeholder="24" />
        <Field label="เสียต่อเนื่องต่อวัน" unit="mL" value={ongoing} onChange={setOngoing} placeholder="0" />
      </div>
      <Answer
        label={window ? `เปิดปั๊ม ${window} ชม. แรก` : 'เปิดปั๊มช่วงแรก'}
        value={ratePerHr} unit="mL/hr" missing="ใส่น้ำหนักและ % ขาดน้ำ"
        sum={ratePerHr === null ? null : <><b>{show(deficit)}</b> ÷ <b>{window}</b> + <b>{show(maint + loss)}</b> ÷ <b>24</b></>}
      />
      <Answer small label="หลังจากนั้น" value={rateAfter} unit="mL/hr" missing="" sum={rateAfter === null ? null : <><b>{show(maint + loss)}</b> ÷ <b>24</b></>} />
      {total !== null && (
        <figure className="vmx-calc-parts">
          <div aria-hidden="true">{parts.map(([name, ml], i) => <i key={name} className={`p${i}`} style={{ '--part': ml }} />)}</div>
          <figcaption>{parts.map(([name, ml], i) => <span key={name} className={`p${i}`}>{name} <b>{`${show(ml)} mL`}</b></span>)}</figcaption>
        </figure>
      )}
      <Note>
        <p>ที่ขาดไป = น้ำหนัก × % ขาดน้ำ × 10 ให้ครบในเวลาที่เลือก</p>
        <p>บำรุง = 60 mL/kg/วัน ลูกสุนัขและลูกแมว 80-100</p>
        <p>ถ้าช็อก ให้ bolus แยกจากนี้ สุนัข 90 mL/kg แมว 60 mL/kg ให้ทีละส่วนแล้วประเมินซ้ำ</p>
      </Note>
    </>
  );
}

// ── A dose ─────────────────────────────────────────────────────
function Dose({ bw }) {
  const [dose, setDose] = useState('');
  const [conc, setConc] = useState('');
  const { mg, ml } = dosePlan({ bw, dose, conc });
  return (
    <>
      <div className="vmx-calc-fields">
        <Field label="ขนาดยา" unit="mg/kg" value={dose} onChange={setDose} placeholder="22" />
        <Field label="ความเข้มข้นในขวด" unit="mg/mL" value={conc} onChange={setConc} placeholder="100" />
      </div>
      <Answer label="ยาทั้งหมด" value={mg} unit="mg" missing="ใส่น้ำหนักและขนาดยา" sum={<><Slot value={n(bw)} name="น้ำหนัก" /> × <Slot value={n(dose)} name="ขนาดยา" /></>} />
      <Answer small label="ดูด" value={ml} unit="mL" missing="ใส่ความเข้มข้นด้วย" sum={ml === null ? null : <><b>{show(mg)}</b> ÷ <b>{show(n(conc))}</b></>} />
      <Syringe ml={ml} />
      <Note>
        <p>ตัวอย่าง: cefazolin 22 mg/kg สุนัข 20 kg ได้ 440 mg ขวด 100 mg/mL ดูด 4.4 mL</p>
        <p>ขนาดในตำราเป็นตัวยาออกฤทธิ์ แต่ขวดบางยี่ห้อบอกเป็นรูปเกลือ เช่น enrofloxacin base กับ HCl อ่านเอกสารกำกับยาก่อน</p>
      </Note>
    </>
  );
}

// ── Constant rate infusion ─────────────────────────────────────
function Cri({ bw }) {
  const [target, setTarget] = useState('');
  const [stock, setStock] = useState('');
  const [bag, setBag] = useState('250');
  const [rate, setRate] = useState('');
  // The worked example is computed by the same function, so it cannot disagree with the page.
  const { mgPerHr, concNeeded, drugMl } = criPlan({ bw, target, stock, bag, rate });
  const example = criPlan(CRI_EXAMPLE);
  return (
    <>
      <div className="vmx-calc-fields">
        <Field label="ขนาดที่ต้องการ" unit="µg/kg/min" value={target} onChange={setTarget} placeholder="5" />
        <Field label="ความเข้มข้นยา" unit="mg/mL" value={stock} onChange={setStock} placeholder="40" />
        <Field label="ขนาดถุง" unit="mL" value={bag} onChange={setBag} placeholder="250" />
        <Field label="ปั๊มวิ่ง" unit="mL/hr" value={rate} onChange={setRate} placeholder="10" />
      </div>
      <Answer label="ดูดยาใส่ถุง" value={drugMl} unit="mL" missing="ใส่ให้ครบทุกช่อง" sum={drugMl === null ? null : <><b>{show(concNeeded)}</b> mg/mL × <b>{show(n(bag))}</b> ÷ <b>{show(n(stock))}</b></>} />
      <Syringe ml={drugMl} />
      <div className="vmx-calc-pair">
        <Answer small label="ยาต่อชั่วโมง" value={mgPerHr} unit="mg/hr" missing="" />
        <Answer small label="ความเข้มข้นในถุง" value={concNeeded} unit="mg/mL" missing="" />
      </div>
      <Note>
        <p>{`ตัวอย่าง: ${CRI_EXAMPLE.drug} ${CRI_EXAMPLE.target} µg/kg/min สุนัข ${CRI_EXAMPLE.bw} kg ยา ${CRI_EXAMPLE.stock} mg/mL ถุง ${CRI_EXAMPLE.bag} mL ปั๊ม ${CRI_EXAMPLE.rate} mL/hr ดูดยา ${example.drugMl} mL`}</p>
        <p>ตรวจย้อนกลับ: ความเข้มข้นในถุง × ปั๊ม ÷ น้ำหนัก × 1000 ÷ 60 ต้องได้ใกล้ขนาดที่ต้องการ</p>
      </Note>
    </>
  );
}

// ── Blood ──────────────────────────────────────────────────────
function Blood({ bw, species }) {
  const [now, setNow] = useState('');
  const [target, setTarget] = useState('25');
  const [donor, setDonor] = useState('60');
  const { ml, lower } = transfusionPlan({ bw, species, now, target, donor });
  const at = (v) => `${Math.min(100, (Math.max(0, n(v) || 0) / 60) * 100)}%`;
  return (
    <>
      <div className="vmx-calc-fields">
        <Field label="PCV ตอนนี้" unit="%" value={now} onChange={setNow} placeholder="12" />
        <Field label="PCV ที่อยากได้" unit="%" value={target} onChange={setTarget} placeholder="25" />
        <Field label="PCV ของเลือดที่ให้" unit="%" value={donor} onChange={setDonor} placeholder="60" />
      </div>
      <Answer
        label="เม็ดเลือดแดงอัดแน่น (pRBC)" value={ml} unit="mL"
        missing={lower ? 'PCV ที่อยากได้ต้องสูงกว่าตอนนี้' : 'ใส่น้ำหนักและ PCV ตอนนี้'}
        sum={<><Slot value={n(bw)} name="น้ำหนัก" /> × <b>{BLOOD_ML_PER_KG[species]}</b> × (<Slot value={n(target)} name="ที่อยากได้" /> − <Slot value={n(now)} name="ตอนนี้" />) ÷ <Slot value={n(donor)} name="ของที่ให้" /></>}
      />
      {n(now) >= 0 && n(target) > n(now) && (
        <figure className="vmx-calc-pcv" style={{ '--from': at(now), '--to': at(target) }}>
          <div aria-hidden="true"><i /></div>
          <figcaption>{`PCV ${show(n(now))}% ขึ้นเป็น ${show(n(target))}%`}</figcaption>
        </figure>
      )}
      <Note>
        <p>ปริมาณเลือดในตัว สุนัข 90 แมว 66 mL/kg ถ้าให้เลือดครบส่วนใช้ 2 เท่าของ pRBC</p>
        <p>เริ่มช้า 0.25-1 mL/kg/hr นาน 15-30 นาที ดู TPR และอาการแพ้เลือดไปด้วย</p>
      </Note>
    </>
  );
}

// ── Insulin in ketoacidosis ────────────────────────────────────
const PUMP = [['> 250', '10'], ['200-250', '7'], ['150-200', '5'], ['100-150', '5'], ['< 100', 'หยุดอินซูลิน']];

function Insulin({ bw, species }) {
  return (
    <>
      <Answer label="Regular insulin ใส่ NSS 250 mL" value={insulinPlan({ bw, species })} unit="U" missing="ใส่น้ำหนักด้านบน" sum={<><Slot value={n(bw)} name="น้ำหนัก" /> × <b>{INSULIN_U_PER_KG_DAY[species]}</b> U/kg/วัน</>} />
      <table className="vmx-calc-table">
        <thead><tr><th scope="col">กลูโคสในเลือด (mg/dL)</th><th scope="col">ปั๊ม (mL/hr)</th></tr></thead>
        <tbody>{PUMP.map(([bg, rate]) => <tr key={bg}><th scope="row" translate="no">{bg}</th><td>{rate}</td></tr>)}</tbody>
      </table>
      <Note>
        <p>แก้สารน้ำและโพแทสเซียมก่อนเริ่มอินซูลิน ห้าม bolus เข้าหลอดเลือด</p>
        <p>กลูโคสต่ำกว่า 250 mg/dL ให้เติม dextrose ในสารน้ำ แล้วให้อินซูลินต่อ</p>
        <p>วัดกลูโคสทุก 1-2 ชั่วโมง ใช้ตารางของโรงพยาบาลที่ฝึกงานเป็นหลัก</p>
      </Note>
    </>
  );
}

// ── Body surface ───────────────────────────────────────────────
function Surface({ bw, species }) {
  const [dose, setDose] = useState('');
  const { m2, mg } = bsaPlan({ bw, species, dose });
  return (
    <>
      <Answer label="พื้นที่ผิวร่างกาย (BSA)" value={m2} unit="m²" missing="ใส่น้ำหนักด้านบน" sum={<><b>{BSA_K[species]}</b> × <Slot value={n(bw)} name="น้ำหนัก" /><sup>2/3</sup> ÷ <b>100</b></>} />
      <div className="vmx-calc-fields"><Field label="ขนาดยาต่อ m²" unit="mg/m²" value={dose} onChange={setDose} placeholder="30" /></div>
      <Answer small label="ยาทั้งหมด" value={mg} unit="mg" missing="ใส่ขนาดยาต่อ m²" sum={mg === null ? null : <><b>{show(m2)}</b> × <b>{show(n(dose))}</b></>} />
      <Note>
        <p>ใช้กับยาเคมีบำบัด เช่น doxorubicin 30 mg/m²</p>
        <p>แมวที่เบากว่า 10 kg จำกัด doxorubicin ที่ 1 mg/kg เพราะสูตรนี้ให้ค่าเกินในตัวเล็ก</p>
      </Note>
    </>
  );
}

// ── Units ──────────────────────────────────────────────────────
const KINDS = [{ id: 'mass', label: 'มวลยา' }, { id: 'volume', label: 'ปริมาตร' }, { id: 'weight', label: 'น้ำหนักตัว' }, { id: 'temp', label: 'อุณหภูมิ' }, { id: 'rate', label: 'อัตราหยด' }];
const SAMPLE = { mass: '100', volume: '2', weight: '10', temp: '38.5', rate: '60' };

function Units() {
  const [kind, setKind] = useState('mass');
  const [value, setValue] = useState('');
  const { from, rows } = UNITS[kind];
  const v = n(value);
  return (
    <>
      <Choice label="ชนิดหน่วย" options={KINDS} value={kind} onChange={(id) => { setKind(id); setValue(''); }} />
      <Field label={`ใส่ค่าเป็น ${from}`} unit={from} value={value} onChange={setValue} placeholder={SAMPLE[kind]} />
      <table className="vmx-calc-table is-units">
        <tbody>
          {rows(Number.isFinite(v) ? v : n(SAMPLE[kind])).map(([amount, unit, note]) => (
            <tr key={unit}>
              <th scope="row"><span>{unit}</span>{note && <small>{note}</small>}</th>
              <td className={Number.isFinite(v) ? undefined : 'is-sample'} translate="no">{show(amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!Number.isFinite(v) && <p className="vmx-calc-count">{`ตัวเลขสีจางคือตัวอย่างของ ${SAMPLE[kind]} ${from}`}</p>}
      <Note><p>ชุดให้น้ำเกลือธรรมดามี 10, 15 และ 20 หยดต่อ mL ชุดหยดเล็ก 60 หยดต่อ mL ตัวเล็กหรือแมวใช้ชุดหยดเล็ก คำนวณง่ายและพลาดน้อยกว่า</p></Note>
    </>
  );
}

// `quick`: the answer that needs the weight alone, shown on the tile.
const TOOLS = [
  { id: 'rer', name: 'พลังงาน', latin: 'RER', Page: Energy, quick: ({ bw }) => { const e = rer(bw); return e.use && [e[e.use], 'kcal/วัน']; } },
  { id: 'fluid', name: 'สารน้ำ', latin: 'Fluid', Page: Fluid, quick: ({ bw }) => { const { rateAfter } = fluidPlan({ bw }); return rateAfter && [rateAfter, 'mL/hr', 'บำรุง']; } },
  { id: 'drug', name: 'ขนาดยา', latin: 'Dose', Page: Dose },
  { id: 'cri', name: 'ยาหยดต่อเนื่อง', latin: 'CRI', Page: Cri },
  { id: 'transfusion', name: 'ให้เลือด', latin: 'Transfusion', Page: Blood },
  { id: 'dka', name: 'อินซูลิน', latin: 'DKA', Page: Insulin, quick: (a) => { const u = insulinPlan(a); return u && [u, 'U/วัน']; } },
  { id: 'bsa', name: 'พื้นที่ผิว', latin: 'BSA', Page: Surface, quick: (a) => { const { m2 } = bsaPlan(a); return m2 && [m2, 'm²']; } },
  { id: 'convert', name: 'แปลงหน่วย', latin: 'Units', Page: Units, own: true },
  { id: 'drugdb', name: 'คลังยา', latin: 'Formulary', Page: DrugShelf },
];

export default function VetCalculator({ initialOpen = false } = {}) {
  const sheet = useBackCloses();
  const page = useBackCloses();
  const [tool, setTool] = useState(null);
  const [animal, setAnimal] = useState(kept);
  const { show: openSheet } = sheet;

  useEffect(() => {
    if (initialOpen) openSheet();
    window.addEventListener('vmx-open-vetcalc', openSheet);
    return () => window.removeEventListener('vmx-open-vetcalc', openSheet);
  }, [initialOpen, openSheet]);

  const close = () => { if (page.open) page.hide(() => sheet.hide()); else sheet.hide(); };
  const change = (next) => { kept = { ...animal, ...next }; setAnimal(kept); };
  if (!sheet.open) return null;
  return createPortal(
    <Sheet animal={animal} change={change} tool={page.open ? tool : null} close={close}
      pick={(id) => { setTool(id); page.show(); }} back={() => page.hide()} />,
    document.body,
  );
}

function Sheet({ animal, change, tool, pick, back, close }) {
  const ref = useModalFocus({ onClose: close, ownBack: true });
  const grip = useSheetDrag(ref, close);
  const current = TOOLS.find((t) => t.id === tool);
  const Page = current?.Page;
  return (
    <div className="vmx-modal-overlay vmx-sheet-overlay" onClick={close}>
      <div ref={ref} className="vmx-modal has-head vmx-calc" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="vmx-vetcalc-title" tabIndex={-1} data-vmx-modal="true">
        <div className="vmx-modal-head" {...grip}>
          {current && (
            <button type="button" className="vmx-calc-back" onClick={back} aria-label="กลับไปเลือกสูตร"><CalcIcon name="back" /></button>
          )}
          <h2 id="vmx-vetcalc-title">{current ? <><span>{current.name}</span> <small data-latin>{current.latin}</small></> : 'คำนวณคลินิก'}</h2>
          <CloseButton onClick={close} label="ปิด" />
        </div>
        <div className="vmx-modal-body" key={tool || 'all'}>
          {!current?.own && (
            <div className="vmx-calc-animal">
              <Choice label="ชนิดสัตว์" options={ANIMALS} value={animal.species} onChange={(species) => change({ species })} />
              <Field label="น้ำหนัก" unit="kg" value={animal.bw} onChange={(bw) => change({ bw })} placeholder={animal.species === 'cat' ? '4' : '20'} />
            </div>
          )}
          {Page ? <Page {...animal} /> : (
            <>
              <ul className="vmx-calc-tools">
                {TOOLS.map((t) => {
                  const quick = t.quick?.(animal);
                  return (
                    <li key={t.id}>
                      <button type="button" onClick={() => pick(t.id)}>
                        <CalcIcon name={t.id} />
                        <span>{t.name}</span>
                        <small data-latin={quick ? undefined : true}>{quick ? <>{quick[2] && <span>{quick[2]} </span>}<b translate="no">{show(quick[0])}</b> <span>{quick[1]}</span></> : t.latin}</small>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="vmx-calc-count">ใส่น้ำหนักครั้งเดียว ใช้ได้ทุกสูตร</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
