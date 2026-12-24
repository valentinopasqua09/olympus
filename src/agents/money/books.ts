// The accounts. Whole cents only, so totals are always exact.
import { addDays, daysBetween, type Day } from '../../core/day.ts';
import type { RowOf } from '../../core/model/kinds.ts';
import { minutesOf, type World } from '../world.ts';
import { clamp, mean, quantile, robustMean, slope } from '../stats.ts';
import { Luck } from '../../core/luck.ts';
import { dayName, euros } from '../words.ts';

export interface Totals { investment: number; cost: number; revenue: number; /** revenue - cost - investment, in cents. */ profit: number }
type Entry = RowOf<'moneyEntry'>;
export function totals(entries: readonly Pick<Entry, 'type' | 'cents'>[]): Totals {
  let investment = 0, cost = 0, revenue = 0;
  for (const e of entries) { if (e.type === 'investment') investment += e.cents; else if (e.type === 'cost') cost += e.cents; else revenue += e.cents; }
  return { investment, cost, revenue, profit: revenue - cost - investment };
}
export interface Account extends Totals {
  id: string; /** Profit for each euro put in. null: nothing was put in. */ roi: number | null; minutes: number; /** Cents earned per hour of work. */ perHour: number | null;
  /** The day the money put in was back, or null. */ even: Day | null; lastSale: Day | null; firstWork: Day | null; lastWork: Day | null; /** Minutes since the last sale. */ silent: number;
  parts: Record<'initialisation' | 'clients' | 'selling', { done: number; steps: number; minutes: number }>; budgetLeft: number;
}
const entriesOf = (world: World, id: string | null) => world.all('moneyEntry').filter((e) => e.business === id).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.key < b.key ? -1 : 1));
export function account(world: World, b: RowOf<'business'>): Account {
  return world.once(`money/${b.key}`, () => {
    const list = entriesOf(world, b.key), t = totals(list), work = world.days.flatMap((d) => d.blocks.filter((x) => x.activity === 'business' && x.business === b.key)), minutes = work.reduce((s, x) => s + minutesOf(x), 0);
    let sum = 0, even: Day | null = null, spent = false; for (const e of list) { sum += e.type === 'revenue' ? e.cents : -e.cents; if (sum < 0) { spent = true; even = null; } else if (spent && even === null) even = e.day; }
    const lastSale = list.filter((e) => e.type === 'revenue').at(-1)?.day ?? null, steps = world.all('planStep').filter((s) => s.business === b.key);
    const parts = Object.fromEntries((['initialisation', 'clients', 'selling'] as const).map((p) => [p, { done: steps.filter((s) => s.part === p && s.done).length, steps: steps.filter((s) => s.part === p).length, minutes: work.filter((x) => x.part === p).reduce((s, x) => s + minutesOf(x), 0) }])) as Account['parts'];
    const put = t.investment + t.cost;
    return { id: b.key, ...t, roi: put > 0 ? t.profit / put : null, minutes, perHour: minutes >= 30 ? Math.round((t.profit * 60) / minutes) : null, even, lastSale, firstWork: work[0]?.day ?? null, lastWork: work.at(-1)?.day ?? null, silent: work.filter((x) => !lastSale || x.day > lastSale).reduce((s, x) => s + minutesOf(x), 0), parts, budgetLeft: b.budget - t.investment };
  });
}
/** Everything together: my gains, what I could invest, and how long my cash lasts. */
export interface Overview extends Totals { cash: number | null; /** Months before the cash is gone, at the pace of the last 60 days. null: it grows, or unknown. */ monthsLeft: number | null; /** After a reserve of 3 months of costs. */ investable: number; idleDays: number | null }
export function overview(world: World): Overview {
  const all = world.all('moneyEntry').filter((e) => e.day <= world.today), t = totals(all), last = world.all('cash').filter((c) => c.day <= world.today).sort((a, b) => (a.day < b.day ? 1 : -1))[0];
  const since = last ? all.filter((e) => e.day > last.day) : [], move = totals(since), cash = last ? Math.max(0, last.cents + move.profit) : null;
  const recent = totals(all.filter((e) => daysBetween(e.day, world.today) <= 60)), burn = -recent.profit / 2, outs = all.filter((e) => e.type !== 'revenue').map((e) => e.day).sort();
  const spendMonth = (recent.cost + recent.investment) / 2;
  return { ...t, cash, monthsLeft: cash !== null && burn > 0 ? cash / burn : null, investable: cash === null ? 0 : Math.max(0, Math.round(cash - Math.max(3 * spendMonth, 0))), idleDays: cash === null ? null : outs.length ? daysBetween(outs.at(-1)!, world.today) : last ? daysBetween(last.day, world.today) : null };
}
/** Money of the next 30 days. Only from 8 weeks of facts, always with a range. */
export function forecast(world: World, business: string | null, seed: string): { ready: false; points: number } | { ready: true; low: number; middle: number; high: number; points: number } {
  const list = world.all('moneyEntry').filter((e) => business === null || e.business === business).filter((e) => e.day < world.today).sort((a, b) => (a.day < b.day ? -1 : 1));
  const first = list[0]?.day, weeks = first ? Math.floor(daysBetween(first, world.today) / 7) : 0;
  if (!first || weeks < 8 || list.length < 8) return { ready: false, points: Math.min(weeks, list.length) };
  const n = Math.min(26, weeks), value = Array.from({ length: n }, (_, i) => { const until = addDays(world.today, -7 * (n - 1 - i) - 1), from = addDays(until, -6); return totals(list.filter((e) => e.day >= from && e.day <= until && e.type !== 'investment')).profit; });
  const trend = clamp(slope(value.map((v, i) => [i, v])), -0.1 * Math.abs(mean(value)) - 1, 0.1 * Math.abs(mean(value)) + 1), luck = new Luck(seed), draws: number[] = [];
  for (let i = 0; i < 500; i++) { let sum = 0; const sample = Array.from({ length: n }, () => luck.pick(value)), middle = robustMean(sample); for (let w = 1; w <= 4; w++) sum += luck.pick(value) * 0.7 + middle * 0.3 + trend * w * 0.5; draws.push((sum * 30) / 28); }
  return { ready: true, low: Math.round(quantile(draws, 0.1)), middle: Math.round(quantile(draws, 0.5)), high: Math.round(quantile(draws, 0.9)), points: n };
}

