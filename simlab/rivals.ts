// Three rivals for Zeus: no app at all, the same time for everything, the nearest deadline first.
// They read the same messages and get the same total time and the same free hours as Zeus would ask for. Only the choice differs.
import { daysBetween } from '../src/core/day.ts';
import type { World } from '../src/agents/world.ts';
import { minutesOf } from '../src/agents/world.ts';
import { planDay } from '../src/agents/zeus/plan.ts';
import { SEED } from '../src/app/olympus.ts';
import type { Guidance, GuidanceItem } from './life.ts';
import { asked, Olympus } from './olympus.ts';
import { Rng } from './rng.ts';

abstract class Rival extends Olympus {
  /** The rivals never change their mind during the day. */
  override shown(): Guidance | null { return null; }
  /** What to do with this much time, most important first. */
  abstract choose(world: World, day: string, minutes: number): Omit<GuidanceItem, 'start'>[];
  override guide(now: number, tz: string, day: string): Guidance {
    const world = this.world(now, tz, day), plan = (world.plans.get(day) ?? planDay(world, day, SEED).fields), blocks = [...plan.blocks].sort((a, b) => a.start - b.start), total = blocks.reduce((s, b) => s + minutesOf(b), 0);
    const items: GuidanceItem[] = []; let i = 0, used = 0;
    // Poured into the hours Zeus would use, one thing after the other.
    for (const x of this.choose(world, day, total)) {
      let left = x.minutes;
      while (left >= 10 && i < blocks.length) { const b = blocks[i]!, room = minutesOf(b) - used, m = Math.min(left, room); if (m >= 10) items.push({ ...x, minutes: m, start: b.start + used }); left -= m; used += m; if (minutesOf(b) - used < 10) { i++; used = 0; } }
    }
    return { ...asked({ ...plan, blocks: [] }), items, bed: world.me.bed };
  }
}
/** Seven parts of life, the same time for each over the week. A few per day, so the days stay simple. */
export class EqualTime extends Rival {
  #turn = 0;
  choose(world: World, _day: string, minutes: number): Omit<GuidanceItem, 'start'>[] {
    const sports = world.all('mySport').map((s) => s.sport).sort(), business = world.businesses.some((b) => b.status === 'active');
    const all: Omit<GuidanceItem, 'start' | 'minutes'>[] = [{ activity: 'study', subject: 'maths', priority: 3 }, { activity: 'sport', sport: sports[Math.floor(this.#turn / 7) % Math.max(1, sports.length)] ?? 'running', priority: 3 }, { activity: 'study', subject: 'physics', priority: 3 }, ...(business ? [{ activity: 'business' as const, priority: 3 }] : []), { activity: 'study', subject: 'chemistry', priority: 3 }, { activity: 'hobby', priority: 3 }, { activity: 'study', subject: 'cs', priority: 3 }];
    const n = Math.max(1, Math.min(4, Math.floor(minutes / 40))), out = Array.from({ length: n }, (_, i) => ({ ...all[(this.#turn + i) % all.length]!, minutes: Math.round(minutes / n / 5) * 5 }));
    this.#turn += n; return out;
  }
}
/** Homework and exams only, the most urgent first. */
export class NearestDeadline extends Rival {
  choose(world: World, day: string, minutes: number): Omit<GuidanceItem, 'start'>[] {
    const due = [...world.all('studyTask').filter((t) => !t.done && t.due && t.due > day).map((t) => ({ subject: t.subject, day: t.due!, most: 90 })), ...world.exams.filter((e) => e.day > day && e.grade === null && daysBetween(day, e.day) <= 60).map((e) => ({ subject: e.subject, day: e.day, most: 180 }))].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.subject < b.subject ? -1 : 1));
    const out: Omit<GuidanceItem, 'start'>[] = []; let left = minutes;
    for (const x of due) { const m = Math.min(left, x.most), same = out.find((o) => o.subject === x.subject); if (m < 10) break; if (same) same.minutes += m; else out.push({ activity: 'study', subject: x.subject, minutes: m, priority: 4 }); left -= m; }
    return out;
  }
}
/** Zeus, but Hercules is replaced by dice: any of my sports, any session, any day, any length. The same total time as Hercules asks, never more. */
export class RandomTraining extends Olympus {
  #time = 0;
  override shown(): Guidance | null { return null; }
  override guide(now: number, tz: string, day: string): Guidance {
    const g = super.guide(now, tz, day), world = this.world(now, tz, day), sports = world.all('mySport').filter((s) => s.active).map((s) => s.sport).sort(), dice = new Rng(`dice/${day}`), items = g.items.filter((i) => i.activity !== 'sport');
    this.#time += g.items.filter((i) => i.activity === 'sport').reduce((s, i) => s + i.minutes, 0);
    const minutes = Math.min(this.#time, 5 * dice.int(6, 20)); if (!sports.length || minutes < 20 || !dice.chance(0.6)) return { ...g, items };
    this.#time -= minutes; const sport = dice.pick(sports);
    return { ...g, items: [...items, { activity: 'sport', sport, minutes, start: 1080, priority: 4, ...(sport === 'gym' ? { action: dice.pick(['push', 'pull', 'legs', 'full body']) } : {}) }] };
  }
}
