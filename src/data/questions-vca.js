// ============================================================
// VCA Questions — Veterinary Competency Assessment (Y5 prep)
// ============================================================
// Source: @Fukfangfluffy_channel — "VCA ผ่านชัวร์" series
//   PDF set ที่ Fukfangfluffy แจกฟรีบน IG/Twitter (~157 หน้า, 7 ชนิดสัตว์)
//
// ⚠️ POLICY (อ่านก่อนแก้)
//   - ทุก Q เขียน original wording (rephrase จาก source, ไม่ verbatim)
//   - คำตอบทุกข้อ verify ด้วย vet medicine knowledge — flag ถ้า source ผิด
//   - หาก answer ของ Fukfangfluffy ขัดกับ textbook ใส่ note ใน explain
//   - Credit ที่ tab header + footer ของ ExamView
//
// IDs reserved: 6001-6999 (current global max = 5089)
// Topics: aquatic | exotic | poultry | swine | equine | ruminant | dogcat
// ============================================================

const SRC = '@Fukfangfluffy_channel, VCA ผ่านชัวร์';

export const QB_VCA = [

  // ═══════════════════════════════════════════════════════════
  // 🐟 AQUATIC — สัตว์น้ำ (~70 Qs from 11 pages)
  // ═══════════════════════════════════════════════════════════

  // ─── Parasite ─────────────────────────────────────────────
  { id: 6001, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['parasite', 'crustacean'], type: 'mcq',
    q: 'ปลาน้ำจืดมี crustacean parasite เกาะติดผิวหนังคล้ายสมอเรือ (anchor) ฝังหัวลึกในกล้ามเนื้อ คือ',
    options: ['Argulus spp.', 'Lernea spp.', 'Dactylogyrus spp.', 'Gyrodactylus spp.', 'Ichthyophthirius multifiliis'],
    answer: 1,
    explain: 'Lernea (anchor worm) — เพศเมียโตเต็มวัยฝังตัวในผิวหนัง+กล้ามเนื้อ มีหัว 5 แฉกเหมือนสมอ, DDx: Argulus = แบนเหมือนเหรียญ ไม่ฝังตัว' },

  { id: 6002, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['parasite', 'protozoa', 'ich'], type: 'mcq',
    q: 'ปลาแสดง white spot เม็ดเล็กกระจายทั่วลำตัว ระบุเชื้อและการรักษา',
    options: [
      'Ichthyophthirius, เกลือ 5 ppt',
      'Trichodina, formalin 25 ppm',
      'Argulus, trichlorfon 0.5 ppm',
      'Saprolegnia, malachite green',
      'Lernea, KMnO4 4 ppm'
    ],
    answer: 0,
    explain: 'Ich = Ichthyophthirius multifiliis = white spot disease (อิคซิน), Tx: เกลือ 5 ppt 5-7 วัน หรือ formalin 25 ppm, ต้องรักษาให้ครบ life cycle (theront/trophont/tomont)' },

  { id: 6003, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['parasite', 'protozoa', 'ciliate'], type: 'mcq',
    q: 'ปลาเครียด เมือกผิวหนาขึ้น ส่อง wet mount เห็นโปรโตซัวรูปจาน (saucer) มี cilia รอบตัว เคลื่อนที่หมุนๆ คือ',
    options: ['Ichthyophthirius', 'Trichodina', 'Tetrahymena', 'Costia', 'Plistophora'],
    answer: 1,
    explain: 'Trichodina — ciliate รูปจาน/มงกุฎ มี denticular ring, พบบนผิว+เหงือก, Tx: formalin หรือเกลือ' },

  { id: 6004, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['parasite', 'flagellate'], type: 'mcq',
    q: 'ปลาดิสคัสมีรูเปิดที่หัว (hole-in-the-head) สูญเสียลำตัวบาง น้ำหนักลด พบ flagellate ใน feces คือ',
    options: ['Hexamita / Spironucleus', 'Chilodonella spp.', 'Fish coccidia', 'Microsporidiosis', 'Plistophora spp.'],
    answer: 0,
    explain: 'Hexamita / Spironucleus เป็น flagellates ที่พบในทางเดินอาหารปลา การพบร่วมกับ hole-in-the-head ไม่ได้ยืนยันว่าเป็นสาเหตุเพียงอย่างเดียว เพราะรอยโรคนี้เกี่ยวข้องได้กับหลายปัจจัยและต้องประเมินสุขภาพกับสภาพการเลี้ยงร่วมกัน' },

  { id: 6005, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['parasite', 'crustacean'], type: 'mcq',
    q: 'crustacean ขนาดใหญ่ แบนเหมือนเหรียญ มี sucker เกาะผิวหนังปลา ดูดเลือด คือ',
    options: ['Argulus spp.', 'Lernea spp.', 'Dactylogyrus spp.', 'Gyrodactylus spp.', 'Ichthyophthirius'],
    answer: 0,
    explain: 'Argulus (fish louse) — แบน round, มี 2 sucker, Tx: trichlorfon, Lernea เป็น anchor worm ไม่แบน' },

  { id: 6006, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['parasite', 'monogenean'], type: 'mcq',
    q: 'พยาธิปลิงใส (monogenean) ชนิดใดโดยทั่วไปพบบนผิวหนังปลาและออกลูกเป็นตัว (viviparous)',
    verified: 'UF/IFAS, Common Freshwater Fish Parasites: Monogeneans, Gyrodactylid: https://ask.ifas.ufl.edu/publication/FA111',
    options: ['Dactylogyrus', 'Gyrodactylus', 'Ichthyophthirius', 'Trichodina', 'Costia'],
    answer: 1,
    explain: 'Gyrodactylus เป็นปลิงใสที่ออกลูกเป็นตัวและมักพบที่ผิวหนังหรือครีบ ส่วน Dactylogyrus โดยทั่วไปออกไข่และพบบนเหงือก ไม่ควรใช้จำนวน marginal hooks แทนจำนวน anchor hooks เพราะเป็นคนละโครงสร้าง' },

  { id: 6007, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['parasite', 'myxozoan'], type: 'mcq',
    q: 'myxosporean ในกล้ามเนื้อปลา spore 4 polar capsule ทำให้เนื้อเป็นถุงน้ำขุ่น คือ',
    options: ['Kudoa', 'Hexamita', 'Microsporidia', 'Coccidia', 'Plistophora'],
    answer: 0,
    explain: 'Kudoa = myxozoan ในกล้ามเนื้อ, spore มี 4 polar capsules, ทำให้กล้ามเนื้อเหลวหลังตาย (post-mortem myoliquefaction)' },

  // ─── Virus ────────────────────────────────────────────────
  { id: 6010, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['virus', 'rhabdovirus'], type: 'mcq',
    q: 'ปลาที่ตรวจยืนยันว่าเป็น viral haemorrhagic septicaemia (VHS) ติดไวรัสในวงศ์ใด',
    verified: 'WOAH Aquatic Animal Health Code, Viral haemorrhagic septicaemia: https://www.woah.org/fileadmin/Home/eng/Health_standards/aahc/2010/en_chapitre_vhs.htm',
    options: ['Iridoviridae', 'Alloherpesviridae', 'Picornaviridae', 'Rhabdoviridae', 'Orthomyxoviridae'],
    answer: 3,
    explain: 'VHS virus อยู่ในวงศ์ Rhabdoviridae อาการเลือดออก ท้องมาน และตาโปนไม่จำเพาะต่อ VHS จึงต้องตรวจเชื้อยืนยันก่อนสรุปสาเหตุของการป่วยในปลา' },

  { id: 6011, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['virus', 'herpesvirus', 'koi'], type: 'mcq',
    q: 'Koi herpesvirus (KHV) ซึ่งอาจทำให้เหงือกเนื้อตายในปลาคาร์พ จัดอยู่ในวงศ์ใด',
    options: ['Alloherpesviridae', 'Iridoviridae', 'Rhabdoviridae', 'Reoviridae', 'Birnaviridae'],
    answer: 0,
    verified: 'UF/IFAS, Koi Herpesvirus Disease (KHVD): https://ask.ifas.ufl.edu/publication/VM113',
    explain: 'KHV เป็นไวรัส DNA ในวงศ์ Alloherpesviridae ซึ่งรวม herpesviruses ของปลา การพบเหงือกเนื้อตายเพียงอย่างเดียวไม่จำเพาะต่อโรค จึงต้องตรวจยืนยันและแยกสาเหตุอื่น' },

  { id: 6012, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['virus', 'koi', 'management'], type: 'mcq',
    q: 'แนวทางใดช่วยลดความเสี่ยงนำ koi herpesvirus (KHV) เข้าสู่บ่อเมื่อจะนำปลาใหม่มาเลี้ยงร่วมกับปลาเดิม',
    options: ['ลดอุณหภูมิของบ่อแล้วนำปลาใหม่ลงทันที', 'กักกันปลาใหม่แยกบ่อและตรวจสุขภาพก่อนรวมฝูง', 'แช่เกลือให้ปลาใหม่แล้วนำรวมฝูงในวันเดียวกัน', 'เพิ่มออกซิเจนแล้วใช้สวิงร่วมกันระหว่างบ่อ', 'ปรับค่า pH แล้วนำปลาที่เคยป่วยมารวมฝูง'],
    answer: 1,
    verified: 'UF/IFAS, Koi Herpesvirus Disease (KHVD), Prevention and control: https://ask.ifas.ufl.edu/publication/VM113',
    explain: 'การกักกัน ตรวจโรค และแยกอุปกรณ์ช่วยลดการนำเชื้อเข้าสู่บ่อ ปลาที่รอดจาก KHV อาจยังเป็นพาหะ การเพิ่มหรือลดอุณหภูมิจึงไม่ใช่วิธีกำจัดเชื้อหรือรับรองว่าปลาปลอดโรค' },

  { id: 6013, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['virus', 'koi', 'diagnosis'], type: 'mcq',
    q: 'การตรวจ KHV ที่เพิ่มปริมาณชิ้นส่วน DNA โดยใช้ primers สองชุดในสองรอบปฏิกิริยา เรียกวิธีใด',
    options: ['HA test', 'HI test', 'In situ hybridization', 'Immunohistochemistry', 'Nested PCR'],
    answer: 4,
    explain: 'Nested PCR ใช้ผลิตภัณฑ์จาก PCR รอบแรกเป็นแม่แบบให้ primer ชุดภายในในรอบที่สอง การเลือกรูปแบบ PCR และตัวอย่างสำหรับ KHV ต้องอิงวิธีที่ห้องปฏิบัติการตรวจสอบแล้ว ไม่ควรกล่าวว่าวิธีเดียวมี sensitivity สูงที่สุดในทุกบริบท' },

  // ─── Bacteria ─────────────────────────────────────────────

  { id: 6022, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['bacteria','Vibrio'], type: 'mcq',
    q: 'หอยลายป่วยตาย แยกเชื้อบน TCBS agar colony สีเขียว (sucrose-non-fermenter) เชื้อใด',
    options: ['Edwardsiella tarda', 'Aeromonas hydrophila', 'Mycoplasma', 'Vibrio parahaemolyticus', 'Flavobacterium columnare'],
    answer: 3,
    explain: 'TCBS: V. parahaemolyticus = green colony (sucrose neg), V. cholerae = yellow (sucrose+), TCBS เลือกเฉพาะ Vibrio' },

  { id: 6023, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['bacteria', 'aeromonas'], type: 'mcq',
    q: 'ปลามีแผลตื้นบนผิวหนัง ค่อยๆ ลามเป็น ulcer + hemorrhage รอบๆ Gram-neg rod motile แยกได้จากเลือด คือ',
    options: ['Edwardsiella ictaluri', 'Aeromonas hydrophila', 'Streptococcus iniae', 'Vibrio anguillarum', 'Flavobacterium'],
    answer: 1,
    explain: 'A. hydrophila = motile aeromonad septicemia (MAS), ulcerative skin + hemorrhage + ascites, Gram-neg, oxidase+, motile' },

  { id: 6024, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['bacteria','Edwardsiella'], type: 'mcq',
    q: 'ปลาดุก enteric septicemia, hole-in-head, granuloma ที่ตับและไต Gram-neg rod คือ',
    options: ['Edwardsiella ictaluri', 'Aeromonas salmonicida', 'Yersinia ruckeri', 'Pseudomonas fluorescens', 'Mycobacterium marinum'],
    answer: 0,
    explain: 'E. ictaluri = ESC (Enteric Septicemia of Catfish), "hole in the head" lesion (cf. Hexamita ที่เป็น flagellate), เฉพาะปลาดุก' },

  { id: 6025, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['bacteria', 'mycobacterium'], type: 'mcq',
    q: 'ปลามีก้อนแกรนูโลมาในเครื่องในและกล้ามเนื้อ acid-fast rod ติด Ziehl-Neelsen สีแดง zoonotic ผ่าน fish-handler\'s wound คือ',
    options: ['Streptococcus iniae', 'Mycobacterium marinum', 'Vibrio vulnificus', 'Edwardsiella tarda', 'Flavobacterium psychrophilum'],
    answer: 1,
    explain: 'M. marinum = "fish tank granuloma" ในคน, acid-fast bacilli, ปลา: granuloma chronic, zoonotic occupational hazard' },

  // ─── Fungi ────────────────────────────────────────────────
  { id: 6030, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['fungi', 'EUS'], type: 'mcq',
    q: 'EUS (Epizootic Ulcerative Syndrome) พบบ่อยที่สุดใน',
    options: ['ปลาเทราต์ (trout)', 'ปลานิล (tilapia)', 'ปลาดุก (catfish)', 'ปลาทอง (goldfish)', 'ปลาช่อน (snakehead)'],
    answer: 4,
    explain: 'EUS = Aphanomyces invadans (oomycete), Snakehead fish (ปลาช่อน) susceptible สุด, ulcer ลึกถึง muscle' },

  { id: 6031, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['fungi', 'saprolegnia'], type: 'mcq',
    q: 'ปลามีปุยขาวเหมือนสำลีบนผิวหนัง+เหงือก wet mount พบ non-septate hyphae aseptate คือ',
    options: ['Branchiomycosis', 'Saprolegniasis', 'EUS (Aphanomyces)', 'Fusariosis', 'Ichthyophonus'],
    answer: 1,
    explain: 'Saprolegnia = oomycete (water mold), non-septate hyphae, "cotton-wool" lesion, secondary มักหลังบาดเจ็บ/เครียด' },

  // ─── Shrimp กุ้ง ─────────────────────────────────────────
  { id: 6040, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['shrimp', 'AHPND', 'EMS'], type: 'mcq',
    q: 'กุ้งขาวตายฉับพลัน TCBS agar colony สีเขียว ค้าง hepatopancreas เนื้อตาย acute hepatopancreatic necrosis (AHPND) คือ',
    options: ['Taura syndrome virus', 'Yellow head virus', 'White spot syndrome virus', 'Vibrio parahaemolyticus', 'IHHNV'],
    answer: 3,
    explain: 'AHPND/EMS = V. parahaemolyticus มี plasmid PirAB toxin, พบ Lattice ที่ midgut, TCBS green' },

  { id: 6041, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['shrimp', 'WSSV'], type: 'mcq',
    q: 'กุ้งมี white spot กระจายทั่วเปลือก ตาย ~100% ภายใน 3-7 วัน เชื้อใด',
    options: ['Taura syndrome virus', 'Yellow head virus', 'White spot syndrome virus', 'Infectious myonecrosis virus', 'IHHNV'],
    answer: 2,
    explain: 'WSSV = dsDNA virus (Whispovirus), white spot ใน cuticle, highly virulent ตาย 100% รวดเร็ว, มี OIE-listed' },

  { id: 6043, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['shrimp', 'immunity'], type: 'mcq',
    q: 'ระบบภูมิคุ้มกันของกุ้งไม่มี',
    options: ['Hyaline hemocyte', 'Granular hemocyte', 'Phagocytosis', 'Adaptive immunity', 'Phenoloxidase cascade'],
    answer: 3,
    explain: 'Invertebrate (กุ้ง, แมลง) มีแค่ innate immunity, ไม่มี adaptive (no Ig, no MHC, no memory T/B), ใช้ hemocyte + AMPs + PO cascade\n\n💡 memory B/T cell' },

  { id: 6044, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['shrimp', 'diagnosis'], type: 'mcq',
    q: 'วินิจฉัย WSSV ในกุ้งใช้',
    options: ['Wet mount light microscopy', 'PCR (gill/pleopod)', 'Bacterial culture', 'Water quality testing', 'Necropsy gross only'],
    answer: 1,
    explain: 'WSSV = nested PCR หรือ qPCR จาก gill/pleopod/eyestalk, histopath เห็น Cowdry-A intranuclear inclusion (basophilic)' },

  // ─── Lab Dx ───────────────────────────────────────────────
  { id: 6050, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['diagnosis', 'water'], type: 'mcq',
    q: 'เครื่องมือวัดความขุ่น (turbidity) ของน้ำในบ่อปลาแบบง่าย คือ',
    options: ['Petri dish', 'Plankton net', 'Secchi disk', 'Refractometer', 'Spectrophotometer'],
    answer: 2,
    explain: 'Secchi disk = แผ่นกลม ดำ-ขาว, จุ่มลงน้ำจนมองไม่เห็น, ใช้วัด transparency/turbidity, ค่ามาตรฐาน 30-60 ซม.' },

  { id: 6051, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['diagnosis', 'blood'], type: 'mcq',
    q: 'ตำแหน่งเก็บเลือดปลาที่ดีที่สุด (volume สูง, ปลอดภัย, routine)',
    options: ['Heart (cardiac puncture)', 'Caudal vein (peduncle)', 'Dorsal vein', 'Brachial vein', 'Gill capillary'],
    answer: 1,
    explain: 'Caudal vein/artery (ventral midline ใต้ vertebral column) = routine choice, เข้าใต้ scale ผ่าน hemal arch, cardiac = lethal/terminal sample' },

  // ─── Drugs / Stress / Treatment ──────────────────────────
  { id: 6060, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['drug', 'treatment'], type: 'mcq',
    q: 'รักษา Flavobacterium columnaris ในปลา (external bacterial) ด้วย',
    options: ['Organophosphate', 'Trichlorfon bath', 'Copper sulfate (CuSO4)', 'Nitrofurazone bath', 'Potassium permanganate'],
    answer: 4,
    explain: 'KMnO4 4 ppm 1 hour bath, oxidizing agent, external bacterial + parasite, Nitrofurazone ห้ามใช้ใน food fish (residue + carcinogen)' },

  { id: 6061, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['drug', 'euthanasia'], type: 'mcq',
    q: 'การุณยฆาต (euthanasia) ปลาที่ recommend AVMA คือ',
    options: ['Formalin overdose', 'Isoflurane bath', 'Ethylene glycol', 'Carbon dioxide bubbling', 'Tricaine (MS-222) overdose'],
    answer: 4,
    explain: 'MS-222 (Tricaine methanesulfonate) overdose = AVMA acceptable, 250-500 mg/L buffered (250+ mg/L), single most accepted method, Eugenol/clove oil = alternative' },

  { id: 6062, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['drug', 'methemoglobin'], type: 'mcq',
    q: 'ปลามี methemoglobinemia (สีน้ำเงินคล้ำ) จาก nitrite สูง, รักษาด้วย',
    options: ['Methylene blue', 'Copper sulfate', 'Sodium chloride', 'Formalin', 'KMnO4'],
    answer: 2,
    explain: 'Nitrite ถูกดูดซึมผ่าน chloride cell ที่เหงือกแล้วเปลี่ยน hemoglobin เป็น methemoglobin เลือดเป็นสีน้ำตาล การรักษาหลักคือเติม NaCl ให้ chloride สูงอย่างน้อย 6 เท่าของ nitrite เพื่อลดการดูดซึม ร่วมกับลดอาหารและเพิ่มออกซิเจน' },

  { id: 6064, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['drug', 'anesthesia'], type: 'mcq',
    q: 'ยาสลบปลา MS-222 (Tricaine) ใช้ buffered ด้วยอะไร',
    options: ['NaOH', 'NaHCO3', 'CaCl2', 'KCl', 'HCl'],
    answer: 1,
    explain: 'MS-222 = acidic in solution (pH ~3), ต้อง buffer ด้วย sodium bicarbonate ratio 1:1 → pH neutral ป้องกัน mucous membrane irritation' },

  // ─── Management / Water Quality ──────────────────────────

  { id: 6072, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['water-quality', 'parameter'], type: 'mcq',
    q: 'parameter น้ำที่สำคัญที่สุดต้องตรวจประจำวันในบ่อเลี้ยง intensive culture คือ',
    options: ['ค่าความเป็นกรด-ด่าง (pH)', 'Nitrite (ไนไตรต์)', 'ค่า Alkalinity', 'อุณหภูมิน้ำ', 'Dissolved oxygen'],
    answer: 4,
    explain: 'DO = critical parameter, DO ต่ำ → ปลาตายภายในชั่วโมง, target >5 mg/L, เปลี่ยนแปลงเร็ว (สาหร่ายตอนกลางคืน respire ใช้ O2)' },

  { id: 6073, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['water-quality', 'pond-prep'], type: 'mcq',
    q: 'การเตรียมบ่อก่อนปล่อยลูกปลาที่สำคัญที่สุด 2 ขั้นตอนแรกคือ',
    options: [
      'ใส่ปุ๋ย + ใส่ความเค็ม',
      'โรยปูนขาว (lime) + เติม aeration',
      'ใส่สารส้ม + ลด pH',
      'ใส่เกลือ + ใส่ KMnO4',
      'ใส่ probiotic + กรองน้ำ'
    ],
    answer: 1,
    explain: 'Lime (CaO/CaCO3) → เพิ่ม alkalinity, kill pathogen, ปรับ pH, Aeration → เพิ่ม DO, 2 ขั้นตอน basic pond preparation' },

  { id: 6074, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['anesthesia', 'depth'], type: 'mcq',
    q: 'fish anesthesia ขั้นที่ปลาหยุดว่ายแต่ยัง respiratory rate ลดลงเล็กน้อย เรียก stage ใด',
    options: ['Stage 1: Light sedation', 'Stage 2: Deep sedation', 'Stage 3: Loss of equilibrium', 'Stage 4: Surgical anesthesia', 'Stage 5: Medullary collapse'],
    answer: 1,
    explain: 'ปลาที่หยุดว่าย (อยู่นิ่งถ้าไม่กระตุ้น) แต่ยังทรงตัวได้ และ opercular rate ลดลงเพียงเล็กน้อย = deep sedation (stage 2 ใน scheme 5 ขั้น: light sedation → deep sedation → loss of equilibrium → surgical anesthesia → medullary collapse). Stage 4 surgical anesthesia ต้องเสีย equilibrium ทั้งหมด ไม่ตอบสนองต่อสิ่งกระตุ้น และ opercular movement ช้า/น้อยลงมาก จึงไม่ตรงกับโจทย์; Excitation เป็นขั้นของบาง scheme เท่านั้น (เช่น ULAM) และมีลักษณะว่ายมากขึ้น ไม่ใช่หยุดว่าย' },

  { id: 6075, subject: 'vca', topic: 'aquatic', year: 5, source: SRC,
    tags: ['probiotic'], type: 'mcq',
    q: 'probiotic ที่ใช้บ่อยที่สุดในการเลี้ยงสัตว์น้ำ คือ',
    options: ['Pseudomonas', 'Bacillus spp.', 'Clostridium', 'Proteus', 'E. coli'],
    answer: 1,
    explain: 'Bacillus subtilis/licheniformis = probiotic หลัก (spore-forming, อยู่ได้นาน), ลด pathogen + nitrification + biofilm, Lactobacillus ใช้ใน gut probiotic' },

  // ─── Zoonosis / Public Health ────────────────────────────

  // ═══════════════════════════════════════════════════════════
  // 🦎 EXOTIC & WILDLIFE (~35 Qs from 9 pages)
  // ═══════════════════════════════════════════════════════════

  // ─── Rodent (หนู หนูตะเภา แฮมสเตอร์) ──────────────────────

  { id: 6102, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['rodent', 'guinea-pig'], type: 'mcq',
    q: 'rodent ที่ต้องได้ vitamin C จากอาหาร (ไม่สังเคราะห์เองได้) คือ',
    options: ['หนูแรท (rat)', 'หนูเมาส์ (mouse)', 'แฮมสเตอร์ (hamster)', 'หนูตะเภา (guinea pig)', 'เจอร์บิล (gerbil)'],
    answer: 3,
    explain: 'Guinea pig ขาด L-gulonolactone oxidase → ต้องได้ vit C 10-30 mg/kg/day จากอาหาร, ขาด → scurvy (joint, dental, hair coat)' },

  { id: 6104, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['rodent', 'hamster', 'endocrine'], type: 'mcq',
    q: 'แฮมสเตอร์อายุ 1.5+ ปี มี bilateral symmetric alopecia + thin skin + polyuria/polydipsia, suspect',
    options: ['Follicular cyst', 'Self mutilation', 'Pseudopregnancy', 'Fungal dermatitis', 'Hyperadrenocorticism'],
    answer: 4,
    explain: 'Hyperadrenocorticism ใน hamster: bilateral symmetric alopecia + thin parchment skin + PU/PD, Dx: ACTH stim, Tx: trilostane\n\n💡 Cushing-like' },

  // ─── Rabbit (กระต่าย) ─────────────────────────────────────
  { id: 6110, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['rabbit', 'dental'], type: 'mcq',
    q: 'กระต่ายมีน้ำมูก น้ำตาไหล + เคี้ยวอาหารยาก, สาเหตุที่พบบ่อยที่สุดคือ',
    options: ['Pasteurella multocida', 'Encephalitozoon cuniculi', 'Cheek tooth elongation/spurs', 'Cheek pouch impaction', 'Chronic rhinitis'],
    answer: 2,
    explain: 'Hypsodont teeth ของกระต่ายโตต่อเนื่อง (1-3 mm/wk), diet ไฟเบอร์ต่ำ → cheek tooth spurs/malocclusion → อักเสบ tear duct + nasolacrimal obstruction, ต้อง trim ภายใต้ GA' },

  { id: 6111, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['rabbit', 'encephalitozoon'], type: 'mcq',
    q: 'กระต่าย acute hindlimb paresis + head tilt + cataracts, ทดสอบ diagnostic ที่เหมาะสมที่สุด',
    options: ['Otoscopic exam', 'Skin scraping (ขูดผิว)', 'Radiography (x-ray)', 'Dental examination', 'Serology for E. cuniculi'],
    answer: 4,
    explain: 'E. cuniculi (microsporidia) → granulomatous encephalitis + uveitis + nephritis, Dx: serology (IgM = active), Tx: fenbendazole 28 days' },

  { id: 6112, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['rabbit', 'parasite', 'mite'], type: 'mcq',
    q: 'กระต่ายมีสะเก็ดในใบหู + scratching, skin scraping พบไรขนาดใหญ่ พบ legs ยาว, เชื้อใด',
    options: ['Demodex spp.', 'Notoedres cati', 'Psoroptes cuniculi', 'Sarcoptes scabiei', 'Cheyletiella spp.'],
    answer: 2,
    explain: 'Psoroptes cuniculi = ear canker mite ของกระต่าย, large mite, surface dwelling, Tx: ivermectin/selamectin, sarcoptes burrow ใต้ผิว' },

  { id: 6113, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['rabbit','IV','access'], type: 'mcq',
    q: 'IV access ที่ใช้ routine ที่สุดในกระต่ายคือ',
    options: ['Jugular vein', 'Femoral vein', 'Cephalic vein', 'Marginal ear vein', 'Median caudal vein'],
    answer: 3,
    explain: 'Marginal ear vein (auricular vein) = routine IV access ในกระต่าย, ระวัง central artery (กลางใบหู ห้ามใช้), cephalic ก็ใช้ได้แต่ vein เล็ก' },

  { id: 6114, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['rabbit', 'restraint'], type: 'mcq',
    q: '"Burrito technique" ในกระต่ายคือเทคนิคใด',
    options: [
      'IV catheterization at ear',
      'Wrap rabbit in towel for restraint',
      'Force-feeding via syringe',
      'Subcutaneous fluid administration',
      'Dental exam with otoscope'
    ],
    answer: 1,
    explain: 'Burrito = ห่อตัวกระต่ายในผ้าขนหนูโดยให้หัวโผล่, ป้องกัน "broken back" จาก kicking, ใช้ก่อนเจาะเลือด, ป้อนยา, ตรวจฟัน' },

  { id: 6115, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['rabbit', 'nutrition', 'gi-stasis'], type: 'mcq',
    q: 'อาหารหลักสำหรับกระต่ายโตเต็มวัยที่ป้องกัน GI stasis + dental disease ดีที่สุดคือ',
    options: ['Pellets ad libitum', '80% Timothy hay + ผัก', 'High protein commercial mix', 'Sprouted seeds + carrots', 'Alfalfa hay only'],
    answer: 1,
    explain: 'Standard: 80% grass hay (Timothy/oat — high fiber long stems) + 10-15% leafy veg + 5% pellets, alfalfa = adult กระต่ายไม่ควรกิน (Ca สูง → uroliths)' },

  { id: 6116, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['rabbit', 'reproduction'], type: 'mcq',
    q: 'กระต่ายเป็น induced ovulator, ovulate หลัง mating ภายใน',
    options: ['1-2 hours', '3-5 hours', '5-8 hours', '10-13 hours', '24-30 hours'],
    answer: 3,
    explain: 'Rabbit = reflex/induced ovulator, ovulate 10-13 ชม. หลัง coitus, gestation 28-32 days, pseudopregnancy 16-18 days ถ้า ovulate แต่ไม่ติด' },

  // ─── Ferret (เฟอเรท) ─────────────────────────────────────
  { id: 6120, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['ferret', 'vaccine'], type: 'mcq',
    q: 'vaccine ที่จำเป็นสำหรับ ferret (highly susceptible to fatal disease) คือ',
    options: ['Canine distemper virus (CDV)', 'Canine parvovirus', 'Feline rhinotracheitis', 'Feline immunodeficiency', 'Feline panleukopenia'],
    answer: 0,
    explain: 'Ferret = highly susceptible to CDV → ~100% fatal (catarrhal+CNS), ต้อง vaccinate yearly + rabies, ferret-specific CDV vaccine (Purevax) preferred' },

  { id: 6121, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['ferret', 'thoracocentesis'], type: 'mcq',
    q: 'thoracocentesis ใน ferret เจาะที่ intercostal space ใด',
    options: ['ICS 3-4', 'ICS 4-5', 'ICS 5-6', 'ICS 5-7', 'ICS 6-8'],
    answer: 4,
    explain: 'Ferret thorax narrow + heart shifted caudal, เจาะ ICS 6-8 ลึก mid-thorax (cf dog/cat ICS 7-8), avoid heart at ICS 4-6' },

  { id: 6122, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['ferret', 'restraint'], type: 'mcq',
    q: '"Scruffing" ใน ferret ใช้เพื่ออะไร',
    options: ['ใช้ให้ยาทางหลอดเลือด', 'จับเพื่อตรวจร่างกาย/ฉีดยา', 'ฝึกท่ามาตรฐานในการจับ', 'ป้องกันไม่ให้กัด', 'ใช้ในการ euthanasia'],
    answer: 1,
    explain: 'Scruff at base of neck → "trance"-like calming response, ใช้ขณะ exam, blood draw, IM injection, ferret มัก yawn เป็นสัญญาณ relaxed' },

  // ─── Bird (สัตว์ปีก exotic — ไม่ใช่ commercial poultry) ──
  { id: 6130, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['bird', 'parasite', 'mite'], type: 'mcq',
    q: 'นกแก้วมี hyperkeratotic lesion + scaly face/legs, เก็บ skin biopsy ดู knemidokoptic mange, เชื้อใด',
    options: ['Demodex spp.', 'Knemidokoptes pilae', 'Cnemidocoptes spp.', 'Sarcoptes scabiei', 'Cheyletiella spp.'],
    answer: 1,
    explain: 'Knemidokoptes pilae = scaly face/leg mite of budgerigar, burrow ใน keratin → "tassel foot", Tx: ivermectin topical/systemic\n\n💡 scaly face mite' },

  { id: 6131, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['bird', 'chlamydia', 'zoonosis'], type: 'mcq',
    q: 'การติดต่อของ Chlamydia psittaci (psittacosis) จากนกสู่คนหลัก คือ',
    options: ['Vector-borne (พาหะนำโรค)', 'Ingestion (กินเข้าไป)', 'Inhalation of aerosolized feces', 'Penetration through skin', 'Direct contact with feathers'],
    answer: 2,
    explain: 'Psittacosis = inhalation aerosol จากแห้งของ feces/respiratory secretion/dander, zoonotic ที่สำคัญ → flu-like, atypical pneumonia, meningitis, Tx: doxycycline 45 days' },

  { id: 6132, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['bird', 'PDD', 'bornavirus'], type: 'mcq',
    q: 'นกแก้ว 5 ปีอาเจียน เนื้อตัวซูบ proventricular dilatation จาก radiograph, เชื้อใด',
    options: ['Avian Bornavirus', 'Adenovirus', 'Herpesvirus', 'Coronavirus', 'Influenza'],
    answer: 0,
    explain: 'PDD (Proventricular Dilatation Disease) = Avian Bornavirus (ABBV), ganglioneuritis ของ proventriculus → motility loss, Dx: serology + PCR + crop biopsy' },

  { id: 6133, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['bird', 'PBFD', 'circovirus'], type: 'mcq',
    q: 'นกแก้วอายุน้อยมีขนหลุด ขนผิดรูป จะงอยปากเปื่อย ตาย acute, เชื้อใด',
    options: ['Polyomavirus', 'Circovirus (PBFD)', 'Herpesvirus', 'Adenovirus', 'Bornavirus'],
    answer: 1,
    explain: 'PBFD = Psittacine Beak and Feather Disease (Circovirus), feather dystrophy + beak deformity, juveniles peracute, adults chronic, no Tx, Dx: PCR' },

  { id: 6134, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['bird', 'anesthesia'], type: 'mcq',
    q: 'ยาดมสลบ inhalant ที่เลือกใช้ในนกคือ',
    options: ['Diethyl ether', 'ยาดมสลบ Halothane', 'Isoflurane / Sevoflurane', 'ยาดมสลบ Chloroform', 'Nitrous oxide (N2O)'],
    answer: 2,
    explain: 'Isoflurane = standard avian anesthesia, rapid induction/recovery + low metabolism, sevoflurane เป็นทางเลือกใหม่, halothane → cardiac sensitization' },

  { id: 6135, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['bird', 'fracture', 'bandage'], type: 'mcq',
    q: 'นก wing fracture (humerus, radius/ulna) bandage เลือกใช้',
    options: ['Tape bandage', 'Wing body bandage', 'Velpeau sling', 'Robert Jones bandage', 'Figure-8 wing wrap'],
    answer: 4,
    explain: 'Figure-8 = ตรึง wing ในตำแหน่ง folded + กันการบิน, 7-10 วัน, combined with body wrap ถ้า humeral, ห้ามใช้ในนกที่ต้อง functional flight' },

  { id: 6136, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['bird', 'aspergillosis'], type: 'mcq',
    q: 'นก raptor มี dyspnea + voice change + cachexia, necropsy พบ caseous nodules ใน airsacs/lungs, เชื้อ',
    options: ['Candida albicans', 'Aspergillus fumigatus', 'Mycoplasma gallisepticum', 'Macrorhabdus ornithogaster', 'Cryptococcus'],
    answer: 1,
    explain: 'Aspergillus fumigatus = #1 systemic mycosis ในนก raptor + parrot, poor immunity/stress trigger, Tx: itraconazole + voriconazole nebulization, serology galactomannan' },

  // ─── Reptile (สัตว์เลื้อยคลาน) ────────────────────────────
  { id: 6140, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['reptile','ibd','snake'], type: 'mcq',
    q: 'งู Boa/Python มี regurgitation + neuro signs + intracytoplasmic inclusion bodies ใน hepatocytes, เชื้อใด',
    options: ['Adenovirus (DNA)', 'Reovirus (dsRNA)', 'Reptarenavirus (IBD)', 'Paramyxovirus (OPMV)', 'Iridovirus (DNA)'],
    answer: 2,
    explain: 'IBD = Inclusion Body Disease ใน boidae/pythonidae, Reptarenavirus (เดิมเข้าใจผิดว่าเป็น retrovirus), eosinophilic intracytoplasmic IBs, fatal, no Tx' },

  { id: 6142, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['reptile', 'fluid', 'dehydration'], type: 'mcq',
    q: 'งูอายุ 1 ปี dehydrate 7%, fluid ที่ใช้ rehydration คือ',
    options: ['0.9% NaCl (NSS)', 'Half-strength saline (0.45%)', '5% Dextrose solution', 'Lactated Ringer\\\'s (LRS)', '0.9% NaCl + 5% dextrose (D5NSS)'],
    answer: 3,
    explain: 'LRS (Hartmann\'s) เป็น isotonic crystalloid ที่มี lactate buffer ใช้ rehydrate สัตว์เลื้อยคลานได้ ให้ทาง intracoelomic หรือ epicoelomic ส่วน 5% dextrose ไม่เหมาะเป็น replacement fluid เพราะกลายเป็น free water' },

  { id: 6143, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['reptile', 'zoonosis', 'salmonella'], type: 'mcq',
    q: 'zoonosis ที่สำคัญที่สุดจากสัตว์เลื้อยคลาน (โดยเฉพาะเต่า/อิกัวนา) คือ',
    options: ['Coccidiosis', 'Salmonellosis', 'Trypanosomiasis', 'Paramyxovirus infection', 'Cryptosporidiosis'],
    answer: 1,
    explain: 'Salmonella = ~90% reptile carrier in GI, CDC แนะนำเด็ก<5 + immunocompromised หลีกเลี่ยง, กระจาย fecal-oral, USA ห้ามขาย turtle <4 inch' },

  { id: 6144, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['reptile', 'hypovitaminosis'], type: 'mcq',
    q: 'เต่าน้ำมี swollen eyelids + nasal discharge + xerophthalmia, suspect',
    options: ['Hypovitaminosis A', 'Hypovitaminosis B', 'Hypovitaminosis C', 'Hypovitaminosis D3', 'Hypovitaminosis K'],
    answer: 0,
    explain: 'Hypovitaminosis A = squamous metaplasia ของ epithelium ทางเดินหายใจ + lacrimal gland, พบใน aquatic turtle ที่กิน iceberg lettuce/พบไข่อย่างเดียว, Tx: vit A แต่ระวัง overdose' },

  { id: 6145, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['reptile', 'dystocia'], type: 'mcq',
    q: 'อิกัวนาเพศเมีย 3 ปี ไม่กิน + ท้องโตยังไม่ออกไข่ + radiograph เห็น 6 eggs in coelom, suspect',
    options: ['Pyometra (มดลูกอักเสบ)', 'Egg retention / Egg binding', 'Egg yolk peritonitis', 'Cystitis (กระเพาะปัสสาวะอักเสบ)', 'Pseudopregnancy'],
    answer: 1,
    explain: 'Egg binding ใน reptile, Causes: Ca/D3 deficiency + obesity + temp ผิด + no nesting site, Tx: oxytocin (ระวัง follicular stasis), surgery if complete, prevention: UVB + Ca + nesting box\n\n💡 dystocia' },

  // ─── Wildlife (สัตว์ป่า) ──────────────────────────────────
  { id: 6150, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['wildlife', 'capture-myopathy'], type: 'mcq',
    q: 'สัตว์ป่าจับมาด่วน, เครียดจากการขนส่ง + กล้ามเนื้อแข็ง + myoglobinuria, enzyme ใดเพิ่มสูงสุด',
    options: ['Creatine kinase (CK)', 'Lactate dehydrogenase', 'Alanine aminotransferase', 'Gamma glutamyltransferase', 'Aspartate aminotransferase'],
    answer: 0,
    explain: 'Capture myopathy = exertional muscle damage, CK เพิ่ม 100x within hours (peak 6-12h) + AST + LDH + myoglobinuria → AKI, prevention: vit E/Se + minimize chase time + dark transport' },

  { id: 6151, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['wildlife', 'capture', 'prevention'], type: 'mcq',
    q: 'สัตว์ป่าหลังจับมาควรให้ aging แก่ป้องกัน capture myopathy ที่สำคัญที่สุดคือ',
    options: ['Vitamin C เสริม', 'Vitamin E + Selenium', 'Vitamin D3 เสริม', 'Vitamin B12 เสริม', 'Vitamin K เสริม'],
    answer: 1,
    explain: 'Vit E + Se = antioxidant ป้องกัน muscle membrane peroxidation, prevention เป็นหลัก (treatment ผลไม่ค่อยดี), IM ก่อน capture' },

  { id: 6152, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['wildlife', 'macaque', 'zoonosis'], type: 'mcq',
    q: 'ลิงแสม (macaque) ป่วย + necropsy พบ multifocal necrotic hepatitis, suspect',
    options: ['Hepatitis A virus', 'Hemorrhagic myocarditis', 'Suppurative lymphadenitis', 'Multifocal necrotic hepatitis', 'Necro-suppurative tracheitis'],
    answer: 3,
    explain: 'Macaque hepatic necrosis: SHFV (Simian Hemorrhagic Fever Virus) หรือ Herpes B (Cercopithecine herpesvirus 1), Herpes B = zoonotic fatal encephalitis ในคน, BSL-3\n\n💡 Herpes B virus / SHFV' },

  { id: 6153, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['wildlife', 'anesthesia', 'xylazine'], type: 'mcq',
    q: 'side effect หลักของ α2-agonist (xylazine, medetomidine) ในสัตว์ป่า ที่ต้องเฝ้าระวัง',
    options: ['ภาวะหยุดหายใจ (apnea)', 'อาการชักเกร็ง (seizure)', 'ภาวะอุณหภูมิกายสูง', 'Bradycardia + biphasic BP', 'ภาวะอุณหภูมิกายต่ำ'],
    answer: 3,
    explain: 'α2-agonist: bradycardia + biphasic BP (initial hyper → late hypo) + respiratory depression + hypothermia, reversal: atipamezole (medetomidine) / yohimbine (xylazine)' },

  { id: 6154, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['wildlife', 'immobilization'], type: 'mcq',
    q: 'การ chemical immobilization สัตว์ป่าใหญ่ (deer, elephant) นิยมใช้',
    options: ['Ketamine อย่างเดียว', 'Etorphine combination', 'Acepromazine + IV', 'Xylazine อย่างเดียว', 'Diazepam อย่างเดียว'],
    answer: 1,
    explain: 'Etorphine (Immobilon, M99) = potent opioid 1000x morphine, ใช้ darting จากระยะไกล, มักผสม ± acepromazine ± xylazine (α2) เพื่อ relaxation, reversal: diprenorphine (M5050)' },

  { id: 6155, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['wildlife', 'antler', 'stages'], type: 'mcq',
    q: 'ระยะของกวางเขาที่ปกคลุมด้วย velvet (เลือดไหลเลี้ยง, งอกเร็ว) เป็นช่วงใด',
    options: ['Sagittal crest stage', 'Velvet stage (vascular growing)', 'Suppurative process', 'Frontal groove', 'Intercornual protuberance'],
    answer: 1,
    explain: 'Antler cycle: velvet (vascular skin covering) → hard antler (testosterone rise) → casting (after rut, T drop), cycle annual, velvet harvest = ราชสีห์ตลาดแพง' },

  { id: 6156, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['wildlife', 'kennel-cough'], type: 'mcq',
    q: '"Kennel cough" ในกลุ่มสุนัขป่า/canid เกิดจากเชื้อหลักคือ',
    options: ['Bordetella bronchiseptica + CPiV + CAV-2', 'Pasteurella multocida type A', 'Actinobacillus pleuropneumoniae', 'Klebsiella pneumoniae', 'Streptococcus pneumoniae'],
    answer: 0,
    explain: 'CIRDC (Canine Infectious Respiratory Disease Complex) = Bordetella bronchiseptica + CPiV + CAV-2 + CDV + CIV, Bordetella = primary pathogen (ไม่ใช่ B. pertussis ของคน)' },

  { id: 6157, subject: 'vca', topic: 'exotic', year: 5, source: SRC,
    tags: ['wildlife', 'restraint', 'chemical'], type: 'mcq',
    q: 'ยาสลบ Ketamine ที่ใช้กับสัตว์ป่ามักผสมกับ',
    options: ['Atropine อย่างเดียว', 'Xylazine + diazepam', 'Acepromazine alone', 'Aspirin อย่างเดียว', 'ยาดมสลบ Halothane'],
    answer: 1,
    explain: 'Ketamine + xylazine (α2-agonist) + diazepam = "tiletamine-zolazepam" (Telazol) alternative, dissociative + muscle relax, reversal incomplete (only α2 reversible)\n\n💡 benzodiazepine' },

  // ═══════════════════════════════════════════════════════════
  // 🐔 POULTRY — สัตว์ปีก (~45 Qs from 17 pages)
  // ═══════════════════════════════════════════════════════════

  // ─── Parasite ─────────────────────────────────────────────
  { id: 6201, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['parasite', 'protozoa', 'turkey'], type: 'mcq',
    q: 'ไก่งวง (turkey) เป็น blackhead disease, liver lesion "target/bullseye" + cecal core เกิดจาก',
    options: ['Eimeria spp.', 'Histomonas meleagridis', 'Heterakis gallinarum', 'Cryptosporidium', 'Toxoplasma gondii'],
    answer: 1,
    explain: 'Histomonas meleagridis (flagellate protozoa) → blackhead/histomoniasis, transmission via Heterakis (cecal worm) ova, turkey susceptible สุด, Tx: nitarsone (banned USA), supportive, prevention: Heterakis control' },

  { id: 6202, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['parasite', 'coccidia', 'chicken'], type: 'mcq',
    q: '"Salt and pepper" lesion ใน mid-jejunum ของไก่ + bloody-tinged orange viscus, Eimeria species ใด',
    options: ['E. tenella', 'E. acervulina', 'E. necatrix', 'E. brunetti', 'E. maxima'],
    answer: 2,
    explain: 'E. necatrix ทำให้ลำไส้เล็กส่วนกลางพองโต เห็นจุดขาว (กลุ่ม schizont ขนาดใหญ่) ปนจุดเลือดออกแดงเป็นลาย salt-and-pepper ส่วน oocyst ของ E. necatrix พบเฉพาะใน ceca; DDx: E. tenella = ceca, E. acervulina = duodenum ladder lesion, E. maxima = mid SI orange mucus' },

  { id: 6203, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['parasite', 'coccidia'], type: 'mcq',
    q: 'ไก่อายุ 7-8 สัปดาห์ ตายฉับพลัน, cecum มี blood-tinged content, เชื้อใด',
    options: ['E. acervulina', 'E. tenella', 'E. brunetti', 'E. maxima', 'E. mitis'],
    answer: 1,
    explain: 'E. tenella = cecal coccidiosis, classic bloody dropping + cecal core, Tx: amprolium, sulfa, toltrazuril, prevention: ionophore in feed' },

  { id: 6204, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['parasite', 'eyeworm'], type: 'mcq',
    q: 'ไก่บ้านตาบวม + เคือง + worm บางๆ ในใต้ third eyelid, intermediate host = Suriname cockroach, เชื้อ',
    options: ['Ascaridia galli', 'Capillaria', 'Oxyspirura mansoni', 'Heterakis gallinarum', 'Tetrameres'],
    answer: 2,
    explain: 'Oxyspirura mansoni = avian eyeworm, IH: Surinam roach (Pycnoscelus surinamensis), adult ใต้ third eyelid → conjunctivitis, Tx: ivermectin' },

  { id: 6205, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['parasite', 'malaria-like'], type: 'mcq',
    q: 'ไก่ไก่ป่ามี hepatosplenomegaly + pericardial effusion + megaloschizonts ใน organ tissue, เชื้อใด',
    options: ['Plasmodium', 'Leucocytozoon', 'Haemoproteus', 'Histomonas', 'Babesia'],
    answer: 1,
    explain: 'Leucocytozoon = avian protozoan, vector: Simulium (black fly), large megaloschizonts ใน liver/heart, Plasmodium = avian malaria (cf human), Haemoproteus = mild' },

  // ─── Virus — Newcastle / IB / Marek\'s / Gumboro ─────────
  { id: 6210, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['virus', 'newcastle', 'pathotype'], type: 'mcq',
    q: 'Newcastle disease pathotype ที่รุนแรงที่สุด (viscerotropic velogenic, hemorrhagic GI lesion) คือ',
    options: ['Doyle\'s', 'Beach\'s', 'Hitchner\'s', 'Beaudette\'s', 'Asymptomatic enteric'],
    answer: 0,
    explain: 'NDV pathotypes: Doyle (VVND – viscerotropic velogenic, hemorrhagic) > Beach (NVND – neurotropic velogenic) > Beaudette (mesogenic) > Hitchner B1 (lentogenic vaccine) > Asymp, Doyle = OIE list A, reportable' },

  { id: 6211, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['virus', 'reovirus'], type: 'mcq',
    q: 'ไก่เนื้ออายุ 4-6 สัปดาห์ swollen hock + lameness + tendinitis (synovitis), เชื้อใด',
    options: ['Colibacillosis', 'Staphylococcus', 'Fowl typhoid', 'Reovirus', 'Mycoplasma synoviae'],
    answer: 3,
    explain: 'Avian reovirus ทำให้เกิด viral arthritis/tenosynovitis ลักษณะเด่นคือ gastrocnemius tendon บวมหรือขาด ส่วน M. synoviae ทำให้ exudative synovitis ของ hock และ footpad ร่วมกับ sternal bursitis ต้องแยกด้วย PCR หรือ serology' },

  { id: 6212, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['virus', 'IBH', 'adenovirus'], type: 'mcq',
    q: '"Inclusion body hepatitis" (IBH) ใน broiler, ballooning degeneration + eosinophilic intranuclear inclusion bodies, เชื้อใด',
    options: ['Adenovirus (FAV)', 'Coronavirus', 'Fowlpox virus', 'Paramyxovirus', 'Reovirus'],
    answer: 0,
    explain: 'IBH เกิดจาก fowl adenovirus species D (serotype 2, 11) และ E (8a, 8b) พบ intranuclear inclusion bodies ใน hepatocytes ตับซีดมีจุดเลือดออก ส่วน FAdV-4 (species C) ทำให้ hepatitis-hydropericardium syndrome' },

  { id: 6213, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['virus','ibd','Gumboro'], type: 'mcq',
    q: 'Infectious Bursal Disease (Gumboro) ทำลาย immune cell ใดเป็นหลัก',
    options: ['T lymphocyte', 'B lymphocyte', 'NK cell', 'Macrophage', 'Heterophil'],
    answer: 1,
    explain: 'IBDV (Birnavirus) → bursa of Fabricius → ทำลาย immature B lymphocyte → immunosuppression, classic edema + hemorrhage ใน bursa, vaccine ทันท่วงทีก่อน MDA หมด\n\n💡 in bursa of Fabricius' },

  { id: 6214, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['virus', 'mareks'], type: 'mcq',
    q: 'Marek\'s disease vaccine (HVT/CVI988) ฉีดอายุใด, route ใด',
    options: ['1 day old, SC at neck', '7 day, intramuscular', '14 day, drinking water', '21 day, spray', '28 day, ocular drop'],
    answer: 0,
    explain: 'Marek\'s vaccine ฉีดวันที่ 1 (in ovo หรือ subcutaneous ที่คอ) ก่อน MD field exposure, HVT (turkey herpesvirus) + CVI988 (Rispens) bivalent ดีสุด, cell-associated' },

  { id: 6215, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['virus', 'avian-influenza'], type: 'mcq',
    q: 'HPAI (highly pathogenic avian influenza) target organ ที่ทำให้ตาย acute, กรุงเทพ ตายภาพ 3 วัน, poultry mortality ~100%',
    options: ['ตับเป็นหลัก', 'ระบบทางเดินหายใจ', 'ม้ามเป็นหลัก', 'หลายอวัยวะพร้อมกัน', 'ลำไส้เป็นหลัก'],
    answer: 3,
    explain: 'HPAI H5N1 / H5N8 → systemic vascular endothelial infection → multi-organ failure, cyanotic comb/wattle + hemorrhage everywhere, LPAI → mild respiratory เฉพาะ\n\n💡 vascular endothelium, systemic hemorrhage' },

  // ─── Bacteria ─────────────────────────────────────────────
  { id: 6220, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['bacteria', 'mycobacterium'], type: 'mcq',
    q: 'avian tuberculosis (chronic wasting + multifocal granuloma in liver/spleen/intestine), Ziehl-Neelsen acid-fast positive, เชื้อ',
    options: ['M. avium subsp. avium', 'Pasteurella multocida', 'Salmonella pullorum', 'Aspergillus fumigatus', 'Avian leucosis'],
    answer: 0,
    explain: 'M. avium avium = avian TB, acid-fast, slow growth, zoonotic potential ในผู้ป่วย immunocompromised, culling เป็นการจัดการหลัก, ดื้อต่อ disinfectant ทั่วไป' },

  { id: 6221, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['bacteria', 'fowl-cholera'], type: 'mcq',
    q: 'fowl cholera ใน chicken/turkey: peracute septicemia + multifocal yellowish "shotgun" liver necrosis, เชื้อ',
    options: ['Salmonella pullorum', 'Pasteurella multocida', 'Avibacterium paragallinarum', 'Mycoplasma gallisepticum', 'E. coli'],
    answer: 1,
    explain: 'Pasteurella multocida = fowl cholera, serotype A:1, multifocal necrotic hepatitis "shotgun pattern" + petechiae epicardium, Tx: penicillin/sulfa, vaccine: bacterin' },

  { id: 6222, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['bacteria', 'pullorum'], type: 'mcq',
    q: 'ไก่อ่อน 1-3 wk ท้องเสียขาว (white diarrhea) + perihepatitis + ovary มี deformed follicles, เชื้อ',
    options: ['Colibacillosis (E. coli)', 'Pullorum disease', 'Fowl typhoid (S. Gallinarum)', 'Mycoplasma', 'Coccidiosis'],
    answer: 1,
    explain: 'S. Pullorum = pullorum disease, vertical transmission (egg), "white diarrhea" ใน chick, adult: deformed/discolored ovarian follicles, Test-and-cull (NPIP USA)\n\n💡 Salmonella Pullorum' },

  { id: 6223, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['bacteria', 'coryza'], type: 'mcq',
    q: 'infectious coryza: facial swelling + nasal discharge, ต้อง chocolate agar + X+V factor, เชื้อ',
    options: ['Pasteurella multocida', 'Mycoplasma gallisepticum', 'Avibacterium paragallinarum', 'Bordetella avium', 'Staphylococcus aureus'],
    answer: 2,
    explain: 'A. paragallinarum (Haemophilus) → infectious coryza, facial edema + sinusitis + foul smell, NAD-dependent (V factor) → chocolate agar, Tx: sulfa, tylosin, vaccine: bacterin' },

  // ─── Fungi ────────────────────────────────────────────────
  { id: 6230, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['fungi', 'aspergillosis'], type: 'mcq',
    q: 'ลูกไก่อายุ 3 วัน หายใจลำบาก เปิดปากซีด, necropsy lung พบ multiple nodules 1-2 mm สีเหลืองเขียว ครบตัว, เชื้อ',
    options: ['Pulmonary Pasteurella', 'Candidiasis', 'Colibacillosis', 'Aspergillosis', 'Pasteurellosis'],
    answer: 3,
    explain: 'Aspergillus fumigatus → "brooder pneumonia" ใน chick <2 wk, contaminated bedding/feed, pulmonary nodules 1-3 mm yellow-green, no Tx in poultry → cull + sanitize' },

  { id: 6231, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['fungi','Candida'], type: 'mcq',
    q: 'crop ของลูกไก่หนาขึ้น มี white pseudomembrane "Turkish towel", เชื้อ',
    options: ['Candida albicans', 'Aspergillus flavus', 'Aspergillus fumigatus', 'Trichophyton simii', 'Microsporum gypseum'],
    answer: 0,
    explain: 'Candidiasis (thrush, sour crop) = Candida albicans, "Turkish towel" pseudomembrane ใน crop, Tx: nystatin oral, prevention: ลด antibiotic over-use, dry feed' },

  // ─── Lab Diagnosis ─────────────────────────────────────────
  { id: 6240, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['lab', 'newcastle', 'serology'], type: 'mcq',
    q: 'serology test มาตรฐานสำหรับวัด antibody titer ของ Newcastle disease คือ',
    options: ['Bacterial isolation', 'Viral isolation', 'Histopathology', 'Immunohistochemistry', 'HI test (HA inhibition)'],
    answer: 4,
    explain: 'NDV = paramyxovirus มี HA glycoprotein → Hemagglutination Inhibition (HI) test = standard, HI titer ≥3-4 log2 = protection, post-vaccination monitoring, BSL-3 ถ้า isolate' },

  { id: 6241, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['lab', 'eimeria', 'fecal'], type: 'mcq',
    q: 'fecal exam มาตรฐานนับ Eimeria oocyst (quantitative) คือ',
    options: ['McMaster method', 'Baermann method', 'Simple flotation method', 'Direct smear', 'Sedimentation'],
    answer: 0,
    explain: 'McMaster = quantitative oocyst per gram (OPG), ใช้ขีดคำนวณ severity coccidiosis, Baermann = larva (Strongyloides), simple flotation = qualitative\n\n💡 egg count' },

  { id: 6242, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['lab', 'mycoplasma'], type: 'mcq',
    q: 'sample สำหรับ Mycoplasma gallisepticum (chronic respiratory dz), เก็บโดย',
    options: ['Cloacal swab (ทวารร่วม)', 'Choanal/tracheal swab', 'เลือดใส่หลอด EDTA', 'ชิ้นเนื้อตับ (biopsy)', 'ไขกระดูก (bone marrow)'],
    answer: 1,
    explain: 'MG cotton swab ที่ choanal cleft หรือ trachea, PCR > culture (slow + fragile), serology (rapid plate agglutination, ELISA) ก็ใช้ได้' },

  { id: 6243, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['lab', 'biosafety'], type: 'mcq',
    q: 'การทำงานกับ avian influenza H5N1 ใน lab ต้องใช้ biosafety cabinet class ใด',
    options: ['Class I', 'Class II', 'Class III', 'No cabinet needed', 'Open bench'],
    answer: 1,
    explain: 'HPAI H5N1 จัดเป็นงาน BSL-3 enhanced ขั้นตอนที่ก่อละอองทำใน Class II BSC ที่ผ่านการรับรอง ร่วมกับ PPE ระดับสูง เช่น PAPR Class III BSC ใช้กับเชื้อระดับ BSL-4 ใน cabinet laboratory' },

  // ─── Neuro / Vitamin Deficiency ──────────────────────────
  { id: 6250, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['neuro', 'AE'], type: 'mcq',
    q: 'ลูกไก่อายุ 1-3 wk, tremor + ataxia + opisthotonus, mortality 30%, morbidity 15%, ไม่มี gross lesion, เชื้อ',
    options: ['Newcastle disease', 'Infectious bronchitis', 'Inclusion body hepatitis', 'Avian Encephalomyelitis (AE)', 'Avian influenza'],
    answer: 3,
    explain: 'AE = Picornavirus (Tremovirus), "epidemic tremor" ใน chick 1-3 wk, vertical + horizontal, Dx: histopath (lymphocytic encephalitis), vaccine: live oral in pullets' },

  { id: 6251, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['neuro', 'vitamin'], type: 'mcq',
    q: 'polyneuritis/peripheral neuropathy ในไก่ที่กิน feed ขาด vitamin, เป็นตัวใด',
    options: ['Niacin', 'Retinol (A)', 'Thiamine (B1)', 'Riboflavin (B2)', 'Folic acid'],
    answer: 2,
    explain: 'Thiamine (B1) deficiency → polyneuritis (head retraction, leg paralysis "stargazing"), contaminated feed (thiaminase from raw fish/shellfish), Tx: thiamine HCl' },

  // ─── Respiratory ─────────────────────────────────────────
  { id: 6260, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['respi', 'ILT'], type: 'mcq',
    q: 'Infectious Laryngotracheitis (ILT), ไก่ตัวใหญ่ + bloody mucus + tracheal hemorrhagic plug, histopath พบ syncytial cells + intranuclear inclusion body, เชื้อ',
    options: ['Newcastle disease', 'Infectious bronchitis', 'Avian pox', 'Inclusion body hepatitis', 'Infectious laryngotracheitis'],
    answer: 4,
    explain: 'ILT = Gallid alphaherpesvirus 1, syncytia + Cowdry type A intranuclear inclusion bodies (eosinophilic), Tx: supportive, vaccine: CEO/TCO live, recombinant HVT-LT\n\n💡 Gallid herpesvirus 1' },

  { id: 6261, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['respi', 'IB'], type: 'mcq',
    q: 'broiler มี gasping, sneezing + drop in egg production (layer) + swollen kidney with urate accumulation, เชื้อ',
    options: ['Avian influenza', 'Newcastle disease', 'Mycoplasma gallisepticum', 'Infectious Bronchitis', 'ILT (laryngotracheitis)'],
    answer: 3,
    explain: 'IBV = avian coronavirus, respiratory + nephropathic + reproductive variants, "false layer" + thin-shelled egg, vaccine: H120, Ma5 (Mass) + 4/91, 793B (variant)' },

  { id: 6262, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['respi', 'mycoplasma'], type: 'mcq',
    q: 'CRD (Chronic Respiratory Disease) ในไก่ + airsacculitis + sinusitis, primary pathogen',
    options: ['Mycoplasma gallisepticum (MG)', 'Pasteurella multocida', 'Avibacterium paragallinarum', 'Bordetella avium', 'Salmonella'],
    answer: 0,
    explain: 'MG = primary CRD pathogen, combined with E. coli → airsacculitis, vaccine: F-strain, ts-11, 6/85, MG-free certification ของ breeder flock' },

  // ─── Duck เป็ด ────────────────────────────────────────────
  { id: 6270, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['duck','Riemerella'], type: 'mcq',
    q: 'เป็ด 4-6 wk, serositis (fibrinous pericarditis, perihepatitis) + ataxia + diarrhea, เชื้อ',
    options: ['Salmonellosis', 'Fowl cholera', 'New Duck Disease', 'Hypoglycemia', 'Botulism'],
    answer: 2,
    explain: 'Riemerella anatipestifer = "new duck disease" / "duck septicemia", Gram-neg rod, 4-6 wk peak, fibrinous polyserositis classic, Tx: enrofloxacin, amoxicillin, vaccine: bacterin' },

  { id: 6271, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['duck', 'plague'], type: 'mcq',
    q: 'duck plague (duck viral enteritis): adult duck sudden death + vascular eruption + diphtheritic membrane in esophagus/cloaca, เชื้อ',
    options: ['New duck syndrome', 'Duck plague', 'Aspergillosis', 'Duck viral enteritis (พ่นพ่นหลังเที่ยง)', 'Fowl cholera'],
    answer: 1,
    explain: 'Anatid alphaherpesvirus 1 = duck plague, waterfowl only, multi-organ hemorrhage + diphtheritic membrane GI, vaccine: live attenuated for breeder + ducklings\n\n💡 Anatid herpesvirus 1' },

  { id: 6272, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['duck', 'parvovirus'], type: 'mcq',
    q: 'duckling 1-3 wk, "Derzsy disease" (goose parvovirus), key signs: hepatitis + pneumonia + ascites, vaccine ป้องกันโดย',
    options: ['Marek\\\'s disease', 'Parvovirus', 'Aspergillosis', 'Pasteurellosis', 'Newcastle'],
    answer: 1,
    explain: 'Derzsy disease (goose/Muscovy duck parvovirus) → fatal hepatitis ใน young birds, vaccine breeders → MDA protect ducklings' },

  // ─── Vaccination ─────────────────────────────────────────
  { id: 6280, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['vaccine', 'newcastle'], type: 'mcq',
    q: 'Newcastle vaccine LIVE strain ที่นิยมในชนบทไทย (low virulence + ฉีดทาง drinking water/spray ได้)',
    options: ['Live MP strain', 'Live F strain (lentogenic)', 'Killed LaSota strain', 'Inactivated oil emulsion', 'Doyle\'s strain'],
    answer: 1,
    explain: 'F-strain / LaSota = lentogenic NDV, drinking water/spray vaccine, easy mass apply, revaccinate every 4-6 wk, ขาดเสริมด้วย killed oil emulsion สำหรับ breeders' },

  { id: 6281, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['vaccine','ibd'], type: 'mcq',
    q: 'IBD vaccine ในไก่อายุประมาณ 10-14 days, ป้องกัน "intermediate plus" strain ของ IBDV, sample',
    options: ['Marek\'s disease vaccine', 'Live intermediate IBD', 'Killed AE vaccine', 'Killed coryza vaccine', 'Combined IB+ND'],
    answer: 1,
    explain: 'IBD vaccine timing: ~10-14 d (after MDA wanes), intermediate or intermediate plus strain, breakthrough บ่อยถ้า MDA สูง' },

  // ─── Drugs ────────────────────────────────────────────────
  { id: 6290, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['drug', 'forbidden'], type: 'mcq',
    q: 'antibiotic ใดห้ามใช้ใน laying hen เพราะมี residue ใน egg + ผิด residue criteria EU/USA ',
    options: ['Tilmicosin', 'Amoxicillin', 'Doxycycline', 'Ampicillin', 'Sulfadimethoxine'],
    answer: 4,
    explain: 'Sulfa drug = withdrawal time นาน + residue ใน egg/meat, ห้ามใน laying hen actively producing eggs, Codex MRL strict, ใช้ tylosin/amoxicillin ที่มี residue สั้นกว่า' },

  { id: 6291, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['drug', 'mycoplasma'], type: 'mcq',
    q: 'antibiotic of choice สำหรับ Mycoplasma gallisepticum (cell wall-deficient) คือ',
    options: ['Amoxicillin (β-lactam)', 'Tylosin / Tilmicosin', 'Penicillin G', 'Cephalosporin', 'Bacitracin'],
    answer: 1,
    explain: 'Mycoplasma cell wall-deficient → ดื้อ β-lactam, macrolide (tylosin, tilmicosin), tetracycline, fluoroquinolone, pleuromutilin (tiamulin) ใช้ได้' },

  { id: 6292, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['drug', 'heat-stress'], type: 'mcq',
    q: 'heat stress ในไก่, เพิ่ม supplement ใดในน้ำดื่ม',
    options: ['Tylosin', 'Vitamin C', 'NaCl', 'Glucose', 'Skimmed milk'],
    answer: 1,
    explain: 'Vit C supplementation 200-400 mg/L ลด corticosterone + improve heat tolerance, electrolyte balance + slight cooling water + ventilation = heat stress mgmt\n\n💡 ascorbic acid' },

  // ─── Management ──────────────────────────────────────────
  { id: 6300, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['mgmt', 'nutrition', 'methionine'], type: 'mcq',
    q: 'broiler stunting growth (รุ่นเดียวกันโตไม่เท่า), feathering ผิดปกติ + skin scaling, suspect AA deficiency ใด',
    options: ['Lysine', 'Leucine', 'Alanine', 'Methionine', 'Tryptophan'],
    answer: 3,
    explain: 'Methionine = limiting AA #1 ใน corn-soy diet, stunting + poor feathering + impaired immune, supplementation DL-methionine สำคัญ' },

  { id: 6301, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['mgmt', 'rotation'], type: 'mcq',
    q: 'หลักการ "rotation program" ของ anticoccidial drug ใน broiler, ลด resistance ทำอย่างไร',
    options: ['Change drug seasonally (เปลี่ยนตามฤดู)', 'Change drug periodically (per cycle)', 'Use one drug from start to slaughter', 'Use drug with starter site, use another with grower', 'Use one drug from day 1 to withdrawal'],
    answer: 1,
    explain: 'Rotation program = เปลี่ยนชนิด anticoccidial ระหว่างฝูง/รอบการเลี้ยง (เช่น ทุก 4–6 เดือน) เพื่อลดการดื้อยา ส่วนการใช้ยาต่างชนิดใน starter กับ grower ภายในฝูงเดียวเรียก shuttle program' },

  { id: 6302, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['mgmt', 'fowlpox', 'vector'], type: 'mcq',
    q: 'fowl pox transmission หลักผ่าน',
    options: ['Direct contact', 'Aerosol/respiratory', 'Mosquitoes (Culex, Aedes)', 'Fecal-oral', 'Ingestion of contaminated feed'],
    answer: 2,
    explain: 'Fowlpox virus (avipoxvirus) → transmitted by mosquitoes (mech vector), cutaneous (dry) form vs diphtheritic (wet) form, vaccine: wing-web stab' },

  { id: 6303, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['mgmt', 'right-heart-failure'], type: 'mcq',
    q: 'broiler โต fast (modern strain) ตายฉับพลัน + ascites + hepatomegaly + pulmonary hypertension, suspect',
    options: ['Left-sided heart failure', 'Right-sided heart failure', 'Septic shock', 'Cardiac tamponade', 'Hepatic failure'],
    answer: 1,
    explain: 'Ascites syndrome = right HF จาก pulmonary hypertension (cor pulmonale), risk: cold, high altitude, fast growth, key: ascitic fluid + RV hypertrophy + liver congestion' },

  // ─── Reproduction (Laying Hen) ───────────────────────────
  { id: 6310, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['repro', 'sperm-storage'], type: 'mcq',
    q: 'ตำแหน่งเก็บ sperm storage ใน reproductive tract ของแม่ไก่คือ',
    options: ['Isthmus', 'Magnum', 'Uterus', 'Vagina', 'Cloaca'],
    answer: 3,
    explain: 'Sperm storage tubules อยู่ที่ utero-vaginal junction, เก็บ sperm 2-4 wk → fertilize succession ของ ova, 1 mating → fertile eggs ได้ ~10-14 d\n\n💡 utero-vaginal junction, sperm storage tubules' },

  { id: 6311, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['repro', 'magnum', 'albumen'], type: 'mcq',
    q: 'ส่วนของ oviduct ที่หลั่ง egg white (albumen) คือ',
    options: ['Infundibulum', 'Magnum', 'Isthmus', 'Uterus (shell gland)', 'Vagina'],
    answer: 1,
    explain: 'Magnum = secrete egg white albumen (~3 hours), Infundibulum = fertilization, Isthmus = shell membrane, Uterus = shell + plumping fluid (~20 hours longest)' },

  { id: 6312, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['repro', 'shell', 'calcium'], type: 'mcq',
    q: 'soft-shelled egg / thin shell ใน laying hen, supplement ใดสำคัญที่สุด',
    options: ['Choline + Biotin', 'Calcium + Phosphorus + Vit D3', 'Folate + Vitamin B12', 'Methionine + Lysine', 'Riboflavin + Niacin'],
    answer: 1,
    explain: 'Eggshell = 95% CaCO3, ต้อง Ca 4% in diet (LARGE particle limestone "หินปูนขนาดใหญ่" → slow release), Vit D3 + P ratio, sun exposure ก็ช่วย' },

  // ─── Calculations ────────────────────────────────────────
  { id: 6320, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['calc', 'fertility'], type: 'mcq',
    q: 'จัด egg breakout: 250 eggs set, 10 unfertile (no embryonic dev), 30 early embryonic dead, 10 late dead, % fertility คือ',
    options: ['80%', '88%', '92%', '96%', '100%'],
    answer: 3,
    explain: '% fertility = (set - infertile) / set × 100 = (250-10)/250 × 100 = 96%, DDx % hatchability = hatched/fertile, check ที่ candle day 7-14' },

  { id: 6321, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['calc', 'disinfectant'], type: 'mcq',
    q: 'เตรียม disinfectant 200 ppm ใน 10,000 L, ต้องใช้ stock 100% (1 g/g) กี่ kg',
    options: ['0.2 kg', '2 kg', '20 kg', '200 kg', '0.02 kg'],
    answer: 1,
    explain: '200 ppm = 200 mg/L, 10,000 L × 200 mg/L = 2,000,000 mg = 2,000 g = 2 kg, ppm = mg/L for water dilution' },

  { id: 6322, subject: 'vca', topic: 'poultry', year: 5, source: SRC,
    tags: ['calc', 'dose'], type: 'mcq',
    q: 'tylosin powder 5 g/kg น้ำหนัก feed, ไก่ 1,000 ตัว, กินเฉลี่ย 100 g feed/day/ตัว, ใช้ tylosin กี่ kg/day',
    options: ['0.5 kg', '1 kg', '2 kg', '5 kg', '10 kg'],
    answer: 0,
    explain: '1,000 birds × 100 g/day = 100,000 g = 100 kg feed/day, tylosin 5 g/kg feed × 100 kg = 500 g = 0.5 kg/day' },

  // ═══════════════════════════════════════════════════════════
  // 🐖 SWINE — หมู (~50 Qs from 18 pages)
  // ═══════════════════════════════════════════════════════════

  // ─── Parasite ─────────────────────────────────────────────
  { id: 6401, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['parasite', 'trichinella', 'zoonosis'], type: 'mcq',
    q: 'หมูที่กิน garbage หรือ raw meat อาจเป็น parasite ที่มี infective stage = encysted larva ใน muscle, เชื้อ',
    options: ['Ascaris suum', 'Isospora suis', 'Trichuris suis', 'Trichinella spiralis', 'Stephanurus dentatus'],
    answer: 3,
    explain: 'Trichinella spiralis = encysted L1 larva ใน skeletal muscle (esp. diaphragm/tongue), zoonotic via undercooked pork → human myositis + periorbital edema, prevention: cook >71°C, freeze -25°C 10d' },

  { id: 6402, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['parasite','Ascaris','liver'], type: 'mcq',
    q: 'หมู finishing slaughter พบ "milk spots" บนตับ (white fibrotic foci), suspect',
    options: ['Ascaris suum', 'Trichuris suis', 'Taenia solium', 'Strongyloides ransomi', 'Trichinella spiralis'],
    answer: 0,
    explain: 'Ascaris larva migrate ผ่าน liver → "milk spots" (lymphocytic infiltration → fibrosis) → liver condemnation, adult worm ใน intestine, Tx: levamisole, ivermectin, most economically important parasite\n\n💡 larval migration' },

  { id: 6404, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['parasite', 'isospora', 'piglet'], type: 'mcq',
    q: 'ลูกหมู 5-15 วัน ถ่ายเหลวสีเหลือง, histopath jejunum: villous atrophy + intracytoplasmic schizonts, Tx ที่เลือก',
    options: ['Toltrazuril oral', 'Amoxicillin oral', 'Ivermectin ฉีด', 'Praziquantel oral', 'Albendazole oral'],
    answer: 0,
    explain: 'Isospora suis = neonatal swine coccidiosis, suckling 5-15 d, Tx: toltrazuril 20 mg/kg single oral dose at 4-5 days (D4-D5) = standard prevention/early treatment' },

  // ─── Virus ────────────────────────────────────────────────

  { id: 6411, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['virus', 'PRRS', 'target-cell'], type: 'mcq',
    q: 'PRRS virus (arterivirus) target cell หลักคือ',
    options: ['Macrophage', 'T cell', 'B cell', 'Neutrophil', 'Endothelial cell'],
    answer: 0,
    explain: 'PRRSV ติด pulmonary alveolar macrophage (PAM) ผ่าน CD163/CD169 receptor → impaired phagocytosis → 2° bacterial pneumonia, target cell = macrophage\n\n💡 esp. pulmonary alveolar macrophage' },

  { id: 6412, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['virus', 'PCVAD', 'PMWS'], type: 'mcq',
    q: 'หมู 5-12 wk wasting + dyspnea + jaundice, histopath: lymphoid depletion + intracytoplasmic basophilic inclusion bodies, เชื้อ',
    options: ['Porcine adenovirus', 'Porcine coronavirus', 'Porcine circovirus 2', 'Paramyxovirus (PMV)', 'Porcine reovirus'],
    answer: 2,
    explain: 'PCVAD/PMWS = PCV2, classic triad: clinical wasting + lymphoid depletion + PCV2 IHC+ in tissue, vaccine ลด PMWS อย่างมีนัยสำคัญตั้งแต่ 2006' },

  { id: 6413, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['virus', 'parvovirus', 'SMEDI'], type: 'mcq',
    q: 'แม่หมูคลอดมี total litter alive 11 + mummified fetus ~12% (varying sizes), เชื้อ',
    options: ['Porcine parvovirus', 'FMD (ปากเท้าเปื่อย)', 'Swine influenza', 'Swine pox virus', 'Erysipelothrix'],
    answer: 0,
    explain: 'PPV → SMEDI (Stillbirth + Mummification + Embryonic death + Delayed return + Infertility), pathognomonic = mummified fetus ของขนาดต่างๆ ใน litter เดียว (varying CR length)' },

  { id: 6414, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['virus', 'PED', 'piglet'], type: 'mcq',
    q: 'ลูกหมู <1 wk diarrhea (yellow watery) + vomiting + dehydration, mortality 50-100%, histopath: villous atrophy + crypt elongation, ตรวจอุจจาระด้วย RT-PCR พบ PEDV, เชื้อ',
    options: ['การติดเชื้อ Salmonella', 'Coccidiosis (บิด)', 'Hepatonecrosis', 'การติดเชื้อ TGE', 'Porcine epidemic diarrhea'],
    answer: 4,
    explain: 'PEDV (Alphacoronavirus) ทำให้ท้องเสียรุนแรง อาเจียน และ villous atrophy ในลูกสุกรดูดนม อัตราตายสูงในฝูงที่ไม่มีภูมิ อาการแยกจาก TGE ไม่ได้ ต้องยืนยันด้วย PCR' },

  { id: 6415, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['virus', 'mulberry-heart'], type: 'mcq',
    q: 'หมูโตเร็ว สดๆ ตายฉับพลัน, necropsy: heart มี mottled "mulberry" appearance + epicardial petechiae, สาเหตุ',
    options: ['Foot and mouth disease', 'Mulberry heart disease', 'PRRS', 'Pseudorabies', 'African swine fever'],
    answer: 1,
    explain: 'Mulberry heart disease = Vit E/Se deficiency → cardiac myocyte necrosis, epicardial hemorrhages "mulberry" pattern, prevention: dietary Vit E + Se, post-mortem diagnosis\n\n💡 Vitamin E + Selenium deficiency' },

  // ─── Skin ─────────────────────────────────────────────────
  { id: 6420, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['skin', 'erysipelas', 'diamond'], type: 'mcq',
    q: 'หมูอายุ 4 เดือน, acute fever + diamond rhomboid skin lesion (pink-purple), เชื้อ + Tx',
    options: ['Brucellosis, doxycycline', 'Colibacillosis, enrofloxacin', 'Leptospirosis, streptomycin', 'Erysipelothrix rhusiopathiae, penicillin G', 'Streptococcosis, amoxicillin'],
    answer: 3,
    explain: 'Erysipelothrix rhusiopathiae, Gram+ rod, diamond skin lesion = pathognomonic, acute septicemia → arthritis (chronic) → endocarditis, penicillin G = drug of choice, vaccine prevention' },

  // ─── Neuro ────────────────────────────────────────────────
  { id: 6430, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['neuro','edema-disease','stec'], type: 'mcq',
    q: 'ลูกหมู post-weaning (3-6 wk), acute eyelid + larynx edema + ataxia + sudden death, histopath mesocolon: edema, เชื้อ',
    options: ['Salt poisoning', 'Edema disease', 'Glasser\\\'s disease', 'Streptococcus suis', 'Pseudorabies'],
    answer: 1,
    explain: 'Edema disease = STEC O139 (Shiga toxin Stx2e), post-weaning, classic eyelid edema + neuro, Tx: lower feed intake 24h + electrolytes + antibiotic, vaccine: F18-Stx2e\n\n💡 Shiga toxin-producing E. coli, STEC F18' },

  { id: 6432, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['neuro','Glasser','polyserositis'], type: 'mcq',
    q: 'หมู 4-8 wk fibrinous polyserositis (pericarditis + peritonitis + pleuritis + meningitis), CAMP test+, เชื้อ',
    options: ['Klebsiella pneumoniae', 'Glaesserella parasuis', 'Bordetella bronchiseptica', 'Escherichia coli', 'Pasteurella multocida'],
    answer: 1,
    explain: 'Glasser\'s disease = G. parasuis (เดิมชื่อ Haemophilus parasuis, renamed 2020), "5S" = Septicemia + Polyserositis + Polyarthritis + Stress-trigger + Sudden death, 4-8 wk post-weaning, NAD-dependent (V factor)' },

  // ─── Respiratory ─────────────────────────────────────────

  { id: 6442, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['respi', 'AR', 'atrophic-rhinitis'], type: 'mcq',
    q: 'หมูสาว 4-5 เดือน, sneeze + bloody nasal discharge + lateral snout deviation, slaughter: turbinate atrophy, เชื้อ',
    options: ['Pasteurellosis', 'Bordetella alone', 'Streptococcosis', 'Glasser\\\'s disease', 'PRRS'],
    answer: 0,
    explain: 'Atrophic rhinitis (progressive) = toxigenic Pm (PMT toxin) + B. bronchiseptica, turbinate atrophy + facial deformity, vaccine: PMT toxoid recombinant in sow → colostral protection\n\n💡 toxigenic Pasteurella multocida + Bordetella bronchiseptica' },

  // ─── GI / Enteric ────────────────────────────────────────
  { id: 6450, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['gi', 'lawsonia', 'PE'], type: 'mcq',
    q: 'หมู 8-20 wk, "garden hose" thickened ileum + dark melena, histopath: curved bacteria in apical cytoplasm of crypt epithelium, เชื้อ',
    options: ['Salmonella choleraesuis', 'Brachyspira hyodysenteriae', 'Lawsonia intracellularis', 'Clostridium perfringens C', 'PED'],
    answer: 2,
    explain: 'L. intracellularis = proliferative enteropathy (PE/ileitis), obligate intracellular curved rod, acute (PHE) = hemorrhagic, chronic (PIA) = thickened "garden hose" ileum, Tx: tylosin, lincomycin, tiamulin' },

  { id: 6452, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['gi', 'salmonella', 'septicemia'], type: 'mcq',
    q: 'หมู 4-6 mo สูดสำลี, septicemia + cyanotic ears + splenomegaly + multifocal hepatic necrosis, เชื้อ',
    options: ['Salmonella Hadar', 'Salmonella Anatum', 'Salmonella Enteritidis', 'Salmonella Choleraesuis', 'Salmonella Typhimurium'],
    answer: 3,
    explain: 'S. Choleraesuis = pig-adapted septicemic form, "blue ear" + DDx CSF (turkey egg kidney, button ulcer), Tx: ceftiofur, fluoroquinolone, S. Typhimurium = enteric form (vs septicemic)' },

  { id: 6453, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['gi', 'gastric-ulcer', 'pars-esophagea'], type: 'mcq',
    q: 'หมู finishing ตายฉับพลัน กระเพาะมีเลือดในลูเมน แผลในกระเพาะของสุกรพบบ่อยที่สุดที่ตำแหน่งใด',
    options: ['Body portion ulcer', 'Pars esophagea ulcer', 'Diverticulum ventriculi', 'Pyloric ulcer', 'Cardiac ulcer'],
    answer: 1,
    explain: 'Gastric ulcer ในสุกรเกิดที่ pars esophagea (ส่วน squamous ที่ไม่มีต่อม) ปัจจัยเสี่ยงหลักคืออาหารบดละเอียด (เฉลี่ยต่ำกว่าประมาณ 700 μm) การอดอาหารเป็นช่วง และความเครียด ป้องกันด้วยอาหารบดหยาบขึ้น (roller mill) ให้อาหารต่อเนื่อง และลดความเครียด' },

  { id: 6454, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['gi', 'rotavirus'], type: 'mcq',
    q: 'ลูกหมูดูดนม + post-wean diarrhea ~ABO blood-tinged, ไม่มี aerobiosis (ทำให้แยกง่ายจาก E. coli), เชื้อ',
    options: ['Rotavirus', 'PED', 'E. coli (ETEC)', 'Clostridium perfringens C', 'Coccidia'],
    answer: 3,
    explain: 'C. perfringens type C ทำให้เกิด hemorrhagic necrotic enteritis ในลูกหมูดูดนมอายุ 1 ถึง 3 วัน ท้องเสียปนเลือดและตายเร็ว ป้องกันด้วยวัคซีน toxoid ในแม่สุกร ส่วน rotavirus ทำให้ท้องเสียเป็นน้ำ ไม่ปนเลือด' },

  // ─── Lab Diagnosis ────────────────────────────────────────
  { id: 6460, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['lab', 'PRRS', 'PCR'], type: 'mcq',
    q: 'PRRS sample collection ที่ herd-level surveillance สะดวกที่สุดและ representative คือ',
    options: ['Skin scraping', 'Oral fluids', 'Serum (jugular)', 'Lung tissue', 'Cerebrospinal fluid'],
    answer: 1,
    explain: 'Oral fluids/rope-chew = pen-level surveillance, 30-50 pigs share rope → composite sample, cheaper + ethical, standard in modern PRRS monitoring, qPCR or sequencing (ORF5) for strain typing\n\n💡 rope-chew sample' },

  { id: 6461, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['lab', 'EU', 'strain-typing'], type: 'mcq',
    q: 'แยก PRRS Type 1 (EU) จาก Type 2 (NA/HP-PRRSV) ใน routine lab ใช้',
    options: ['Virulent factor assay', 'Nucleotide sequencing of ORF5', 'Origin of virus', 'Surface antigen ELISA', 'Hemagglutination'],
    answer: 1,
    explain: 'PRRSV-1 (EU, Lelystad-like) และ PRRSV-2 (NA รวม HP-PRRSV ที่ระบาดในจีนตั้งแต่ 2006) แยกกันได้ด้วย RT-PCR เฉพาะ genotype และการหาลำดับเบส ORF5/ORF7 ร่วมกับ phylogenetic analysis ในไทยพบ PRRSV-2 เป็นหลัก' },

  // ─── Drugs / Vaccines ────────────────────────────────────
  { id: 6470, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['drug', 'mycoplasma'], type: 'mcq',
    q: 'หมูคลินิก mycoplasma hyopneumoniae, antibiotic ใดเลือกใช้',
    options: ['Tiamulin', 'Amoxicillin', 'Ampicillin', 'Cephalexin', 'Penicillin G'],
    answer: 0,
    explain: 'Mycoplasma cell wall-deficient → ดื้อ β-lactam, tiamulin/valnemulin (pleuromutilin) + macrolide (tylosin/tilmicosin/tylvalosin) + tetracycline (chlortetracycline/doxy) ใช้ได้' },

  { id: 6471, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['drug', 'piglet', 'iron'], type: 'mcq',
    q: 'ลูกหมูดูดนม 3-5 วัน, supplement สำคัญที่ป้องกัน anemia ของลูกหมู, ฉีด',
    options: ['Vitamin supplement', 'Sodium acetate', 'Ivermectin ฉีด', 'Iron dextran IM', 'Ferrous sulfate'],
    answer: 3,
    explain: 'ลูกสุกรดูดนมขาดเหล็กง่ายเพราะสำรองเหล็กต่ำ นมแม่มีเหล็กน้อย และโตเร็ว ทำให้เกิด microcytic hypochromic anemia; มาตรฐานคือฉีด iron dextran 200 mg Fe IM ภายใน 2–3 วันแรกหลังคลอด' },

  // ─── Management / Reproduction ───────────────────────────
  { id: 6480, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['mgmt', 'sow', 'farrowing-rate'], type: 'mcq',
    q: 'parameter ที่บ่งชี้ประสิทธิภาพ reproduction ของ sow herd ที่สำคัญที่สุด',
    options: ['Litter size (born alive)', 'Farrowing rate (จำนวนแม่คลอด/แม่ผสม)', 'Pseudopregnancy', 'Irregular estrus return', 'Wean to first service interval'],
    answer: 1,
    explain: 'Farrowing rate = farrowing/services × 100, target >85%, indicator ของ overall sow productivity, ลดได้ถ้า PRRS, parvovirus, lepto control ได้ดี' },

  { id: 6481, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['mgmt', 'wean', 'PWSI'], type: 'mcq',
    q: 'PWSI (Prolonged Wean to first Service Interval) สาเหตุที่พบบ่อยที่สุด',
    options: ['BCS ต่ำเกินไปตอนหย่านม', 'การติดเชื้อ PRRS', 'สารพิษ Mycotoxin', 'เชื้อ Parvovirus', 'โรค Erysipelas'],
    answer: 0,
    explain: 'BCS <2.5 at weaning → energy deficit → delay return to estrus, target BCS 3-3.5 throughout cycle, PWSI affect annual productivity (litters/sow/year)' },

  { id: 6483, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['mgmt', 'colostrum', 'IgG'], type: 'mcq',
    q: 'ลูกหมูแรกเกิดต้องได้ colostrum ภายใน, กี่ ชม. หลังคลอดเพื่อ adequate IgG transfer',
    options: ['1 ชม.', '6 ชม.', '12 ชม.', '24 ชม.', '48 ชม.'],
    answer: 1,
    explain: 'Gut closure ใน piglet เริ่มลด IgG absorption หลัง 6-12 ชม. → ปิด completely ที่ 24 ชม., ต้องดูดนมแรกภายใน 6 ชม., target serum IgG >10 mg/mL ใน 1 wk' },

  // ─── Theriology / Reproduction Detail ─────────────────────

  { id: 6491, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['repro', 'PMSG', 'estrus-induction'], type: 'mcq',
    q: 'การ induce estrus ในแม่หมูสาวที่ไม่เป็นสัด นิยมใช้',
    options: ['hCG alone', 'GnRH alone', 'Progesterone', 'PG600', 'Estrogen'],
    answer: 3,
    explain: 'PG600 (Pregnant Mare Serum Gonadotropin + hCG) = standard estrus induction in gilt, PMSG = FSH-like (follicular dev) + hCG = LH-like (ovulation), estrus 3-7 days post injection\n\n💡 PMSG 400 IU + hCG 200 IU' },

  { id: 6492, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['repro', 'placentation', 'diffuse'], type: 'mcq',
    q: 'รกของหมู (placentation type) เป็น',
    options: ['Cotyledonary placenta', 'Diffuse epitheliochorial', 'Discoid placenta', 'Zonary placenta', 'Hemochorial placenta'],
    answer: 1,
    explain: 'Pig placenta = diffuse epitheliochorial (6 layers between maternal-fetal blood), ไม่มี IgG transfer in utero → 100% colostrum dependent (cf human hemochorial = transplacental IgG transfer)' },

  { id: 6493, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['repro', 'gestation', 'rule'], type: 'mcq',
    q: 'หมูตั้งท้อง, "3-3-3 rule" (3 เดือน 3 อาทิตย์ 3 วัน) ระยะเวลา',
    options: ['90 days', '105 days', '114 days', '120 days', '150 days'],
    answer: 2,
    explain: '"3-3-3 rule" = 3 mo + 3 wk + 3 d = 90+21+3 = 114 days, pig gestation period, range 112-118 d normal, prepare farrowing crate by day 110' },

  // ─── Calculations / Drug Dose ────────────────────────────
  { id: 6500, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['calc', 'amoxicillin', 'feed'], type: 'mcq',
    q: 'ผสม amoxicillin 50% (กิน 10 mg/kg) ใน feed, หมู 1,000 kg น้ำหนักรวม กินอาหาร 250 ppm, ใช้ amoxicillin power กี่กรัม',
    options: ['125 g', '250 g', '500 g', '750 g', '1,000 g'],
    answer: 2,
    explain: 'อาหาร 1,000 kg ผสมยา 250 ppm ต้องใช้ตัวยา 250 mg/kg คูณ 1,000 kg เท่ากับ 250 g เมื่อผลิตภัณฑ์เป็น amoxicillin 50% ต้องชั่งผง 500 g' },

  { id: 6501, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['calc', 'colistin', 'ppm'], type: 'mcq',
    q: 'colistin 100 mg/g, ผสมใน 2 ตัน (2,000 kg) feed, ความเข้มข้นเท่าไหร่ ppm',
    options: ['100 ppm', '200 ppm', '500 ppm', '1,000 ppm', '10,000 ppm'],
    answer: 0,
    explain: 'ผง colistin 100 mg/g จำนวน 2 kg มีตัวยา 200 g ผสมในอาหาร 2,000 kg ได้ 200,000 mg/2,000 kg เท่ากับ 100 mg/kg หรือ 100 ppm' },

  { id: 6502, subject: 'vca', topic: 'swine', year: 5, source: SRC,
    tags: ['calc', 'farrowing-rate'], type: 'mcq',
    q: 'ฟาร์ม sow 1,000 ตัว, breeding cycle 5 mo (1.92 litters/sow/year), farrowing rate 80%, จำนวน sow farrow ปีละกี่ตัว',
    options: ['1,800', '1,920', '2,222', '2,400', '3,333'],
    answer: 1,
    explain: 'รอบการผลิต 5 เดือนได้ 12/5 = 2.4 รอบต่อแม่ต่อปี คูณ farrowing rate 80% ได้ 1.92 ครอกต่อแม่ต่อปี แม่สุกร 1,000 ตัวจึงคลอด 1,920 ครั้งต่อปี' },

  // ═══════════════════════════════════════════════════════════
  // 🐎 EQUINE — ม้า (~45 Qs from 18 pages)
  // ═══════════════════════════════════════════════════════════

  // ─── Parasite ─────────────────────────────────────────────
  { id: 6601, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['parasite', 'strongylus', 'colic'], type: 'mcq',
    q: 'Strongylus vulgaris larval migration ทำให้เกิด arteritis ที่หลอดเลือดใด, ก่อ thromboembolic colic',
    options: ['หลอดเลือดที่ปอด', 'หลอดเลือด Portal vein', 'บริเวณรอบไต (perirenal)', 'เยื่อบุกระเพาะ', 'Cranial mesenteric artery'],
    answer: 4,
    explain: 'S. vulgaris L4 larva migrate ขึ้นไปที่ cranial mesenteric artery (CMA) → endarteritis + thromboemboli → ischemic colitis, "verminous arteritis" classic equine colic cause' },

  { id: 6603, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['parasite', 'parascaris', 'foal'], type: 'mcq',
    q: 'ลูกม้า 10 ดือน, severe colic + intestinal impaction, necropsy: long large nematode in small intestine, เชื้อ',
    options: ['Oxyuris equi', 'Habronema muscae', 'Strongyloides westeri', 'Parascaris equorum', 'Strongylus edentatus'],
    answer: 3,
    explain: 'Parascaris equorum = ascarid ใน foal, severe burden → impaction colic / intestinal rupture, Tx: cautious deworm (mass die-off → impaction), prophylaxis fenbendazole staged' },

  // ─── Virus ────────────────────────────────────────────────

  { id: 6611, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['virus', 'EIA', 'coggins'], type: 'mcq',
    q: 'ม้ามีอาการ pale + icteric + hemorrhagic foci, Coggins test positive, vector ของโรคนี้',
    options: ['Tabanus spp.', 'Ixodes', 'Rhipicephalus', 'Musca spp.', 'Anopheles'],
    answer: 0,
    explain: 'EIA (Equine Infectious Anemia) = Lentivirus, vector: blood-feeding flies (Tabanus, Stomoxys) mechanical, Coggins test (AGID) = gold standard, no vaccine, positive horses → quarantine/euthanize\n\n💡 horse fly' },

  { id: 6612, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['virus', 'EIA', 'hypersensitivity'], type: 'mcq',
    q: 'EIA pathogenesis, hypersensitivity type ใดที่ทำให้ hemolytic anemia',
    options: ['Type I (IgE)', 'Type II (cytotoxic)', 'Type III (immune complex)', 'Type IV (cell-mediated)', 'No hypersensitivity'],
    answer: 1,
    explain: 'Type II hypersensitivity ใน EIA, viral antigen adsorbed to RBC → Ab + complement → intravascular hemolysis + extravascular phagocytosis, cyclic anemia + thrombocytopenia + fever' },

  // ─── Bacteria ─────────────────────────────────────────────
  { id: 6620, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['bacteria', 'strangles'], type: 'mcq',
    q: 'ลูกม้า 4 เดือน, fever + lymphadenitis ที่ submandibular + retropharyngeal LN abscess + nasal discharge, Gram+ cocci pairs/chains, β-hemolytic, coagulase-neg, เชื้อ',
    options: ['Staphylococcus aureus', 'Streptococcus equi (subsp. equi)', 'Rhodococcus equi', 'Corynebacterium pseudotuberculosis', 'Pseudomonas'],
    answer: 1,
    explain: 'Strangles = S. equi subsp. equi, classic cervical LN abscess + nasal discharge + fever, Tx: penicillin (controversial, only early or late after abscess drain), vaccine: SC+intranasal, "guttural pouch empyema" complication' },

  { id: 6621, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['bacteria', 'tetanus'], type: 'mcq',
    q: 'ม้าได้รับโลหะเหลม ผ่านทาง 7 วันก่อน + ตอนนี้มี muscle spasm + masseter trismus + hyperesthesia + reluctant to walk, เชื้อ',
    options: ['Tetanus (Clostridium tetani)', 'Japanese encephalitis', 'Streptococcus meningitis', 'Equine encephalitis', 'Equine herpesvirus 1 (EHV-1)'],
    answer: 0,
    explain: 'Tetanus = C. tetani neurotoxin (tetanospasmin), puncture wound site, spastic paralysis, sawhorse stance + lockjaw + 3rd eyelid prolapse, Tx: TAT antitoxin + penicillin + supportive, prevention: tetanus toxoid every 1-3 yrs' },

  // ─── Respiratory ──────────────────────────────────────────

  // ─── GI / Colic ───────────────────────────────────────────
  { id: 6640, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['gi', 'wolf-tooth'], type: 'mcq',
    q: 'wolf tooth ในม้า, ตำแหน่ง',
    options: ['First incisor (I1)', 'Third incisor (I3)', 'Canine', 'First premolar (PM1)', 'First molar (M1)'],
    answer: 3,
    explain: 'Wolf tooth = vestigial PM1 (105/205/305/405 Triadan), มักรบกวน bit → behavior issue, removal common, ไม่ใช่ canine (tush ของ stallion 5-yr-old), ไม่ใช่ incisor' },

  { id: 6642, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['gi', 'choke', 'muscle-relaxant'], type: 'mcq',
    q: 'ม้าได้กินเลี้ยงรา หญ้าแห้ง ไม่ดื่มน้ำ + bloating, suspect choke (esophageal obstruction), first line treatment',
    options: ['Endoscopy', 'Buscopan + sedation', 'Forced fluid', 'Antibiotics first', 'Fluid only'],
    answer: 1,
    explain: 'Choke = esophageal obstruction, sedate (xylazine) + buscopan (smooth muscle relaxant) → ลด spasm รอ food bolus หลุดเอง, ถ้าไม่ดี → nasogastric tube + warm water lavage, complication: aspiration pneumonia' },

  { id: 6643, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['gi', 'sand-colic'], type: 'mcq',
    q: 'sand colic ในม้า ตำแหน่งสะสม sand บ่อยสุด',
    options: ['Pyloric sphincter', 'Gallbladder (no — horses don\\\'t have gallbladder)', 'Ascending colon', 'Stomach', 'Rectum'],
    answer: 2,
    explain: 'Sand accumulate ที่ ventral colon (esp. pelvic flexure transition zone), gravity-dependent + slow transit, Dx: fecal sedimentation + abdominal radiograph, Tx: psyllium + mineral oil, prevention: hay rack (no ground feeding)\n\n💡 right + left ventral' },

  // ─── Lameness / Lameness Workup ──────────────────────────
  { id: 6650, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['lameness', 'tendinitis', 'SDFT'], type: 'mcq',
    q: 'ม้าวิ่งแข่งมีอาการขาเป๋ + swelling เห็นชัดที่ palmar metacarpus (tendon "bowed"), Dx',
    options: ['Suspensory ligament desmitis', 'Sesamoid bone fracture', 'Deep digital flexor tendinitis', 'Splint bone (MC II/IV) fracture', 'Superficial digital flexor tendinitis'],
    answer: 4,
    explain: 'SDF tendinitis = "bowed tendon" = #1 racehorse injury, ultrasound show core lesion, Tx: rest 3-6 mo + controlled exercise + biotech (PRP, stem cell), NSAID + cryotherapy acute\n\n💡 SDFT' },

  { id: 6651, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['lameness', 'laminitis'], type: 'mcq',
    q: 'ม้าหลังจาก carbohydrate overload + acute lameness "walking on eggs" + bounding digital pulse, pathophysiology',
    options: ['Joint infection', 'Carpal arthritis', 'Wound', 'Laminitis', 'Navicular disease'],
    answer: 3,
    explain: 'Laminitis = inflammation of laminae (sensitive→insensitive) → P3 rotation/sinking, risk: Cushing\'s (PPID), grain overload, endotoxemia, diagnosis: clinical + radiograph (P3 angle), Tx: cryotherapy + frog support + NSAID\n\n💡 lamellar inflammation' },

  { id: 6652, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['lameness', 'navicular'], type: 'mcq',
    q: '"Toe elevation test" ใน lameness exam ม้า, positive = chronic pain ที่ตำแหน่งใด',
    options: ['Carpus (knee)', 'Hock (tarsus)', 'Navicular bone', 'Stifle', 'Sole bruising'],
    answer: 2,
    explain: 'Toe elevation/extension test = stretch deep digital flexor tendon over navicular bone → positive ↔ navicular syndrome, also "hoof tester" + heel wedge test, MRI definitive' },

  { id: 6653, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['lameness', 'roaring', 'laryngeal-hemiplegia'], type: 'mcq',
    q: 'ม้าวิ่งแล้วได้ยินเสียง "roaring" หายใจเข้า, ส่งกล้องตรวจ larynx ด้วย endoscope, เป็น',
    options: ['Tracheal collapse', 'Aspiration pneumonia', 'Guttural pouch tympany', 'Left laryngeal hemiplegia (roarer)', 'Exercise-induced pulmonary hemorrhage'],
    answer: 3,
    explain: 'Left laryngeal hemiplegia (recurrent laryngeal neuropathy) ทำให้ arytenoid ด้านซ้ายไม่ abduct เกิดเสียง roaring ขณะหายใจเข้าตอนออกกำลัง; Tx หลัก: prosthetic laryngoplasty (tie-back) ± ventriculectomy/ventriculocordectomy ส่วน tie-forward ใช้กับ DDSP' },

  // ─── Diagnostic / Lab ─────────────────────────────────────
  { id: 6660, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['lab', 'oxyuris', 'scotch-tape'], type: 'mcq',
    q: 'การวินิจฉัย Oxyuris equi (pinworm) ที่แม่นยำสุดคือ',
    options: ['Skin biopsy', 'Hair pick', 'Rectal swab', 'Skin scraping', 'Scotch tape test'],
    answer: 4,
    explain: 'Scotch tape test = press tape ที่ perianal area → ไข่ติดเข้าตัว → microscopy, ไข่ Oxyuris มี operculum + asymmetric flat shape, fecal exam ความไวต่ำ (ไข่ไม่ขับใน feces ปกติ)' },

  { id: 6661, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['lab', 'EIA', 'coggins'], type: 'mcq',
    q: 'gold standard test สำหรับ EIA (Equine Infectious Anemia) ที่ยอมรับ regulatory ทั่วโลก',
    options: ['Hemagglutination assay (HA)', 'Hemagglutination inhibition (HI)', 'Immunoprecipitation', 'Coggins test', 'ELISA'],
    answer: 3,
    explain: 'Coggins test = AGID (Agar Gel ImmunoDiffusion) ใช้มาตั้งแต่ 1970s, gold standard regulatory, ELISA sensitive แต่ confirm by AGID, positive → quarantine/euthanize (no Tx)\n\n💡 Agar gel immunodiffusion / AGID' },

  // ─── Vaccine ──────────────────────────────────────────────
  { id: 6670, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['vaccine', 'tetanus'], type: 'mcq',
    q: 'ม้าตัวเมียที่ตั้งท้อง, prevention tetanus ใน foal โดย',
    options: ['ฉีด penicillin SC ในแม่', 'ฉีด tetanus antitoxin (TAT) อย่างเดียว', 'ฉีด tetanus toxoid ในแม่ก่อนคลอด', 'ไม่จำเป็น เพราะลูกม้าอายุน้อย', 'ฉีดในลูกม้าเองเลย 1 เดือน'],
    answer: 2,
    explain: 'Tetanus toxoid ในแม่ pregnant 4-6 wk pre-foaling → colostrum antibody to foal, foal first vaccine 4-6 mo (after MDA wanes), adult booster annually, vaccine cheap + effective' },

  { id: 6671, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['vaccine', 'core'], type: 'mcq',
    q: 'core vaccine สำหรับม้าตาม AAEP (US) คือ (multiple — เลือกที่ครบ)',
    options: ['Tetanus + EEE/WEE + WNV + Rabies', 'Tetanus เพียงอย่างเดียว', 'Influenza เพียงอย่างเดียว', 'Strangles + EHV เท่านั้น', 'ไม่จำเป็นต้องฉีดวัคซีน'],
    answer: 0,
    explain: 'AAEP core vaccines: Tetanus + EEE/WEE encephalitis + West Nile virus + Rabies, risk-based: Influenza + EHV-1/4 + Strangles + Botulism + Potomac horse fever (region-specific)' },

  // ─── Drugs / Anesthesia ──────────────────────────────────

  { id: 6682, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['drug', 'streptococcus', 'penicillin'], type: 'mcq',
    q: 'ม้าเป็น Streptococcus equi (strangles), antibiotic of choice',
    options: ['Erythromycin', 'IV penicillin G', 'Tetracycline', 'Ceftiofur', 'Trimethoprim-sulfa'],
    answer: 1,
    explain: 'S. equi sensitive ต่อ penicillin G, IV/IM 22,000 IU/kg q6h, controversial: ใช้ใน early disease หรือหลัง abscess drain (ใช้ระหว่างพีค abscess อาจ delay maturation)' },

  // ─── Theriology ──────────────────────────────────────────
  { id: 6690, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['repro', 'fetal-age', 'CRL'], type: 'mcq',
    q: 'ม้าตั้งท้อง, ultrasound วัด crown-rump length 11 mm + fetal heartbeat, estimate gestational age',
    options: ['25 days', '40 days', '60 days', '80 days', '100 days'],
    answer: 1,
    explain: 'ในม้าพบ embryo proper ราววันที่ 20 ถึง 21 และควรเห็น heartbeat ภายในวันที่ 25 ความยาวเอ็มบริโอเพิ่มเร็วในช่วงวันที่ 20 ถึง 40 การประเมินอายุควรเทียบกับตารางการเจริญของ conceptus' },

  { id: 6691, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['repro', 'PMSG', 'eCG'], type: 'mcq',
    q: 'PMSG (eCG) ในม้าตั้งท้องผลิตจากที่ใด',
    options: ['รังไข่ (ovary)', 'มดลูก (uterus)', 'Endometrial cups', 'ต่อมหมวกไต (adrenal)', 'ต่อมใต้สมอง (pituitary)'],
    answer: 2,
    explain: 'eCG (เดิม PMSG) ผลิตจาก endometrial cups, trophoblast origin (fetal), peak day 65-120, FSH-like + LH-like activity, maintain CL + form accessory CL, diagnostic of pregnancy day 45+\n\n💡 chorionic girdle origin' },

  { id: 6692, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['repro', 'castration', 'open'], type: 'mcq',
    q: '"Open castration technique" ใน stallion, ตัด tunica vaginalis แบบใด',
    options: ['เฉพาะ scrotal skin', 'เฉพาะ scrotal fascia', 'ผ่าน parietal tunica vaginalis', 'Tunica albuginea', 'Tunica vaginalis intact (closed)'],
    answer: 2,
    explain: 'Open technique = incision through ALL layers including parietal tunica vaginalis (ตัดผ่านทั้ง testicular tunica + tunica vaginalis), spermatic cord exposed → ligate + transect, faster but ↑ infection/herniation risk vs closed\n\n💡 open' },

  { id: 6693, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['repro', 'placentation'], type: 'mcq',
    q: 'placentation type ของม้าคือ',
    options: ['Cotyledonary placenta', 'Diffuse epitheliochorial', 'Discoid placenta', 'Zonary placenta', 'Hemochorial placenta'],
    answer: 1,
    explain: 'Equine placenta = diffuse microcotyledonary epitheliochorial, 6 layers maternal-fetal, no IgG transfer in utero → 100% colostrum dependent, "twinning" = high abortion risk (only ~9% successful)' },

  // ─── Anatomy / Signalment ────────────────────────────────

  { id: 6701, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['anatomy', 'recumbency'], type: 'mcq',
    q: 'ม้าทำ exploratory laparotomy ใน colic, recumbency ที่ใช้',
    options: ['Dorsal recumbency', 'Sternal recumbency', 'Left lateral recumbency', 'Right lateral recumbency', 'Standing'],
    answer: 0,
    explain: 'Equine colic surgery = dorsal recumbency, ventral midline approach, cecum/colon RIGHT side, approach via linea alba, ระวัง myopathy + neuropathy from prolonged dorsal' },

  { id: 6702, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['signalment'], type: 'mcq',
    q: 'ม้าเพศผู้ที่ถูก castrate แล้วเรียกว่า',
    options: ['Colt (ม้าหนุ่ม)', 'Foal (ลูกม้า)', 'Filly (ม้าสาว)', 'Sire (พ่อม้า)', 'Gelding (ม้าตอน)'],
    answer: 4,
    explain: 'Gelding = castrated male, Stallion = intact male adult, Colt = young intact male <4 yr, Filly = young female <4 yr, Mare = adult female, Foal = baby <1 yr' },

  // ─── Care / Restraint ────────────────────────────────────
  { id: 6710, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['restraint', 'twitch'], type: 'mcq',
    q: 'การใช้ "nose twitch" สำหรับ minor procedure (NG tube intubation, IV catheter), กลไกของ twitch',
    options: ['กระตุ้นการหลั่ง endorphin', 'ทำให้เกิดความเจ็บปวดเฉพาะที่', 'ช่วยลดอุณหภูมิผิวหนัง', 'เพิ่มอัตราการเต้นหัวใจ', 'ออกฤทธิ์กดประสาทโดยตรง'],
    answer: 0,
    explain: 'Nose twitch ที่ upper lip → endorphin release (กลไกคล้าย acupressure) + parasympathetic activation → sedation/analgesia, ใช้ได้ ~10-15 นาที (effect ลดถ้านานเกิน)' },

  // ─── Lab / Calculations ──────────────────────────────────
  { id: 6720, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['calc', 'fluid'], type: 'mcq',
    q: 'ม้า 450 kg, maintenance fluid rate (60 mL/kg/day) ใช้ครบ 24 ชม. ปริมาตรเท่าใด',
    options: ['10 L', '20 L', '27 L', '40 L', '60 L'],
    answer: 2,
    explain: '60 mL/kg/day × 450 kg = 27,000 mL = 27 L/24h, = 1,125 mL/hr, IV continuous drip, maintenance = replace insensible loss + small urinary' },

  { id: 6721, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['calc', 'pulse'], type: 'mcq',
    q: 'normal HR ของม้า adult (resting)',
    options: ['8-12 bpm', '14-16 bpm', '20-30 bpm', '28-44 bpm', '60-80 bpm'],
    answer: 3,
    explain: 'Adult horse HR resting = 28-44 bpm, foal HR = 80-120 bpm, post-exercise → up to 240 bpm, HR >60 in adult colic = guarded prognosis' },

  // ─── Eye / Misc ──────────────────────────────────────────
  { id: 6730, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['eye', 'uveitis'], type: 'mcq',
    q: 'ม้ามี blepharospasm + photophobia + corneal edema + miosis, fluorescein-negative, vision-threatening, suspect',
    options: ['Keratomalacia', 'Anterior uveitis', 'Corneal ulcer', 'Conjunctivitis', 'Glaucoma'],
    answer: 1,
    explain: 'ERU = Equine Recurrent Uveitis ("moon blindness"), #1 cause of blindness in horses, classic sign: blepharospasm + photophobia + miosis + flare, cause: leptospira, immune-mediated, Tx: topical atropine + steroid/NSAID + systemic flunixin\n\n💡 equine recurrent uveitis, ERU' },

  { id: 6731, subject: 'vca', topic: 'equine', year: 5, source: SRC,
    tags: ['endocrine', 'PPID', 'cushings'], type: 'mcq',
    q: 'ม้าอายุ 18+ ปี, long curly coat (hirsutism) ไม่ shed + PU/PD + laminitis, suspect',
    options: ['Equine laminitis', 'Equine gastric ulcer', 'Equine recurrent uveitis', 'PPID', 'Equine metabolic syndrome'],
    answer: 3,
    explain: 'PPID (equine Cushing\'s) = pars intermedia adenoma → cortisol/hormone excess, classic hirsutism + delayed shedding + laminitis + PU/PD, Dx: ACTH or TRH stimulation, Tx: pergolide (dopamine agonist)\n\n💡 Pituitary Pars Intermedia Dysfunction / Cushing\'s' },

  // ═══════════════════════════════════════════════════════════
  // 🐄 RUMINANT — โค กระบือ แพะ แกะ (~50 Qs from 29 pages)
  // ═══════════════════════════════════════════════════════════

  // ─── Vaccine ──────────────────────────────────────────────
  { id: 6801, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['vaccine', 'brucella', 'S19'], type: 'mcq',
    q: 'วัคซีนเชื้อเป็นชนิดใดใช้ฉีดลูกโคเพศเมีย (calfhood vaccination) เพื่อป้องกันโรคแท้งติดต่อ',
    options: ['Anthrax', 'BVD', 'Brucella S19', 'Hemorrhagic septicemia', 'Foot and mouth disease'],
    answer: 2,
    explain: 'B. abortus S19 เป็นวัคซีนเชื้อเป็นอ่อนฤทธิ์ ฉีดในลูกโคเพศเมียตามช่วงอายุ calfhood vaccination ไม่ฉีดในแม่โคตั้งท้องเพราะทำให้แท้งได้' },

  { id: 6802, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['vaccine','fmd'], type: 'mcq',
    q: 'FMD vaccine ในโคที่ DLD แนะนำ ฉีด booster ทุก',
    options: ['1 เดือน', '3 เดือน', '4-6 เดือน', '8 เดือน', '12 เดือน'],
    answer: 2,
    explain: 'FMD vaccine ในโคไทย: prime 2 doses 4 wk apart → booster ทุก 4-6 เดือน (TH endemic O+A+Asia1), DLD policy bi-annual mass vaccination, ในประเทศปลอดโรค ไม่ vaccine' },

  { id: 6803, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['vaccine', 'anthrax'], type: 'mcq',
    q: 'Anthrax vaccine ในโค กระบือ ใช้ vaccine ชนิด',
    options: ['Inactivated whole bacteria', 'Live attenuated Sterne strain', 'Recombinant subunit', 'Toxoid อย่างเดียว', 'mRNA-based vaccine'],
    answer: 1,
    explain: 'Anthrax vaccine = Sterne 34F2 strain, live attenuated, non-encapsulated, toxin-producing, effective single dose, annual booster in endemic areas, ห้ามใช้ antibiotic ภายใน 7 วันก่อน/หลัง\n\n💡 toxinogenic, non-capsulated' },

  // ─── Drugs / Therapy ──────────────────────────────────────
  { id: 6810, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['drug', 'rumen-acidosis'], type: 'mcq',
    q: 'โคกินอาหารเข้มข้นมาก → rumen pH 5.0, ขาเป๋ + ท้องเสีย, Tx ลด rumen acidosis ทันที',
    options: ['NSS', 'Sodium bicarbonate', 'Calcium borogluconate', 'Propylene glycol', 'Lactated Ringer\\\'s'],
    answer: 1,
    explain: 'Rumen acidosis Tx: NaHCO3 PO 0.5-1 g/kg + IV LRS systemic acidosis, removal grain + offer hay, severe → rumenocentesis/rumenotomy, prevention: gradual transition\n\n💡 0.5-1 g/kg PO' },

  { id: 6811, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['drug', 'ketosis'], type: 'mcq',
    q: 'แม่โคนมหลังคลอด 2 wk, BCS 3.5 → 2.5, BHBA 2.5 mmol/L, เนื้อกัด-มัน-เปรี้ยวจาก breath, Tx',
    options: ['NSS infusion อย่างเดียว', 'Propylene glycol PO + dextrose', 'Sodium bicarbonate', 'Calcium borogluconate', 'Penicillin G ฉีดเข้ากล้าม'],
    answer: 1,
    explain: 'Type II ketosis (negative energy balance), Propylene glycol PO 200-400 g/day (250-300 mL bid) + dextrose 50% IV 500 mL, long-term: increase energy intake + monensin, prevention: avoid over-conditioning at dry-off' },

  { id: 6812, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['drug', 'milk-fever', 'hypocalcemia'], type: 'mcq',
    q: 'แม่โคนมหลังคลอด 24 ชม., นั่งไม่ได้ + S-shape neck + cool extremity, BCS 4, Tx',
    options: ['Blood chemistry', 'Ca borogluconate IV', 'Propylene glycol', 'Penicillin ฉีด', 'Insulin ฉีด'],
    answer: 1,
    explain: 'Milk fever (hypocalcemia), classic S-curve neck + recumbency, Ca borogluconate 23% 500 mL IV slow ~30 min, monitor cardiac arrhythmia, prevention: low DCAD + restrict Ca prepartum' },

  { id: 6813, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['drug', 'trypanosomiasis'], type: 'mcq',
    q: 'โคเป็น Trypanosoma evansi (Surra), Tx',
    options: ['Penicillin G + Flunixin meglumine', 'Diminazene aceturate', 'Enrofloxacin ฉีด', 'Amoxicillin ฉีด', 'ยากลุ่ม Sulfa'],
    answer: 1,
    explain: 'Diminazene aceturate (Berenil) = drug of choice for T. evansi, IM 3.5-7 mg/kg, supportive: oxytetracycline for secondary infection + iron + B vitamins, prevention: vector control (Tabanus, Stomoxys)' },

  { id: 6814, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['drug', 'hardware', 'magnet'], type: 'mcq',
    q: 'การใช้ "rumen magnet" ในโคใช้เพื่อ',
    options: ['Stomach reflux', 'Trocar cannula', 'Emasculator', 'Ruminal trochar', 'Magnet introducer'],
    answer: 4,
    explain: 'Rumen magnet ป้อนทางปากด้วย magnet introducer (balling gun) ให้ไปอยู่ใน reticulum เพื่อดูดวัตถุโลหะและป้องกัน traumatic reticuloperitonitis นิยมให้โคทุกตัวเมื่ออายุราว 1 ปี' },

  // ─── Lab / Diagnosis ──────────────────────────────────────
  { id: 6820, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['lab', 'tuberculosis', 'SID'], type: 'mcq',
    q: 'การตรวจ bovine tuberculosis ที่ใช้ใน routine surveillance ของกรมปศุสัตว์',
    options: ['Acid-fast stain', 'PCR', 'ELISA', 'SID test', 'Culture'],
    answer: 3,
    explain: 'SID/CFT = caudal fold tuberculin test, 0.1 mL bovine PPD intradermal at caudal fold, อ่าน 72 ชม., positive >2 mm or any swelling, screening test, confirm with comparative cervical or IFN-γ' },

  { id: 6821, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['lab', 'milk-ring', 'brucella'], type: 'mcq',
    q: 'Milk Ring Test (MRT) ใช้ตรวจหา',
    options: ['Hardware disease', 'Brucella abortus antibody', 'Mastitis pathogens', 'Antibiotic residue', 'Pasteurization quality'],
    answer: 1,
    explain: 'MRT = ring test for Brucella, hematoxylin-stained Brucella antigen + raw bulk milk, positive = blue ring at top (anti-Brucella IgM/IgG bound antigen rises with cream), screening dairy herds' },

  { id: 6822, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['lab', 'phosphatase', 'pasteurization'], type: 'mcq',
    q: 'Phosphatase test ในนมพาสเจอร์ไรซ์ ใช้ตรวจ',
    options: ['Antibiotic residue', 'Pasteurization adequacy', 'การปนเปื้อน Salmonella', 'Lactose intolerance', 'Somatic cell count'],
    answer: 1,
    explain: 'Alkaline phosphatase (ALP) inactivate ที่ 72°C 15 sec (HTST), negative phosphatase = pasteurization complete, positive = under-pasteurized → bacterial growth risk\n\n💡 alkaline phosphatase inactivated by proper pasteurization' },

  { id: 6823, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['lab', 'GGT', 'liver'], type: 'mcq',
    q: 'enzyme ใดบ่งชี้ liver damage ในโคได้แม่นยำกว่า ALT (เพราะ ALT ในโค correlate น้อย)',
    options: ['Lactate dehydrogenase', 'Sorbitol dehydrogenase', 'ALT เพียงอย่างเดียว', 'AST เพียงอย่างเดียว', 'GGT + AST + GLDH'],
    answer: 4,
    explain: 'Cattle: GGT (γ-glutamyl transferase) + AST + GLDH (glutamate dehydrogenase) + SDH = best liver markers, ALT poor in cattle (low hepatic concentration vs companion animal), GGT chronic, GLDH/SDH acute' },

  // ─── Parasite ─────────────────────────────────────────────
  { id: 6830, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['parasite', 'babesia', 'tick'], type: 'mcq',
    q: 'โคพันธุ์ Holstein BCS 5 มี acute fever 41°C + hemoglobinuria (red urine) + pale mucous membrane, blood smear: paired pyriform organisms in RBC, เชื้อ',
    options: ['Babesia bovis', 'Babesia bigemina', 'Anaplasma marginale', 'Theileria orientalis', 'Trypanosoma evansi'],
    answer: 1,
    explain: 'B. bigemina = paired large pyriform piroplasms ใน RBC, transmitted by Rhipicephalus (Boophilus) microplus, classic hemoglobinuria + jaundice + pyrexia, Tx: imidocarb dipropionate' },

  { id: 6831, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['parasite', 'anaplasma'], type: 'mcq',
    q: 'โค 5 ปี, pale mucous + jaundice + giemsa blood smear: marginal dot in RBC + size ~1 μm, เชื้อ',
    options: ['Babesia bovis', 'Babesia bigemina', 'Anaplasma marginale', 'Ehrlichia spp.', 'Theileria spp.'],
    answer: 2,
    explain: 'A. marginale = small dense dot at margin of RBC (rickettsia), "marginale" = at margin, vector: tick + biting flies (mechanical), Tx: oxytetracycline + imidocarb, vaccine: A. centrale (less virulent, cross-protect)' },

  { id: 6832, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['parasite', 'haemonchus'], type: 'mcq',
    q: 'แพะ/แกะ acute anemia + pale mucous + bottle jaw (submandibular edema) + ส่วน packed cell volume ต่ำ, "barber pole worm" คือ',
    options: ['Trichuris globulosa', 'Paramphistomum cervi', 'Bunostomum phlebotomum', 'Haemonchus contortus', 'Oesophagostomum radiatum'],
    answer: 3,
    explain: 'H. contortus = "barber pole worm" (red-white spiral), abomasal blood-sucker → severe anemia, FAMACHA score (eyelid color) field assessment, Tx: ivermectin (resistance!), levamisole, moxidectin' },

  { id: 6833, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['parasite', 'fasciola', 'fluke'], type: 'mcq',
    q: 'โคเลี้ยงแถบหนองน้ำ, weight loss + anemia + ALT/ALP สูง, biopsy liver: golden-brown fluke leaf-shaped, เชื้อ',
    options: ['Fasciola gigantica', 'Paragonimus westermani', 'Opisthorchis viverrini', 'Clonorchis sinensis', 'Gnathostoma spinigerum'],
    answer: 0,
    explain: 'F. gigantica = liver fluke (TH common), IH: Lymnaea snail, adult ใน bile duct → cholangitis + fibrosis ("pipestem liver"), Tx: triclabendazole, zoonotic potential' },

  { id: 6834, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['parasite', 'cysticercus', 'beef'], type: 'mcq',
    q: 'Cysticercus bovis (beef measles) สมาคมกับ tapeworm ของมนุษย์',
    options: ['Taenia saginata (1.2 m ในคน)', 'Taenia solium', 'Echinococcus granulosus', 'Hymenolepis nana', 'Diphyllobothrium latum'],
    answer: 0,
    explain: 'T. saginata (beef tapeworm), มนุษย์ = definitive (gut tapeworm), โค = intermediate (Cysticercus bovis ในกล้ามเนื้อ), slaughter inspection → condemn / freeze' },

  // ─── Virus ────────────────────────────────────────────────
  { id: 6840, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['virus', 'BEF'], type: 'mcq',
    q: 'โคอายุ 10 เดือน, ไข้ 1-2 วัน + lameness + nasal discharge + temp 104°F + crackle lung sound, เชื้อ',
    options: ['Bovine Ephemeral Fever', 'Bovine Viral Diarrhea', 'Parainfluenza-3 virus', 'Foot-and-Mouth Disease', 'Bovine RSV (Pneumovirus)'],
    answer: 0,
    explain: 'BEF = Rhabdovirus, vector: Culicoides midge, "3-day sickness" สั้น self-limit, classic: shifting lameness + biphasic fever + nasal/ocular discharge, vaccine: live attenuated\n\n💡 BEF, "3-day sickness"' },

  { id: 6841, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['virus', 'MCF'], type: 'mcq',
    q: 'โคพันธุ์เฉพาะ มี high fever + lacrimation + lymph node enlarge + corneal opacity (uveitis), สัมผัสแกะ (sheep-associated MCF), เชื้อ',
    options: ['Bovine viral diarrhea (BVD)', 'Malignant Catarrhal Fever', 'IBR (BHV-1)', 'Bluetongue virus', 'Bovine respiratory disease complex'],
    answer: 1,
    explain: 'MCF = OvHV-2 (sheep) or AlHV-1 (wildebeest), cattle/buffalo dead-end host, pan-systemic vasculitis + corneal opacity + bilateral fever, no Tx, prevention: separate sheep from cattle\n\n💡 Ovine Herpesvirus 2' },

  { id: 6842, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['virus', 'IBR', 'herpes'], type: 'mcq',
    q: 'โคอายุ 2 ปี, nasal discharge + congestion ที่ nasal mucous membrane + conjunctivitis + late-term abortion, เชื้อ',
    options: ['Bovine leukosis', 'Parturient paresis', 'Bovine viral diarrhea', 'IBR (Bovine herpesvirus 1)', 'Bovine respiratory syncytial virus'],
    answer: 3,
    explain: 'IBR = BoHV-1 alphaherpesvirus, "red nose" + IPV (vulvovaginitis) + abortion, latent in trigeminal ganglion → recurrence, vaccine: live attenuated/MLV' },

  { id: 6843, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['virus', 'LSD'], type: 'mcq',
    q: 'โคพันธุ์เนื้อหลายตัว, acute fever + lump skin nodules ขนาด 2-5 cm กระจายทั่วตัว, vector: biting insects, เชื้อ',
    options: ['Lumpy Skin Disease virus', 'Bovine viral diarrhea', 'Foot and mouth', 'Vesicular stomatitis', 'Pseudocowpox virus'],
    answer: 0,
    explain: 'LSD = Capripoxvirus, TH 2021 first outbreak, vector: biting fly + tick, firm nodules → necrotic core, OIE list A, vaccine: homologous Neethling strain LSDV (single dose annual)' },

  // ─── Bacteria ─────────────────────────────────────────────
  { id: 6850, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['bacteria','Actinomyces','lumpy-jaw'], type: 'mcq',
    q: 'โคมี submandibular granuloma ที่กระดูก mandible "lumpy jaw", histopath: "sulfur granules", เชื้อ',
    options: ['Actinomyces bovis', 'Actinobacillus lignieresii', 'Mycobacterium tuberculosis', 'Streptococcus agalactiae', 'Corynebacterium pseudotuberculosis'],
    answer: 0,
    explain: 'A. bovis = "lumpy jaw", Gram+ filamentous anaerobe, bone involvement (mandible/maxilla), sulfur granules pathognomonic, DDx: Actinobacillus = "wooden tongue" (soft tissue, no bone)' },

  { id: 6851, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['bacteria', 'wooden-tongue'], type: 'mcq',
    q: '"Wooden tongue" ในโคเกิดจาก',
    options: ['Actinomyces bovis', 'Actinobacillus lignieresii', 'Campylobacter fetus', 'Mycoplasma bovis', 'Pasteurella multocida'],
    answer: 1,
    explain: 'A. lignieresii = "wooden tongue" (soft tissue actinobacillosis, lingual), DDx Actinomyces (bone involvement), Tx: streptomycin + iodine (NaI IV), slowly resolves' },

  { id: 6852, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['bacteria', 'CLA'], type: 'mcq',
    q: 'แพะ/แกะ มี superficial lymph node abscess ใน chronic recurrent lesion + caseous lymphadenitis, เชื้อ',
    options: ['Escherichia coli', 'Pseudomonas aeruginosa', 'Pasteurella multocida', 'C. pseudotuberculosis', 'Mycobacterium bovis'],
    answer: 3,
    explain: 'CLA (caseous lymphadenitis) = Corynebacterium pseudotuberculosis, Gram+ rod, classic onion-ring caseous abscess at lymph node, ระวัง zoonotic + cull infected, vaccine: bacterin-toxoid' },

  // ─── Neurological ─────────────────────────────────────────
  { id: 6860, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['neuro', 'listeria'], type: 'mcq',
    q: 'โคอายุ 2 ปี เลี้ยง silage feed, acute fever 103.5°F + right eye nystagmus + right side facial paralysis + circling, suspect',
    options: ['Rabies', 'Listeria monocytogenes', 'Trypanosomiasis', 'Polioencephalomalacia', 'Internal hydrocephalus'],
    answer: 1,
    explain: 'Listeria silage disease = "circling disease", unilateral CN deficits + facial paralysis + drooling, risk: poor silage (pH >5.5), Tx: high-dose penicillin/oxytet, prevention: silage quality\n\n💡 silage feed' },

  { id: 6861, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['neuro', 'PEM', 'thiamine'], type: 'mcq',
    q: 'แพะอายุ 6 เดือน, circling + opisthotonus + cortical blindness, necropsy: gray matter necrosis + glitter cell, suspect',
    options: ['Meningitis', 'Polioencephalomalacia', 'Porencephaly', 'Brain infection', 'Internal hydrocephalus'],
    answer: 1,
    explain: 'PEM (cerebrocortical necrosis) เกิดจาก thiamine deficiency หรือ sulfur toxicosis อาการเด่น cortical blindness (menace response หายแต่ PLR ปกติ), stargazing, head pressing; ผ่าซากพบ cerebral cortex เนื้อตายที่เรืองแสงภายใต้ UV, Tx: thiamine HCl' },

  // ─── GI / Forestomach ─────────────────────────────────────
  { id: 6870, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['gi', 'paratuberculosis', 'johnes'], type: 'mcq',
    q: 'โคโตเต็มวัยมี chronic granulomatous enteritis + watery diarrhea (cause weight loss), acid-fast bacilli ใน feces, เชื้อ',
    options: ['Mycobacterium bovis', 'Mycobacterium ulcerans', 'Mycobacterium tuberculosis', 'M. avium subsp. avium', 'M. avium subsp. paratuberculosis'],
    answer: 4,
    explain: 'Johne\'s disease = MAP, chronic incurable enteritis, "pipe stem" thickened ileum, Dx: acid-fast feces + ELISA + PCR + culture (slow), no Tx, cull, linked to Crohn\'s in humans (debated)\n\n💡 MAP, Johne\'s' },

  { id: 6871, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['gi', 'LDA', 'displacement'], type: 'mcq',
    q: 'แม่โคนมหลังคลอด 2 wk, ปล่อย milk yield + "ping" sound บริเวณ left rib 9-13, suspect',
    options: ['Cecal torsion', 'Cecal dilation', 'Right abomasal displacement (RDA)', 'Abomasal dilation', 'Left displaced abomasum (LDA)'],
    answer: 4,
    explain: 'LDA = Left Displaced Abomasum, post-partum dairy cow, "ping" left ICS 9-13, key risk: high concentrate + ketosis post-calving, Tx: roll + pyloropexy/omentopexy surgery, or right flank omentopexy' },

  { id: 6872, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['gi', 'hardware', 'TRP'], type: 'mcq',
    q: 'โคมี hunched back + reluctance to move + grunt + decreased milk, "Wither pinch test" positive, Pole test positive, suspect',
    options: ['Metal detection', 'Rectal palpation', 'Locomotion score', 'Per rectal ultrasound', 'Hardware disease'],
    answer: 4,
    explain: 'TRP = traumatic reticuloperitonitis from sharp metal foreign body penetrating reticulum, "withers pinch" + pole test = pain, Tx: rumen magnet + antibiotics, severe: rumenotomy retrieval\n\n💡 Traumatic reticuloperitonitis, TRP' },

  { id: 6873, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['gi', 'rumen', 'tympany'], type: 'mcq',
    q: 'โคหลังกินอาหารดิบ legume pasture, acute distension on left flank, respiratory distress, gas frothy bloat, Tx',
    options: ['Trocar cannula at rumen', 'Sodium bicarbonate', 'Mineral oil', 'Surfactant (poloxalene) + stomach tube', 'Above all'],
    answer: 3,
    explain: 'Frothy (legume) bloat รักษาด้วย antifoaming agent ทางปาก เช่น poloxalene 25 ถึง 50 g หรือน้ำมันพืช/mineral oil 250 ถึง 500 mL โดยให้ผ่าน stomach tube trocar ขนาดมาตรฐานมักระบายฟองที่หนืดไม่ได้ ถ้าวิกฤตอาจต้อง emergency rumenotomy' },

  // ─── Reproduction ─────────────────────────────────────────
  { id: 6880, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['repro', 'pregnancy', 'CL'], type: 'mcq',
    q: 'แม่โคได้รับ AI 60 วัน, rectal palpation พบ ovary มี structure ขนาด 2 cm + uterus enlarge, structure คือ',
    options: ['Graafian follicle', 'Ovarian follicles', 'Atretic follicles', 'Small follicles', 'Corpus luteum'],
    answer: 4,
    explain: 'CL of pregnancy = ovarian structure 2-3 cm post-ovulation, sustains progesterone for pregnancy, regresses if no implantation, palpable per rectum at 35-40+ days' },

  { id: 6881, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['repro', 'placenta', 'cotyledonary'], type: 'mcq',
    q: 'placentation type ของวัวคือ',
    options: ['Zonary', 'Diffuse', 'Discoid', 'Cotyledonary', 'Hemochorial'],
    answer: 3,
    explain: 'Ruminant = cotyledonary placenta, maternal caruncle + fetal cotyledon = placentome (~70-120 placentomes), syndesmochorial type (less invasive than equine), no IgG transfer in utero\n\n💡 caruncles + cotyledons = placentome' },

  { id: 6882, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['repro', 'estrus-sync', 'PGF'], type: 'mcq',
    q: 'การ estrus synchronization ในโคนม, ใช้ hormone หลัก',
    options: ['hCG อย่างเดียว', 'GnRH + Prostaglandin F2α', 'Oxytocin อย่างเดียว', 'Progesterone alone', 'Estrogen อย่างเดียว'],
    answer: 1,
    explain: 'Ovsynch = GnRH (D0) → PGF2α (D7) → GnRH (D9) → AI (D10), timed AI without estrus detection, CL must be present at PGF, widely used dairy reproduction\n\n💡 Ovsynch protocol' },

  { id: 6883, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['repro', 'brucella', 'abortion'], type: 'mcq',
    q: 'โคแท้งช่วง 7-9 เดือน, placenta เก็บส่งตรวจ, suspect',
    options: ['Anthrax', 'Brucellosis', 'Neosporosis', 'Tuberculosis', 'Toxoplasmosis'],
    answer: 1,
    explain: 'B. abortus = late-term abortion (7-9 mo) classic, placenta retention + endometritis, zoonotic vet hazard, Tx: NO Tx (test-and-cull), prevention: S19/RB51 vaccine in heifers' },

  { id: 6884, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['repro', 'oxytocin', 'milk-letdown'], type: 'mcq',
    q: 'oxytocin ในโคใช้สำหรับ',
    options: ['เหนี่ยวนำการเป็นสัด', 'กระตุ้นการขับน้ำนม', 'ตรวจวินิจฉัยการตั้งท้อง', 'รักษาเต้านมอักเสบ', 'รักษาไข้น้ำนม'],
    answer: 1,
    explain: 'Oxytocin = milk letdown (PR-Bayer reflex) + retained placenta within 8-24h postpartum + dystocia/uterine inertia, IM/IV 10-20 IU dairy cow, short half-life ~3-5 min' },

  { id: 6885, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['repro', 'embryo', 'fertility'], type: 'mcq',
    q: 'แม่โคนมที่มี calving interval ยาวกว่าปกติ (>15 mo), cause หลัก',
    options: ['Calving difficulty', 'Lactation period', 'Age at first service', 'Service per conception', 'Cow comfort'],
    answer: 3,
    explain: 'Calving interval = lactation + dry period + days open, prolonged > poor heat detection or low conception, target 12-13 mo, improve: estrus sync + ultrasound preg check + nutrition\n\n💡 poor reproductive efficiency: heat detection + AI quality' },

  // ─── Mastitis ─────────────────────────────────────────────
  { id: 6890, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['mastitis', 'env'], type: 'mcq',
    q: 'environmental mastitis pathogen ที่พบบ่อย (จาก contaminated bedding) คือ',
    options: ['Streptococcus uberis + E. coli', 'Streptococcus agalactiae', 'Staphylococcus aureus', 'Mycobacterium tuberculosis', 'Mycoplasma'],
    answer: 0,
    explain: 'Environmental mastitis: E. coli (acute, endotoxic) + Strep. uberis (sub-clinical chronic), contagious mastitis: S. agalactiae + S. aureus, prevention: clean bedding + dry cow Tx + post-milking teat dip' },

  { id: 6891, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['mastitis', 'CMT', 'SCC'], type: 'mcq',
    q: 'somatic cell count (SCC) ใน bulk tank > 200,000 cells/mL บ่งชี้',
    options: ['อยู่ในเกณฑ์ปกติของฝูง', 'Subclinical mastitis ในฝูง', 'การพาสเจอไรซ์ล้มเหลว', 'มีเฉพาะ clinical mastitis', 'ฝูงมีปัญหา foot rot'],
    answer: 1,
    explain: 'Bulk tank SCC: <100,000 = excellent, 100-200K = good, 200-400K = subclinical mastitis problem (prevalence ในฝูง > 25-30%), >400K = penalty in milk price, individual cow: SCC >200K cells/mL = subclinical mastitis' },

  { id: 6892, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['mastitis', 'Staph-aureus'], type: 'mcq',
    q: 'mastitis ที่ chronic, recurrent, contagious between cows + ดื้อ antibiotic บ่อย, เชื้อ',
    options: ['E. coli', 'Streptococcus uberis', 'Staphylococcus aureus', 'Listeria monocytogenes', 'Mycobacterium tuberculosis'],
    answer: 2,
    explain: 'S. aureus = #1 contagious chronic mastitis, biofilm + intracellular → poor antibiotic penetration, cull chronic carriers, prevention: post-milking teat dip + dry cow therapy + segregation' },

  // ─── Surgery / Misc ───────────────────────────────────────
  { id: 6900, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['surgery', 'caslicks', 'episiotomy'], type: 'mcq',
    q: 'การผ่าคลอดเพิ่มช่องคลอดเพื่อช่วยคลอดลูกขนาดใหญ่ที่ติดเชิงกราน เรียกว่า',
    options: ['Episiotomy', 'Episioplasty', 'Caslick\'s operation', 'Buhner\'s operation', 'Cesarean section'],
    answer: 0,
    explain: 'Episiotomy = surgical incision of vulva ขยายช่องคลอด, DDx: Caslick\'s (close vulva for pneumovagina), Buhner\'s (purse-string for prolapse retention)' },

  { id: 6901, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['surgery', 'rumenotomy', 'left-flank'], type: 'mcq',
    q: 'rumenotomy ใน hardware disease, approach ที่ใช้',
    options: ['Right paralumbar fossa', 'Left paralumbar fossa', 'Ventral midline', 'Right caudal', 'Sternal'],
    answer: 1,
    explain: 'Rumen ของวัวอยู่ left side, approach: left paralumbar fossa, cow standing under local block, open rumen + retrieve foreign body, then suture (Cushing/Lembert)\n\n💡 rumen on left' },

  { id: 6902, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['surgery', 'dehorning'], type: 'mcq',
    q: 'การ surgical dehorning ในวัวโตเต็มวัย ใช้',
    options: ['Caustic paste (newborn only)', 'Hot iron disbudding', 'Disbudding (ลูกวัว)', 'Embryotomy', 'Keystone dehorner / Barnes'],
    answer: 4,
    explain: 'Adult cow dehorning = Keystone/Barnes surgical dehorner (large, frontal sinus exposure!), เลือดออกมาก, ต้อง local + analgesia (Cornual block of cornual nerve), disbudding hot iron <2 mo only' },

  { id: 6903, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['surgery', 'castration', 'burdizzo'], type: 'mcq',
    q: 'castration ลูกโค methods, "bloodless castration" ที่ใช้',
    options: ['Open surgical with knife', 'Closed surgical with elastrator (rubber band)', 'Burdizzo (emasculatome) clamp + injection', 'Chemical injection', 'Cryptorchid surgery'],
    answer: 2,
    explain: 'Burdizzo = bloodless castration, clamps spermatic cord → ischemic necrosis of testicle, less infection risk, elastrator (rubber band) ใช้ในแกะ/แพะ neonate, adult cow ห้าม band (gangrene risk)' },

  // ─── Care / Husbandry ────────────────────────────────────
  { id: 6910, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['care', 'rumination'], type: 'mcq',
    q: 'rumination rate ที่ปกติของโค (chews/bolus)',
    options: ['10-20 chews/bolus', '20-40 chews/bolus', '40-60 chews/bolus', '60-80 chews/bolus', '80-100 chews/bolus'],
    answer: 2,
    explain: 'โคปกติเคี้ยวประมาณ 40–60 ครั้งต่อ bolus สำรองเคี้ยวเอื้องหลายร้อย bolus ต่อวัน (ราว 400–500) รวมเวลาเคี้ยวเอื้อง 6–8 ชม./วัน การเคี้ยวเอื้องลดลงเป็นตัวบ่งชี้โรคหรือความเครียด เช่น acidosis, DA, mastitis' },

  { id: 6911, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['care', 'IV', 'jugular'], type: 'mcq',
    q: 'IV drug administration ในโคที่ใช้บ่อยที่สุด',
    options: ['Facial artery', 'Median artery', 'Coccygeal vein (tail vein)', 'Saphenous artery', 'Jugular vein'],
    answer: 4,
    explain: 'Jugular vein = #1 IV access ใน adult cattle, large volume + rapid onset, tail/coccygeal vein for small volume, milk vein (sub-cutaneous abdominal) NEVER use (life-threatening hematoma)\n\n💡 raise head, occlude lower' },

  // ─── Calculations / Misc ─────────────────────────────────
  { id: 6920, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['calc', 'culling'], type: 'mcq',
    q: 'Annual culling rate ที่เหมาะสมในฟาร์มโคนม',
    options: ['10% ต่อปี', '15% ต่อปี', '20% ต่อปี', '25-30% ต่อปี', '50% ต่อปี'],
    answer: 3,
    explain: 'Annual culling rate: target 25-30%, involuntary (forced) ~15% (mastitis, infertility, lameness) + voluntary (genetic improvement) ~15%, >30% = herd health/repro problem\n\n💡 involuntary 15% + voluntary 15%' },

  { id: 6921, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['calc', 'colostrum', 'IgG'], type: 'mcq',
    q: 'ลูกโคแรกเกิด, target serum IgG (passive transfer) วัดที่อายุ 24-48 ชม.',
    options: ['<5 mg/mL', '5-10 mg/mL', '10-20 mg/mL', '50 mg/mL', '100 mg/mL'],
    answer: 2,
    explain: 'Adequate passive transfer: serum IgG >10 mg/mL at 24-48 hr, failure = <10 (FPT), prevention: feed >4 L colostrum within 6 hr (first feeding), check via Brix refractometer (>22% = good colostrum quality)\n\n💡 failure of passive transfer if <10' },

  { id: 6922, subject: 'vca', topic: 'ruminant', year: 5, source: SRC,
    tags: ['calc', 'milk', 'BHBA'], type: 'mcq',
    q: 'ตรวจ ketosis ในแม่โคนม early lactation ที่ field ใช้ test',
    options: ['Glucose blood test', 'BHBA blood test', 'Cortisol blood test', 'Insulin assay', 'Vitamin B test'],
    answer: 1,
    explain: 'BHBA blood test (cowside/precision meter) >1.2 mmol/L = subclinical ketosis, >2.6 = clinical, screen 3-14 DIM (days in milk), urine ketone less sensitive, milk ketone strip alternative' },

  // ═══════════════════════════════════════════════════════════
  // 🐕 DOGCAT — หมาแมว (~80 Qs from 55 pages)
  // ═══════════════════════════════════════════════════════════

  // ─── Parasite — GI / Tissue ───────────────────────────────
  { id: 7001, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['parasite', 'spirocerca'], type: 'mcq',
    q: 'สุนัขมีอาการเช่นกลืน + พฤติกรรมเริ่มทานช้า + esophageal nodule (ulcer at cardia), เชื้อใด',
    options: ['Toxocara canis', 'Trichuris vulpis', 'Spirocerca lupi', 'Dirofilaria immitis', 'Echinococcus'],
    answer: 2,
    explain: 'S. lupi = "esophageal worm" of dog, larva migrate aorta → esophagus → granulomatous nodule, risk: dung beetle IH, sarcoma transformation possible, Tx: doramectin, milbemycin' },

  { id: 7002, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['parasite', 'toxoplasma', 'cat'], type: 'mcq',
    q: 'แมวที่กินสัตว์ดิบติด toxoplasmosis, pathognomonic finding ใน acute infection',
    options: ['Hepatic necrosis', 'Pneumonia + myocarditis', 'Cytomegaly (เซลล์โต)', 'Endocarditis', 'Arthritis (ข้ออักเสบ)'],
    answer: 1,
    explain: 'Acute toxoplasmosis ในแมว: pulmonary + myocardial + CNS necrosis, pneumonia + myocarditis classic, cat = definitive host (ส่ง oocyst ในอุจจาระ ~1-3 wk after primary infection)\n\n💡 interstitial' },

  { id: 7003, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['parasite', 'dipylidium'], type: 'mcq',
    q: 'สุนัข fecal smear พบ proglottid รูป "ข้าวสุก" (rice grain) ที่ก้น, เชื้อ',
    options: ['Taenia pisiformis', 'Ancylostoma spp.', 'Dipylidium caninum', 'Trichuris vulpis', 'Toxocara canis'],
    answer: 2,
    explain: 'Dipylidium caninum = flea tapeworm, IH: flea (Ctenocephalides), proglottid รูปแตงกวา/ข้าวสุก ที่ฝีก้น, Tx: praziquantel + flea control, zoonotic potential (children swallow flea)' },

  { id: 7005, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['parasite', 'demodex'], type: 'mcq',
    q: 'สุนัข Pug 5 mo มี alopecia + erythema รอบดวงตาและขา, skin scraping: cigar-shaped mite, เชื้อ',
    options: ['Sarcoptes scabiei', 'Notoedres cati', 'Cheyletiella', 'Demodex canis', 'Otodectes'],
    answer: 3,
    explain: 'Demodex canis = cigar/spindle-shaped mite, normal flora แต่ overgrow ใน young dog (juvenile demodicosis), localized vs generalized, Tx: ivermectin, milbemycin, isoxazoline (afoxolaner, fluralaner)' },

  { id: 7006, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['parasite', 'heartworm'], type: 'mcq',
    q: 'สุนัขเป็น heartworm (Dirofilaria immitis), diagnostic ที่ยืนยันได้ pre-Tx',
    options: ['Knott\'s test เท่านั้น', 'Antigen ELISA + microfilaria', 'Blood smear เท่านั้น', 'PCR เพียงอย่างเดียว', 'Histopathology ปอด'],
    answer: 1,
    explain: 'HW Dx: 1) antigen ELISA (adult female only, false-neg in low-burden) heat-treat to break immune complex, 2) Knott\'s for microfilaria, 3) echo for adult worm count + RV strain (ทำร่วมกันก่อน Tx), stage before Tx' },

  // ─── Blood Parasite ───────────────────────────────────────

  { id: 7011, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['blood-parasite', 'hepatozoon'], type: 'mcq',
    q: 'สุนัข Labrador 4 ปี, จากกินเห็บไตรไอด์ที่มี Rhipicephalus sanguineus, neutrophilic granulocyte ใน blood smear พบ "joint capsule"-shaped intracellular gametocyte, เชื้อ',
    options: ['E. canis', 'Babesia canis', 'Anaplasma platys', 'Hepatozoon canis', 'Trypanosoma evansi'],
    answer: 3,
    explain: 'Hepatozoon canis = transmission ผ่านการกินเห็บที่ติดเชื้อ (ไม่ผ่าน bite!), gamont in neutrophils, Tx: imidocarb + doxycycline, severe form: H. americanum (American hepatozoonosis)' },

  { id: 7012, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['blood-parasite', 'haemobartonella', 'feline'], type: 'mcq',
    q: 'แมวอาการ fever + depression + pale mucous membrane + Howell-Jolly-like bodies on RBC, เชื้อ',
    options: ['ER bodies (inclusion)', 'Dohle bodies', 'Central pallor', 'Mycoplasma haemofelis', 'Schizont (เมอโรซอยต์)'],
    answer: 3,
    explain: 'Mycoplasma haemofelis = feline infectious anemia, hemotropic Mycoplasma on RBC surface, Coombs+ + regenerative anemia, Tx: doxycycline 21 days + supportive transfusion\n\n💡 Haemobartonella' },

  // ─── Vaccine ──────────────────────────────────────────────
  { id: 7020, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['vaccine', 'cat-core'], type: 'mcq',
    q: 'core vaccine สำหรับแมวตาม WSAVA 2016 ประกอบด้วย',
    options: ['วัคซีน FIP', 'วัคซีน FIV', 'FVRCP + Rabies', 'Chlamydia felis', 'วัคซีน FeLV'],
    answer: 2,
    explain: 'WSAVA cat core: FHV-1 + FCV + FPV (panleukopenia) + Rabies, "FVRCP" = standard panel, FeLV = non-core (recommend for outdoor cat), FIV no good vaccine, FIP vaccine controversial\n\n💡 in endemic areas' },

  { id: 7021, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['vaccine', 'dog-core'], type: 'mcq',
    q: 'core vaccine สำหรับสุนัข (DHPP) ประกอบด้วย',
    options: ['CPV + CDV + CAV-2 + CPiV', 'Bordetella alone', 'Leptospira only', 'Lyme disease vaccine', 'Rabies vaccine only'],
    answer: 0,
    explain: 'DHPP (DA2PP) = CDV + CAV-2 + CPV-2 + CPiV; ตาม WSAVA core จริงคือ CDV, CAV-2, CPV-2 (+ rabies ในพื้นที่ endemic/กฎหมายบังคับ เช่นไทย) ส่วน CPiV, Bordetella, Leptospira, Lyme = non-core (lifestyle-based)' },

  { id: 7023, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['vaccine', 'rabies'], type: 'mcq',
    q: 'rabies vaccine ในไทยสำหรับสุนัข, route + frequency',
    options: ['SC ฉีดทุก 6 เดือน', 'SC ฉีดทุก 1-2 ปี', 'IM ฉีดทุก 3 ปี', 'Oral กินครั้งเดียว', 'IV ฉีดทุก 1 ปี'],
    answer: 1,
    explain: 'TH rabies vaccine: SC, first dose 3 mo (puppy) → annual booster (ทุก 1-2 ปี), DLD รับรอง, type: inactivated, WHO/WOAH recommend ≥70% MDV coverage to interrupt transmission' },

  // ─── Hematology / Transfusion ─────────────────────────────
  { id: 7030, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['hematology', 'transfusion-calc'], type: 'mcq',
    q: 'สุนัขน้ำหนัก 20 kg, PCV 10%, ต้องการ donor blood (PCV 40%) เพิ่ม PCV ไป 20%, ใช้ blood กี่ mL (donor BV 90 mL/kg)',
    options: ['180', '270', '360', '450', '540'],
    answer: 3,
    explain: 'Vol = (PCV target - PCV recip) × BV recip / PCV donor = (20-10) × 90 × 20 / 40 = 18000/40 = 450 mL, standard formula, ปริมาณรวม cat = 60-70 mL/kg, dog = 80-90 mL/kg' },

  { id: 7032, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['hematology', 'cat-toxicity', 'heinz'], type: 'mcq',
    q: 'แมวกิน acetaminophen 1 เม็ด, pale gray cyanotic + chocolate-colored mucous, blood smear: red oxidized RBC inclusions',
    options: ['Leptocyte', 'Keratocyte', 'Heinz body', 'Spherocyte', 'Hemoglobin crystal'],
    answer: 2,
    explain: 'Acetaminophen toxic ในแมว (lack glucuronyl transferase) → methemoglobinemia + Heinz body anemia + hepatotoxicity, Tx: N-acetylcysteine (NAC) IV + transfusion, ห้ามเด็ดขาดในแมว\n\n💡 oxidative damage' },

  // ─── Toxicology ───────────────────────────────────────────
  { id: 7040, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['toxicology', 'chocolate'], type: 'mcq',
    q: 'สารพิษหลักใน chocolate ที่ทำให้สุนัขเป็น cardiac arrhythmia + hyperexcitability + seizure คือ',
    options: ['สาร Cocoa butter', 'สาร Mimosine จากกระถิน', 'สาร Capsaicin', 'สาร Pyrethrin', 'Theobromine + caffeine'],
    answer: 4,
    explain: 'Methylxanthine (theobromine + caffeine) = chocolate toxicosis, dark/baker chocolate >>> milk chocolate, Tx: induce vomiting + activated charcoal + supportive (no specific antidote), cardiac monitor + diazepam for seizure\n\n💡 methylxanthine' },

  { id: 7041, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['toxicology', 'ethylene-glycol'], type: 'mcq',
    q: 'สุนัขกิน antifreeze (ethylene glycol), acute Tx ภายใน 1 ชม. ',
    options: ['Activated charcoal', 'Ethanol IV infusion', 'Fomepizole (4-MP)', 'NSAID เพียงอย่างเดียว', 'Mannitol IV'],
    answer: 2,
    explain: 'EG → ADH metabolize → glycoaldehyde → glycolic + oxalic acid → AKI, Fomepizole (Antizol-Vet) blocks ADH, 2nd line: ethanol IV, gold ASAP within 3 hr, prognosis poor if AKI established' },

  { id: 7042, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['toxicology', 'lily-cat'], type: 'mcq',
    q: 'แมวกินดอกลิลลี่ (Lilium spp., Hemerocallis), target organ ที่ทำลาย',
    options: ['Liver', 'CNS', 'Kidney', 'Bone marrow', 'Heart'],
    answer: 2,
    explain: 'Lily toxicosis ในแมว = AKI, proximal tubular necrosis (mechanism unknown, cat-specific), all parts toxic (leaf, flower, pollen), Tx: aggressive fluids 48 hr + decontamination, prognosis poor if oliguric/anuric\n\n💡 proximal renal tubular damage → AKI' },

  { id: 7043, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['toxicology', 'rodenticide-warfarin'], type: 'mcq',
    q: 'สุนัขกิน warfarin rodenticide, antidote',
    options: ['Vitamin K1', 'Calcium gluconate', 'NAC', 'Atropine', 'Glucagon'],
    answer: 0,
    explain: 'Anticoagulant rodenticide (warfarin, brodifacoum) → block VitK epoxide reductase → inhibit clotting factors II, VII, IX, X, Tx: VitK1 PO/SC × 4 wk for long-acting, plasma if active bleed, monitor PT/aPTT' },

  { id: 7044, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['toxicology', 'organophosphate'], type: 'mcq',
    q: 'สุนัขกิน carbamate/organophosphate, SLUD signs (salivation, lacrimation, urination, defecation) + miosis + bradycardia, antidote',
    options: ['Phytomenadione', 'NAC (acetylcysteine)', 'Atropine + Pralidoxime', 'Activated charcoal alone', 'NSS เพียงอย่างเดียว'],
    answer: 2,
    explain: 'OP/carbamate → cholinesterase inhibition → muscarinic + nicotinic + CNS, Tx: atropine 0.2-0.5 mg/kg IV (titrate to dry mucous) + 2-PAM (regenerate ChE, useful in OP only, not carbamate), decontaminate skin/GI' },

  { id: 7045, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['toxicology', 'NSAID'], type: 'mcq',
    q: 'NSAID toxicity ใน dog → main organs damaged',
    options: ['Liver alone', 'Kidney alone', 'GI ulcer + AKI', 'Heart only', 'Bone marrow'],
    answer: 2,
    explain: 'NSAID toxicity: prostaglandin inhibition → GI mucosal damage (ulcer/perforation) + renal medullary papillary necrosis (AKI), Tx: omeprazole + sucralfate + IV fluid + monitor BUN/creat, cats more sensitive\n\n💡 renal papillary necrosis' },

  // ─── Care / Fluid / Critical Care ─────────────────────────
  { id: 7050, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['care', 'fluid', 'shock'], type: 'mcq',
    q: 'shock dog (decompensated), fluid bolus rate ที่ใช้',
    options: ['10-20 mL/kg/hr', '40 mL/kg/hr', '90 mL/kg/hr', '120 mL/kg/hr', '5 mL/kg/hr'],
    answer: 2,
    explain: 'Shock dose = 1 BV (dog 80-90 mL/kg, cat 50-60 mL/kg) IV bolus, ให้ ¼ (20-22 mL/kg) over 5-15 min, reassess, iso crystalloid (LRS) + colloid if needed' },

  { id: 7051, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['care', 'dehydration'], type: 'mcq',
    q: 'สุนัขแสดง tachycardia (HR 180) + skin tent slow + sunken eye + prolonged CRT, estimated dehydration',
    options: ['<5%', '5-7%', '8-10%', '10-12%', '>12% (moribund)'],
    answer: 2,
    explain: '8-10% dehydration: ตาลึก (retracted globes) + skin tent ค้าง + เยื่อเมือกแห้ง + CRT ยาว + หัวใจเต้นเร็ว ตรงกับโจทย์ทุกข้อ\n\n❌ ทำไมข้ออื่นผิด\n— 10-12% ต้องมีหลักฐานของ hypovolemia เพิ่มเข้ามาด้วย เช่น ความดันตก ชีพจรเบา ปลายเท้าเย็น ระดับความรู้สึกตัวเปลี่ยน ซึ่งโจทย์ไม่ได้ให้ไว้\n— 5-7% ยังไม่ถึงขั้นตาลึก อย่างมากคือ skin tent คืนตัวช้าลงและเยื่อเมือกเหนียว\n— น้อยกว่า 5% ตรวจร่างกายยังจับไม่ได้\n— มากกว่า 12% คือ moribund\n\n💡 ตาลึกบวก skin tent ค้าง = 8-10% ส่วน 10-12% รอจนมีสัญญาณว่าปริมาตรเลือดพร่องแล้ว' },

  { id: 7052, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['care', 'maintenance'], type: 'mcq',
    q: 'สุนัขน้ำหนัก 10 kg, maintenance fluid rate (60 mL/kg/day)',
    options: ['200 mL/day', '400 mL/day', '600 mL/day', '800 mL/day', '1,000 mL/day'],
    answer: 2,
    explain: 'Maintenance dog = 60 mL/kg/day (small), cat = 50 mL/kg/day, ใหญ่กว่า 30 kg ใช้ formula 70 × kg^0.75 (lean body), 10 kg × 60 = 600 mL/day' },

  { id: 7053, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['care', 'cpcr'], type: 'mcq',
    q: 'CPR ในสุนัข, compressions rate + depth',
    options: ['60 bpm, ⅓ chest depth', '80 bpm, ¼ chest depth', '100-120 bpm, ⅓-½ chest depth', '150 bpm, ½ chest depth', '200 bpm, ⅔ chest depth'],
    answer: 2,
    explain: 'RECOVER guidelines: chest compression 100-120 bpm, ⅓-½ chest width depth, 30:2 compression:ventilation if not intubated, uninterrupted 2 min cycles, epi 0.01 mg/kg IV q3-5 min for asystole' },

  // ─── Common Diseases by System ────────────────────────────
  { id: 7060, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['cardio','dcm','taurine'], type: 'mcq',
    q: 'แมวพันธุ์เปอร์เซียพบ dilated cardiomyopathy, supplement ใดที่อาจช่วย',
    options: ['Vitamin K', 'Calcium', 'Taurine', 'Iron', 'B12'],
    answer: 2,
    explain: 'Taurine deficiency = #1 cause of DCM in cat (cat-specific essential amino acid), supplementation can reverse early disease, modern cat food fortified, DDx grain-free diet DCM in dogs (BEG-DCM debated)' },

  { id: 7062, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['endocrine', 'addisons'], type: 'mcq',
    q: 'สุนัข Standard Poodle ½ ปี, waxing-waning weakness + hypotension + hyperK + hypoNa + Na:K <23, suspect',
    options: ['Diabetes mellitus', 'Cushing\\\'s disease', 'Hypoadrenocorticism', 'Hyperthyroidism', 'Acromegaly'],
    answer: 2,
    explain: 'Addison\'s = adrenocortical insufficiency, "great pretender", classic Na:K <27 (often <23), Dx: ACTH stim test (post-stim cortisol low), Tx: prednisolone + DOCP/Florinef, breed predisp: Std Poodle, Bearded Collie\n\n💡 Addison\'s disease' },

  { id: 7063, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['endocrine', 'cushings'], type: 'mcq',
    q: 'สุนัข middle-aged, PU/PD + polyphagia + abdominal distension + alopecia + thin skin, Dx test',
    options: ['Insulin assay', 'Cortisol single random', 'LDDST', 'CBC alone', 'T4 only'],
    answer: 2,
    explain: 'Cushing\'s (HAC) screening: LDDST, cortisol 8 h post-dex >1.4 µg/dL = positive; PDH ~85% vs adrenal tumor (AT) ~15%, แยกด้วย HDDST/endogenous ACTH/abdominal US' },

  { id: 7064, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['endocrine', 'feline-DM'], type: 'mcq',
    q: 'แมว Diabetes mellitus (DM), insulin ที่ใช้ first-line ในแมว',
    options: ['Regular insulin only', 'Glargine or PZI, BID', 'NPH human (short)', 'Detemir for dogs', 'Lispro (rapid-acting)'],
    answer: 1,
    explain: 'Cat DM Type 2 → glargine (long-acting) or PZI BID + low-carb high-protein diet, diet management can achieve remission ~30%, monitor home BG curve + fructosamine + clinical signs' },

  { id: 7065, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['gi', 'parvovirus'], type: 'mcq',
    q: 'สุนัข puppy 3 mo, acute hemorrhagic diarrhea + vomiting + leukopenia + dehydration, เชื้อ',
    options: ['Coronavirus (CCV)', 'Canine parvovirus', 'Distemper (CDV)', 'Adenovirus', 'Leptospirosis'],
    answer: 1,
    explain: 'CPV-2 = parvovirus, attack rapidly dividing cells (intestinal crypt + bone marrow), "rotting flesh" smell hemorrhagic D, Tx: IV fluid + antibiotics + antiemetic + plasma, vaccine 16+ wk final dose key' },

  { id: 7066, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['gi','gdv'], type: 'mcq',
    q: 'สุนัข German Shepherd 5 ปี, acute distended abdomen + ping sound + ไม่ retch, radiograph: "reverse C" / "double bubble" gastric shadow, suspect',
    options: ['Gastric dilatation alone', 'Gastric tumor', 'Gastric neoplasia', 'Gastric foreign body', 'Gastric Dilatation Volvulus'],
    answer: 4,
    explain: 'GDV = gastric distension + 180° volvulus, "reverse C / Popeye sign / double bubble" right lateral, breed: large deep-chest (GSD, Great Dane, Standard Poodle), Tx: trocharize → fluid → emergency gastropexy' },

  { id: 7067, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['urinary', 'feline-FLUTD'], type: 'mcq',
    q: 'แมวพันธุ์เปอร์เซีย male 5 ปี, stranguria + hematuria + obstruction, ที่ urinary bladder ใน body มี struvite crystal, Tx',
    options: ['Catheterize + IV fluid', 'Antibiotic only', 'Surgery PU first line', 'NSAID เพียงอย่างเดียว', 'Mannitol infusion'],
    answer: 0,
    explain: 'FLUTD obstruction emergency: relieve via catheter under sedation + IV fluid (correct hyperK) + diet ป้องกัน recurrence, struvite crystal: low-Mg + acidify urine, oxalate: alkalinize, perineal urethrostomy if recurrent\n\n💡 Hill\'s c/d Multicare' },

  // ─── Soft Tissue Surgery ─────────────────────────────────
  { id: 7070, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['surgery','gdv','gastropexy'], type: 'mcq',
    q: 'GDV ที่ stabilize แล้ว, surgical treatment ที่ป้องกัน recurrence',
    options: ['Splenectomy (ตัดม้าม)', 'Gastrostomy tube', 'Right-sided gastropexy', 'Cystotomy (เปิดกระเพาะปัสสาวะ)', 'Nephrectomy (ตัดไต)'],
    answer: 2,
    explain: 'Gastropexy ทำขณะ derotation surgery, attach pyloric antrum to right body wall, ป้องกัน recurrence (95%+), risk dogs (deep-chest large breed) → prophylactic gastropexy at neuter time\n\n💡 incisional or belt-loop' },

  { id: 7071, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['surgery', 'entropion'], type: 'mcq',
    q: 'สุนัข Pug มี chronic entropion (eyelid roll inward), surgical Tx',
    options: ['Episiotomy', 'Hotz-Celsus procedure', 'Cherry eye surgery', 'Distichiasis ablation', 'Lateral canthoplasty'],
    answer: 1,
    explain: 'Hotz-Celsus = standard entropion repair, remove crescent of skin parallel to eyelid margin, primary closure → roll lid outward, breed predisp: Pug, Bulldog, Sharpei, Chow Chow\n\n💡 eyelid skin wedge' },

  { id: 7072, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['surgery', 'cherry-eye'], type: 'mcq',
    q: 'สุนัข Bulldog 1 yr, prolapse of nictitans gland (cherry eye), Tx',
    options: ['Excise gland (NOT recommended — KCS risk)', 'Morgan pocket technique', 'Steroid topical only', 'Antibiotic only', 'No treatment'],
    answer: 1,
    explain: 'Cherry eye = prolapse of nictitans gland, ห้าม excise (loss of 30-50% tear → KCS), replace via Morgan pocket / tack-down method, breed: Bulldog, Beagle, Cocker, Sharpei\n\n💡 replace + tack to orbital rim' },

  { id: 7073, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['surgery', 'mastectomy'], type: 'mcq',
    q: 'สุนัข intact female 10 yr, single mammary mass 3 cm at gland 4 (left caudal abdominal), ไม่มี lymph node enlargement, surgery',
    options: ['Lumpectomy', 'Simple mastectomy (single gland)', 'Regional mastectomy (3+4+5+inguinal LN)', 'Bilateral mastectomy', 'Unilateral mastectomy + OHE'],
    answer: 4,
    explain: 'Caudal mammary tumor: drain to inguinal LN, regional or unilateral mastectomy + lymphadenectomy, OHE if intact (prevent estrogen-driven recurrence), half malignant; Ki-67 + grade prognostic' },

  { id: 7074, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['surgery', 'PU', 'obstruction'], type: 'mcq',
    q: 'แมวพันธุ์เปอร์เซีย male recurrent urethral obstruction, definitive surgery',
    options: ['Cystotomy (เปิดกระเพาะ)', 'Cystectomy', 'Penile amputation', 'Scrotal urethrostomy (in dog)', 'Perineal urethrostomy (PU)'],
    answer: 4,
    explain: 'Perineal urethrostomy (PU) ขยายท่อปัสสาวะส่วน pelvic urethra ในแมวเพศผู้ที่มี urethral obstruction ซ้ำจาก FLUTD ภาวะแทรกซ้อนสำคัญคือ stricture และ ascending UTI ส่วน SUB เป็นอุปกรณ์สำหรับ ureteral obstruction ไม่ใช่ urethral obstruction' },

  // ─── Orthopedic ───────────────────────────────────────────
  { id: 7080, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['ortho', 'cruciate'], type: 'mcq',
    q: 'สุนัข Labrador 6 yr, acute non-weight-bearing lameness rear limb + positive cranial drawer test + tibial compression test, Dx',
    options: ['Hip dysplasia (สะโพก)', 'Cranial cruciate rupture', 'Caudal cruciate', 'Medial collateral', 'Lateral collateral'],
    answer: 1,
    explain: 'Cranial cruciate ligament (CCL) rupture = canine ACL equivalent, "cranial drawer" + "tibial compression test" diagnostic, radiograph: stifle effusion, Tx: TPLO (tibial plateau leveling osteotomy) > extracapsular > TTA, Lab/Rottweiler predisposed' },

  { id: 7081, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['ortho', 'patella-luxation'], type: 'mcq',
    q: 'สุนัข Pomeranian "skip" lameness intermittent, stifle medial patella luxation grade II, primary muscle ที่ทำให้ luxate medial',
    options: ['Quadriceps femoris', 'Sartorius muscle', 'Pectineus muscle', 'Biceps femoris', 'Semimembranosus'],
    answer: 0,
    explain: 'Medial patella luxation: shallow trochlear groove + medial bowing of distal femur + tight medial retinaculum + quadriceps (vastus medialis) malalignment, grade I-IV, surgical: trochleoplasty + tibial tuberosity transposition + retinacular imbrication' },

  { id: 7082, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['ortho', 'hip-dysplasia'], type: 'mcq',
    q: 'สุนัข Golden Retriever 8 mo, hindlimb gait abnormal + Ortolani test positive, Dx',
    options: ['Cruciate ligament', 'Patella luxation', 'Hip laxity (early CHD)', 'Tibial deformity', 'Spondylosis'],
    answer: 2,
    explain: 'Ortolani sign = palpable click/clunk during reduction of subluxated hip, indicate joint laxity → early CHD (canine hip dysplasia), further: PennHIP DI + Norberg angle + OFA, Tx: JPS (juvenile pubic symphysiodesis) <16 wk' },

  { id: 7083, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['ortho', 'fracture-fixation'], type: 'mcq',
    q: 'สุนัข Pitbull 1 yr, femur diaphysis comminuted fracture, best fixation',
    options: ['External casting', 'Pinning + cerclage wire', 'Interlocking nail + cerclage', 'Plate + screws (LCP/DCP) ± rod', 'External skeletal fixation alone'],
    answer: 3,
    explain: 'Femur diaphyseal comminuted: bone plate + screws ± IM pin (PRICE/SOP construct) = strongest, ESF for open contaminated fractures, IL nail option, external cast inadequate for femur (above stifle)' },

  { id: 7084, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['ortho', 'hip-luxation'], type: 'mcq',
    q: 'สุนัขชน hip ออกข้าง (craniodorsal hip luxation), closed reduction, post-reduction immobilization',
    options: ['Ehmer sling (2 wk)', 'Hobble', 'Robert Jones bandage', 'Modified Robert Jones', 'Cast'],
    answer: 0,
    explain: 'Ehmer sling = abduction + internal rotation + flexion = forces hip into deep acetabulum 14 days, standard post-closed reduction, failure → toggle pin + open reduction' },

  // ─── Imaging / Diagnostics ────────────────────────────────
  { id: 7090, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['imaging', 'megaesophagus'], type: 'mcq',
    q: 'สุนัขพันธุ์ Bulldog puppy 3 mo, regurgitation post-feeding, radiograph: dilated esophagus cervico-thoracic, DDx ที่ต้องคิด',
    options: ['PRAA + esophageal FB', 'Pneumonia', 'Pulmonary edema', 'Pleural effusion', 'Heart base tumor'],
    answer: 0,
    explain: 'Megaesophagus puppy: vascular ring anomaly (PRAA) most common congenital, esophagus dilate cranial to heart base ~6-8 wk wean, esophageal FB acquired, Tx: surgery transection of ligamentum arteriosum' },

  { id: 7091, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['imaging', 'pneumothorax'], type: 'mcq',
    q: 'สุนัข trauma, suspect pneumothorax, best radiographic view',
    options: ['Right lateral', 'Left lateral', 'Dorsoventral', 'Ventrodorsal', 'Horizontal beam'],
    answer: 4,
    explain: 'Pneumothorax: horizontal beam radiograph ไวที่สุด เพราะอากาศลอยขึ้นด้านบนแยกปอดออกจากผนังอก; ใน lateral view ปกติเห็น cardiac silhouette ยกจาก sternum + retracted lung border; ถ้า respiratory distress ให้ thoracocentesis ก่อนถ่ายภาพ' },

  { id: 7092, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['imaging','gdv'], type: 'mcq',
    q: 'best radiographic view for GDV "double bubble / reverse C / shelf" sign',
    options: ['Dorsoventral (DV)', 'Ventrodorsal (VD)', 'Right lateral recumbency', 'Left lateral recumbency', 'Standing lateral'],
    answer: 2,
    explain: 'Right lateral recumbency = shows GDV "reverse C" / "double bubble" / "shelf sign", pylorus shifted dorsally + cranially, ห้าม wait for radiograph if patient unstable → trocharize first' },

  // ─── Anesthesia / Drugs ──────────────────────────────────
  { id: 7100, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['anesthesia', 'cat-injection'], type: 'mcq',
    q: 'cat injection-site sarcoma (FISS) ที่ recommended สำหรับ ฉีด vaccine (FeLV) ตำแหน่งใด',
    options: ['Skin scapular area', 'Lateral thoracic', 'Distal hindlimb', 'Lateral abdominal wall', 'Tail base'],
    answer: 2,
    explain: 'FISS prevention: ฉีดที่ distal limb (หรือ tail) เพื่อให้ amputation ได้ clean margin; FeLV = distal left pelvic limb, rabies = distal right pelvic limb; ห้ามฉีด interscapular' },

  { id: 7101, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['anesthesia', 'cat-medetomidine'], type: 'mcq',
    q: 'แมวให้ medetomidine แต่ HR ต่ำ + bradycardia, reversal',
    options: ['Atropine', 'Adrenaline', 'Atipamezole', 'Crystalloid fluid', 'Colloid fluid'],
    answer: 2,
    explain: 'α2-agonist reversal: atipamezole IM; สุนัข = 5× dose medetomidine (ปริมาตรเท่ากัน), แมว = 2.5× dose (ครึ่งปริมาตรของ medetomidine 1 mg/mL); หลีกเลี่ยง atropine routine ใน α2-induced bradycardia' },

  { id: 7102, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['anesthesia', 'isoflurane-MAP'], type: 'mcq',
    q: 'แมว 7 ปี under isoflurane, MAP <55 mmHg แม้ลด vaporizer และให้ crystalloid bolus 10 mL/kg แล้ว, Tx ต่อไปเพื่อเพิ่ม MAP',
    options: ['Atropine ฉีด IV', 'Dopamine 5-10 μg/kg/min', 'Dexamethasone IV', 'Adrenaline IV bolus', 'Bolus saline IV'],
    answer: 1,
    explain: 'Anesthetic hypotension: 1) ลด inhalant 2) crystalloid bolus ~10 mL/kg 3) ถ้ายังต่ำให้ positive inotrope/vasopressor, dopamine CRI 5-10 µg/kg/min มักเป็นตัวแรก, เป้า MAP >60 mmHg' },

  // ─── Reproduction / Pediatric ─────────────────────────────
  { id: 7110, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['repro', 'pyometra'], type: 'mcq',
    q: 'สุนัข intact female 8 yr, 2 mo post-estrus, purulent vaginal discharge + lethargy + leukocytosis, suspect',
    options: ['Vaginitis', 'Pregnancy', 'Pyometra', 'Cystic ovary', 'Cystitis'],
    answer: 2,
    explain: 'Pyometra = uterine infection during diestrus (progesterone influence), "stump pyometra" if had OHE, Tx: OHE (gold std) or aglepristone (PG-antag) + antibiotics if needed for breeding, closed cervix → emergency\n\n💡 closed cervix vs open' },

  { id: 7111, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['repro', 'cat-induced-ovulation'], type: 'mcq',
    q: 'แมว induced ovulator, ovulate หลัง mating ภายใน',
    options: ['1 hr', '6 hr', '24 hr', '48 hr', '72 hr'],
    answer: 2,
    explain: 'Cat = induced ovulator, LH surge after vaginal stimulation (multiple matings improve ovulation rate), ovulate ~24-30 hr post-coital, gestation ~63-65 d\n\n💡 ~24 hr post-coitus, requires LH surge' },

  { id: 7112, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['repro', 'puppy-eclampsia'], type: 'mcq',
    q: 'แม่สุนัขหลังคลอด 2-3 wk, acute hyperthermia + tetany + seizure, suspect',
    options: ['Dextrose IV bolus', 'Diazepam IV', 'Adrenaline IV', 'Dexamethasone IV', 'Calcium gluconate IV'],
    answer: 4,
    explain: 'Puerperal hypocalcemia (eclampsia) = milk fever in lactating bitch, Tx: 10% Ca gluconate 0.5-1.5 mL/kg slow IV (monitor cardiac) + remove pups + supplement calcium PO + wean if severe\n\n💡 puerperal tetany / eclampsia' },

  // ─── Dermatology ──────────────────────────────────────────
  { id: 7120, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['derm', 'atopy'], type: 'mcq',
    q: 'สุนัข Chihuahua 2 yr, chronic pruritus + erythema + secondary pyoderma, Tx ที่ช่วยลด pruritus + improve immune function',
    options: ['Fish oil', 'Oclacitinib (Apoquel)', 'Amoxicillin/clavulanate', 'Ketoconazole', 'Cyclophosphamide'],
    answer: 1,
    explain: 'Oclacitinib (Apoquel) ยับยั้ง JAK1 จึงลดสัญญาณของ IL-31 และไซโตไคน์ก่ออาการคัน ใช้ควบคุมอาการคันใน allergic/atopic dermatitis ควรรักษา secondary pyoderma ร่วม และเฝ้าระวังการติดเชื้อ' },

  { id: 7121, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['derm', 'pemphigus'], type: 'mcq',
    q: 'สุนัข pemphigus complex (autoimmune skin), standard Tx',
    options: ['Carprofen', 'Cortisol', 'Triamcinolone', 'Prednisolone', 'NSAID'],
    answer: 3,
    explain: 'Pemphigus = autoimmune ขุยเปื่อย/skin blister, Tx: prednisolone immunosuppressive dose + azathioprine/cyclosporine adjunct, skin biopsy (acantholysis + intraepithelial pustule) Dx, long-term taper to lowest dose\n\n💡 immunosuppressive 2-4 mg/kg/day' },

  // ─── Misc / Common ────────────────────────────────────────
  { id: 7130, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['ophth', 'cataract-DM'], type: 'mcq',
    q: 'สุนัข DM 2 yr, ตา bilateral cataract develop ภายใน 1 yr, cause',
    options: ['ภาวะความดันสูง', 'Sorbitol accumulation', 'ภาวะขาดน้ำ (dehydration)', 'การโดนรังสี UV', 'พันธุกรรม (genetic)'],
    answer: 1,
    explain: 'Diabetic cataract = sorbitol osmotic damage ใน lens, ~75% diabetic dog develop within 1 yr of DM diagnosis, Tx: phacoemulsification (cataract surgery), DDx cat (less prone to cataract)' },

  { id: 7131, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['neuro','ivdd'], type: 'mcq',
    q: 'สุนัข Dachshund 5 yr, acute paraplegia + no deep pain + bladder distended, suspect',
    options: ['Cruciate rupture', 'Pelvic fracture', 'Acute IVDD', 'Hip luxation', 'Spinal abscess'],
    answer: 2,
    explain: 'Hansen Type I IVDD: chondrodystrophic breeds (Dachshund, Beagle, Cocker), acute extrusion of nucleus pulposus → spinal cord compression, Dx: MRI, Tx: hemilaminectomy (early — within 48h while DP+), poor prognosis if DP- >48h\n\n💡 intervertebral disc disease, Hansen Type I' },

  { id: 7132, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['neuro', 'epilepsy'], type: 'mcq',
    q: 'สุนัข idiopathic epilepsy, first-line antiepileptic',
    options: ['Phenobarbital + KBr', 'Diazepam alone', 'Carbamazepine', 'Lamotrigine', 'Topiramate'],
    answer: 0,
    explain: 'Idiopathic epilepsy 1st line: phenobarbital, therapeutic 25-30 μg/mL, monitor liver + CBC q6mo, 2nd line: KBr, 3rd line: levetiracetam (Keppra), zonisamide, gabapentin' },

  { id: 7133, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['oncology', 'lymphoma'], type: 'mcq',
    q: 'สุนัข Golden 8 yr, multicentric lymphadenopathy + non-painful, FNA: large lymphoblast, Dx + first-line Tx',
    options: ['Lipoma, surgery', 'Multicentric lymphoma, CHOP', 'Histiocytoma, steroid', 'Carcinoma, radiation', 'Mast cell tumor, vinblastine'],
    answer: 1,
    explain: 'Multicentric lymphoma = #1 lymphoma form in dogs, FNA prescapular/popliteal LN, CHOP standard 19-25 wk protocol, 80-90% remission, MST 12-14 mo, Boxer, Golden, Bull Mastiff predisposed\n\n💡 cyclophosphamide+doxorubicin+vincristine+prednisolone' },

  { id: 7134, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['ortho', 'osteosarcoma'], type: 'mcq',
    q: 'สุนัข Greyhound 8 yr, acute lameness + decreased opacity + thin band of metaphysis at distal radius, suspect',
    options: ['Hypertrophic osteopathy', 'Osteosarcoma', 'Hypertrophic osteoarthropathy', 'Panosteitis', 'Septic arthritis'],
    answer: 1,
    explain: 'Osteosarcoma = #1 primary bone tumor in large breed dog, "moth-eaten lysis" + Codman triangle, sites: distal radius/ulna, proximal humerus, distal femur, proximal tibia "away from elbow, towards knee", MST limb amputation+chemo ~10-12 mo' },

  { id: 7135, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['oncology', 'mast-cell'], type: 'mcq',
    q: 'สุนัข Boxer 6 yr, skin nodule mass, FNA: round cell with metachromatic granules, Dx + Tx',
    options: ['Lipoma, monitor only', 'Histiocytoma, steroid', 'Mast cell tumor, grade-based Tx', 'Squamous cell, radiation', 'Mammary tumor, OHE'],
    answer: 2,
    explain: 'Canine MCT = ~20% skin tumors, Patnaik grade I-III or Kiupel low/high, grade I/low → wide excision (3 cm + 1 fascia plane), grade III/high → +chemo (vinblastine+pred or toceranib/Palladia + lomustine), "great pretender"\n\n💡 surgical excision + chemotherapy + Vinblastine, Lomustine, or Toceranib for high grade' },

  { id: 7136, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['behavior', 'separation-anxiety'], type: 'mcq',
    q: 'สุนัขมี separation anxiety + destruction when alone, pharmacotherapy adjunct',
    options: ['Diazepam alone', 'Fluoxetine', 'Phenobarbital', 'Ketamine', 'Adrenaline'],
    answer: 1,
    explain: 'Separation anxiety: SSRI (fluoxetine 1-2 mg/kg/day) + behavior modification (graduated independence training) + environmental enrichment, clomipramine TCA alternative, Reconcile = veterinary FDA-approved\n\n💡 Reconcile, SSRI' },

  // ─── Lab / Diagnostics ────────────────────────────────────
  { id: 7140, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['lab', 'liver-enzyme'], type: 'mcq',
    q: 'สุนัขที่ AST > ALT บ่งชี้',
    options: ['Acute liver damage (early)', 'Chronic liver disease', 'Muscle damage', 'Pancreatitis', 'GI hemorrhage'],
    answer: 2,
    explain: 'AST > ALT in dog/cat = muscle damage (myocardium + skeletal) + RBC hemolysis, check CK, ALT > AST = liver primary, GGT + ALP + bile acids = cholestasis\n\n💡 CK also elevated' },

  { id: 7141, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['lab', 'azotemia'], type: 'mcq',
    q: 'สุนัข BUN + creatinine สูง + USG <1.030, azotemia ชนิดใด',
    options: ['Pre-renal', 'Renal', 'Post-renal', 'Mixed', 'Normal'],
    answer: 1,
    explain: 'Renal azotemia = ↑BUN + ↑Cr + isosthenuria/hyposthenuria (USG <1.030 in dog or <1.035 in cat), pre-renal = USG concentrated, post-renal = obstruction (ruptured bladder, urolith)\n\n💡 intrinsic/intra-renal' },

  { id: 7142, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['lab', 'pancreatitis'], type: 'mcq',
    q: 'สุนัข vomit acute + cranial abdominal pain + lipemic serum, best diagnostic',
    options: ['Amylase เพียงอย่างเดียว', 'Lipase เพียงอย่างเดียว', 'Spec cPL + ultrasound', 'CBC เพียงอย่างเดียว', 'Radiograph เท่านั้น'],
    answer: 2,
    explain: 'Pancreatitis Dx: cPLI/SNAP cPL = pancreas-specific (amylase + lipase nonspecific), US shows enlarged hypoechoic pancreas + free fluid, Tx: NPO 24h → low-fat diet + antiemetic + IV fluid + analgesia' },

  // ─── Drug Calculations ────────────────────────────────────
  { id: 7150, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['calc', 'doxycycline'], type: 'mcq',
    q: 'สุนัข 20 kg, Tx Ehrlichia ด้วย doxycycline 5 mg/kg PO BID × 4 wk, ใช้ tablet 100 mg, ต่อมื้อกี่เม็ด',
    options: ['½', '1', '2', '5', '10'],
    answer: 1,
    explain: 'Dose: 5 mg/kg × 20 kg = 100 mg/dose, 100 mg tablet = 1 tablet/dose BID × 28 d = 56 tablets total, monitor for esophageal stricture (give with food/water)' },

  { id: 7151, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['calc', 'fluid-deficit'], type: 'mcq',
    q: 'สุนัข 10 kg, 8% dehydrated, maintenance 60 mL/kg/day + ongoing 0, total fluid 24h',
    options: ['400 mL', '800 mL', '1,000 mL', '1,400 mL', '2,000 mL'],
    answer: 3,
    explain: 'Deficit = %dehydration × BW = 0.08 × 10,000 mL = 800 mL, Maintenance = 60 × 10 = 600 mL, Total 24h = 800 + 600 = 1,400 mL, replace deficit over 24-48h depending on stability' },

  { id: 7152, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['calc', 'BSA-chemo'], type: 'mcq',
    q: 'สุนัข 15 kg, doxorubicin 30 mg/m², BSA = (10.1 × kg^⅔)/100 ≈ 0.61 m², ใช้ doxorubicin กี่ mg',
    options: ['10 mg', '15 mg', '18 mg', '25 mg', '30 mg'],
    answer: 2,
    explain: 'Chemo: BSA-based dosing, 0.61 m² × 30 mg/m² = 18 mg doxorubicin, cumulative dose limit 180-240 mg/m² (~5-7 doses) due to cardiotoxicity, pre-medicate diphenhydramine + monitor cardiac\n\n💡 ≈ 0.61 × 30' },

  // ─── Common Emergency ────────────────────────────────────
  { id: 7160, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['emerg', 'hyperK'], type: 'mcq',
    q: 'แมว PU obstruction + K+ 8.5 mEq/L + bradycardia, acute Tx hyperkalemia',
    options: ['Diltiazem เพียงอย่างเดียว', 'Furosemide IV', 'Amiodarone IV', 'Ca gluconate + dextrose', 'Magnesium phosphate'],
    answer: 3,
    explain: 'Hyperkalemia >7-8: 1) Ca gluconate 10% 0.5-1 mL/kg slow IV (membrane stabilize) 2) Dextrose ± regular insulin (K shift in) 3) NaHCO3 if acidotic 4) relieve obstruction + IV fluid, ECG: tall T + small P + wide QRS\n\n💡 shift K intracellular' },

  { id: 7161, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['emerg', 'anaphylaxis'], type: 'mcq',
    q: 'สุนัขฉีด vaccine 15 min, acute swelling + urticaria + dyspnea, drug แรก',
    options: ['Terbutaline ฉีด', 'Epinephrine 0.01 mg/kg', 'Aminophylline IV', 'Dexamethasone IV', 'Diphenhydramine IM'],
    answer: 1,
    explain: 'Anaphylaxis: epi 0.01 mg/kg IM lateral thigh first-line (α + β agonist), adjunct: antihistamine + steroid + IV fluid + bronchodilator, monitor for biphasic reaction up to 24h\n\n💡 1:1000 = 0.01 mL/kg' },

  { id: 7162, subject: 'vca', topic: 'dogcat', year: 5, source: SRC,
    tags: ['emerg', 'gastric-decompression'], type: 'mcq',
    q: 'GDV trocharize ไม่สำเร็จ → temporary gastric decompression ทันที',
    options: ['Partial tracheostomy', 'Nasogastric intubation', 'Radial tracheostomy', 'Permanent tracheostomy', 'Temporary tracheostomy'],
    answer: 1,
    explain: 'GDV decompression sequence: 1) percutaneous trocharization with large-bore needle right paralumbar fossa 2) nasogastric tube under sedation 3) emergency surgery with derotation + gastropexy' },

];
