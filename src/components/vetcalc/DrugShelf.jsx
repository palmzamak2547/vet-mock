// The list of drugs: found by name, use or group, narrowed to the animal chosen on top, the dose worked out for
// its weight as soon as there is one.
import { useMemo, useState } from 'react';
import { drugDose } from '../../hooks/utils.js';
import { VET_DRUGS, DRUG_CATEGORIES } from '../../data/vet-drug-database.js';
import { show } from '../../lib/vet-calc.js';
import Caution from '../Caution.jsx';
import NavIcon from '../NavIcon.jsx';
import { Answer, Note } from './parts.jsx';

const range = (lo, hi) => (lo === hi ? show(lo) : `${show(lo)}-${show(hi)}`);
const SPECIES = { dog: 'สุนัข', cat: 'แมว' };

export default function DrugShelf({ bw, species }) {
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const [openId, setOpenId] = useState(null);
  const w = parseFloat(bw);

  const drugs = useMemo(() => {
    const q = search.toLowerCase().trim();
    return VET_DRUGS.filter((d) => (d.species === 'both' || d.species === species)
      && (!group || d.category === group)
      && (!q || [d.generic, d.brand, d.indication, d.category].some((text) => text.toLowerCase().includes(q))));
  }, [search, group, species]);

  return (
    <div className="vmx-calc-shelf">
      <label className="vmx-calc-search">
        <NavIcon name="search" size={18} />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ชื่อยา ชื่อการค้า หรือโรค" aria-label="ค้นหายา" />
      </label>
      <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="กลุ่มยา">
        <option value="">ยาทุกกลุ่ม</option>
        {DRUG_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      <p className="vmx-calc-count" aria-live="polite">{`${drugs.length} ตัวยา`}</p>
      {drugs.length === 0 && <p className="vmx-calc-none">ไม่พบยา ลองคำอื่นหรือเลือกยาทุกกลุ่ม</p>}
      <ul>
        {drugs.map((drug) => {
          const open = openId === drug.id;
          const dose = drugDose(drug, w, species);
          const worked = !dose.perKg || w > 0;
          // Per kilogram, with the ceiling of this animal: a cat's row never shows the dog's top.
          const under = (n) => (dose.cappedFor ? Math.min(n, dose.cap) : n);
          const perKg = `${range(under(drug.doseLo), under(drug.doseHi))} ${drug.unit}`;
          return (
            <li key={drug.id} className={open ? 'is-open' : undefined}>
              <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : drug.id)}>
                <span className="vmx-calc-drug-name" translate="no">{drug.generic}</span>
                <span className="vmx-calc-drug-dose" translate="no">{worked ? `${range(dose.lo, dose.hi)} ${dose.unit}` : perKg}</span>
                <span className="vmx-calc-drug-use" translate="no">{drug.indication}</span>
                <span className="vmx-turn" aria-hidden="true" />
              </button>
              {open && (
                <div className="vmx-calc-drug-more">
                  <Answer
                    label={!dose.perKg ? 'ขนาดต่อตัว ไม่คูณน้ำหนัก' : w > 0 ? `ขนาดสำหรับ ${show(w)} kg` : 'ขนาดยา'}
                    value={worked ? range(dose.lo, dose.hi) : null}
                    unit={dose.unit}
                    missing="ใส่น้ำหนักด้านบน"
                    sum={dose.perKg ? <><span translate="no">{perKg}</span>{w > 0 && <> × <b translate="no">{show(w)}</b> kg</>}</> : null}
                  />
                  {dose.cappedFor && (
                    <Caution>{`จำกัดที่ ${dose.cap} ${drug.unit} สำหรับ${SPECIES[dose.cappedFor]} ช่วงยาเต็มคือ ${range(drug.doseLo, drug.doseHi)} ${drug.unit}`}</Caution>
                  )}
                  <dl translate="no">
                    <div><dt>Route</dt><dd>{drug.route}</dd></div>
                    <div><dt>Frequency</dt><dd>{drug.freq}</dd></div>
                    <div><dt>Brand</dt><dd>{drug.brand}</dd></div>
                  </dl>
                  {drug.note && (drug.warn
                    ? <Caution><span translate="no">{drug.note}</span></Caution>
                    : <Note><span translate="no">{drug.note}</span></Note>)}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Note>รวมจาก Plumb’s, BSAVA Formulary, MSD และแนวทางของ FECAVA กับ WSAVA ตรวจกับเอกสารกำกับยาก่อนใช้จริงทุกครั้ง</Note>
    </div>
  );
}
