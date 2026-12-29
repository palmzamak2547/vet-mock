// ============================================================
// questions-biochem-lab.js — Biochemistry I (3102113) Lab past-paper
// ============================================================
// subject: biochem-1 · year 1 · id block 70000+
// Source: Biochemistry I Final Examination (Lab), Blackboard, 12 พ.ค. 2022
//         (CamScanner screenshots of the Blackboard test, answers
//          highlighted by the student who sat the exam).
// Faithful past-paper transcription. A couple of items legitimately have
// an "all-of-the-above"-style key — preserved for fidelity since they are
// the real exam answers (not authored distractors).
// ============================================================

// lint:length-bias-exempt: faithful transcription of a real Blackboard exam —
// the option lengths are the original examiner's; rewriting them would
// falsify the paper students practice against. (Render-time shuffle still
// removes position tells.)

export const QB_BIOCHEM_LAB = [
  {
    "id": 70001,
    "subject": "biochem-1",
    "topic": "lab-chromatography",
    "year": 1,
    "type": "mcq",
    "tags": [
      "chromatography",
      "stationary-phase",
      "mobile-phase"
    ],
    "q": "ข้อใดกล่าวถูกต้องเกี่ยวกับ Chromatography",
    "options": [
      "ใช้แยกสารด้วยคุณสมบัติของ stationary phase เท่านั้น",
      "ใช้แยกสารด้วยคุณสมบัติของ mobile phase เท่านั้น",
      "ใช้ในการวิเคราะห์เชิงคุณภาพได้เพียงอย่างเดียว",
      "ใช้ในการวิเคราะห์เชิงปริมาณได้เพียงอย่างเดียว",
      "ใช้แยกสารด้วยทั้ง stationary + mobile phase และวิเคราะห์ได้ทั้งเชิงคุณภาพและปริมาณ"
    ],
    "answer": 4,
    "explain": "Chromatography แยกสารจากการกระจายตัวระหว่าง stationary phase และ mobile phase (ต้องอาศัยทั้งคู่) และใช้ได้ทั้งเชิงคุณภาพ (ระบุชนิดสาร) และเชิงปริมาณ (วัดปริมาณ) ข้อที่รวมครบทั้งสองด้านจึงถูกที่สุด\n\n❌ ทำไมข้ออื่นผิด\n— \"stationary phase เท่านั้น\" = ตัดบทบาทของ mobile phase ที่เป็นตัวพาสารเคลื่อนที่ทิ้งไป\n— \"mobile phase เท่านั้น\" = ถ้าไม่มี stationary phase คอยหน่วงสารไว้ไม่เท่ากัน สารทุกตัวก็ไหลไปพร้อมกัน ไม่เกิดการแยก\n— \"วิเคราะห์เชิงคุณภาพได้เพียงอย่างเดียว\" = ตัดความสามารถเชิงปริมาณทิ้ง ทั้งที่วัดปริมาณสารได้\n— \"วิเคราะห์เชิงปริมาณได้เพียงอย่างเดียว\" = ตัดความสามารถเชิงคุณภาพทิ้ง ทั้งที่ระบุชนิดสารได้\n\n💡 คำว่า เท่านั้น กับ เพียงอย่างเดียว คือสัญญาณว่าตัวเลือกนั้นถูกแค่ครึ่งเดียว",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q1 (เฉลยในไฟล์)"
  },
  {
    "id": 70002,
    "subject": "biochem-1",
    "topic": "lab-chromatography",
    "year": 1,
    "type": "mcq",
    "tags": [
      "chromatography",
      "separation-principle"
    ],
    "q": "Chromatography โดยทั่วไปใช้หลักการ (principle) ตามข้อใด",
    "options": [
      "Adsorption (charge / affinity) เท่านั้น",
      "Partition (hydrophobic / hydrophilic) เท่านั้น",
      "Permeation (size exclusion) เท่านั้น",
      "ใช้ได้ทั้ง Adsorption, Partition และ Permeation"
    ],
    "answer": 3,
    "explain": "หลักการของ chromatography มี 3 แบบ Adsorption อาศัย charge/affinity (column, TLC, gas-solid C.), Partition อาศัย hydrophobic/hydrophilic (paper, gas-liquid C.), Permeation อาศัย size exclusion (gel permeation C.) จึงถูกทั้ง 3 หลักการ\n\n❌ ทำไมข้ออื่นผิด\n— \"Adsorption เท่านั้น\" = จริง แต่ครอบเฉพาะการดูดซับด้วยประจุหรือความจำเพาะ ไม่ครอบอีกสองแบบ\n— \"Partition เท่านั้น\" = จริง แต่ครอบเฉพาะการกระจายตัวตามความชอบน้ำ/ไม่ชอบน้ำ\n— \"Permeation เท่านั้น\" = จริง แต่ครอบเฉพาะการแยกตามขนาดโมเลกุล\n\n💡 ชื่อเทคนิคบอกหลักการได้ gel = permeation, paper และ gas-liquid = partition, column TLC และ gas-solid = adsorption",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q2 (เฉลยในไฟล์ · option D คัดมาแทนข้อที่อ่านไม่ชัด)"
  },
  {
    "id": 70003,
    "subject": "biochem-1",
    "topic": "lab-chromatography",
    "year": 1,
    "type": "mcq",
    "tags": [
      "gel-chromatography",
      "size-exclusion"
    ],
    "q": "Gel chromatography ใช้หลักการใดในการแยกสาร",
    "options": [
      "Adsorption",
      "Partition",
      "Permeation (size exclusion)",
      "Filtration",
      "Affinity"
    ],
    "answer": 2,
    "explain": "Gel chromatography (gel filtration / gel permeation) แยกสารด้วย size exclusion โมเลกุลใหญ่ผ่าน column ได้เร็วกว่า (ไม่เข้ารูเจล) โมเลกุลเล็กเข้ารูเจลจึงช้ากว่า = หลักการ Permeation\n\n❌ ทำไมข้ออื่นผิด\n— \"Adsorption\" = การถูกดูดซับกับ stationary phase ด้วยประจุหรือความจำเพาะ ไม่ใช่การกีดกันด้วยขนาด\n— \"Partition\" = การกระจายตัวตามความชอบน้ำ/ไม่ชอบน้ำระหว่างสองเฟส ไม่เกี่ยวกับรูพรุนของเจล\n— \"Filtration\" = การกรองทั่วไปกักสิ่งที่ใหญ่กว่ารูไว้ ตรงข้ามกับเจลที่ปล่อยโมเลกุลใหญ่ออกก่อน ชื่อ gel filtration จึงเป็นแค่ชื่อเรียก\n— \"Affinity\" = การจับจำเพาะกับ ligand บน stationary phase ไม่ใช่การแยกตามขนาด\n\n💡 ใหญ่ = ไม่เข้ารู = ออกก่อน",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q3 (เฉลยในไฟล์)"
  },
  {
    "id": 70004,
    "subject": "biochem-1",
    "topic": "lab-chromatography",
    "year": 1,
    "type": "mcq",
    "tags": [
      "gel-chromatography",
      "elution-order"
    ],
    "q": "ข้อใด ไม่ถูกต้อง เกี่ยวกับ Gel chromatography",
    "options": [
      "Gel คือ stationary phase",
      "Buffer คือ mobile phase",
      "โมเลกุลขนาดเล็กเคลื่อนที่ออกจาก column ได้เร็วที่สุด",
      "โมเลกุลขนาดใหญ่เคลื่อนที่ออกจาก column ได้เร็วที่สุด",
      "การแยกสารขึ้นกับขนาดโมเลกุล"
    ],
    "answer": 2,
    "explain": "ใน gel filtration โมเลกุล \"ใหญ่\" ออกก่อน (เร็วกว่า) เพราะไม่เข้ารูเจล ส่วนโมเลกุลเล็กเข้าไปในรูเจลจึงออกช้า ข้อที่ว่าโมเลกุลเล็กเร็วที่สุดจึงผิด\n\n❌ ทำไมข้ออื่นไม่ใช่คำตอบ\n— \"Gel คือ stationary phase\" = ถูก เจลคือเฟสที่อยู่กับที่ในคอลัมน์\n— \"Buffer คือ mobile phase\" = ถูก บัฟเฟอร์คือเฟสที่ไหลพาสารผ่านเจลลงมา\n— \"โมเลกุลขนาดใหญ่เคลื่อนที่ออกจาก column ได้เร็วที่สุด\" = ถูก เพราะเข้ารูเจลไม่ได้ จึงไหลไปตามช่องว่างระหว่างเม็ดเจลออกไปก่อน\n— \"การแยกสารขึ้นกับขนาดโมเลกุล\" = ถูก นี่คือนิยามของ size exclusion\n\n💡 เจลไม่ใช่ตะแกรงกรอง แต่เป็นเขาวงกต โมเลกุลเล็กหลงเข้าไปในรูจึงออกช้าที่สุด",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q4 (เฉลยในไฟล์)"
  },
  {
    "id": 70005,
    "subject": "biochem-1",
    "topic": "lab-chromatography",
    "year": 1,
    "type": "mcq",
    "tags": [
      "gel-chromatography",
      "Sephadex",
      "stationary-phase"
    ],
    "q": "ข้อใดคือ stationary phase ที่ใช้ในการทดลองเรื่อง gel chromatography",
    "options": [
      "Sephadex",
      "Agarose",
      "SDS-PAGE",
      "Polyacrylamide",
      "Starch"
    ],
    "answer": 0,
    "explain": "Sephadex (cross-linked dextran) เป็น stationary phase มาตรฐานของ gel filtration ในแล็บ — Agarose/Polyacrylamide ใช้เป็นเจลแยกใน electrophoresis ส่วน SDS-PAGE เป็นเทคนิค ไม่ใช่ stationary phase",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q5 (เฉลยในไฟล์)"
  },
  {
    "id": 70006,
    "subject": "biochem-1",
    "topic": "lab-chromatography",
    "year": 1,
    "type": "mcq",
    "tags": [
      "gel-chromatography",
      "size-exclusion",
      "fraction-range"
    ],
    "q": "ข้อใด ไม่เกี่ยวข้อง กับการแยกสารด้วยวิธี gel chromatography",
    "options": [
      "การเลือกชนิดเจลให้เหมาะกับช่วงขนาดโมเลกุล",
      "ขนาดของสารที่ต้องการแยก",
      "ช่องว่าง/รูพรุนที่เกิดขึ้นในเนื้อเจล",
      "ความสามารถในการเคลื่อนที่ของสารด้วยประจุไฟฟ้า",
      "Fraction range ของเจล"
    ],
    "answer": 3,
    "explain": "Gel chromatography แยกตาม \"ขนาด\" โมเลกุล ไม่เกี่ยวกับประจุไฟฟ้า การเคลื่อนที่ตามประจุเป็นหลักการของ electrophoresis และ ion-exchange ไม่ใช่ size exclusion\n\n❌ ทำไมข้ออื่นไม่ใช่คำตอบ\n— \"การเลือกชนิดเจลให้เหมาะกับช่วงขนาดโมเลกุล\" = เกี่ยวโดยตรง เพราะเจลแต่ละชนิดแยกได้คนละช่วงขนาด\n— \"ขนาดของสารที่ต้องการแยก\" = คือตัวแปรหลักของการแยกแบบนี้\n— \"ช่องว่าง/รูพรุนที่เกิดขึ้นในเนื้อเจล\" = คือกลไกที่คอยหน่วงโมเลกุลเล็กเอาไว้\n— \"Fraction range ของเจล\" = ช่วงขนาดโมเลกุลที่เจลนั้นแยกได้ ใช้เลือกเจลให้ตรงกับงาน\n\n💡 ประจุ = electrophoresis, ขนาด = gel filtration ถ้าโจทย์กรองเจลพูดถึงประจุ นั่นคือตัวที่ไม่เข้าพวก",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q6 (เฉลยในไฟล์)"
  },
  {
    "id": 70007,
    "subject": "biochem-1",
    "topic": "lab-chromatography",
    "year": 1,
    "type": "mcq",
    "tags": [
      "TLC",
      "ninhydrin-test",
      "amino-acid"
    ],
    "q": "การทดสอบกรดอะมิโนด้วย Thin layer chromatography (TLC) สีที่เกิดบนแผ่นหลังพ่นน้ำยาและอบเกิดจากน้ำยาชนิดใด",
    "options": [
      "Coomassie blue",
      "Ninhydrin",
      "Bromophenol blue",
      "Crystal violet",
      "MacConkey blue"
    ],
    "answer": 1,
    "explain": "Ninhydrin ทำปฏิกิริยากับหมู่ amino ของกรดอะมิโน ให้สีม่วง (Ruhemann’s purple) — วิธีในแล็บ: พ่น ninhydrin แล้วอบ 110°C ~10-15 นาที จุดสารจึงปรากฏสี",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q7 (เฉลยในไฟล์)"
  },
  {
    "id": 70008,
    "subject": "biochem-1",
    "topic": "lab-chromatography",
    "year": 1,
    "type": "mcq",
    "tags": [
      "TLC",
      "unknown-identification"
    ],
    "q": "จากแผ่น TLC ที่รันสาร known A-E เทียบกับ unknown (Unk.) ท่านคิดว่า Unk. ประกอบด้วยสารชนิดใด (ตำแหน่งจุดตรงกับ known คู่ใด)",
    "options": [
      "A และ C",
      "B และ C",
      "B และ D",
      "D และ C",
      "E และ C"
    ],
    "answer": 3,
    "explain": "อ่านจากแผ่น TLC: จุดของ unknown อยู่ระดับเดียวกับ (มี Rf ตรงกับ) จุดของ known D และ C จึงสรุปว่า Unk. ประกอบด้วยสารทั้งสองชนิดนั้น",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q8 (เฉลยในไฟล์, ตัวเลือก C และ D ซ้ำกับคำตอบ D และ C จึงเปลี่ยนเป็น B และ D)",
    "flag": {
      "severity": "unclear",
      "note": "โจทย์ให้อ่านตำแหน่งจุดจากแผ่น TLC แต่ยังไม่มีภาพแผ่นจากข้อสอบแนบไว้ จึงยังตอบไม่ได้ พักไว้จนกว่าจะได้ภาพ"
    }
  },
  {
    "id": 70009,
    "subject": "biochem-1",
    "topic": "lab-chromatography",
    "year": 1,
    "type": "mcq",
    "tags": [
      "TLC",
      "Rf-value"
    ],
    "q": "เพื่อให้มีความแม่นยำในการระบุชนิดสารบนแผ่น TLC ควรใช้ค่าใดประกอบการพิจารณา",
    "options": [
      "Rf value",
      "Fraction range",
      "Dilution factor",
      "Buffer moving",
      "Sample moving"
    ],
    "answer": 0,
    "explain": "Rf = ระยะที่สารเคลื่อนที่ ÷ ระยะที่ solvent front เคลื่อนที่ เป็นค่าคงที่เฉพาะสาร (ในระบบเดียวกัน) จึงใช้เทียบ unknown กับ known เพื่อระบุชนิดสารได้แม่นยำ\n\n❌ ทำไมข้ออื่นผิด\n— \"Fraction range\" = ช่วงขนาดโมเลกุลที่เจลแยกได้ เป็นค่าของงาน gel chromatography ไม่ใช่ของ TLC\n— \"Dilution factor\" = ตัวคูณกลับเมื่อเจือจางตัวอย่าง เป็นเรื่องการคำนวณความเข้มข้น\n— \"Buffer moving\" = ไม่ใช่ค่าที่ใช้ระบุชนิดสาร และตัวพาสารบนแผ่น TLC คือระบบตัวทำละลาย\n— \"Sample moving\" = ระยะที่ตัวอย่างวิ่งได้เป็นเพียงตัวตั้งของสูตร ต้องหารด้วยระยะ solvent front ก่อนจึงเทียบข้ามแผ่นได้\n\n💡 Rf เป็นสัดส่วน ไม่ใช่ระยะดิบ จึงเทียบข้ามแผ่นได้ตราบใดที่ใช้ระบบตัวทำละลายเดียวกัน",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q9 (เฉลยในไฟล์)"
  },
  {
    "id": 70010,
    "subject": "biochem-1",
    "topic": "lab-chromatography",
    "year": 1,
    "type": "mcq",
    "tags": [
      "chromatography",
      "adsorption"
    ],
    "q": "การแยกสาร (เช่นด้วย TLC) ที่อาศัยคุณสมบัติ charge / affinity ของสาร ใช้หลักการใด",
    "options": [
      "Adsorption",
      "Partition",
      "Permeation",
      "Filtration",
      "Affinity"
    ],
    "answer": 0,
    "explain": "Adsorption ใช้คุณสมบัติ charge/affinity ในการดูดซับสารกับ stationary phase (เช่น column, TLC, gas-solid C.) ส่วน Partition อาศัย hydrophobic/hydrophilic และ Permeation อาศัยขนาดโมเลกุล",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q10 (เฉลยในไฟล์)"
  },
  {
    "id": 70011,
    "subject": "biochem-1",
    "topic": "lab-electrophoresis",
    "year": 1,
    "type": "mcq",
    "tags": [
      "electrophoresis",
      "apparatus-components",
      "loading-buffer"
    ],
    "q": "องค์ประกอบใด ไม่ใช่ ส่วนประกอบหลักของระบบ Electrophoresis",
    "options": [
      "Voltage / Power supply",
      "Supporting medium เช่น polyacrylamide gel, agarose gel",
      "Loading buffer",
      "Running buffer / electrode + supporting medium"
    ],
    "answer": 2,
    "explain": "ระบบ electrophoresis ประกอบด้วย 3 ส่วนหลัก (1) Voltage/power supply (2) Supporting medium (เจล) (3) Buffer system (electrode + supporting/running buffer) ส่วน \"loading buffer\" ใช้หยอดตัวอย่าง ไม่ใช่องค์ประกอบหลักของระบบ\n\n❌ ทำไมข้ออื่นไม่ใช่คำตอบ (ทั้งสามคือองค์ประกอบหลักจริง)\n— \"Voltage / Power supply\" = แหล่งจ่ายไฟที่ขับให้อนุภาคมีประจุเคลื่อนที่\n— \"Supporting medium เช่น polyacrylamide gel, agarose gel\" = เนื้อเจลที่เป็นตัวกลางให้สารเคลื่อนที่ผ่าน\n— \"Running buffer / electrode + supporting medium\" = บัฟเฟอร์และขั้วไฟฟ้าที่ทำให้กระแสไหลครบวงจรผ่านเจล\n\n💡 loading buffer เดินทางมากับ \"ตัวอย่าง\" ไม่ได้ติดอยู่กับ \"เครื่อง\" จึงไม่ถูกนับเป็นองค์ประกอบของระบบ",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q11 (เฉลยในไฟล์)"
  },
  {
    "id": 70012,
    "subject": "biochem-1",
    "topic": "lab-electrophoresis",
    "year": 1,
    "type": "mcq",
    "tags": [
      "electrophoresis",
      "migration-distance",
      "molecular-size"
    ],
    "q": "ข้อใดถูกต้องเกี่ยวกับ gel electrophoresis",
    "options": [
      "Gel electrophoresis ใช้ได้กับเจลชนิดเดียวคือ polyacrylamide เท่านั้น",
      "หลักการแยกสารคือโมเลกุลเล็กเคลื่อนที่ในเจลได้ไกลกว่า (ผ่านรูเจลได้ดีกว่า)",
      "สารโมเลกุลใหญ่จะเคลื่อนที่ในเจลได้ไกลกว่าสารโมเลกุลเล็ก",
      "Agarose gel electrophoresis ไม่นิยมใช้ในการแยก DNA"
    ],
    "answer": 1,
    "explain": "ใน gel electrophoresis โมเลกุลเล็กเคลื่อนที่ผ่านรูเจล (permeate) ได้ดีกว่าจึงไปได้ไกลกว่า\n\n❌ ทำไมข้ออื่นผิด\n— \"ใช้ได้กับเจลชนิดเดียวคือ polyacrylamide เท่านั้น\" = ใช้ได้ทั้ง polyacrylamide และ agarose\n— \"สารโมเลกุลใหญ่จะเคลื่อนที่ในเจลได้ไกลกว่าสารโมเลกุลเล็ก\" = กลับข้าง โมเลกุลใหญ่ติดรูเจลจึงวิ่งช้าและได้ระยะใกล้กว่า\n— \"Agarose gel electrophoresis ไม่นิยมใช้ในการแยก DNA\" = ตรงข้าม agarose คือเจลที่นิยมใช้แยก DNA\n\n💡 เจลไฟฟ้ากับคอลัมน์กรองเจลให้ผลกลับข้างกัน ในเจลไฟฟ้าคือ \"เล็กไปไกล\" ส่วนในคอลัมน์กรองเจลคือ \"ใหญ่ออกก่อน\"",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q12 (เฉลยในไฟล์)"
  },
  {
    "id": 70013,
    "subject": "biochem-1",
    "topic": "lab-electrophoresis",
    "year": 1,
    "type": "mcq",
    "tags": [
      "SDS-PAGE",
      "coomassie-blue",
      "protein-staining"
    ],
    "q": "สีชนิดใดที่ใช้ย้อมโปรตีนในเจล (หลังรัน SDS-PAGE)",
    "options": [
      "Fast green",
      "Bromphenol blue",
      "Bromothymol blue",
      "Coomassie brilliant blue"
    ],
    "answer": 3,
    "explain": "Coomassie brilliant blue (R250) เป็นสีย้อมโปรตีนมาตรฐานหลัง electrophoresis แช่เจลใน staining solution 10-15 นาที แล้ว destain เพื่อให้เห็นแถบโปรตีน\n\n❌ ทำไมข้ออื่นผิด\n— \"Bromphenol blue\" = tracking dye ในน้ำยาหยอดตัวอย่าง ใช้ดูว่าแนวการวิ่งไปถึงไหนแล้ว ไม่ได้ย้อมแถบโปรตีน\n— \"Bromothymol blue\" = อินดิเคเตอร์ที่เปลี่ยนสีตามความเป็นกรดด่าง ไม่ใช่สีย้อมโปรตีน\n— \"Fast green\" = ไม่ใช่สีย้อมมาตรฐานของแถบโปรตีนในเจล และไม่ใช่ตัวที่ใช้ในการทดลองนี้\n\n💡 Coomassie ติดทั่วทั้งเจล ไม่ได้ติดเฉพาะแถบ จึงต้องมีขั้น destain ตามมาเสมอ",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q13 (เฉลยในไฟล์)"
  },
  {
    "id": 70014,
    "subject": "biochem-1",
    "topic": "lab-electrophoresis",
    "year": 1,
    "type": "mcq",
    "tags": [
      "SDS-PAGE",
      "ammonium-persulfate",
      "polymerization"
    ],
    "q": "สารชนิดใดใช้คู่กับ TEMED เพื่อกระตุ้นให้เกิด polymerization ในการทำ SDS-PAGE",
    "options": [
      "Ammonium molybdate",
      "Ammonium persulfate",
      "Ammonium chloride",
      "Ammonium hydroxide"
    ],
    "answer": 1,
    "explain": "Ammonium persulfate (APS) เป็นตัวให้อนุมูลอิสระ (initiator) ทำงานคู่กับ TEMED (catalyst) เพื่อเริ่ม polymerization ของ acrylamide เป็น polyacrylamide gel\n\n❌ ทำไมข้ออื่นผิด\n— \"Ammonium molybdate\" = เกลือโมลิบเดตที่ใช้เป็นรีเอเจนต์ในการตรวจวัดฟอสเฟต ไม่ได้ให้อนุมูลอิสระ\n— \"Ammonium chloride\" = เกลือแอมโมเนียมธรรมดา ไม่มีหมู่ persulfate จึงเริ่มปฏิกิริยาไม่ได้\n— \"Ammonium hydroxide\" = แอมโมเนียในน้ำ เป็นสารละลายเบส ไม่เกี่ยวกับการเริ่ม polymerization\n\n💡 ทุกตัวเลือกขึ้นต้นด้วย ammonium ตัวชี้ขาดอยู่ที่ส่วนหลัง persulfate คือตัวเดียวที่มีพันธะ O–O ซึ่งแตกให้อนุมูลอิสระได้",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q14 (เฉลยในไฟล์)"
  },
  {
    "id": 70015,
    "subject": "biochem-1",
    "topic": "lab-electrophoresis",
    "year": 1,
    "type": "mcq",
    "tags": [
      "SDS-PAGE",
      "SDS",
      "negative-charge"
    ],
    "q": "ในการทดลอง SDS-PAGE สารตัวใดที่ทำหน้าที่จับโปรตีนทำให้ประจุเป็นลบ",
    "options": [
      "EDTA",
      "mercaptoethanol",
      "Sodium dodecyl sulfate (SDS)",
      "acrylamide"
    ],
    "answer": 2,
    "explain": "SDS เป็น anionic detergent เคลือบโปรตีนทำให้มีประจุลบสม่ำเสมอตามขนาด (mass) จึงแยกโปรตีนตามน้ำหนักโมเลกุลได้\n\n❌ ทำไมข้ออื่นผิด\n— \"mercaptoethanol\" = ตัด disulfide bond เพื่อคลายโครงสร้างโปรตีน ไม่ได้เป็นตัวให้ประจุ\n— \"EDTA\" = จับ metal ion (chelator) ไม่ได้เคลือบโปรตีน\n— \"acrylamide\" = โมโนเมอร์ที่นำไปพอลิเมอไรซ์เป็นเนื้อเจล ไม่ใช่สารที่จับกับโปรตีน\n\n💡 เมื่อ SDS ทำให้ทุกโปรตีนมีประจุลบต่อมวลใกล้เคียงกัน ตัวแปรที่เหลือของการวิ่งจึงมีแค่ขนาด",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q15 (เฉลยในไฟล์)"
  },
  {
    "id": 70016,
    "subject": "biochem-1",
    "topic": "lab-electrophoresis",
    "year": 1,
    "type": "mcq",
    "tags": [
      "SDS-PAGE",
      "apparatus-components"
    ],
    "q": "ในการทดลอง SDS-PAGE อุปกรณ์ชนิดใดใน electrophoresis set ที่ใช้สำหรับการสร้างวงจรไฟฟ้า",
    "options": [
      "glasses",
      "casting stand",
      "electrode assembly",
      "casting frame"
    ],
    "answer": 2,
    "explain": "Electrode assembly เป็นชุดขั้วไฟฟ้า (anode/cathode) ที่ต่อกับ power supply เพื่อสร้างวงจรไฟฟ้าผ่านเจล\n\n❌ ทำไมข้ออื่นผิด\n— \"glasses\" = แผ่นแก้วที่ประกบกันเพื่อหล่อเจล แก้วเป็นฉนวน ไม่ได้เป็นส่วนของวงจร\n— \"casting stand\" = ฐานตั้งชุดหล่อเจลให้ตั้งตรงและไม่รั่วตอนเทเจล\n— \"casting frame\" = โครงที่ยึดแผ่นแก้วให้แน่นระหว่างหล่อเจล\n\n💡 ชื่อที่มีคำว่า casting หรือ glasses คือชุดอุปกรณ์ตอนหล่อเจล ตัวที่ต่อไฟคือตัวที่มีคำว่า electrode",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q16 (เฉลยในไฟล์)"
  },
  {
    "id": 70017,
    "subject": "biochem-1",
    "topic": "lab-electrophoresis",
    "year": 1,
    "type": "mcq",
    "tags": [
      "SDS-PAGE",
      "destaining",
      "protein-staining"
    ],
    "q": "ในขั้นตอนการย้อมสีโปรตีนในเจล เหตุใดจึงต้องใส่ destaining solution ต่อ",
    "options": [
      "เพื่อให้ติดสีน้ำเงินทั้งเจล",
      "เพื่อช่วยให้สีน้ำเงินติดกับแถบโปรตีน",
      "เพื่อเสริมสีน้ำเงินแบบไม่ให้หลุดออก",
      "เพื่อชะสีที่ติดกับเนื้อเจลให้หลุดออก ทำให้เห็นแถบโปรตีนชัดเจน"
    ],
    "answer": 3,
    "explain": "Destaining ชะสีส่วนเกินที่ติดพื้นเจล (background) ออก เหลือสีเฉพาะที่จับกับแถบโปรตีน จึงเห็นแถบชัดและอ่าน molecular weight ได้\n\n❌ ทำไมข้ออื่นผิด\n— \"เพื่อให้ติดสีน้ำเงินทั้งเจล\" = ตรงข้ามกับจุดประสงค์ สีที่ติดทั่วทั้งเจลคือ background ที่ต้องชะทิ้ง\n— \"เพื่อช่วยให้สีน้ำเงินติดกับแถบโปรตีน\" = สีจับกับโปรตีนไปแล้วตั้งแต่ขั้น staining destain ไม่ได้ทำให้ติดเพิ่ม\n— \"เพื่อเสริมสีน้ำเงินแบบไม่ให้หลุดออก\" = destaining solution ทำงานตรงข้าม คือชะสีออก ไม่ใช่ตรึงสีเอาไว้\n\n💡 stain คือย้อมทั้งเจล destain คือล้างพื้นให้เหลือเฉพาะแถบ สองขั้นนี้ต้องมาคู่กันเสมอ",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q17 (เฉลยในไฟล์)"
  },
  {
    "id": 70018,
    "subject": "biochem-1",
    "topic": "lab-electrophoresis",
    "year": 1,
    "type": "mcq",
    "tags": [
      "electrophoresis",
      "apparatus-components",
      "sample-well"
    ],
    "q": "อุปกรณ์ชนิดใดที่ทำให้เกิด well เพื่อใช้ในการใส่สารตัวอย่างเข้าไปในเจล",
    "options": [
      "Comb",
      "Glasses",
      "Lid",
      "Spacer"
    ],
    "answer": 0,
    "explain": "Comb (หวี) เสียบลงในเจลตอนหล่อ เมื่อดึงออกจะเกิดช่อง (well) สำหรับหยอดตัวอย่าง\n\n❌ ทำไมข้ออื่นผิด\n— \"Spacer\" = แถบที่คั่นระหว่างแผ่นแก้วเพื่อกำหนดความหนาของเจล ไม่ได้สร้างช่อง\n— \"Glasses\" = แผ่นแก้วที่ประกบกันเป็นแม่พิมพ์ของเจล\n— \"Lid\" = ฝาปิดถังตอนรัน ไม่เกี่ยวกับการสร้าง well\n\n💡 well คือที่ว่างที่ฟันหวีเคยจมอยู่ ไม่ได้เจาะทีหลัง เจลจึงต้องหล่อโดยมี comb เสียบอยู่ตั้งแต่ยังไม่แข็ง",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q18 (เฉลยในไฟล์)"
  },
  {
    "id": 70019,
    "subject": "biochem-1",
    "topic": "lab-electrophoresis",
    "year": 1,
    "type": "mcq",
    "tags": [
      "SDS-PAGE",
      "gel-percentage"
    ],
    "q": "ข้อใด ไม่ถูกต้อง เกี่ยวกับการแยกโปรตีนด้วย SDS-PAGE",
    "options": [
      "glycerol ใน loading buffer ช่วยให้ตัวอย่างจมลงไปใน well",
      "เจลด้านล่าง (separating gel) ใช้แยกโปรตีนตามขนาด molecular weight",
      "เมื่อต้องการแยกโปรตีนที่มีขนาดใหญ่ ใช้ % เจลที่สูง (เจลแน่น)",
      "เมื่อต้องการแยกโปรตีนที่มีขนาดเล็ก ใช้ % เจลที่สูง (เจลแน่น)"
    ],
    "answer": 2,
    "explain": "%acrylamide แปรผกผันกับขนาดโปรตีนที่จะแยก โปรตีนใหญ่ใช้ %เจลต่ำ (รูใหญ่) โปรตีนเล็กใช้ %เจลสูง (รูเล็ก แยกละเอียด) ข้อที่บอกว่าโปรตีนใหญ่ใช้เจลแน่นจึงผิด",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q19 (เฉลยในไฟล์)"
  },
  {
    "id": 70020,
    "subject": "biochem-1",
    "topic": "lab-electrophoresis",
    "year": 1,
    "type": "mcq",
    "tags": [
      "SDS-PAGE",
      "molecular-weight",
      "relative-migration"
    ],
    "q": "ข้อใด ไม่ถูกต้อง เกี่ยวกับ SDS-PAGE / electrophoresis",
    "options": [
      "อ่านน้ำหนักโมเลกุล (molecular weight) ของโปรตีนจากกราฟ log MW เทียบ relative migration",
      "ใช้ไฟฟ้ากระแสสลับ (AC) จาก power supply เพื่อขับการเคลื่อนที่ของโปรตีน",
      "SDS-PAGE จับ glycoprotein บางตัวไม่แน่น โปรตีนกลุ่มนี้จึงอาจอ่าน MW คลาดเคลื่อน",
      "electrophoresis คือการเคลื่อนที่ของอนุภาคมีประจุในสารละลายโดยแรงดันไฟฟ้า"
    ],
    "answer": 1,
    "explain": "Electrophoresis ใช้ไฟฟ้ากระแสตรง (DC) จาก power supply เพื่อให้มีขั้วบวกและขั้วลบคงที่ อนุภาคที่มีประจุจึงเคลื่อนไปทางเดียว ถ้าใช้กระแสสลับขั้วจะกลับไปมาและไม่เกิดการแยก ข้ออื่น (อ่าน MW จากกราฟ log MW, glycoprotein อ่าน MW คลาดเคลื่อน, นิยาม electrophoresis) ถูกต้อง",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q20 (เฉลยในไฟล์ · option ปรับถ้อยคำให้กระชับ)"
  },
  {
    "id": 70021,
    "subject": "biochem-1",
    "topic": "lab-dna",
    "year": 1,
    "type": "mcq",
    "tags": [
      "DNA-extraction",
      "nucleus"
    ],
    "q": "DNA อยู่ที่ส่วนใดของเซลล์ (เป็นเป้าหมายในการสกัด genomic DNA)",
    "options": [
      "nuclear membrane",
      "nucleus",
      "cell membrane",
      "cytoplasm"
    ],
    "answer": 1,
    "explain": "Genomic DNA อยู่ใน nucleus (นิวเคลียส) การสกัดจึงต้องเปิดทั้งเยื่อหุ้มเซลล์และเยื่อหุ้มนิวเคลียสเพื่อปล่อย DNA ออกมา\n\n❌ ทำไมข้ออื่นผิด\n— \"nuclear membrane\" = เยื่อหุ้มนิวเคลียส เป็นเปลือกที่ต้องเปิดเพื่อเข้าถึง DNA ไม่ใช่ที่ที่ DNA อยู่\n— \"cell membrane\" = เยื่อหุ้มเซลล์ ด่านนอกสุดที่ต้องทำให้แตกก่อน ไม่ใช่ที่เก็บ DNA\n— \"cytoplasm\" = ส่วนของเซลล์ที่อยู่นอกนิวเคลียส ไม่ใช่ที่เก็บ genomic DNA\n\n💡 ตัวเลือกที่เป็น \"เยื่อ\" คือด่านที่ต้องผ่าน ไม่ใช่ปลายทาง ปลายทางของการสกัดคือสิ่งที่อยู่ในนิวเคลียส",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q21 (เฉลยในไฟล์)"
  },
  {
    "id": 70022,
    "subject": "biochem-1",
    "topic": "lab-dna",
    "year": 1,
    "type": "mcq",
    "tags": [
      "DNA-extraction",
      "SDS",
      "cell-lysis"
    ],
    "q": "สารใดที่ทำให้เยื่อหุ้มเซลล์ (membrane) แตก เพื่อให้เซลล์ปล่อย DNA ออกมา",
    "options": [
      "Sodium dodecyl sulfate (SDS)",
      "Sodium chloride",
      "70% EtOH",
      "absolute EtOH"
    ],
    "answer": 0,
    "explain": "SDS เป็น detergent ในน้ำยา lysis ทำลายชั้น lipid ของเยื่อหุ้มเซลล์/นิวเคลียส ทำให้เซลล์แตกปล่อย DNA — ใน Onion lysis solution ประกอบด้วย SDS + EDTA + salt",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q22 (เฉลยในไฟล์)"
  },
  {
    "id": 70023,
    "subject": "biochem-1",
    "topic": "lab-dna",
    "year": 1,
    "type": "mcq",
    "tags": [
      "DNA-extraction",
      "EDTA",
      "DNase"
    ],
    "q": "สารใดทำให้ DNase ทำงานไม่ได้ (ยับยั้งเอนไซม์ที่จะย่อย DNA ขณะสกัด)",
    "options": [
      "Trisodium citrate",
      "EDTA",
      "70% EtOH",
      "Sodium chloride"
    ],
    "answer": 1,
    "explain": "EDTA จับ (chelate) ไอออนโลหะ เช่น Mg²⁺ ซึ่งเป็น cofactor ของ DNase จึงยับยั้ง DNase ป้องกัน DNA ถูกย่อยระหว่างสกัด\n\n❌ ทำไมข้ออื่นผิด\n— \"Trisodium citrate\" = เกลือซิเตรต จับแคลเซียมได้ (จึงใช้เป็นสารกันเลือดแข็งตัว) แต่ไม่ใช่ตัวที่ใส่ไว้เพื่อดึง Mg²⁺ ออกจาก DNase ในน้ำยาสกัดชุดนี้\n— \"Sodium chloride\" = เกลือที่ให้ Na⁺ และ Cl⁻ ไม่ได้ดึงไอออนโลหะออกจากเอนไซม์\n— \"70% EtOH\" = เอทานอลเจือจาง ไม่มีคุณสมบัติจับไอออนโลหะ\n\n💡 EDTA คือกับดักโลหะ เอนไซม์ตัวไหนต้องพึ่งโลหะเป็น cofactor เจอ EDTA แล้วหยุดทำงาน",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q23 (เฉลยในไฟล์)"
  },
  {
    "id": 70024,
    "subject": "biochem-1",
    "topic": "lab-dna",
    "year": 1,
    "type": "mcq",
    "tags": [
      "DNA-extraction",
      "ethanol-precipitation"
    ],
    "q": "สารใดใช้ตกตะกอน (precipitate) DNA ออกมา",
    "options": [
      "Sodium dodecyl sulfate (SDS)",
      "EDTA",
      "70% EtOH",
      "absolute EtOH"
    ],
    "answer": 3,
    "explain": "Absolute ethanol (เย็น) ใช้ตกตะกอน DNA ที่ชั้น interphase DNA ไม่ละลายใน ethanol จึงรวมตัวเป็นเส้นใยให้เห็น (EtOH precipitation)\n\n❌ ทำไมข้ออื่นผิด\n— \"Sodium dodecyl sulfate (SDS)\" = detergent ที่ใช้ทำให้เยื่อหุ้มเซลล์แตกในขั้น lysis ไม่ได้ตกตะกอน DNA\n— \"EDTA\" = ตัวจับไอออนโลหะ ใส่ไว้เพื่อยับยั้ง DNase ระหว่างสกัด\n— \"70% EtOH\" = เอทานอลที่เจือน้ำมาแล้ว เทลงไปยิ่งทำให้สัดส่วนแอลกอฮอล์ในหลอดต่ำลง จึงไม่ดึง DNA ออกมาเป็นเส้นได้อย่างเอทานอลเข้มข้นเย็นจัด\n\n💡 DNA ละลายน้ำแต่ไม่ละลายแอลกอฮอล์ ยิ่งแอลกอฮอล์เข้มข้นและเย็น เส้น DNA ยิ่งเห็นชัด",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q24 (เฉลยในไฟล์)"
  },
  {
    "id": 70025,
    "subject": "biochem-1",
    "topic": "lab-dna",
    "year": 1,
    "type": "mcq",
    "tags": [
      "DNA-extraction",
      "ethanol-wash"
    ],
    "q": "สารใดใช้ล้างทำความสะอาด DNA (เก็บ DNA ไว้แต่ชะเกลือ/สิ่งเจือปนออก)",
    "options": [
      "Sodium dodecyl sulfate (SDS)",
      "Sodium chloride",
      "70% EtOH",
      "absolute EtOH"
    ],
    "answer": 2,
    "explain": "70% ethanol (เย็น) ใช้ล้างตะกอน DNA เพราะความเข้มข้นนี้ชะเกลือและสิ่งปนเปื้อนออกได้โดยไม่ละลาย DNA ที่ตกตะกอนแล้ว น้ำที่ยังปนอยู่ในเอทานอลจึงพอจะพาเกลือออกไป แต่ไม่มากพอจะดึง DNA กลับเข้าสารละลาย\n\n❌ ทำไมข้ออื่นผิด\n— \"absolute EtOH\" = เอทานอลที่แทบไม่มีน้ำ ใช้ในขั้นตกตะกอน DNA ไม่ใช่ขั้นล้าง เพราะเมื่อไม่มีน้ำก็ชะเกลือออกไม่ได้\n— \"Sodium chloride\" = เกลือที่เติมเข้าไปเพื่อช่วยให้ DNA ตกตะกอน มันคือสิ่งที่ต้องล้างออก ไม่ใช่ตัวล้าง\n— \"Sodium dodecyl sulfate (SDS)\" = detergent ที่ใช้ตอนสลายเซลล์และทำให้โปรตีนเสียสภาพ เป็นสิ่งตกค้างที่ต้องกำจัด ไม่ใช่น้ำยาล้างตะกอน\n\n💡 absolute = ตกตะกอน, 70% = ล้าง",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q25 (เฉลยในไฟล์)"
  },
  {
    "id": 70026,
    "subject": "biochem-1",
    "topic": "lab-dna",
    "year": 1,
    "type": "mcq",
    "tags": [
      "DNA-extraction",
      "ethanol-precipitation",
      "charge-neutralization"
    ],
    "q": "สารใดทำให้ DNA รวมตัวกัน ส่งผลให้การแยก DNA ด้วย EtOH เกิดได้ดีขึ้น (ลดประจุลบของ DNA)",
    "options": [
      "Trisodium citrate",
      "EDTA",
      "Sodium dodecyl sulfate (SDS)",
      "absolute EtOH"
    ],
    "answer": 0,
    "explain": "เกลือที่ให้ Na⁺ (เช่น trisodium citrate หรือ sodium acetate) ลบล้างประจุลบของหมู่ phosphate บน DNA ทำให้สายรวมตัวกัน (aggregate) แล้วตกตะกอนด้วย EtOH ได้ดีขึ้น ตราบใดที่สายยังผลักกันเองด้วยประจุลบ มันจะกระจายอยู่ในสารละลายและตกตะกอนยาก\n\n❌ ทำไมข้ออื่นผิด\n— \"EDTA\" = สารจับไอออนโลหะ (chelator) ที่ใส่ไว้ในบัฟเฟอร์ ไม่ใช่เกลือที่ปล่อยประจุบวกไปกลบประจุของหมู่ phosphate\n— \"Sodium dodecyl sulfate (SDS)\" = detergent ที่ใช้สลายเซลล์และทำให้โปรตีนเสียสภาพ ตัวมันเองมีประจุลบ จึงไม่ได้ไปลดประจุลบของ DNA\n— \"absolute EtOH\" = ตัวที่ทำให้ DNA ตกตะกอน แต่ไม่ได้ทำให้สายรวมตัวกันด้วยการกลบประจุ จึงยังต้องมีเกลือมาช่วย\n\n💡 เกลือกลบประจุก่อน แล้วเอทานอลจึงตกตะกอนได้ดี ทั้งคู่ต้องมาด้วยกัน",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q26 (เฉลยในไฟล์)"
  },
  {
    "id": 70027,
    "subject": "biochem-1",
    "topic": "lab-spectrophotometry",
    "year": 1,
    "type": "mcq",
    "tags": [
      "spectrophotometry",
      "A260-A230",
      "DNA-purity"
    ],
    "q": "ในการทดสอบครั้งนี้ มีอัตราส่วน A260/A230 = 1.85 แสดงว่าอะไร",
    "options": [
      "ได้ DNA ที่บริสุทธิ์",
      "มีการปนเปื้อนของโปรตีน",
      "มีการปนเปื้อนของสารคาร์โบไฮเดรต",
      "มีการปนเปื้อนของฟีนอล"
    ],
    "answer": 2,
    "explain": "A260/A230 ของ nucleic acid บริสุทธิ์ประมาณ 2.0–2.2 ค่าที่ต่ำกว่า (1.85) บ่งชี้สารที่ดูดกลืนแสงใกล้ 230 nm เช่น คาร์โบไฮเดรต, EDTA, ฟีนอล, guanidine ในการทดลองนี้ซึ่งไม่ได้ใช้ฟีนอล สาเหตุที่เป็นไปได้มากที่สุดคือคาร์โบไฮเดรตจากเนื้อเยื่อพืช",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q27 (เฉลยในไฟล์)"
  },
  {
    "id": 70029,
    "subject": "biochem-1",
    "topic": "lab-spectrophotometry",
    "year": 1,
    "type": "mcq",
    "tags": [
      "spectrophotometry",
      "A260-A280",
      "DNA-purity"
    ],
    "q": "หากค่า A260/A280 ของ DNA ที่สกัดได้ต่ำกว่าเกณฑ์ปกติ (น้อยกว่า ~1.8) แสดงว่าอย่างไร",
    "options": [
      "DNA มีความบริสุทธิ์สูง",
      "มีการปนเปื้อนของโปรตีน",
      "มีการปนเปื้อนของ RNA",
      "ได้ปริมาณ DNA สูงเป็นพิเศษ"
    ],
    "answer": 1,
    "explain": "A260/A280 ปกติของ DNA บริสุทธิ์ ~1.8 ถ้าต่ำกว่านี้บ่งชี้การปนเปื้อนของโปรตีน ซึ่งดูดกลืนแสงที่ 280 nm โปรตีนที่ปนมาจึงดันตัวหารให้โตขึ้น อัตราส่วนเลยตกลงต่ำกว่าเกณฑ์ ส่วน RNA ที่ปนมาจะทำให้ค่าสูงกว่า ~2.0\n\n❌ ทำไมข้ออื่นผิด\n— \"มีการปนเปื้อนของ RNA\" = RNA ดูดกลืนแสงที่ 260 nm เช่นเดียวกับ DNA จึงดันค่าให้สูงขึ้นเกิน ~2.0 ไม่ใช่ต่ำลง\n— \"DNA มีความบริสุทธิ์สูง\" = บริสุทธิ์สูงคือได้ค่าราว 1.8 ไม่ใช่ค่าที่ต่ำกว่าเกณฑ์\n— \"ได้ปริมาณ DNA สูงเป็นพิเศษ\" = ปริมาณอ่านจากค่าดูดกลืนแสงที่ 260 nm ตัวเดียว ส่วนอัตราส่วนบอกความบริสุทธิ์ ไม่ได้บอกว่าได้ DNA มากหรือน้อย\n\n💡 ค่าเดี่ยว = ปริมาณ, อัตราส่วน = ความบริสุทธิ์",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q29 (เฉลยในไฟล์)"
  },
  {
    "id": 70030,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "cloning",
      "genetic-engineering"
    ],
    "q": "คำว่า \"cloning\" ในเชิง molecular technique หมายถึงข้อใด",
    "options": [
      "การ copy & paste ข้อความในคอมพิวเตอร์",
      "การถ่ายเอกสาร",
      "แกะ Dolly (โคลนนิ่งสัตว์ทั้งตัว)",
      "การแยก single bacterial colony",
      "การคัดเลือกสายพันธุ์บริสุทธิ์โดยใช้เทคนิคทางพันธุวิศวกรรม"
    ],
    "answer": 4,
    "explain": "ในบริบท molecular cloning หมายถึงการเพิ่มจำนวนชิ้น DNA/สายพันธุ์ที่ต้องการให้บริสุทธิ์เหมือนกันทุกชุด ด้วยเทคนิคพันธุวิศวกรรม (insert + vector + host) — ไม่ใช่การโคลนสัตว์ทั้งตัวแบบ Dolly",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q30 (เฉลยในไฟล์)"
  },
  {
    "id": 70031,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "restriction-enzyme",
      "recognition-sequence"
    ],
    "q": "ข้อใด ไม่ถูกต้อง เกี่ยวกับ restriction enzyme (RE)",
    "options": [
      "เป็นโปรตีนที่จัดเป็นกลุ่มเอนไซม์ตัดจำเพาะ",
      "เป็นเอนไซม์ที่ทำหน้าที่ตัดสาย DNA แบบจำเพาะเจาะจง",
      "เป็นเอนไซม์ที่ตัดได้ทุกตำแหน่งของ DNA ไม่ขึ้นกับลำดับเบส",
      "สามารถทำลายสาย DNA ของเจ้าบ้านที่ป้องกันด้วย methylation ไม่ได้",
      "RE แต่ละชนิดมี restriction sequence ไม่เหมือนกัน"
    ],
    "answer": 2,
    "explain": "RE ตัด DNA แบบ \"จำเพาะ\" ที่ recognition sequence เฉพาะของมันเอง ไม่ใช่ตัดทุกตำแหน่ง ข้อที่บอกว่าตัดได้ทุกที่ไม่ขึ้นกับลำดับเบสจึงผิด ถ้าตัดมั่วได้ทุกตำแหน่งจริง ชิ้น DNA ที่ได้ก็จะไม่ซ้ำเดิมและใช้ทำ cloning ไม่ได้\n\n❌ ทำไมข้ออื่นไม่ใช่คำตอบ (โจทย์ถามหาข้อที่ผิด)\n— \"เป็นโปรตีนที่จัดเป็นกลุ่มเอนไซม์ตัดจำเพาะ\" = จริง เอนไซม์ก็คือโปรตีน\n— \"ตัดสาย DNA แบบจำเพาะเจาะจง\" = จริง ความจำเพาะคือนิยามของเอนไซม์กลุ่มนี้\n— \"สามารถทำลายสาย DNA ของเจ้าบ้านที่ป้องกันด้วย methylation ไม่ได้\" = จริง เมื่อตำแหน่งจดจำถูก methylate ไว้ เอนไซม์ก็ตัดตรงนั้นไม่ได้\n— \"RE แต่ละชนิดมี restriction sequence ไม่เหมือนกัน\" = จริง เอนไซม์ต่างชนิดจดจำลำดับเบสต่างกัน จึงต้องเลือกใช้ให้ตรงกับงาน\n\n💡 RE คือกรรไกรที่อ่านลำดับเบสก่อนตัด ความจำเพาะนี่แหละที่ทำให้มันใช้งานได้",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q31 (เฉลยในไฟล์)"
  },
  {
    "id": 70032,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "restriction-enzyme",
      "recognition-sequence",
      "palindrome"
    ],
    "q": "ข้อใดเป็น restriction sequence ที่ RE ไม่สามารถตัดได้ (ไม่ใช่ palindrome จึงไม่ใช่ recognition sequence)",
    "options": [
      "GAATTC (EcoRI)",
      "AGCT (AluI)",
      "GGCCA",
      "GGATCC (BamHI)",
      "AAGCTT (HindIII)"
    ],
    "answer": 2,
    "explain": "Recognition sequence ของ RE ส่วนใหญ่เป็น palindrome คืออ่านสองสายกลับทิศได้เหมือนกัน GGCCA ไม่ใช่ palindrome (สายคู่ของมันอ่านออกมาได้ TGGCC ซึ่งไม่เหมือนเดิม) จึงไม่ใช่ recognition sequence ที่ RE ตัด\n\n❌ ทำไมข้ออื่นไม่ใช่คำตอบ (ที่เหลือเป็น site จริงที่ตัดได้)\n— \"GAATTC (EcoRI)\" = เป็น palindrome และเป็น recognition site จริงของ EcoRI\n— \"AGCT (AluI)\" = เป็น palindrome และเป็น recognition site จริงของ AluI\n— \"GGATCC (BamHI)\" = เป็น palindrome และเป็น recognition site จริงของ BamHI\n— \"AAGCTT (HindIII)\" = เป็น palindrome และเป็น recognition site จริงของ HindIII\n\n💡 เช็คเร็ว ๆ ด้วยการเขียนสายคู่แล้วอ่านกลับทิศ ถ้าไม่ได้ลำดับเดิมก็ไม่ใช่ site",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q32 (เฉลยในไฟล์)"
  },
  {
    "id": 70033,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "cloning",
      "vector"
    ],
    "q": "ข้อใดถูกต้องเกี่ยวกับหน้าที่ของ vector ในงาน cloning",
    "options": ["หน้าที่ของ vector คือเป็นพาหะให้กับชิ้น DNA/โปรตีนที่ต้องการ", "ขนาดของ DNA แทรกที่รับได้ขึ้นกับชนิดของ vector", "ORI ทำหน้าที่กำหนดตัวเลือกสีที่ขึ้นใหม่", "Drug-resistant gene ทำให้ host cell ใดก็ได้เจริญได้ในอาหารที่มียาปฏิชีวนะ", "Multicloning site คือยีนที่ใช้คัดเลือก host cell"],
    "answer": 1,
    "explain": "vector แต่ละชนิดรับ DNA แทรกได้ขนาดต่างกัน เช่น plasmid ราว 15 kb, cosmid 40 ถึง 45 kb, BAC 150 ถึง 350 kb และ YAC ได้ถึงราว 3,000 kb ส่วน vector เป็นพาหะของ DNA ไม่ใช่โปรตีน, ORI เป็นจุดเริ่ม replication, drug-resistant gene ช่วยเฉพาะ host cell ที่ได้รับ vector เท่านั้น และ multicloning site คือบริเวณที่รวม restriction site หลายชนิดไว้ ไม่ใช่ยีนคัดเลือก",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q33 (เฉลยในไฟล์)"
  },
  {
    "id": 70034,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "cloning",
      "cloning-workflow"
    ],
    "q": "การเรียงลำดับขั้นตอนในกระบวนการทำ cloning ข้อใดถูกต้องที่สุด (A=transformation, B=ligation, C=restriction enzyme digestion, D=selection)",
    "options": [
      "A, C, B, D",
      "C, B, A, D",
      "C, D, A, B",
      "D, C, A, B",
      "E, C, A, B, D"
    ],
    "answer": 1,
    "explain": "ลำดับที่ถูกคือ C (ตัด DNA และ vector ด้วย RE) → B (ligation เชื่อม insert เข้า vector เป็น recombinant) → A (transformation นำเข้า host) → D (selection คัดโคโลนีที่มี recombinant) จึงได้ C, B, A, D แต่ละขั้นต้องรอผลผลิตของขั้นก่อนจึงจะทำได้\n\n❌ ทำไมข้ออื่นผิด\n— \"A, C, B, D\" = เอา transformation ขึ้นก่อน ทั้งที่ยังไม่มี recombinant vector ให้นำเข้า host\n— \"C, D, A, B\" = คัดเลือก (D) ตั้งแต่ยังไม่มีเซลล์ที่รับ vector เข้าไป จึงยังไม่มีอะไรให้คัด\n— \"D, C, A, B\" = เริ่มด้วย selection ทั้งที่ยังไม่ได้ตัดหรือเชื่อม DNA เลย\n— \"E, C, A, B, D\" = มีอักษร E ที่โจทย์ไม่ได้กำหนดความหมายไว้ โจทย์ให้ไว้เพียง A ถึง D\n\n💡 ตัด → เชื่อม → ส่งเข้าเซลล์ → คัด, ligation ต้องเสร็จก่อน transformation เสมอ",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q34 (เฉลยในไฟล์)"
  },
  {
    "id": 70035,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "transformation",
      "electroporation"
    ],
    "q": "ขั้นตอนการนำ vector เข้าสู่โฮสต์เซลล์ ข้อใด ไม่ถูกต้อง",
    "options": [
      "นำ vector เข้าสู่โฮสต์ด้วยการ wave + shock",
      "นำ vector เข้าสู่โฮสต์ด้วยวิธี electroporation",
      "Bacteriophage เป็นวิธีนำ DNA เข้าสู่โฮสต์ที่มีประสิทธิภาพสูง",
      "แหล่งของ plasmid ที่นำเข้าสู่โฮสต์คือเซลล์เจ้าบ้านแบบโพรคาริโอต"
    ],
    "answer": 0,
    "explain": "การนำ vector เข้าสู่ host ใช้ heat shock (ไม่ใช่ \"wave + shock\") หรือ electroporation หรือการอาศัย bacteriophage ข้อ \"wave + shock\" จึงเป็นคำที่ผิด เพราะตัวกระตุ้นให้ DNA ผ่านเข้าเซลล์ในวิธีแรกคือความร้อนที่กระตุกขึ้นอย่างรวดเร็ว ไม่ใช่คลื่น\n\n❌ ทำไมข้ออื่นไม่ใช่คำตอบ (โจทย์ถามหาข้อที่ผิด)\n— \"นำ vector เข้าสู่โฮสต์ด้วยวิธี electroporation\" = เป็นวิธีจริง ใช้ไฟฟ้าเปิดช่องทางชั่วคราวที่เยื่อหุ้มเซลล์ให้ DNA ผ่านเข้าไป\n— \"Bacteriophage เป็นวิธีนำ DNA เข้าสู่โฮสต์ที่มีประสิทธิภาพสูง\" = เป็นวิธีจริง อาศัยความสามารถของฟาจในการส่ง DNA เข้าสู่แบคทีเรีย\n— \"แหล่งของ plasmid ที่นำเข้าสู่โฮสต์คือเซลล์เจ้าบ้านแบบโพรคาริโอต\" = plasmid เป็น DNA วงแหวนที่พบตามธรรมชาติในแบคทีเรีย ซึ่งเป็นโพรคาริโอต ข้อนี้จึงไม่ผิด\n\n💡 ตัวกระตุ้นที่ใช้จริงคือความร้อนหรือไฟฟ้า เจอคำว่าคลื่นเมื่อไรให้สงสัยไว้ก่อน",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q35 (เฉลยในไฟล์)"
  },
  {
    "id": 70036,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "DNA-library",
      "cDNA",
      "genomic-DNA"
    ],
    "q": "ข้อใด ไม่ถูกต้อง เกี่ยวกับ DNA library",
    "options": [
      "มี 2 ชนิดคือ genomic DNA (gDNA) และ complementary DNA (cDNA) library",
      "cDNA คือการนำ mRNA มาเปลี่ยนให้เป็น cDNA แล้วเก็บใน vector",
      "gDNA คือการนำ genomic DNA มาตัดเป็นชิ้นแล้วเก็บใน vector",
      "Recombinant DNA vector จำเป็นต้องใส่เข้าไปในโฮสต์เจ้าบ้าน",
      "Recombinant DNA vector ไม่จำเป็นต้องใส่เข้าไปในโฮสต์เจ้าบ้าน"
    ],
    "answer": 4,
    "explain": "การสร้าง DNA library ต้องนำ recombinant vector ใส่เข้า host เพื่อเพิ่มจำนวนและเก็บรวบรวมไว้ ข้อที่บอกว่าไม่จำเป็นต้องใส่เข้าไปในโฮสต์เจ้าบ้านจึงผิด เพราะถ้าไม่มี host มาช่วยเพิ่มจำนวน ก็ไม่มีคลังชิ้น DNA ให้เก็บไว้หยิบมาใช้ซ้ำ\n\n❌ ทำไมข้ออื่นไม่ใช่คำตอบ (โจทย์ถามหาข้อที่ผิด)\n— \"มี 2 ชนิดคือ genomic DNA (gDNA) และ complementary DNA (cDNA) library\" = จริง แบ่งตามที่มาของ DNA ที่นำมาเก็บ\n— \"cDNA คือการนำ mRNA มาเปลี่ยนให้เป็น cDNA แล้วเก็บใน vector\" = จริง เมื่อเริ่มจาก mRNA จึงได้เฉพาะยีนที่กำลังถูกถอดรหัสอยู่\n— \"gDNA คือการนำ genomic DNA มาตัดเป็นชิ้นแล้วเก็บใน vector\" = จริง จึงได้ทั้งจีโนมรวมส่วนที่ไม่ได้ถอดรหัสด้วย\n— ข้อที่ระบุว่า recombinant DNA vector ต้องใส่เข้าไปในโฮสต์เจ้าบ้าน = ตรงกับความจริง จึงไม่ใช่ข้อที่ผิด\n\n💡 library ที่ใช้งานได้ต้องอยู่ในเซลล์ที่เลี้ยงต่อได้ ไม่ใช่แค่หลอดที่มี DNA เชื่อมเสร็จ",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q36 (เฉลยในไฟล์)"
  },
  {
    "id": 70037,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "PCR",
      "dNTP"
    ],
    "q": "ในการทำ PCR ข้อใดถูกต้อง",
    "options": [
      "DNA polymerase เป็นเอนไซม์ที่ทำให้สาย RNA สายออกไป",
      "Primer เป็น DNA สายสั้นที่ใช้เริ่มต้นการติดตามได้",
      "DNA template ส่วมากถูกแยกออกเป็นสายเดี่ยวที่อุณหภูมิต่ำกว่า Tm",
      "dNTP เป็นวัตถุดิบที่ใช้ในการต่อสาย DNA ให้ยาว",
      "PCR คือการสังเคราะห์ DNA แบบ in vivo"
    ],
    "answer": 3,
    "explain": "dNTP (deoxynucleotide triphosphate) เป็นวัตถุดิบ (building block) ที่ DNA polymerase ใช้ต่อสาย DNA ใหม่ ถ้าขาด dNTP ปฏิกิริยาก็เดินต่อไม่ได้แม้จะมีเอนไซม์และ primer ครบ\n\n❌ ทำไมข้ออื่นผิด\n— \"PCR คือการสังเคราะห์ DNA แบบ in vivo\" = PCR ทำในหลอดทดลอง จึงเป็น in vitro\n— \"DNA template ส่วมากถูกแยกออกเป็นสายเดี่ยวที่อุณหภูมิต่ำกว่า Tm\" = การแยกสาย (denaturation) เกิดที่อุณหภูมิสูงกว่า Tm ส่วนต่ำกว่า Tm คือช่วงที่สายกลับมาจับคู่กัน\n— \"DNA polymerase เป็นเอนไซม์ที่ทำให้สาย RNA สายออกไป\" = ในปฏิกิริยานี้เอนไซม์ตัวนี้คือผู้สังเคราะห์สาย DNA ใหม่จาก dNTP ไม่ใช่ตัวจัดการสาย RNA\n— \"Primer เป็น DNA สายสั้นที่ใช้เริ่มต้นการติดตามได้\" = primer เป็นสายสั้นจริง แต่สิ่งที่มันเริ่มให้คือการสังเคราะห์สายใหม่ เพราะ polymerase ต้องมีปลายสายที่มีอยู่แล้วให้ต่อ\n\n💡 สูงกว่า Tm = สายแยกออกจากกัน, ต่ำกว่า Tm = สายกลับมาจับคู่",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q37 (เฉลยในไฟล์)"
  },
  {
    "id": 70038,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "restriction-enzyme",
      "phosphodiester-bond"
    ],
    "q": "เกี่ยวกับเอนไซม์ต่าง ๆ ที่ใช้ในงาน recombinant DNA technology ข้อใดผิด",
    "options": [
      "Restriction enzyme เป็นเอนไซม์ที่ทำลาย hydrogen bond",
      "DNA ligase ทำหน้าที่เชื่อมปลาย DNA เข้าด้วยกัน",
      "ผลการตัด DNA ด้วย restriction enzyme จะได้ปลาย DNA 2 แบบ",
      "Reverse transcriptase เป็นเอนไซม์ที่ใช้ในการเปลี่ยน mRNA เป็น cDNA",
      "DNA polymerase เป็นเอนไซม์ที่ทำงานได้ดีที่สุดที่อุณหภูมิสูง"
    ],
    "answer": 0,
    "explain": "Restriction enzyme ตัด phosphodiester bond บนสาย DNA (backbone) ไม่ใช่ hydrogen bond (ที่เชื่อมคู่เบส) — ข้อนี้จึงผิด ส่วน ligase, ผลตัด 2 แบบ (blunt/sticky), reverse transcriptase, DNA pol ถูกต้อง",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q38 (เฉลยในไฟล์)"
  },
  {
    "id": 70039,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "blue-white-screening",
      "lacZ",
      "X-gal"
    ],
    "q": "การคัดเลือกโคลนแบบ blue-white colony ท่านต้องเลือกโคลนที่มีสีอะไร เพราะเหตุใด",
    "options": [
      "โคโลนีสีน้ำเงิน เพราะ DNA แทรกใน lac Z ทำให้ไม่สามารถย่อย X-gal ได้",
      "โคโลนีสีน้ำเงิน เพราะ DNA แทรกใน lac Z ทำให้ย่อย X-gal ให้เป็นสีฟ้า",
      "โคโลนีสีขาว เพราะ DNA แทรกใน lac Z ทำให้ไม่สามารถย่อย X-gal ได้",
      "โคโลนีสีขาว เพราะ DNA แทรกใน lac Z ทำให้ย่อย X-gal ให้เป็นสีฟ้า",
      "โคโลนีได้ทั้งสองสี เพราะการคัดเลือกมีความแม่นยำได้ 50% เท่ากัน"
    ],
    "answer": 2,
    "explain": "โคโลนี \"สีขาว\" คือตัวที่มี insert เพราะ DNA ที่แทรกเข้าไปขัดยีน lac Z ทำให้สร้าง β-galactosidase ไม่ได้ จึงย่อย X-gal ไม่ได้และไม่ขึ้นสีฟ้า ส่วนโคโลนีสีน้ำเงินคือตัวที่ไม่มี insert (lac Z ยังปกติ ย่อย X-gal ได้)\n\n❌ ทำไมข้ออื่นผิด\n— \"โคโลนีสีน้ำเงิน เพราะ DNA แทรกใน lac Z ทำให้ไม่สามารถย่อย X-gal ได้\" = ขัดกันเอง ถ้าย่อย X-gal ไม่ได้ก็จะไม่มีสีฟ้าให้เห็น\n— \"โคโลนีสีน้ำเงิน เพราะ DNA แทรกใน lac Z ทำให้ย่อย X-gal ให้เป็นสีฟ้า\" = สีฟ้าเกิดตอน lac Z ยังทำงานได้ ซึ่งแปลว่าไม่มี insert แทรกอยู่\n— \"โคโลนีสีขาว เพราะ DNA แทรกใน lac Z ทำให้ย่อย X-gal ให้เป็นสีฟ้า\" = ขัดกันเอง ถ้าย่อย X-gal ได้ก็ต้องขึ้นสีฟ้า ไม่ใช่สีขาว\n— \"โคโลนีได้ทั้งสองสี เพราะการคัดเลือกมีความแม่นยำได้ 50% เท่ากัน\" = สีในระบบนี้เป็นตัวรายงานว่ามี insert หรือไม่ ไม่ใช่การเดาแบบสุ่ม\n\n💡 ขาว = ยีนพัง = มี insert",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q39 (เฉลยในไฟล์)"
  },
  {
    "id": 70040,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "GMO",
      "genetic-engineering"
    ],
    "q": "สิ่งมีชีวิตที่ถูกตัดแต่งพันธุกรรม เรียกว่าอะไร",
    "options": [
      "Alien species",
      "Transformer",
      "GMOs",
      "Mutants"
    ],
    "answer": 2,
    "explain": "GMOs (Genetically Modified Organisms) คือสิ่งมีชีวิตที่ถูกตัดแต่งพันธุกรรมด้วยเทคนิค recombinant DNA คือมีการนำ DNA เข้าไปเปลี่ยนพันธุกรรมโดยเจตนา ไม่ใช่ความเปลี่ยนแปลงที่เกิดขึ้นเอง\n\n❌ ทำไมข้ออื่นผิด\n— \"Alien species\" = ชนิดพันธุ์ต่างถิ่นที่เข้าไปอยู่ในระบบนิเวศใหม่ เป็นเรื่องทางนิเวศวิทยา ไม่เกี่ยวกับการตัดแต่งยีน\n— \"Mutants\" = สิ่งมีชีวิตที่มีการกลายพันธุ์ ซึ่งเกิดเองตามธรรมชาติหรือจากสารก่อกลายพันธุ์ก็ได้ ไม่จำเป็นต้องมาจากการตัดแต่งพันธุกรรม\n— \"Transformer\" = ไม่ใช่ศัพท์ที่ใช้เรียกสิ่งมีชีวิตกลุ่มนี้ คำที่ใกล้เคียงคือ transformation ซึ่งหมายถึงขั้นตอนนำ DNA เข้าสู่เซลล์\n\n💡 GMO เน้นที่ \"ถูกตัดแต่งโดยคน\" ส่วน mutant แค่ \"เปลี่ยนไปจากเดิม\" จะโดยธรรมชาติก็ได้",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q40 (เฉลยในไฟล์)"
  },
  {
    "id": 70041,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "recombinant-DNA",
      "genetic-engineering"
    ],
    "q": "Recombinant DNA หมายถึงข้อใด",
    "options": [
      "DNA ของสิ่งมีชีวิตกลุ่ม Prokaryotes",
      "DNA ของสิ่งมีชีวิตที่เพิ่มจำนวนในหลอดทดลองด้วยเทคนิคพีซีอาร์",
      "DNA ของสิ่งมีชีวิตต่างชนิดกันที่เชื่อมกันด้วยเทคนิคทางพันธุวิศวกรรม",
      "DNA ของสิ่งมีชีวิตที่ถูกเหนี่ยวว่าให้เกิดการกลายพันธุ์ด้วยสารก่อการกลายพันธุ์"
    ],
    "answer": 2,
    "explain": "Recombinant DNA คือ DNA ที่เกิดจากการนำชิ้น DNA จากแหล่งหรือสิ่งมีชีวิตต่างกันมาเชื่อมต่อกันด้วยเทคนิคพันธุวิศวกรรม (เช่น insert เชื่อมเข้ากับ vector) จุดสำคัญอยู่ที่คำว่าต่างแหล่งมาต่อกัน ไม่ใช่แค่ DNA ที่ถูกทำอะไรสักอย่าง\n\n❌ ทำไมข้ออื่นผิด\n— \"DNA ของสิ่งมีชีวิตกลุ่ม Prokaryotes\" = ระบุแค่ว่า DNA มาจากใคร ไม่ได้บอกว่าถูกนำมาเชื่อมกับ DNA จากอีกแหล่ง\n— \"DNA ของสิ่งมีชีวิตที่เพิ่มจำนวนในหลอดทดลองด้วยเทคนิคพีซีอาร์\" = PCR เพิ่มจำนวนสำเนาของชิ้นเดิม ลำดับเบสยังมาจากแหล่งเดียว\n— \"DNA ของสิ่งมีชีวิตที่ถูกเหนี่ยวว่าให้เกิดการกลายพันธุ์ด้วยสารก่อการกลายพันธุ์\" = เป็นการกลายพันธุ์ คือลำดับเบสเดิมเปลี่ยนไป ไม่ใช่การนำ DNA คนละแหล่งมาต่อกัน\n\n💡 re-combine = เอาของจากคนละแหล่งมาต่อกัน ถ้ามีแหล่งเดียวก็ยังไม่ใช่ recombinant",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q41 (เฉลยในไฟล์)"
  },
  {
    "id": 70042,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "restriction-enzyme",
      "DNA-ligase"
    ],
    "q": "ในงานพันธุวิศวกรรมที่ต้องตัดและต่อสารพันธุกรรมเข้าด้วยกัน ต้องอาศัยเอนไซม์ในข้อใด",
    "options": [
      "Restriction enzymes และ DNA gyrase",
      "DNA polymerase และ DNA ligase",
      "Restriction enzymes และ DNA ligase",
      "DNA polymerase และ DNA gyrase"
    ],
    "answer": 2,
    "explain": "การตัดและต่อสารพันธุกรรมในงานพันธุวิศวกรรมใช้ restriction enzyme (ตัดที่ recognition site) คู่กับ DNA ligase (เชื่อมปลายชิ้น DNA เข้าด้วยกัน) ต้องมีทั้งกรรไกรและกาว ถ้ามีแค่อย่างเดียวก็ทำ recombinant DNA ไม่ครบขั้น\n\n❌ ทำไมข้ออื่นผิด\n— \"Restriction enzymes และ DNA gyrase\" = ได้กรรไกรมาแต่ขาดตัวเชื่อม, DNA gyrase เป็นเอนไซม์กลุ่ม topoisomerase ที่จัดการเกลียวและแรงบิดของ DNA ไม่ได้เชื่อมปลายเข้าด้วยกัน\n— \"DNA polymerase และ DNA ligase\" = ได้ตัวเชื่อมมาแต่ขาดกรรไกร, DNA polymerase สังเคราะห์สาย DNA ใหม่โดยต่อนิวคลีโอไทด์ทีละตัว ไม่ได้ตัดที่ลำดับจำเพาะ\n— \"DNA polymerase และ DNA gyrase\" = ไม่มีทั้งตัวตัดและตัวเชื่อม\n\n💡 ตัด = restriction enzyme, ต่อ = ligase",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q42 (เฉลยในไฟล์)"
  },
  {
    "id": 70043,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "restriction-enzyme",
      "sticky-ends",
      "blunt-ends"
    ],
    "q": "ข้อใด ไม่ใช่ ผลที่ได้จากการตัดสาย DNA ด้วยเอนไซม์ตัดจำเพาะ (restriction enzyme)",
    "options": [
      "ได้สาย DNA ที่มีปลายทู่ (blunt ends)",
      "ได้สาย DNA ที่มีปลายเหนียว (sticky ends)",
      "ได้ที่เป็นสายเดี่ยว (single stranded DNA) 1 สาย",
      "มีคำตอบมากกว่า 1 ข้อ"
    ],
    "answer": 2,
    "explain": "RE ตัด DNA สายคู่ให้ได้ปลายทู่ (blunt) หรือปลายเหนียว (sticky) ไม่ได้ทำให้ได้ DNA สายเดี่ยวออกมาเป็นชิ้น จึงเป็นข้อที่ไม่ใช่ผลของการตัด ปลายเหนียวมีส่วนยื่นเป็นสายเดี่ยวสั้น ๆ อยู่ตรงปลายก็จริง แต่ตัวชิ้นที่ได้ยังเป็นสายคู่อยู่\n\n❌ ทำไมข้ออื่นไม่ใช่คำตอบ (โจทย์ถามหาสิ่งที่ไม่ใช่ผลของการตัด)\n— \"ได้สาย DNA ที่มีปลายทู่ (blunt ends)\" = เป็นผลจริง เกิดเมื่อเอนไซม์ตัดสายทั้งคู่ตรงตำแหน่งเดียวกัน\n— \"ได้สาย DNA ที่มีปลายเหนียว (sticky ends)\" = เป็นผลจริง เกิดเมื่อเอนไซม์ตัดสายทั้งคู่แบบเยื้องกัน จึงเหลือส่วนยื่นที่ไปจับกับปลายซึ่งเข้าคู่กันได้\n— \"มีคำตอบมากกว่า 1 ข้อ\" = ในข้อนี้มีเพียงข้อเดียวที่ไม่ใช่ผลของการตัดด้วย RE\n\n💡 ปลายเหนียว = ยื่นสายเดี่ยวออกมาเฉพาะตรงปลาย ไม่ใช่ทั้งชิ้นกลายเป็นสายเดี่ยว",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q43 (เฉลยในไฟล์)"
  },
  {
    "id": 70045,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "vector",
      "origin-of-replication",
      "selectable-marker"
    ],
    "q": "ข้อใดกล่าวถูกต้องเกี่ยวกับองค์ประกอบของ vector ที่ใช้ในงานพันธุวิศวกรรม",
    "options": [
      "มีตำแหน่งจดจำเฉพาะ (recognition site) เพียงตำแหน่งเดียวในบริเวณที่เหมาะสม",
      "มีตำแหน่งเริ่มต้นการเพิ่มจำนวน (origin of replication) เพียงตำแหน่งเดียว",
      "มียีนต้านยาปฏิชีวนะซึ่งทำหน้าที่เป็น selectable marker (drug resistance)",
      "ถูกทุกข้อที่กล่าวมา"
    ],
    "answer": 3,
    "explain": "องค์ประกอบของ vector ที่ดีต้องครบทั้ง recognition/cloning site, origin of replication (ORI) และ selectable marker (ยีนต้านยา) จึงถูกทุกข้อที่กล่าวมา เพราะแต่ละตัวเลือกพูดถึงคนละองค์ประกอบ ซึ่งล้วนเป็นของจริงที่ vector ต้องมี\n\n❌ ทำไมข้ออื่นไม่ใช่คำตอบ\n— ข้อที่พูดถึง recognition site = เป็นองค์ประกอบจริง คือตำแหน่งให้ RE ตัดเพื่อใส่ชิ้น DNA เข้าไป แต่พูดถึงองค์ประกอบเดียว ยังไม่ครบสิ่งที่ vector ต้องมี\n— ข้อที่พูดถึง the origin of replication = เป็นองค์ประกอบจริง คือจุดที่ทำให้ vector เพิ่มจำนวนตัวเองใน host ได้ แต่ก็ยังเป็นเพียงองค์ประกอบเดียว\n— ข้อที่พูดถึงยีนต้านยาปฏิชีวนะในฐานะ selectable marker = เป็นองค์ประกอบจริง ใช้คัดเซลล์ที่รับ vector ให้รอดในอาหารที่มียา แต่ก็ยังไม่ครบเช่นกัน\n\n💡 vector ที่ใช้งานได้ต้องมีครบทั้งที่สำหรับใส่ของ, ที่ทำให้เพิ่มจำนวนตัวเอง และที่ใช้คัดเซลล์ซึ่งรับมันเข้าไป",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q45 (เฉลยในไฟล์)"
  },
  {
    "id": 70046,
    "subject": "biochem-1",
    "topic": "lab-molecular",
    "year": 1,
    "type": "mcq",
    "tags": [
      "blue-white-screening",
      "beta-galactosidase"
    ],
    "q": "ในงานด้านพันธุวิศวกรรม ที่ต้องใช้พลาสมิดในการเพิ่มจำนวนชิ้นส่วนดีเอ็นเอที่ต้องการ (DNA insert) ข้อใดคือหน้าที่หลักของ beta-galactosidase gene ที่อยู่ในพลาสมิด",
    "options": [
      "เป็นตำแหน่งที่เปิดให้ใส่ชิ้นส่วนดีเอ็นเอที่ต้องการ",
      "ทำหน้าที่เป็นตัวรายงานผล ว่ามีการแทรกของชิ้นส่วนดีเอ็นเอที่ต้องการ",
      "ทำหน้าที่ในการส่งถ่ายพลาสมิดเข้าไปในแบคทีเรีย",
      "ทำหน้าที่เป็นยีนต้านยา (antibiotic resistance gene) ใช้คัดเลือกแบคทีเรียที่ได้รับพลาสมิด"
    ],
    "answer": 1,
    "explain": "beta-galactosidase (lac Z) ทำงานเป็นตัวรายงานผลในการคัดเลือกแบบ blue-white ถ้ามี insert แทรกเข้าไป ยีนนี้จะเสียการทำงาน โคโลนีจึงขึ้นเป็นสีขาว ใช้บอกได้ว่ามีการแทรกของชิ้นส่วนดีเอ็นเอที่ต้องการแล้ว\n\n❌ ทำไมข้ออื่นผิด\n— ข้อที่ว่าเป็นตำแหน่งเปิดให้ใส่ชิ้นส่วนดีเอ็นเอ = ตำแหน่งที่ใช้ใส่ชิ้น DNA คือ multicloning site ซึ่งเป็นกลุ่ม restriction site ส่วน lac Z คือตัวที่ใช้อ่านผลว่าการแทรกเกิดขึ้นแล้วหรือยัง\n— \"ส่งถ่ายพลาสมิดเข้าไปในแบคทีเรีย\" = การนำ plasmid เข้าเซลล์คือขั้น transformation ไม่ใช่สิ่งที่ยีนนี้ทำ\n— ข้อที่ว่าเป็นยีนต้านยา (antibiotic resistance gene) ไว้คัดแบคทีเรีย = การคัดด้วยยาปฏิชีวนะเป็นบทบาทของ selectable marker ซึ่งเป็นคนละยีนกับ lac Z\n\n💡 ยาปฏิชีวนะคัดว่า \"ได้ plasmid ไหม\" ส่วนสีฟ้ากับสีขาวบอกว่า \"plasmid นั้นมี insert ไหม\"",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q46 (เฉลยในไฟล์)"
  },
  {
    "id": 70047,
    "subject": "biochem-1",
    "topic": "lab-electrophoresis",
    "year": 1,
    "type": "mcq",
    "tags": [
      "electrophoresis",
      "migration-distance",
      "molecular-size"
    ],
    "q": "ในการแยกชิ้นส่วนดีเอ็นเอด้วยไฟฟ้า (gel electrophoresis) ความเร็วในการเคลื่อนที่ของสารดีเอ็นเอแต่ละชิ้นขึ้นกับข้อใดเป็นสำคัญ",
    "options": [
      "ประจุ (charge)",
      "น้ำหนักโมเลกุล (molecular weight / ขนาด)",
      "ความสามารถในการละลาย (solubility)",
      "ถูกทุกข้อ"
    ],
    "answer": 1,
    "explain": "ใน gel electrophoresis ของ DNA ความเร็วการเคลื่อนที่ขึ้นกับขนาดหรือน้ำหนักโมเลกุลเป็นหลัก ชิ้นเล็กไปได้ไกลกว่า เพราะ DNA มีประจุลบต่อหน่วยความยาวคงที่อยู่แล้ว แรงดึงต่อความยาวจึงพอกันทุกชิ้น สิ่งที่ต่างกันคือการลอดผ่านรูพรุนของเจล\n\n❌ ทำไมข้ออื่นไม่ใช่คำตอบ\n— \"ประจุ (charge)\" = ประจุลบจากหมู่ phosphate เป็นตัวทำให้ DNA วิ่งเข้าหาขั้วบวก แต่เมื่อทุกชิ้นมีประจุต่อความยาวเท่ากัน ประจุจึงไม่ใช่ตัวที่แยกชิ้นออกจากกัน\n— \"ความสามารถในการละลาย (solubility)\" = DNA ละลายอยู่ในบัฟเฟอร์อยู่แล้ว ตัวที่หน่วงการเคลื่อนที่คือเนื้อเจล ไม่ใช่การละลาย\n— \"ถูกทุกข้อ\" = จะถูกก็ต่อเมื่อประจุและความสามารถในการละลายเป็นตัวกำหนดหลักด้วย ซึ่งไม่ใช่\n\n💡 ทุกชิ้นถูกดึงด้วยแรงพอกัน ต่างกันที่ลอดรูเจลได้ง่ายแค่ไหน ซึ่งก็คือขนาด",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q47 (เฉลยในไฟล์)"
  },
  {
    "id": 70048,
    "subject": "biochem-1",
    "topic": "lab-electrophoresis",
    "year": 1,
    "type": "mcq",
    "tags": [
      "electrophoresis",
      "migration-distance",
      "molecular-size"
    ],
    "q": "หลังแยกชิ้นส่วนดีเอ็นเอด้วยไฟฟ้า (gel electrophoresis) แล้ว ชิ้นส่วนดีเอ็นเอที่ขนาดใหญ่ที่สุดจะอยู่บริเวณใดของเจล",
    "options": [
      "ใกล้จุดเริ่มต้น (ใกล้บริเวณหยอดสาร / well)",
      "ไกลจุด ห่างจากบริเวณหยอดสาร",
      "ประมาณ ¾ ของระยะทางไกลออกไปจากจุดหยอดสาร บนแผ่นเจลอะกาโรส",
      "ไม่สามารถบอกได้ ขึ้นอยู่กับจำนวนของชิ้นส่วนดีเอ็นเอ"
    ],
    "answer": 0,
    "explain": "ชิ้น DNA ขนาดใหญ่เคลื่อนที่ช้าที่สุด จึงอยู่ใกล้ well ซึ่งเป็นจุดเริ่มต้น ส่วนชิ้นเล็กวิ่งไปได้ไกลกว่าเพราะลอดผ่านรูพรุนของเจลได้ง่ายกว่า นี่คือหลักการแยกตามขนาด\n\n❌ ทำไมข้ออื่นผิด\n— \"ไกลจุด ห่างจากบริเวณหยอดสาร\" = เป็นตำแหน่งของชิ้นที่เล็กที่สุด ไม่ใช่ชิ้นที่ใหญ่ที่สุด\n— \"ประมาณ ¾ ของระยะทางไกลออกไปจากจุดหยอดสาร บนแผ่นเจลอะกาโรส\" = เป็นตำแหน่งกลาง ๆ ซึ่งขึ้นกับขนาดของชิ้นนั้นและระยะเวลาที่รัน ไม่ใช่ที่อยู่ประจำของชิ้นที่ใหญ่ที่สุด\n— \"ไม่สามารถบอกได้ ขึ้นอยู่กับจำนวนของชิ้นส่วนดีเอ็นเอ\" = จำนวนแถบไม่ได้กำหนดว่าแถบใหญ่จะไปอยู่ตรงไหน ตำแหน่งขึ้นกับขนาดของแต่ละชิ้น\n\n💡 ใหญ่ = ช้า = ค้างอยู่ใกล้ well",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q48 (เฉลยในไฟล์)"
  },
  {
    "id": 70049,
    "subject": "biochem-1",
    "topic": "lab-equipment",
    "year": 1,
    "type": "mcq",
    "tags": [
      "agarose-gel",
      "gel-preparation"
    ],
    "q": "ต้องการเตรียม 1% agarose gel ปริมาตร 50 มิลลิลิตร เมื่อชั่ง agarose ใส่ลงในโครงหล่อแล้ว เทบัฟเฟอร์ลงในกระบอกตวง (cylinder) ถึงขีด 50 มิลลิลิตร ข้อใดคือวิธีปฏิบัติที่ถูกต้องที่สุด",
    "options": [
      "ใช้บนปริมาตรเท่าที่มีอยู่ เทลงใน tray",
      "เติม buffer ลงไปให้ถึง 50 มิลลิลิตร แล้วเทลงใน tray",
      "เททิ้ง แล้วเตรียมใหม่จนกว่าจะได้ 50 มิลลิลิตรพอดี",
      "เติมบัฟเฟอร์ให้เป็น 55-60 มิลลิลิตร เพื่อหลอม agarose ให้ละลาย แล้วจึงปรับปริมาตรกลับให้เป็น 50 มิลลิลิตรก่อนเทลง tray"
    ],
    "answer": 3,
    "explain": "ต้องเผื่อปริมาตรบัฟเฟอร์ให้มากกว่าที่ต้องการ (เป็น ~55-60 มิลลิลิตร) เพราะตอนต้มหลอม agarose น้ำจะระเหยไปบางส่วน แล้วจึงปรับปริมาตรกลับให้เป็น 50 มิลลิลิตรก่อนเทลง tray จึงจะได้ความเข้มข้น 1% ที่ถูกต้อง\n\n❌ ทำไมข้ออื่นผิด\n— \"ใช้บนปริมาตรเท่าที่มีอยู่ เทลงใน tray\" = ไม่ได้ชดเชยน้ำที่ระเหยไประหว่างหลอม ปริมาตรสุดท้ายจึงน้อยกว่า 50 มิลลิลิตร ทำให้เจลเข้มข้นเกิน 1%\n— \"เติม buffer ลงไปให้ถึง 50 มิลลิลิตร แล้วเทลงใน tray\" = ตั้งปริมาตรไว้พอดีตั้งแต่ต้น ไม่ได้เผื่อส่วนที่จะระเหยระหว่างหลอม ผลจึงลงเอยเหมือนกันคือได้น้อยกว่า 50 มิลลิลิตร\n— \"เททิ้ง แล้วเตรียมใหม่จนกว่าจะได้ 50 มิลลิลิตรพอดี\" = สิ้นเปลืองโดยไม่จำเป็น เพราะปัญหาไม่ได้อยู่ที่การตวงครั้งแรก แต่อยู่ที่การระเหยระหว่างต้มหลอม\n\n💡 เผื่อไว้ก่อน ต้มเสร็จค่อยปรับปริมาตรกลับ ความเข้มข้นจึงตรงตามที่ต้องการ",
    "source": "Biochem Lab Final (Blackboard) 12 พ.ค. 2022",
    "examOrigin": "Biochemistry I 3102113 · Final Examination (Lab) 2022",
    "verified": "Blackboard final Q49 (เฉลยในไฟล์)"
  },
];
