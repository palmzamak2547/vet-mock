// The stations of the OSCE drill. A step of weight 2 is one that must not be missed; the rest weigh 1. `source` is
// where the numbers of a station were checked (25 Dec 2026). Adding a station here is all it takes: OSCEDrill.jsx
// draws whatever stands in this list. `icon` names a drawing of components/drill-icons.jsx.
// `look`: the picture and the part of it that a step is about (name-plates.js), shown once the step is opened.
const s = (text, en, look, weight = 1) => ({ text, en, weight, ...(look && { look }) });
const must = (text, en, look) => s(text, en, look, 2);

const STATIONS = [
  {
    id: 'pe-small-animal', title: 'ตรวจร่างกายสัตว์เล็ก', en: 'Physical exam', icon: 'stethoscope', minutes: 5,
    phases: [
      { title: 'เริ่มต้น', en: 'Start', items: [
        s('ทักทายเจ้าของ ยืนยันชื่อ ชนิด เพศ และอายุสัตว์', 'Greet the owner; confirm name, species, sex and age'),
        must('ล้างมือหรือใช้เจลแอลกอฮอล์', 'Wash hands or use alcohol gel'),
        s('จับบังคับให้เหมาะกับตัวสัตว์ และให้เครียดน้อยที่สุด', 'Restrain to suit the animal, with as little stress as possible'),
      ] },
      { title: 'ภาพรวมและสัญญาณชีพ', en: 'Overview and vital signs', items: [
        s('ให้คะแนนรูปร่าง BCS 1-9 แล้วจดไว้', 'Body condition score 1-9, written down'),
        s('วัดอุณหภูมิทางทวารหนักและบอกค่า', 'Rectal temperature, reading said aloud'),
        s('นับอัตราการเต้นของหัวใจและบอกจังหวะ', 'Heart rate, and say the rhythm'),
        s('นับอัตราการหายใจและบอกลักษณะ', 'Respiratory rate, and say its character'),
        s('ดูสีเยื่อเมือกและ CRT', 'Mucous membrane color and CRT'),
        s('ประเมินภาวะขาดน้ำ: ความยืดหยุ่นผิวหนัง ตา และความชื้นเยื่อเมือก', 'Hydration: skin tent, eyes, moisture of the membranes'),
      ] },
      { title: 'คลำและฟัง', en: 'Palpate and listen', items: [
        must('คลำต่อมน้ำเหลือง: ใต้ขากรรไกร หน้าไหล่ ข้อพับเข่า และจุดอื่น', 'Lymph nodes: mandibular, prescapular, popliteal and the rest'),
        must('ฟังหัวใจครบ 4 ตำแหน่งลิ้น พร้อมคลำชีพจรที่ขาหนีบ', 'All 4 heart valve sites, with the femoral pulse', 'dog-organs-left/heart'),
        must('ฟังปอดทั้งสองข้างให้ครบทุกส่วน', 'Both lungs, every field', 'dog-organs-left/left-lung'),
        s('คลำช่องท้องอย่างเป็นลำดับ', 'Abdominal palpation, in order', 'dog-organs-left/small-intestine'),
      ] },
      { title: 'หัวจรดเท้า', en: 'Head to tail', items: [
        s('ตรวจตา: PLR ทั้งตรงและอ้อม, menace, palpebral', 'Eyes: direct and consensual PLR, menace, palpebral', 'dog-brain-eye/eyeball'),
        s('ตรวจหูทั้งสองข้าง และบอกว่าใช้ otoscope', 'Both ears, and mention the otoscope'),
        s('ตรวจช่องปากและฟัน', 'Mouth and teeth'),
        s('ดูผิวหนังและขนทั้งตัว', 'Skin and coat, whole body'),
        s('คัดกรองระบบประสาท: ท่าเดินและ proprioception', 'Neurologic screen: gait and proprioception'),
      ] },
      { title: 'ปิดท้าย', en: 'Finish', items: [
        s('จดผลตรวจ แล้วอธิบายแผนให้เจ้าของฟัง', 'Write up the findings and explain the plan to the owner'),
      ] },
    ],
  },
  {
    id: 'iv-catheter', title: 'แทงสายน้ำเกลือเข้าหลอดเลือดดำ', en: 'IV catheter placement', icon: 'catheter', minutes: 4,
    source: { label: 'AAHA Infection Control Guidelines 2018', url: 'https://www.aaha.org/resources/2018-aaha-infection-control-prevention-and-biosecurity-guidelines/intravenous-catheter-placement-and-maintenance2/' },
    phases: [
      { title: 'เตรียม', en: 'Prepare', items: [
        s('ยืนยันตัวสัตว์ และเลือกขนาดเข็มให้เหมาะ', 'Confirm the patient and choose the right gauge'),
        must('ทำความสะอาดมือและสวมถุงมือสะอาด', 'Hand hygiene and clean gloves'),
        must('โกนขน แล้วฟอกผิวด้วย chlorhexidine 0.5-2% จนสะอาด', 'Clip, then scrub with 0.5-2% chlorhexidine until clean'),
        s('ให้ผู้ช่วยกดหลอดเลือดเหนือจุดที่จะแทง', 'Have a helper hold off the vein above the site'),
      ] },
      { title: 'แทง', en: 'Insert', items: [
        s('ดึงผิวหนังให้ตึง แทงโดยหงายปลายตัดขึ้น', 'Stretch the skin; insert with the bevel up'),
        must('เห็นเลือดย้อนแล้วจึงดันสายพลาสติกเข้าไป', 'See the flash, then advance the plastic catheter'),
        must('ถอนแกนเข็มออก ไม่สอดกลับเข้าไปในสาย แล้วทิ้งลงกล่องของมีคม', 'Withdraw the stylet, never put it back into the catheter, and drop it in the sharps box'),
      ] },
      { title: 'ยึดและจด', en: 'Secure and record', items: [
        s('ต่อจุกหรือ T-port แล้วไล่ด้วยน้ำเกลือ ต้องไม่มีแรงต้าน', 'Attach a cap or T-port and flush with saline; there must be no resistance'),
        s('ติดเทปและพันผ้าให้แน่นพอที่สายไม่เลื่อน', 'Tape and wrap so the catheter cannot slip'),
        s('เขียนวันที่ ขนาดเข็ม และชื่อผู้แทงไว้ที่สาย', 'Label with the date, gauge and initials'),
        s('จดลงเวชระเบียน', 'Record in the chart'),
      ] },
    ],
  },
  {
    id: 'et-intubation', title: 'สอดท่อช่วยหายใจสุนัข', en: 'Endotracheal intubation', icon: 'airway', minutes: 3,
    source: { label: 'Endotracheal tube cuff pressure in dogs, Front Vet Sci 2020', url: 'https://www.frontiersin.org/articles/10.3389/fvets.2020.00039' },
    phases: [
      { title: 'เตรียม', en: 'Prepare', items: [
        s('ให้ออกซิเจนก่อนอย่างน้อย 3 นาที', 'Oxygen for at least 3 minutes first'),
        must('เลือกท่อ วัดความยาว และลองเป่า cuff ว่าไม่รั่ว', 'Choose the tube, measure its length, and test the cuff for leaks'),
        s('จัดท่านอนคว่ำหรือนอนตะแคง คอเหยียดตรง', 'Sternal or lateral, neck extended'),
      ] },
      { title: 'สอดท่อ', en: 'Intubate', items: [
        s('เปิดปาก ดึงลิ้น และมองให้เห็นกล่องเสียง', 'Open the mouth, pull the tongue, and see the larynx'),
        s('แมว: หยด lidocaine ที่กล่องเสียงก่อน', 'Cat: lidocaine on the larynx first'),
        must('สอดท่อผ่านระหว่าง arytenoid โดยไม่ฝืนดัน', 'Pass the tube between the arytenoids without forcing it', 'dog-heart-airway/trachea'),
      ] },
      { title: 'ยืนยันและยึด', en: 'Confirm and secure', items: [
        must('ยืนยันว่าอยู่ในหลอดลม: เห็น EtCO₂ และอกขยาย', 'Confirm it is in the trachea: EtCO₂ and chest rise'),
        must('เป่า cuff จนพอดี ไม่รั่วที่ 20 cmH₂O และไม่เกิน 30', 'Inflate the cuff until it seals at 20 cmH₂O, and no more than 30'),
        s('ผูกท่อติดกับขากรรไกร', 'Tie the tube to the jaw'),
        s('ต่อเข้าวงจร แล้วเฝ้า SpO₂ และ EtCO₂', 'Connect the circuit; watch SpO₂ and EtCO₂'),
      ] },
    ],
  },
  {
    id: 'suturing', title: 'เย็บผิวหนังแบบ simple interrupted', en: 'Skin suturing', icon: 'suture', minutes: 5,
    source: { label: 'Large Animal Surgery, University of Minnesota', url: 'https://open.lib.umn.edu/largeanimalsurgery/chapter/suturing-skin/' },
    phases: [
      { title: 'เตรียม', en: 'Prepare', items: [
        s('ดูแผล แล้วเลือกไหมและเข็ม', 'Look at the wound, then choose suture and needle'),
        must('ทำความสะอาดมือและสวมถุงมือปลอดเชื้อ', 'Hand hygiene and sterile gloves'),
        s('คลุมผ้าและเตรียมบริเวณผ่าตัด', 'Drape and prepare the field'),
      ] },
      { title: 'เย็บ', en: 'Suture', items: [
        s('จับเข็มที่สองในสามจากปลาย ตั้งฉากกับ needle holder', 'Hold the needle two thirds back from the tip, square to the needle holder'),
        must('แทงห่างขอบแผลราว 5 มม. หมุนข้อมือตามความโค้งของเข็ม', 'Enter about 5 mm from the edge and turn the wrist along the curve of the needle'),
        must('ออกอีกฝั่งในระยะและความลึกเท่ากัน', 'Exit on the other side at the same distance and depth'),
      ] },
      { title: 'ผูกปม', en: 'Tie', items: [
        s('พันสองรอบเป็นปมแรก แล้วพันสลับทิศทีละรอบเป็น square knot', 'Two wraps for the first throw, then single wraps in alternating directions as a square knot'),
        must('ดึงปมให้ขอบแผลชนกันพอดี ไม่รัดจนเนื้อย่นหรือม้วนเข้า', 'Tighten until the edges just meet, without puckering or turning them in'),
        s('ตัดไหมให้เหลือปลายสั้นพอจับได้ตอนตัดไหม', 'Cut the ends short, but long enough to grasp at removal'),
        s('เว้นแต่ละเข็มให้เท่ากัน ราว 6-10 มม.', 'Space the sutures evenly, about 6-10 mm apart'),
      ] },
      { title: 'ปิดท้าย', en: 'Finish', items: [
        s('ทิ้งของมีคม แล้วดูขอบแผลอีกครั้งก่อนเอาผ้าออก', 'Dispose of the sharps and check the edges before the drape comes off'),
      ] },
    ],
  },
  {
    id: 'anesthesia-check', title: 'เช็กเครื่องดมยาก่อนใช้', en: 'Anesthesia machine check', icon: 'gauge', minutes: 4,
    source: { label: 'AAHA Anesthesia and Monitoring Guidelines 2020', url: 'https://www.aaha.org/resources/2020-aaha-anesthesia-and-monitoring-guidelines-for-dogs-and-cats/phase-2-day-of-anesthesia/step-2-equipment-preparation/' },
    phases: [
      { title: 'แก๊สและยา', en: 'Gas and drugs', items: [
        must('ดูความดันออกซิเจน: ท่อกลางราว 50 psi และถังสำรองมีพอใช้จนจบเคส', 'Oxygen pressure: pipeline about 50 psi, and enough in the reserve cylinder for the whole case'),
        s('กด O₂ flush ทดสอบสั้น ๆ', 'Short test of the O₂ flush'),
        s('ดูระดับยาใน vaporizer ว่าพอใช้', 'Enough agent in the vaporizer'),
      ] },
      { title: 'วงจร', en: 'Circuit', items: [
        must('ดูตัวดูด CO₂: ม่วงแปลว่าหมดสภาพ และเปลี่ยนตามเวลาที่ผู้ผลิตกำหนด เพราะสีจางกลับได้', "CO₂ absorbent: purple means used up; change it on the maker's schedule, because the color can fade back"),
        s('เลือกวงจรหายใจและถุงลมให้เหมาะกับน้ำหนักตัว', 'A breathing circuit and bag that suit the body weight'),
        must('ทดสอบรั่ว: ปิด pop-off อุดปลายสาย เติมจนถึง 30 cmH₂O แล้วดูว่าความดันคงที่', 'Leak test: close the pop-off, block the patient end, fill to 30 cmH₂O, and see that it holds'),
        must('เปิด pop-off กลับทันทีหลังทดสอบ', 'Open the pop-off again right after the test'),
        s('ต่อระบบกำจัดแก๊สเสียและดูว่าใช้ได้', 'Connect the scavenger and see that it works'),
      ] },
      { title: 'เฝ้าระวัง', en: 'Monitoring', items: [
        s('เปิดเครื่องวัด SpO₂, ECG, ความดันเลือด และ EtCO₂', 'Switch on SpO₂, ECG, blood pressure and EtCO₂'),
        s('วางยาฉุกเฉินไว้ใกล้มือ: epinephrine, atropine, lidocaine, naloxone', 'Emergency drugs within reach: epinephrine, atropine, lidocaine, naloxone'),
      ] },
    ],
  },
  {
    id: 'cpcr-basic', title: 'กู้ชีพขั้นพื้นฐาน', en: 'CPR, basic life support', icon: 'pulse', minutes: 3,
    source: { label: 'RECOVER Guidelines 2024', url: 'https://pubmed.ncbi.nlm.nih.gov/38924627/' },
    phases: [
      { title: 'รู้และเรียก', en: 'Recognize and call', items: [
        must('รู้ว่าหัวใจหยุด: ไม่ตอบสนอง และไม่หายใจหรือหายใจเฮือก', 'Recognize arrest: unresponsive, and not breathing or only gasping'),
        s('เรียกคนช่วยและเริ่มจับเวลา', 'Call for help and start the timer'),
        s('จัดท่านอนตะแคง สุนัขอกกว้างใช้ท่านอนหงายได้', 'Lateral; a wide-chested dog may lie on its back'),
      ] },
      { title: 'กดหน้าอก', en: 'Compressions', items: [
        must('กด 100-120 ครั้งต่อนาที', '100-120 compressions a minute'),
        must('ท่าตะแคง กดลึกหนึ่งในสามถึงครึ่งหนึ่งของความกว้างอก', 'On its side, press a third to a half of the chest width', 'dog-skeleton/thorax'),
        s('ปล่อยให้อกคืนตัวเต็มที่ทุกครั้ง', 'Let the chest recoil fully every time'),
        s('สลับคนกดทุก 2 นาที', 'Change the compressor every 2 minutes'),
      ] },
      { title: 'ช่วยหายใจและยา', en: 'Breaths and drugs', items: [
        must('ใส่ท่อแล้วช่วยหายใจ 10 ครั้งต่อนาที เข้าครั้งละ 1 วินาที', 'Intubate and give 10 breaths a minute, 1 second each'),
        must('เปิดเส้น IV หรือ IO แล้วให้ epinephrine 0.01 มก./กก. ทุก 3-5 นาที', 'IV or IO access, then epinephrine 0.01 mg/kg every 3-5 minutes'),
        s('หยุดดูจังหวะหัวใจสั้น ๆ ทุก 2 นาที', 'Look at the rhythm briefly every 2 minutes'),
      ] },
    ],
  },
];

/** Every station with its steps in one row as well, each knowing the phase it stands in. */
export const OSCE_CHECKLISTS = STATIONS.map((station) => ({
  ...station, items: station.phases.flatMap((phase, at) => phase.items.map((item) => ({ ...item, phase: at }))),
}));
