#!/usr/bin/env node
// Generate the fail-closed question delivery gate.
//
// A question that explicitly requires a figure but has no figure, or whose own
// metadata says its answer/scope is still unclear, cannot be delivered with
// confidence. Keep it in the source bank for repair/provenance, but exclude it
// from counts and runtime pools until the missing evidence is resolved.

import fs from 'node:fs';
import path from 'node:path';
import { bankFiles, readBank } from './lib/bank-file.mjs';
import { needsFigure } from './lib/question-standard.mjs';
import { questionNeedsAnswerReview } from '../src/lib/question-prediction.js';

// Line endings (and the Built stamp) are ignored when comparing. Git checks
// these files out with CRLF on Windows while the generator writes LF, so a
// byte-for-byte comparison called the file STALE on every Windows machine
// until someone regenerated locally — and then called it stale again after
// the next checkout. A check that is red for reasons unrelated to its
// subject teaches people to ignore it. One helper serves every generator.
import { sameGenerated } from './lib/same-generated.mjs';


const OUT = 'src/data/question-delivery.generated.js';
const CHECK = process.argv.includes('--check');

// Single questions held back from learners while their answer keys are
// rechecked. The questions stay in the source file; delete an entry to release
// it. An answer-key review on 12 Dec 2026 of questions-y5-final-mixed.js found
// the first group with a wrong key, two correct options, or a stem too thin to answer.
// Questions whose key was right but whose explanation was wrong stay live.
const HELD_FOR_KEY_REVIEW = 'เฉลยพักไว้ระหว่างตรวจใหม่';
const HELD_QUESTIONS = new Set([
  'avian-medicine:8030',
  'avian-medicine:8048',
  'livestock-pathology:8003',
  'rec-adv-bioscience:8044',
  'rec-adv-bioscience:8049',
  'rec-adv-bioscience:8051',
  'swine-clinic:8021',
  'swine-clinic:8023',
  'swine-clinic:8042',
  'vca:8000',
  'vca:8005',
  'vca:8006',
  'vca:8008',
  'vca:8010',
  'vca:8012',
  'vca:8013',
  'vca:8035',
  'vca:8047',
  // Held after the 19 Dec 2026 review of the remaining banks: wrong key,
  // more than one correct option, no correct option, or a stem too thin.
  'avian-medicine:105035',
  'avian-medicine:105082',
  'avian-medicine:105859',
  'avian-medicine:205007',
  'avian-medicine:205016',
  'avian-medicine:205031',
  'avian-medicine:206011',
  'avian-medicine:206016',
  'biochem-1:70019',
  'biochem-1:70020',
  'biochem-1:70033',
  'biochem-1:74019',
  'biochem-1:74051',
  'biochem-1:74067',
  'biochem-1:74073',
  'biochem-1:75019',
  'biochem-1:76003',
  'com3:1504',
  'com4:97',
  'com4:98',
  'comp-repro-clinic:8401',
  'comp-repro-clinic:8447',
  'epidemiology:105091',
  'herd-health-rum:94515',
  'herd-health-rum:94538',
  'livestock-pathology:8212',
  'livestock-pathology:8214',
  'livestock-pathology:8215',
  'livestock-pathology:8223',
  'livestock-pathology:8235',
  'livestock-pathology:8250',
  'livestock-pathology:8261',
  'practrum:2036',
  'practrum:3041',
  'practrum:3044',
  'repro-lect:1804',
  'repro-lect:1858',
  'repro-lect:1874',
  'repro-lect:1875',
  'repro-lect:52030',
  'repro-lect:52031',
  'repro-lect:52050',
  'repro:62',
  'surg1:94223',
  'vet-imaging:91010',
  'vet-neuroanat:106810',
  'vet-neuroanat:106850',
  'zoonoses:106037',
  // Held after the 19 Dec 2026 follow-up: the same answer-key problems found
  // in the 12 Dec review rounds that had not been held yet.
  'aquatic-clinic:105910',
  'aquatic-clinic:202146',
  'aquatic-clinic:202193',
  'aquatic-clinic:202434',
  'aquatic-clinic:211078',
  'aquatic-clinic:217712',
  'avian-medicine:206053',
  'avian-medicine:218240',
  'biochem-1:72023',
  'cliapprum:2118',
  'cliapprum:2131',
  'cliapprum:5077',
  'com3:1327',
  'com3:1333',
  'com3:1348',
  'com3:1356',
  'com3:1357',
  'com3:1361',
  'com3:1370',
  'com3:1388',
  'com3:713',
  'com3:731',
  'com3:826',
  'com3:848',
  'com3:852',
  'com3:866',
  'com3:891',
  'com3:894',
  'com4:1015',
  'com4:1056',
  'com4:1126',
  'com4:1131',
  'com4:1133',
  'com4:1137',
  'com4:1146',
  'com4:263',
  'com5:554',
  'com5:602',
  'epidemiology:213524',
  'equine-medicine:105350',
  'equine-medicine:105389',
  'equine-medicine:202038',
  'equine-medicine:202393',
  'equine-medicine:207594',
  'equine-repro:105567',
  'exotic:1581',
  'exotic:50034',
  'exotic:50035',
  'exotic:94013',
  'exotic:94023',
  'food-industry:202262',
  'food-industry:207062',
  'food-industry:207070',
  'milk-meat-hygiene:101034',
  'milk-meat-hygiene:104500',
  'milk-meat-hygiene:104776',
  'milk-meat-hygiene:105644',
  'milk-meat-hygiene:105684',
  'milk-meat-hygiene:105733',
  'milk-meat-hygiene:202272',
  'milk-meat-hygiene:207107',
  'milk-meat-hygiene:207113',
  'milk-meat-hygiene:207119',
  'milk-meat-hygiene:207344',
  'milk-meat-hygiene:207416',
  'milk-meat-hygiene:207443',
  'milk-meat-hygiene:212062',
  'milk-meat-hygiene:212097',
  'milk-meat-hygiene:214097',
  'milk-meat-hygiene:214159',
  'poultry:1700',
  'poultry:1913',
  'poultry:1944',
  'surg3:209',
  'swine-clinic:209148',
  'vca:6062',
  'vca:6074',
  'vca:6142',
  'vca:6152',
  'vca:6211',
  'vca:6243',
  'vca:6301',
  'vca:6414',
  'vca:6453',
  'vca:6454',
  'vca:6500',
  'vca:6501',
  'vca:6801',
  'vca:6814',
  'vca:6861',
  'vca:6873',
  'vca:694480',
  'vca:694542',
  'vca:7091',
  'vca:7102',
  'vca:7120',
  'zoonoses:210594',
  'zoonoses:219938',
]);

