// The people round the modelled student: twelve on the rankings, two study groups, their names and faces. Laid over
// student.js's answers for a look at a page with life in it (scripts/look.mjs); a spec asks for them when it needs them.
import { PICTURES } from '../../../src/lib/public-display.js';
import { UID } from './student.js';

const NAMES = ['sweep_student', 'มะลิ', 'ภูมิ', 'Nong Fern', 'ต้นน้ำ', 'ออมสิน', 'พลอยใส รักสัตว์', 'Beam', 'ข้าวหอม', 'จิรา', 'Mook', 'ปลายฟ้า'];
const FACES = PICTURES.map((p) => p.emoji);
const ANSWERED = [50, 30, 20, 50, 100, 10, 25, 50, 20, 30, 15, 5];
const RIGHT = [72, 94, 90, 88, 86, 80, 76, 74, 70, 63, 60, 40];
const SUBJECTS = ['epidemiology', 'zoonoses', 'one-health', 'aquatic-clinic'];
const GROUPS = [['11111111-1111-4111-8111-111111111111', 'Vet 86 ติวไฟนอล', 'K7M2QX', 'admin', 20], ['22222222-2222-4222-8222-222222222222', 'แก๊งระบาดวิทยา ปี 5 อ่านด้วยกันทุกคืน', 'PX4T9B', 'member', 9]];

export function people(now) {
  const ago = (days) => new Date(now - days * 864e5).toISOString();
  const ids = NAMES.map((_, i) => (i ? `55555555-5555-4555-8555-${String(i).padStart(12, '0')}` : UID));
  const profiles = NAMES.map((username, i) => ({ id: ids[i], username, avatar_emoji: FACES[i], created_at: ago(90) }));
  const board = profiles.map(({ id, username, avatar_emoji }, i) => ({
    id: `r${i}`, user_id: id, mode: 'exam', subject: SUBJECTS[i % 4], total: ANSWERED[i], correct: Math.round(ANSWERED[i] * RIGHT[i] / 100), pct: RIGHT[i],
    year: 5, phase: '1-mid', created_at: ago(i), username, avatar_emoji, score_source: 'server', profiles: { username, avatar_emoji },
  })).sort((a, b) => b.pct - a.pct);
  const groups = GROUPS.map(([id, name, code, role, days]) => ({ group_id: id, role, groups: { id, name, code, created_at: ago(days) } }));
  const members = ids.slice(0, 9).map((user_id, i) => ({ user_id, role: i ? 'member' : 'admin', joined_at: ago(20 - i) }));
  return { profiles, board, groups, members };
}

export async function friends(context, now) {
  const { profiles, board, groups, members } = people(now);
  const answer = (path, query) => {
    if (path === 'group_members') return /groups\(/.test(query) ? groups : members;
    if (/^rpc\/get_(global_leaderboard|leaderboard_by_source)/.test(path)) return board;
    return path === 'profiles' && /in\./.test(query) ? profiles : null;
  };
  await context.route('https://*.supabase.co/rest/v1/**', (route) => {
    const url = new URL(route.request().url()); const rows = answer(url.pathname.replace('/rest/v1/', ''), decodeURIComponent(url.search));
    if (!rows) return route.fallback();
    const one = /pgrst\.object/.test(route.request().headers().accept || '');
    return route.fulfill({ json: one ? rows[0] : rows, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*' } });
  });
}
