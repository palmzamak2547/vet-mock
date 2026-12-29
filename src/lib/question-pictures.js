// Which row of the picture library (src/lib/tissues.js) stands under the answer of a question. Read off the question's
// own words, so a question written later gets its picture too. A row names what it shows, so a rule only has to be sure
// that the question is about that thing: the organism, the lesion or the tissue it names. The species counts: a genus
// that the picture shows one species of asks for that species, and a stage or an animal it does not show gets none.
// The right answer is read before the stem, and the first rule that fits wins.

// Names that are a subject of their own wherever they stand. A third pattern is what the question must also say.
const ANYWHERE = [
  ['osteoclast', /osteoclast/i], ['plasma-cell', /plasma cell(?! tumou?r| neoplas)/i],
  ['nocardia', /nocardi/i], ['actinomyces-bovis', /actinomyces bovis|lumpy jaw|sulfur granule/i], ['dermatophilus', /dermatophil|rain (scald|rot)|streptothricosis/i],
  ['saprolegnia', /saprolegni/i], ['kunkers', /kunker/i], ['pythiosis', /pythiosis/i], ['pythium', /pythium insidiosum/i], ['prototheca', /prototheca/i], ['aspergillus', /aspergill/i],
  ['dimorphic-fungus', /dimorphic/i],
  ['negri-body', /negri/i], ['syncytium', /syncyti/i, /^(?!.*intranuclear)/is], ['agid', /\bagid\b|coggins|agar gel immuno/i],
  ['giardia-cyst', /giardia/i], ['trichomonad', /trichomon/i], ['balantidium', /balantidium coli|balantidi[ao]sis/i],
  ['cystoisospora', /isospora/i, /suis|สุกร|หมู|\bpig|swine/i], ['cryptosporidium', /cryptosporid/i],
  ['toxoplasma-tachyzoites', /toxoplasm/i, /^(?!.*oocyst)/is], ['trypanosoma', /trypanosom(?!a cruzi)|\bsurra\b/i], ['leishmania', /leishman/i], ['haemoproteus', /haemoproteus/i],
  ['leucocytozoon', /leucocytozo/i], ['ehrlichia-canis', /ehrlichia canis|\be\. canis\b/i], ['anaplasma-marginale', /anaplasma marginale|\ba\. marginale\b/i],
  ['haemotropic-mycoplasma', /ha?emotropic mycoplasma|haemobartonella|mycoplasma ha?emo/i, /แมว|\bcats?\b|feli[ns]/i],
  ['tsi', /triple sugar|\btsi\b/i], ['disk-diffusion', /disk diffusion|kirby/i], ['etest', /\be-?test\b/i], ['coagulase', /^coagulase test/i], ['macconkey', /macconkey/i],
  // A tumour looks different from one animal to the next, so these ask for the animal the picture is of.
  ['mast-cell-tumour', /mast cell tumou?r|mastocytoma/i, /สุนัข|หมา|\bdogs?\b|canine|boxer/i], ['squamous-cell-carcinoma', /squamous cell carcinoma/i, /แมว|\bcats?\b|feline/i],
  ['melanoma', /melanoma/i, /สุนัข|\bdogs?\b|canine/i], ['sarcoid', /sarcoid(?!osis)/i], ['t-cell-lymphoma', /t-cell lymphoma/i, /สุนัข|\bdogs?\b|canine/i],
  ['b-cell-lymphoma', /b-cell lymphoma/i, /สุนัข|\bdogs?\b|canine/i], ['mammary-carcinoma', /mammary (gland )?(tumou?r|carcinoma|adenocarcinoma)/i, /แมว|\bcats?\b|feline/i],
  ['urothelial-carcinoma', /transitional cell carcinoma|urothelial/i], ['prostatic-carcinoma', /prostatic (adeno)?carcinoma/i], ['seminoma', /seminoma/i],
  ['sertoli-cell-tumour', /sertoli cell tumou?r/i],
  ['distemper-brain', /distemper|\bcdv\b/i], ['pseudorabies-brain', /pseudorabies|aujeszky/i], ['pox-skin', /fowl ?pox|avipox|avian pox|ฝีดาษไก่|ฝีดาษนก/i],
  ['fip-vasculitis', /\bfip\b|feline infectious peritonitis/i], ['proliferative-ileitis', /lawsonia|proliferative (ileitis|enteropathy)|porcine intestinal adenomatosis/i],
  ['interstitial-pneumonia', /interstitial pneumonia/i, /prrs/i], ['fibrinous-pleuritis', /fibrinous pleuritis/i, /สุกร|หมู|\bpigs?\b|swine|pleuropneumoniae/i],
  // Shown in the yak, a close relative of cattle; the picture's own line names the animal.
  ['lumpy-skin', /lumpy skin disease/i],
  ['pemphigus-foliaceus', /pemphigus foliaceus/i, /^(?!.*vulgaris)/is], ['prostatic-hyperplasia', /prostatic hyperplasia|\bbph\b/i], ['prostatitis', /prostatitis/i],
  ['rabies-brain', /\brabies|พิษสุนัขบ้า/i, /สมอง|brain|fluorescent|\bfat\b|\bdfa\b|neuron|histopath/i],
  ['tuberculosis', /\btubercul(?!in)|วัณโรค/i, /^(?!.*(avium|avian|นก|ไก่|สัตว์ปีก|coli)).*(รอยโรค|granulom|ผ่าซาก|acid.?fast|ต่อมน้ำเหลือง|necrop|caseous)/is],
  // A healthy heart: for the question which valve it is or what the valve parts, not for its diseases or where to listen.
  ['real-heart-open', /mitral valve/i, /ลิ้นหัวใจใด|กั้นอยู่ระหว่าง/],
  ['real-eye-ciliary', /ciliary body/i, /โครงสร้างใด/],
  // After the diseases with a picture of their own. This one is of a herpesvirus; an adenovirus fills the nucleus another way.
  ['cowdry-a', /cowdry|intranuclear inclusion/i, /cowdry|herpes|laryngotracheitis|\bkhv\b|\behv\b/i],
];

