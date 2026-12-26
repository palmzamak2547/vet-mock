// ============================================================
// The short name a source goes by: WOAH, MSD, JAVMA, สธ.
// ============================================================
// For VetWiki, scripts/regen-vetwiki-runtime-data.mjs writes the result into each
// source as `mark`, so an article carries the names and not this table; the
// library page reads it for the sources on its shelf.
// Only names their owners or their readers really use stand here. Every other
// source keeps its written name and gets the picture of its kind instead
// (components/SourceMark.jsx): initials made up for a journal say nothing.
//
// The marks are set in VetMock's own type and colours. The owners' emblems are
// theirs, and most of them are allowed only with written leave (WHO, CDC, PubMed).
// ============================================================

const SOURCES_BY_NAME = [
  // Together first: a document of several houses is not one house's.
  [/^FAO, UNEP, WHO|^WHO\/FAO\/WOAH\/UNEP/, 'Quadripartite'],
  [/\(Tripartite\)$/, 'Tripartite'],
  [/^WOAH\b|^World Organi[sz]ation for Animal Health/, 'WOAH'],
  [/^MSD Veterinary Manual/, 'MSD'],
  [/^Merck\b/, 'Merck'],
  [/^(FAO\/WHO )?Codex Alimentarius/, 'Codex'],
  [/^WHO\b|^World Health Organi[sz]ation( \(WHO\)| with .*)?$/, 'WHO'],
  [/^FAO\b|^Food and Agriculture Organi[sz]ation/, 'FAO'],
  [/^(CDC\b|(United States |U\.?S\.? )?Centers for Disease Control)/, 'CDC'],
  [/^MMWR\b/, 'MMWR'],
  [/^(USDA\b|United States Department of Agriculture)/, 'USDA'],
  [/^U\.?S\.? Environmental Protection Agency/, 'US EPA'],
  [/^(FDA\b|U\.?S\.? Food and Drug Administration)/, 'US FDA'],
  [/^(European (Commission|Union|Parliament)|Council of the European)/, 'EU'],
  [/^EFSA\b/, 'EFSA'],
  [/^StatPearls/, 'StatPearls'],
  [/^(SEAFDEC|Southeast Asian Fisheries Development)/, 'SEAFDEC'],
  [/^WSAVA\b/, 'WSAVA'],
  [/^CITES\b/, 'CITES'],
  [/^World Trade Organi[sz]ation/, 'WTO'],
  [/^Global Food Safety Initiative/, 'GFSI'],
  [/^Elsevier\b/, 'Elsevier'],
  [/^Tetra Pak\b/, 'Tetra Pak'],
  [/ราชกิจจานุเบกษา/, 'ราชกิจจาฯ'],
  [/^(ACFS\b|National Bureau of Agricultural Commodity|สำนักงานมาตรฐานสินค้าเกษตรและอาหารแห่งชาติ)/, 'มกอช.'],
  [/(กรมปศุสัตว์|^DLD\b|^Department of Livestock Development)/, 'กรมปศุสัตว์'],
  [/^(กรมประมง|Department of Fisheries, (Thailand|Bangkok))/, 'กรมประมง'],
  [/กรมควบคุมโรค/, 'กรมควบคุมโรค'],
  [/^กระทรวงสาธารณสุข/, 'สธ.'],
  [/^กระทรวงเกษตรและสหกรณ์/, 'กษ.'],
  // Journals that are called by their letters.
  [/^(J Am Vet Med Assoc|Journal of the American Veterinary Medical Association)/, 'JAVMA'],
  [/^Am J Vet Res$/, 'AJVR'],
  [/^J Vet Intern Med$/, 'JVIM'],
  [/^J Feline Med Surg$/, 'JFMS'],
  [/^J Vet Emerg Crit Care/, 'JVECC'],
  [/^J Small Anim Pract$/, 'JSAP'],
  [/^J Am Anim Hosp Assoc$/, 'JAAHA'],
  [/^J Vet Diagn Invest$/, 'JVDI'],
  [/^(Equine Vet J|Equine veterinary journal)\b/, 'EVJ'],
  [/^(J Equine Vet Sci|Journal of equine veterinary science)$/, 'JEVS'],
  [/^Vet Clin North Am\b/, 'Vet Clinics'],
  [/^(Vet Anaesth Analg|Veterinary anaesthesia and analgesia)$/, 'VAA'],
  [/^Vet Radiol Ultrasound$/, 'VRU'],
  [/^Vet Comp Orthop Traumatol$/, 'VCOT'],
  [/^J Zoo Wildl Med$/, 'JZWM'],
  [/^J Wildl Dis$/, 'JWD'],
  [/^J Dairy Sci$/, 'JDS'],
  [/^J Anim Sci$/, 'JAS'],
  [/^(J Food Prot|Journal of food protection)$/, 'JFP'],
  [/^(Emerg Infect Dis|Emerging infectious diseases)$/, 'EID'],
  [/^Clin Infect Dis$/, 'CID'],
  [/^J Infect Dis$/, 'JID'],
  [/^Am J Trop Med Hyg$/, 'AJTMH'],
  [/^(N Engl J Med|The New England journal of medicine)$/, 'NEJM'],
  [/^Proc Natl Acad Sci U ?S ?A$/, 'PNAS'],
];

/** The registry's own acronym: "American Association of Equine Practitioners (AAEP)". Three letters at least: (NY) and (US) are places. */
const acronym = (org) => org.match(/^([A-Z][A-Z&]{2,7})(\s*\(|$)/)?.[1] || org.match(/\(([A-Z][A-Z&]{2,7})[,)]/)?.[1] || '';

/** @returns {string} the mark, or '' where the source has none of its own. */
export function sourceMark(src) {
  const org = String(src?.organization || '').trim();
  const known = SOURCES_BY_NAME.find(([is]) => is.test(org))?.[1];
  if (known) return known;
  // A chapter filed under its author only: the shelf the link opens is what a reader knows.
  if (!org && /ncbi\.nlm\.nih\.gov\/books\//.test(String(src?.url || ''))) return 'NCBI Bookshelf';
  return acronym(org);
}