const blocked = [];
for (const file of bankFiles()) {
  const { questions } = await readBank(file);
  for (const q of questions) {
    let reason = null;
    if (HELD_QUESTIONS.has(`${q.subject}:${q.id}`)) {
      reason = HELD_FOR_KEY_REVIEW;
    } else if (questionNeedsAnswerReview(q)) {
      reason = 'เฉลยหรือขอบเขตยังรอการตรวจสอบ';
    } else if (needsFigure(q)) {
      reason = 'ต้องใช้ภาพประกอบ แต่ยังไม่มีภาพที่ตรวจสอบแล้ว';
    } else {
      const image = q.image || q.imagePath;
      if (typeof image === 'string' && image.startsWith('/')) {
        const diskPath = path.join('public', image.replace(/^\//, ''));
        if (!fs.existsSync(diskPath)) reason = 'อ้างภาพประกอบที่ไม่มีไฟล์ในระบบ';
      }
    }
    if (!reason) continue;
    blocked.push({
      key: `${q.subject}:${q.id}`,
      reason,
      source: path.basename(file),
    });
  }
}

blocked.sort((a, b) => a.key.localeCompare(b.key));
const lines = [
  '// AUTO-GENERATED by scripts/regen-question-delivery.mjs - do not hand-edit.',
  '// Questions stay in source banks for repair, but never enter learner pools.',
  '',
  `export const BLOCKED_QUESTIONS = ${JSON.stringify(blocked, null, 2)};`,
  '',
  '// Runtime code only needs the keys. A separate key list lets the bundler drop',
  '// BLOCKED_QUESTIONS (reasons and sources, used by scripts and tests) from first load.',
  `const BLOCKED_KEYS = new Set(${JSON.stringify(blocked.map((item) => item.key))});`,
  '',
  "export const questionDeliveryKey = (question) => `${question?.subject || ''}:${question?.id ?? ''}`;",
  'export const isQuestionDeliverable = (question) => !BLOCKED_KEYS.has(questionDeliveryKey(question));',
  `export const BLOCKED_QUESTION_COUNT = ${blocked.length};`,
  '',
];
const output = lines.join('\n');

if (CHECK) {
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (!sameGenerated(current, output)) {
    console.error(`✗ ${OUT} ไม่ตรงกับคลังโจทย์ปัจจุบัน - รัน npm run regen:delivery`);
    process.exit(1);
  }
  console.log(`✓ question delivery gate ตรงกัน: ปิดไว้ ${blocked.length} ข้อ`);
} else {
  fs.writeFileSync(OUT, output, 'utf8');
  console.log(`✓ wrote ${OUT}: ปิดไว้ ${blocked.length} ข้อที่ยังตอบอย่างมั่นใจไม่ได้`);
}