// Tissues that every course names in passing: only histology asks about how they look.
const IN_HISTOLOGY = [
  ['bird-bursa', /bursa of fabricius/i], ['purkinje-fiber', /purkinje fib/i], ['cardiac-muscle', /intercalated disc/i], ['muscular-artery', /muscular artery/i],
  ['elastic-artery', /elastic artery/i], ['large-vein', /large vein/i], ['pancreas', /pancreas/i], ['thyroid', /thyroid gland/i], ['mesothelium', /mesothelium/i],
  ['mature-follicle', /corona radiata|theca interna|cumulus/i], ['primordial-follicle', /primordial follicle|primary follicle/i], ['cervix', /cervix/i],
  ['oviduct', /oviduct|uterine tube/i], ['uterus', /stratum vasculare/i], ['fish-skin', /epidermis ของปลา/i], ['fish-gill', /gill filament/i],
  ['fish-swim-bladder', /swim bladder/i], ['fish-kidney', /ไตของปลา/i], ['bronchiole', /terminal bronchioles? คือ/i], ['thymus', /thymic corpuscle/i],
  ['lymph-node', /paracortex|germinal center/i], ['peyers-patch', /peyer/i], ['tonsil', /tonsil/i], ['spleen', /red pulp|splenic|ในม้าม/i], ['testis', /testis/i],
  ['placenta-ruminant', /placentome/i], ['trachea', /trachealis/i], ['cornea', /ของ cornea/i], ['choroid', /tapetum lucidum/i], ['cochlea', /cochlea/i],
  ['renal-corpuscle', /mesangial|macula densa|jg cells/i], ['thick-skin', /stratum (spinosum|lucidum)/i], ['neuron-ganglion', /ganglion cell/i],
  ['enteric-plexus', /myenteric plexus/i], ['cell-parts', /^nucleolus/i], ['liver', /bile canaliculi/i], ['strat-squamous', /stratified squamous/i],
  ['simple-cuboidal', /simple cuboidal/i], ['simple-columnar', /simple epithelium กลุ่ม columnar/i], ['respiratory-mucosa', /pseudostratified columnar/i],
];

// What a picture of a tissue has nothing to say about: vaccines, doses, the drug to give.
const OTHER_MATTERS = /วัคซีน|vaccin|เข็ม|titer|ขนาดยา|\bdose\b|mg\/kg|drug of choice|ยาที่ใช้|ใช้ยา|ยาใด|ด้วยยา|ยารักษา|ยาต้าน|ยาฆ่าเชื้อ|ยาสูตร|ให้ยาต่อ|รักษาด้วย|, tx\b/i;
// "Which one is not", "which is wrong", "all except": the answer is the odd one out, and a picture would vouch for it.
const ODD_ONE_OUT = /ใด\s*(ไม่|ผิด)|ยกเว้น|\bexcept\b|\bnot\b/i;

const rightAnswer = ({ options, answer }) => (Array.isArray(options) && Number.isInteger(answer) ? String(options[answer] ?? '') : '');

/** The id of the row whose picture belongs under this question's answer, or null. */
export function pictureFor(q) {
  if (!q?.q) return null;
  const right = rightAnswer(q), whole = `${q.q} ${right}`;
  if (OTHER_MATTERS.test(whole) || ODD_ONE_OUT.test(q.q) || q.answer === false) return null;
  const rules = q.subject === 'vet-histo' ? [...ANYWHERE, ...IN_HISTOLOGY] : ANYWHERE;
  for (const text of [right, q.q]) {
    const found = rules.find(([, names, also]) => names.test(text) && (!also || also.test(whole)));
    if (found) return found[0];
  }
  return null;
}

/** Every row a rule can lead to, for the tests. */
export const PICTURED_ROWS = [...ANYWHERE, ...IN_HISTOLOGY].map(([id]) => id);
