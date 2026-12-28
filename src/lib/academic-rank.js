// "รศ. น.สพ. ดร." is written in some twenty ways across the three faculties. In English it is the rank and the doctorate;
// a post that is not a rank ("ผอช.") answers null and is shown as it is written.
const RANKS = [
  [/^(ศาสตราจารย์กิตติคุณ|ศ\.กิตติคุณ)/, 'Professor Emeritus'],
  [/^(ผู้ช่วยศาสตราจารย์|ผศ\.)/, 'Assistant Professor'],
  [/^(รองศาสตราจารย์|รศ\.)/, 'Associate Professor'],
  [/^(ศาสตราจารย์|ศ\.)/, 'Professor'],
  [/^(อาจารย์|อ\.)/, 'Lecturer'],
];

export function rankInEnglish(position = '') {
  const rank = RANKS.find(([thai]) => thai.test(position))?.[1];
  return rank ? rank + (/ดร\./.test(position) ? ', Dr.' : '') : null;
}