/** Something missing, impossible or contradictory. Zeus asks me; nothing is changed without me. */
export interface Doubt { code: string; key: string; text: string }
const key = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export function doubts(world: World): Doubt[] {
  const out: Doubt[] = [], add = (code: string, k: string, text: string) => void out.push({ code, key: k, text }), all = world.all('business'), by = new Map(all.map((b) => [b.key, b])), entries = world.all('moneyEntry');
  const seen = new Map<string, string>(), amounts = entries.map((e) => e.cents).filter((c) => c > 0).sort((a, b) => a - b), middle = amounts[amounts.length >> 1] ?? 0;
  // The same amount on three other days is a price: two sales the same day are normal.
  const days = new Map<string, Set<Day>>(), priceOf = (e: (typeof entries)[number]) => `${e.type}/${e.cents}/${e.business}`; for (const e of entries) (days.get(priceOf(e)) ?? days.set(priceOf(e), new Set()).get(priceOf(e))!).add(e.day);
  for (const e of entries) {
    const b = e.business ? by.get(e.business) : null, name = b?.title ?? 'no business', what = `${euros(e.cents)} (${name})`, same = `${e.day}/${e.type}/${e.cents}/${e.business}/${key(e.note)}`;
    if (e.cents === 0) add('zero', e.key, `An entry of €0 for ${name}. What was the amount?`);
    if (e.day > world.today) add('future', e.key, `${what} is dated in the future. Is the date right?`);
    if (e.day < addDays(world.today, -3650)) add('too-old', e.key, `${what} is more than 10 years old. Is the date right?`);
    if (e.business && !b) add('unknown-business', e.key, `${euros(e.cents)} belongs to a business that does not exist any more. Which one?`);
    if (seen.has(same) && days.get(priceOf(e))!.size <= 3) add('twice', e.key, `${what} is written twice on the same day. Two sales, or a double?`); else seen.set(same, e.key);
    if (amounts.length >= 6 && middle > 0 && e.cents >= 80 * middle && e.cents >= 50_000) add('huge', e.key, `${what} is very different from your usual amounts. Cents or euros?`);
    const note = key(e.note);
    if (e.type === 'revenue' && /\b(refund|rembours\w*|spent|bought|paid for|achat|depense|bill|facture payee)\b/.test(note)) add('cost-as-revenue', e.key, `"${e.note}" looks like a cost, but it is written as a gain.`);
    if (e.type !== 'revenue' && /\b(sale|sold|vente|vendu|client paid|encaisse|earned|gagne)\b/.test(note)) add('revenue-as-cost', e.key, `"${e.note}" looks like a sale, but it is written as money spent.`);
    if (b && b.status === 'idea' && e.type === 'revenue') add('idea-with-sales', b.key, `${b.title} is still an idea, but it made ${euros(e.cents)}. Is it active?`);
  }
  const titles = new Map<string, string>();
  for (const b of all) {
    const a = account(world, b), mine = entries.filter((e) => e.business === b.key), k = key(b.title), born = [...mine.map((e) => e.day), ...(a.firstWork ? [a.firstWork] : [])].sort()[0];
    if (!k) add('no-name', b.key, 'A business has no name.');
    else if (titles.has(k) && !b.archived) add('same-name', b.key, `Two businesses are called ${b.title}. One or two?`); else titles.set(k, b.key);
    if (a.investment > b.budget && b.budget > 0) add('over-budget', b.key, `${b.title}: ${euros(a.investment)} invested for a budget of ${euros(b.budget)}.`);
    if (b.budget === 0 && a.investment > 0) add('no-budget', b.key, `${b.title}: money invested, but no budget. How much do you give it?`);
    if (b.status === 'stopped') {
      const last = mine.filter((e) => e.type === 'revenue').at(-1);
      if (last && daysBetween(last.day, world.today) <= 14) add('stopped-with-sales', b.key, `${b.title} is stopped, but it sold something on ${last.day}. Still alive?`);
      if (a.lastWork && daysBetween(a.lastWork, world.today) <= 7) add('stopped-with-work', b.key, `${b.title} is stopped, but you worked on it this week.`);
    }
    if (b.status === 'active' && born && daysBetween(a.lastWork ?? born, world.today) > 45 && !mine.some((e) => daysBetween(e.day, world.today) <= 45)) add('asleep', b.key, `${b.title} is active, but nothing happened for 45 days. Pause it?`);
    if (b.type === 'product' && a.revenue > 0 && mine.filter((e) => e.type === 'revenue').length >= 3 && a.cost + a.investment === 0) add('product-without-cost', b.key, `${b.title} sells objects, but no cost is written. What did they cost?`);
    if (a.parts.selling.done > 0 && a.parts.initialisation.steps > 0 && a.parts.initialisation.done === 0) add('selling-before-start', b.key, `${b.title}: selling steps are done, but nothing of the preparation. Tick what is done?`);
    if (a.revenue > 0 && a.minutes === 0 && mine.filter((e) => e.type === 'revenue').length >= 2) add('sales-without-work', b.key, `${b.title} made ${euros(a.revenue)} but no work is logged. How long did you work?`);
  }
  for (const s of world.all('planStep')) {
    if (s.business && !by.has(s.business)) add('step-without-business', s.key, `The step "${s.title}" belongs to a business that does not exist.`);
    if (s.doneOn && s.doneOn > world.today) add('step-in-future', s.key, `The step "${s.title}" is done on a future day.`);
    if (s.done === false && s.doneOn) add('step-half-done', s.key, `The step "${s.title}" has a date but is not ticked. Done or not?`);
  }
  const cash = world.all('cash').slice().sort((a, b) => (a.day < b.day ? -1 : 1));
  cash.forEach((c, i) => {
    if (c.day > world.today) add('cash-in-future', c.key, 'Your cash has a date in the future.');
    const before = cash[i - 1]; if (!before || before.day === c.day) return;
    const expected = before.cents + totals(entries.filter((e) => e.day > before.day && e.day <= c.day)).profit, gap = Math.abs(c.cents - expected);
    if (gap > Math.max(20_000, 0.5 * Math.max(before.cents, c.cents))) add('cash-gap', c.key, `Your cash moved by ${euros(c.cents - before.cents)}, but your entries explain ${euros(expected - before.cents)}. Something missing?`);
  });
  for (const r of world.all('rejectedIdea')) { const b = all.find((x) => key(x.title) === key(r.idea) && x.status === 'active'); if (b) add('rejected-but-active', b.key, `${b.title} is active, but you rejected this idea.`); }
  for (const d of world.days) { const m = d.blocks.filter((x) => x.activity === 'business').reduce((s, x) => s + minutesOf(x), 0); if (m > 960) add('too-many-hours', d.day, `${Math.round(m / 60)} h of business on ${dayName(d.day)}. Is it right?`); }
  return out;
}
