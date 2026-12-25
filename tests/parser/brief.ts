import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import type { ReadingContext, Understood } from '../../src/parser/types.ts';
import { understand } from '../../src/parser/understand.ts';

export const CONTEXT: ReadingContext = { ...EMPTY_CONTEXT, businesses: [{ id: 'logo', title: 'Logo design' }, { id: 'stickers', title: 'Custom stickers' }] };
const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const SHOWN = new Set(['study', 'anki', 'exam', 'class']);
const name = (b: { activity: string; subject: string | null; sport: string | null; business?: string | null }) => [b.activity, SHOWN.has(b.activity) ? b.subject : b.activity === 'sport' ? b.sport : b.business].filter(Boolean).join(':');

/** What Zeus understood, in the same short form as the expected answers. */
export function brief(u: Understood): string[] {
  const asked = new Set(u.questions.flatMap((q) => (q.ask === 'activity' || (q.ask === 'slip' && q.block !== null) ? [q.block] : [])));
  const out = u.blocks.map((b, i) => {
    const s = b.said, time = s.start !== null && s.end !== null ? `${hm(s.start)}-${hm(s.end)}` : s.start !== null ? hm(s.start) : s.end !== null ? `-${hm(s.end)}` : s.minutes !== null ? `${s.minutes}m` : '';
    const details = Object.entries(b.details).filter(([k]) => k !== 'session' && k !== 'muscles' && k !== 'with').sort().map(([k, v]) => `${k}=${v}`).join();
    return `${name(b)}${asked.has(i) ? '?' : ''}${time ? ` ${time}` : ''}${details ? ` [${details}]` : ''}`;
  });
  if (u.wake !== null) out.push(`wake ${hm(u.wake)}`);
  if (u.bed !== null) out.push(`bed ${hm(u.bed)}`);
  if (u.lastBed !== null) out.push(`lastbed ${hm(u.lastBed)}`);
  if (u.sleepMinutes !== null) out.push(`sleep ${u.sleepMinutes}m`);
  if (u.mood !== null) out.push(`mood ${u.mood}`);
  if (u.drinks !== null) out.push(`drinks ${u.drinks}`);
  if (u.slips.alcohol) out.push('!alcohol');
  if (u.sick) out.push('sick');
  if (u.weightKg !== null) out.push(`weight ${u.weightKg}`);
  out.push(...u.pains.map((p) => `pain ${p}`), ...u.grades.map((g) => `grade ${g.subject} ${g.value}`), ...u.money.map((m) => `${m.type === 'revenue' ? '+' : '-'}${(m.cents / 100).toFixed(2)}`), ...u.notDone.map((x) => `not ${name(x)}`), ...u.tomorrow.map((x) => `tomorrow ${name(x)}`));
  return out.sort();
}
export interface Case { text: string; writtenAt: number; want: string[] }
export const parseCases = (file: string): Case[] => file.split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => {
  const [left, right] = l.split(/ => ?/) as [string, string], at = /^@(\d+):(\d+) /.exec(left);
  return { text: at ? left.slice(at[0].length) : left, writtenAt: at ? Number(at[1]) * 60 + Number(at[2]) : 1980, want: right.split(';').map((x) => x.trim()).filter(Boolean).sort() };
});
/** Details are compared only when the expected answer has some. */
export const got = (c: Case, u = understand(c.text.split('||').map((text) => ({ text: text.trim(), writtenAt: c.writtenAt })), CONTEXT)): string[] => { const b = brief(u); return c.want.some((w) => w.includes('[')) ? b : b.map((x) => x.replace(/ \[.*\]$/, '')).sort(); };
