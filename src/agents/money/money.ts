// Money: what earns, what does not, and what to try next. Never names something to buy.
import { addDays, daysBetween } from '../../core/day.ts';
import type { Part, RowOf } from '../../core/model/kinds.ts';
import { minutesOf, type World } from '../world.ts';
import { Luck } from '../../core/luck.ts';
import { clamp, slope } from '../stats.ts';
import { concave } from '../job/job.ts';
import { nothing, obey, type AgentMind, type AgentReport, type Condition, type Knowledge, type Learned, type Period, type Proposal, type Trend } from '../types.ts';
import { duration, euros } from '../words.ts';
import { account, doubts, overview } from './books.ts';
import { ideas, PATTERNS, type Idea } from './ideas.ts';

/** Tuned on training lives only. */
export const MONEY = { base: 34, earning: 38, half: 12, patience: 40 };
/** Before any proof: usual luck of each way to find clients, as (worked, did not work). Asking people I know comes first for a beginner. */
const FIRST: Record<string, [number, number]> = { 'asking friends': [2.4, 2], 'cold messages': [1.8, 2], 'marketplace ad': [1.7, 2], 'social post': [1.3, 2.2], flyers: [1, 2.6], 'visiting shops': [1.5, 2], meeting: [2, 1.6], emails: [1.6, 2] };
const LEADS = 14;
export interface Arm { action: string; worked: number; tried: number; /** Expected chance that it leads to money or progress within 14 days. */ chance: number; a: number; b: number }

/** What worked: each time I did something, did money or a finished step come within 14 days? The share of the credit is split between what I did before it. */
export function arms(world: World): Map<string, Arm> {
  return world.once('money/arms', () => {
    const since = world.learnFrom('money'), done: { action: string; day: string; business: string; minutes: number; credit: number }[] = [];
    for (const d of world.days) if (d.day >= since) for (const b of d.blocks) if (b.activity === 'business' && b.business && (b.action || b.part)) done.push({ action: b.action || b.part!, day: d.day, business: b.business, minutes: minutesOf(b), credit: 0 });
    const wins = [...world.all('moneyEntry').filter((e) => e.type === 'revenue' && e.business).map((e) => ({ day: e.day, business: e.business! })), ...world.all('planStep').filter((s) => s.done && s.doneOn && s.business && s.part !== 'initialisation').map((s) => ({ day: s.doneOn!, business: s.business! }))].filter((w) => w.day >= since);
    for (const w of wins) {
      const before = done.filter((x) => x.business === w.business && FIRST[x.action] && x.day <= w.day && daysBetween(x.day, w.day) <= LEADS), total = before.reduce((s, x) => s + x.minutes, 0);
      for (const x of before) x.credit += total ? x.minutes / total : 0;
    }
    const out = new Map<string, Arm>();
    for (const action of new Set([...Object.keys(FIRST), ...done.map((d) => d.action)])) {
      const [a0, b0] = FIRST[action] ?? [1.5, 2]; let worked = 0, tried = 0;
      for (const x of done) if (x.action === action && (daysBetween(x.day, world.today) >= LEADS || x.credit > 0)) { const size = Math.min(1.5, x.minutes / 60); tried += size; worked += Math.min(size, x.credit); }
      const a = a0 + worked, b = b0 + tried - worked; out.set(action, { action, worked, tried, chance: a / (a + b), a, b });
    }
    return out;
  });
}
/** Thompson: one lucky draw per way of finding clients, the best draw wins. Good ways are repeated, new ways still get a chance. */
export function bestAction(world: World, seed: string, business: string): Arm {
  const luck = new Luck(`${seed}/${business}`); let best: Arm | null = null, most = -1;
  for (const arm of [...arms(world).values()].filter((x) => FIRST[x.action] && x.action !== 'meeting' && x.action !== 'emails').sort((x, y) => (x.action < y.action ? -1 : 1))) { const draw = luck.beta(arm.a, arm.b); if (draw > most) { most = draw; best = arm; } }
  return best!;
}
/** It eats time or money and gives nothing back: said bluntly, with the numbers. */
export function stopSignal(world: World, b: RowOf<'business'>): string | null {
  const a = account(world, b), begin = a.firstWork; if (!begin || b.status === 'stopped') return null;
  const quiet = daysBetween(a.lastSale ?? begin, world.today), last = world.all('planStep').filter((s) => s.business === b.key && s.doneOn).map((s) => s.doneOn!).sort().at(-1);
  if (last && daysBetween(last, world.today) <= 21) return null;
  if (quiet >= 45 && a.silent >= 1200) return `${b.title}: ${duration(a.silent)} of work, ${a.revenue ? `no sale for ${quiet} days` : 'no sale at all'}, ${a.profit < 0 ? `${euros(-a.profit)} lost` : `${euros(a.profit)} in total`}. Change one thing, or stop.`;
  return null;
}
/** General principles only. No product, no name of anything to buy. */
export const PRINCIPLES = [
  'Keep a safety reserve first: 3 months of your costs.', 'Reinvest where one hour of work already brings the most.', 'Never put everything in one place.', 'Look at the fees before you look at the promises.',
  'Money you need within 3 years should not take risks.', 'A high promised gain always means a high risk.', 'If you cannot explain it in one sentence, do not put money in it.', 'Learning a skill you can sell is an investment too.',
] as const;
export function idleCash(world: World): { cash: number; days: number; lines: string[] } | null {
  const o = overview(world);
  if (o.cash === null || o.idleDays === null || o.idleDays < 30 || o.cash < 20_000 || (o.monthsLeft !== null && o.monthsLeft < 6)) return null;
  const n = Math.floor(daysBetween('2020-01-01', world.today) / 7); // three other principles each week
  return { cash: o.cash, days: o.idleDays, lines: [0, 1, 2].map((i) => PRINCIPLES[(n * 3 + i) % PRINCIPLES.length]!) };
}
/** Kinds of business that worked or failed for me. */
function liked(world: World) {
  const out = { type: {} as Partial<Record<string, number>>, skill: {} as Partial<Record<string, number>>, customer: {} as Partial<Record<string, number>> }, add = (o: Partial<Record<string, number>>, k: string, x: number) => { o[k] = clamp((o[k] ?? 0) + x, -1, 1); };
  for (const b of world.all('business')) {
    const a = account(world, b), worth = a.revenue > 0 && a.profit > 0 ? 0.6 : stopSignal(world, b) || b.status === 'stopped' ? -0.5 : 0, p = PATTERNS.find((x) => b.title.toLowerCase().includes(x.title.toLowerCase()) || x.title.toLowerCase().includes(b.title.toLowerCase()));
    if (worth) { add(out.type, b.type, worth / 2); for (const s of p?.skills ?? []) add(out.skill, s, worth); for (const c of p?.customers ?? []) add(out.customer, c, worth / 2); }
  }
  return out;
}
export const newIdeas = (world: World, count: number, seed: string): Idea[] => ideas(world, count, seed, liked(world), Object.fromEntries([...arms(world)].map(([k, a]) => [k, a.chance])));

/** Which part comes next: prepare, then find clients, then sell. */
export function nextPart(world: World, b: RowOf<'business'>): Part {
  const a = account(world, b), open = (p: Part) => world.all('planStep').some((s) => s.business === b.key && s.part === p && !s.done);
  if (open('initialisation') && a.revenue === 0) return 'initialisation';
  return 'clients';
}
function propose(world: World, conditions: readonly Condition[], seed: string): Proposal[] {
  const out: Proposal[] = [], told = world.last(60).length, known: Knowledge = world.all('moneyEntry').length >= 12 && told >= 20 ? 3 : told >= 10 ? 2 : 1, active = world.businesses.filter((b) => b.status === 'active');
  for (const b of active) {
    const a = account(world, b), stop = stopSignal(world, b), part = nextPart(world, b), arm = bestAction(world, `${seed}/${world.today}`, b.key), perHour = (a.perHour ?? 0) / 100, step = world.all('planStep').filter((s) => s.business === b.key && !s.done && (s.part === part || s.part === null)).sort((x, y) => x.order - y.order || (x.key < y.key ? -1 : 1))[0];
    // More worth when it earns, less when hours pass without a sale.
    const top = (MONEY.base + MONEY.earning * (1 - Math.exp(-Math.max(0, perHour) / MONEY.half))) * (stop ? 0.25 : 0.45 + 0.55 * Math.exp(-a.silent / 60 / MONEY.patience));
    const data = { business: b.title, action: arm.action, chance: `${Math.round(100 * arm.chance)}%`, perHour: a.perHour === null ? 'unknown' : `${euros(Math.round(a.perHour / 10) * 10)}`, hours: duration(a.minutes), step: step?.title ?? '' };
    out.push({
      id: `money/${b.key}`, agent: 'money', title: step ? `${b.title}: ${step.title}` : part === 'initialisation' ? `${b.title}: prepare the start` : `${b.title}: ${arm.action}`, tags: ['business', part, b.key], minutes: { min: 25, ideal: 60, max: 120 },
      value: concave([[25, top * 0.5], [45, top * 0.82], [60, top], [90, top * 1.2], [120, top * 1.32]]), energy: 'medium', confidence: known / 3,
      reason: stop ? { code: 'money/stop', data: { ...data, text: stop } } : step ? { code: 'money/step', data } : a.perHour !== null && a.revenue > 0 ? { code: 'money/earns', data } : { code: 'money/clients', data },
      what: { ...nothing, activity: 'business', business: b.key, part, action: part === 'clients' ? arm.action : '' },
    });
  }
  const general = world.all('planStep').filter((s) => s.business === null && !s.done).sort((x, y) => x.order - y.order || (x.key < y.key ? -1 : 1))[0];
  if (general) out.push({ id: `money/plan/${general.key}`, agent: 'money', title: general.title, tags: ['business', 'general'], minutes: { min: 15, ideal: 30, max: 60 }, value: [[15, 16], [30, 26], [60, 32]], energy: 'medium', confidence: known / 3, reason: { code: 'money/general', data: { step: general.title } }, what: { ...nothing, activity: 'business' } });
  // No business, or none that pays: one new idea to test. Not every day, and hardly ever in the week of an exam: a plan is graded, and an idea is not worth a missed revision.
  const last = [...world.plans.values()].filter((p) => p.day < world.today && p.day >= addDays(world.today, -13) && p.blocks.some((b) => b.agent === 'money' && b.title.startsWith('New idea'))).map((p) => p.day).sort().at(-1), since = last ? daysBetween(last, world.today) : 99, week = world.exams.some((e) => e.day > world.today && e.day <= addDays(world.today, 7));
  if ((week ? since > 13 && world.days.filter((d) => d.told).length >= 14 : since >= 3) && active.every((b) => stopSignal(world, b))) { const idea = newIdeas(world, 1, `${seed}/${world.today}`)[0]; if (idea) out.push({ id: 'money/idea', agent: 'money', title: `New idea: ${idea.title}`, tags: ['business', 'idea'], minutes: { min: 15, ideal: 20, max: 45 }, value: [[15, 14], [20, 18], [45, 24]], energy: 'medium', confidence: 1 / 3, reason: { code: 'money/idea', data: { idea: idea.title, why: idea.why.text, channel: idea.channel } }, what: { ...nothing, activity: 'business' } }); }
  return obey(out, conditions, 'money', world.today);
}
/** Ways to find a customer that I tried enough to say something, the best first. The same list for the verdict and for the screen. */
export const whatWorks = (world: World): Arm[] => [...arms(world).values()].filter((x) => x.tried >= 2 && FIRST[x.action]).sort((a, b) => b.chance - a.chance || (a.action < b.action ? -1 : 1));
function assess(world: World, period: Period, seed: string): AgentReport {
  const o = overview(world), inside = world.all('moneyEntry').filter((e) => e.day >= period.from && e.day <= period.until), gain = inside.reduce((s, e) => s + (e.type === 'revenue' ? e.cents : -e.cents), 0);
  const minutes = world.days.filter((d) => d.day >= period.from && d.day <= period.until).reduce((s, d) => s + d.blocks.filter((b) => b.activity === 'business').reduce((a, b) => a + minutesOf(b), 0), 0);
  const weeks = Array.from({ length: 8 }, (_, i) => { const until = addDays(period.until, -7 * (7 - i)), from = addDays(until, -6); return world.all('moneyEntry').filter((e) => e.day >= from && e.day <= until).reduce((s, e) => s + (e.type === 'revenue' ? e.cents : -e.cents), 0); }), rate = slope(weeks.map((w, i) => [i, w]));
  const enough = world.all('moneyEntry').length >= 8, trend: Trend = !enough ? 'unknown' : rate > 100 ? 'up' : rate < -100 ? 'down' : 'flat', stop = world.businesses.map((b) => stopSignal(world, b)).find((s) => s !== null), doubt = doubts(world)[0], idle = idleCash(world);
  const best = whatWorks(world)[0], known: Knowledge = enough ? (world.all('moneyEntry').length >= 24 ? 3 : 2) : 1;
  return {
    score: Math.round(100 * clamp(0.35 + 0.35 * Math.tanh(gain / 5000) + 0.3 * clamp(minutes / 60 / 4))), trend, confidence: known / 3, knowledge: known,
    evidence: [{ label: 'Gain', value: gain / 100, unit: '€' }, { label: 'Work', value: minutes, unit: 'min' }, { label: 'Total profit', value: o.profit / 100, unit: '€' }, ...(minutes >= 60 ? [{ label: 'Per hour', value: Math.round((gain * 60) / minutes) / 100, unit: '€' }] : []), ...(o.monthsLeft === null ? [] : [{ label: 'Cash lasts', value: Math.round(o.monthsLeft), unit: 'months' }])],
    advice: stop ?? (idle ? `${euros(idle.cash)} asleep for ${idle.days} days. ${idle.lines[0]}` : doubt ? doubt.text : best ? `What works best for you: ${best.action} (${Math.round(100 * best.chance)}%).` : world.businesses.some((b) => b.status === 'active') ? 'Find 3 people who could buy this week.' : `Try: ${newIdeas(world, 1, seed)[0]?.title ?? 'one small idea'}.`),
  };
}
function learn(world: World): Learned[] {
  return [...arms(world).values()].filter((a) => a.tried > 0).sort((a, b) => b.chance - a.chance).map((a) => ({ label: `"${a.action}" leads to money within 14 days`, value: Math.round(100 * a.chance), unit: '%', knowledge: a.tried >= 10 ? 3 : a.tried >= 3 ? 2 : 1 }));
}
export const money: AgentMind = { propose, assess, learn };
