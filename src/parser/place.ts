// Puts activities on the clock: chooses between 5:00 and 17:00, and finds a sensible place for what was said without a time.
import type { Activity } from '../core/model/kinds.ts';
import type { Clock, Moment, Time } from './times.ts';
import type { ReadingContext } from './types.ts';
import { table } from './text.ts';

export interface Draft { activity: Activity | 'wake' | 'bed'; times: Time[]; writtenAt: number; title: string; subject?: string | null; /** "Back at 4, physics 1h": not before I came home. */ since?: Clock; /** Known from the schedule. */ known?: { start: number; end: number } | undefined; /** How long it usually lasts, when that is known better: three episodes, two films. */ usual?: number | undefined }
export interface Placed { start: number; end: number; said: { start: number | null; end: number | null; minutes: number | null; vague: boolean }; sure: number }

const LENGTH: Record<Activity, number> = { study: 60, anki: 20, class: 120, exam: 120, sport: 60, business: 60, meal: 40, social: 110, family: 110, hobby: 50, chores: 35, transport: 30, rest: 30, nap: 30, scrolling: 30, 'video-games': 60, alcohol: 30, masturbation: 10, other: 45 };
/** Hours when each activity is ordinary; outside, it costs. */
const HOURS: Partial<Record<Draft['activity'], [number, number]>> = { wake: [5, 13.5], bed: [20, 29], class: [7.5, 19], exam: [7.5, 19], sport: [6, 23], business: [7, 26], study: [6, 27], nap: [11, 20], chores: [7, 24], family: [8, 26], meal: [6, 24], transport: [6, 27] };

/** Hours people really mean: "a movie from 8 to 10" is the evening. */
const USUAL: Record<string, [number, number]> = table({ wake: [5, 13], bed: [21, 28], class: [7.5, 18.5], exam: [7.5, 18], sport: [8, 22.5], study: [7.5, 25], watching: [12.5, 27], social: [11, 28], family: [10, 24], hobby: [9, 26], scrolling: [8, 28], 'video-games': [10, 28], lunch: [11, 15.5], dinner: [17.5, 23.5], breakfast: [5, 11.5], business: [8, 25] });

/** "Dinner with my mother": the family, but at dinner time. */
/** Without a length: a call is half an hour, not a whole evening together. */
const lengthOf = (d: Draft): number => d.usual ?? (d.title === 'call' ? 30 : LENGTH[d.activity as Activity]);
const eats = (d: Draft): boolean => d.activity === 'meal' || (['social', 'family'].includes(d.activity) && ['dinner', 'lunch', 'breakfast'].includes(d.title));

interface Need { from?: Clock; to?: Clock; minutes?: number; vague: boolean; time?: Time }
function gather(times: readonly Time[]): Need {
  const n: Need = { vague: false };
  for (const t of times) {
    if (t.from && !n.from) n.from = t.from;
    if (t.to && !n.to) n.to = t.to;
    if (t.minutes !== undefined && n.minutes === undefined) n.minutes = t.minutes;
    if (t.vague) n.vague = true;
    if (t.after || t.before || t.until || t.during || t.part) n.time = { ...n.time, ...t };
  }
  return n;
}

export function place(drafts: readonly Draft[], context: ReadingContext): { placed: Placed[]; wake: number | null; bed: number | null } {
  const needs = drafts.map((d) => gather(d.times));
  const written = Math.max(0, ...drafts.map((d) => d.writtenAt));

  // 1. Choose among the possible hours, all together, in the order of the story.
  interface State { cost: number; at: ([number, number] | null)[]; last: number; wake: number | null; taken: [number, number][] }
  let beam: State[] = [{ cost: 0, at: [], last: 0, wake: null, taken: [] }];
  const outside = (d: Draft, m: number) => { const h = HOURS[d.activity] ?? [6, 28], u = (USUAL[d.title] ?? USUAL[d.activity]) ?? [8, 26]; return (m < h[0] * 60 || m > h[1] * 60 ? 2.5 : 0) + (m < u[0] * 60 || m > u[1] * 60 ? 0.9 : 0); };
  /** Not before I came home. "Up at 6:30, a run, back at 7:15" is the morning; with nothing just before it, home at 6:30 is the evening. */
  const homes = drafts.map((d) => (s: State): number => { const l = (d.since ?? []).map(([m]) => m).filter((m) => m <= d.writtenAt), from = Math.max(s.wake ?? 0, s.last), soon = l.find((m) => from > 0 && m < 660 && m >= from && m - from <= 180); if (soon !== undefined) return soon; const late = l.filter((m) => m >= 660); return late.length ? Math.min(...late) : 0; });
  drafts.forEach((d, i) => {
    const n = needs[i]!, options: [number, number, number][] = [];
    const usual = d.activity === 'wake' || d.activity === 'bed' ? 0 : lengthOf(d);
    if (n.from && n.to) for (const [a, ca] of n.from) for (const [b, cb] of n.to) { const end = b < a && b + 1440 - a <= 600 && a >= 1020 ? b + 1440 : b; if (end > a) options.push([a, end, ca + cb + Math.max(0, (end - a) / 60 - (d.activity === 'class' ? 10 : 5)) * 0.8]); }
    if (!options.length && n.from) for (const [a, c] of n.from) { options.push([a, a + (n.minutes ?? usual), c]); if (d.activity === 'bed' && a < 480) options.push([a + 1440, a + 1440, c]); }
    if (!options.length && n.to) for (const [b, c] of n.to) options.push([b - (n.minutes ?? Math.min(usual, 60)), b, c]);
    // "had dinner then we played cards until 10": what follows a dinner is in the evening.
    const table = eats(d) && d.title === 'dinner' ? context.dinner - 60 : eats(d) && d.title === 'lunch' ? context.lunch - 60
      // "Gym after school, then physics until 9", "this evening gym, maths until 9": nine in the evening. Not when a class of this message ended in the morning.
      : n.time?.after === 'class' && !needs.some((x, k) => drafts[k]!.activity === 'class' && x.to?.every(([m]) => m < 840 || m > 1200)) ? 930 : !n.time?.after && !n.time?.before && !n.time?.until && n.time?.part === 'evening' ? 1080 : !n.time?.after && !n.time?.before && !n.time?.until && n.time?.part === 'afternoon' ? 780 : 0;
    if (!options.length) { for (const s of beam) { s.at.push(null); s.last = Math.max(s.last, table, homes[i]!(s)); } return; }
    // "Got home at 6:30 then maths 8 to 9:30": home from school is not at 6:30 in the morning, and eight is eight in the evening.
    for (const s of beam) s.last = Math.max(s.last, homes[i]!(s));
    const next: State[] = [];
    for (const s of beam) for (const [a, b, c] of options) {
      let cost = s.cost + c + outside(d, n.from || d.activity === 'bed' || (n.minutes === undefined && !(s.wake !== null && b > s.wake && b - s.wake <= 180) && ['sport', 'study', 'business'].includes(d.activity)) ? a : b);
      if (d.activity !== 'wake' && d.activity !== 'bed') {
        if (a < s.last - 5) cost += 0.9 + Math.min(1.5, (s.last - a) / 400);
        else cost += Math.min(0.8, (a - s.last) / 1500);
        if (s.wake !== null && a < s.wake - 5) cost += 4;
        // "Up at 7, gym at 7:30": said right after getting up, less than an hour after. The same morning.
        if (d.activity === 'sport' && n.from && drafts[s.at.length - 1]?.activity === 'wake' && s.wake !== null && a >= s.wake && a - s.wake <= 60) cost -= 1;
        if (a < 330) cost += 2;
        // "Guitar at 8 this morning" is not at 20:00.
        const half = n.from ? n.time?.part : undefined; if ((half === 'morning' && a >= 780) || (half === 'afternoon' && (a < 690 || a > 1200)) || (half === 'evening' && a < 1000)) cost += 2.5;
        // "Maths until 9 this morning" does not end at 21:00.
        if (!n.from && n.to && !n.time?.after && ((n.time?.part === 'morning' && b >= 840) || (n.time?.part === 'evening' && b < 1080))) cost += 2.5;
        if ((n.to ? b : a) > d.writtenAt + 15) cost += 9;
        for (const [x, y] of s.taken) { const over = Math.min(b, y) - Math.max(a, x); if (over > 5) cost += Math.min(1.6, 0.4 + over / 60); }
        if (d.activity !== 'class' && d.activity !== 'exam') for (const k of context.classes) if (Math.min(b, k.end) - Math.max(a, k.start) > 20) cost += 0.35;
        // Nobody revises physics during the maths exam, when no hour was said.
        if (d.activity !== 'exam' && !n.from && !n.to) for (const k of context.exams) if (k.start !== null && Math.min(b, k.start + 120) - Math.max(a, k.start - 15) > 5) cost += 2.5;
      }
      const isWake = d.activity === 'wake';
      next.push({ cost, at: [...s.at, [a, b]], last: d.activity === 'bed' || isWake ? s.last : a, wake: isWake ? a : s.wake, taken: isWake || d.activity === 'bed' ? s.taken : [...s.taken, [a, b]] });
    }
    beam = next.sort((x, y) => x.cost - y.cost).slice(0, 40);
  });
  const best = beam[0]!.at;
  const of = (a: Draft['activity']) => { for (let i = drafts.length - 1; i >= 0; i--) if (drafts[i]!.activity === a && best[i]) return best[i]![0]; return null; };
  const wake = context.up ?? of('wake'), bed = of('bed');
  const morning = wake ?? context.wakeTarget, night = bed ?? Math.min(written >= 1680 ? 1680 : Math.max(written, morning + 60), 1680);

  // 2. What "lunch" or "this evening" means today.
  const saidMeal = (title: string) => { const i = drafts.findIndex((d, k) => eats(d) && d.title === title && best[k]); return i >= 0 ? best[i]! : null; };
  const moment = (m: Moment): [number, number] => {
    if (m === 'lunch') return saidMeal('lunch') ?? [context.lunch, context.lunch + 45];
    if (m === 'dinner') return saidMeal('dinner') ?? [context.dinner, context.dinner + 45];
    if (m === 'breakfast') return [morning + 15, morning + 35];
    if (m === 'class') { const i = drafts.findIndex((d, k) => d.activity === 'class' && best[k]); return i >= 0 && !needs[i]!.from ? /* "class till 5": it began in the morning */ [Math.min(Math.max(480, morning + 30), best[i]![1] - 60), best[i]![1]] : i >= 0 ? best[i]! : context.classes.length ? [context.classes[0]!.start, context.classes.at(-1)!.end] : [480, 1020]; }
    if (m === 'bed') return [bed ?? context.bedTarget, bed ?? context.bedTarget];
    return [morning, morning + 20];
  };
  const window = (p: NonNullable<Time['part']>): [number, number] => p === 'morning' ? [morning + 20, Math.max(morning + 60, context.lunch)] : p === 'afternoon' ? [context.lunch + 45, 1110] : p === 'evening' ? [1140, Math.max(1200, Math.min(night, 1500))] : [morning + 30, Math.max(morning + 90, night - 30)];

  // 3. Fill the holes, in the order of the story.
  const out: Placed[] = [], busy: [number, number][] = [];
  drafts.forEach((d, i) => { const b = best[i], n = needs[i]!; if (b && d.activity !== 'wake' && d.activity !== 'bed' && (n.from || (n.to && n.minutes !== undefined))) busy.push(b); });
  // "Physics homework 2h, class all morning": the class keeps its morning, whatever I said first.
  const whole = drafts.map((d, i): [number, number] | null => { const x = needs[i]!.time; if (!x?.full || !x.part || x.part === 'day' || best[i] || d.known || needs[i]!.minutes !== undefined || d.activity === 'wake' || d.activity === 'bed') return null; const [a, b] = window(x.part); return [d.activity === 'class' || d.activity === 'exam' ? Math.max(a, Math.min(480, b - 60)) : a, b]; });
  whole.forEach((x, i) => { if (x && i > 0) busy.push(x); });
  // My exam is in my timetable: what I tell without an hour was before it or after it.
  for (const k of context.exams) if (k.start !== null) busy.push([k.start, k.start + 120]);
  // A school day: what I tell without an hour was not during my classes, unless I got up later, told another hour there, or told the classes myself.
  if (!drafts.some((d) => d.activity === 'class' || (d.activity === 'rest' && d.times.some((t) => t.full)))) for (const k of context.classes) if (k.end <= written && (wake === null || wake <= k.start + 15) && !best.some((b, i) => b && b[1] > b[0] && Math.min(b[1], k.end) - Math.max(b[0], k.start) > 15 && drafts[i]!.activity !== 'wake' && drafts[i]!.activity !== 'bed')) busy.push([k.start, k.end]);
  const hole = (lo: number, hi: number, want: number, /** I said this length: it is never cut. */ keep = false): [number, number] => {
    const inside = busy.filter(([a, b]) => b > lo && a < hi).sort((x, y) => x[0] - y[0]);
    let t = lo, largest: [number, number] = [lo, lo];
    for (const [a, b] of [...inside, [hi, hi] as [number, number]]) { if (a - t >= want) return [t, t + want]; if (a - t > largest[1] - largest[0]) largest = [t, a]; t = Math.max(t, b); }
    if (keep) return largest[1] - largest[0] >= 10 ? [largest[0], largest[0] + want] : [lo, lo + want];
    return largest[1] - largest[0] >= 10 ? largest : [lo, lo + want];
  };
  drafts.forEach((d, i) => {
    const n = needs[i]!, b = best[i], own = whole[i]; if (own && busy.includes(own)) busy.splice(busy.indexOf(own), 1);
    if (d.activity === 'wake' || d.activity === 'bed') { const m = b?.[0] ?? 0; out.push({ start: m, end: m, said: { start: b ? m : null, end: null, minutes: null, vague: n.vague }, sure: b ? 1 : 0 }); return; }
    const usual = lengthOf(d as Draft);
    const said = { start: n.from && b ? b[0] : null, end: n.to && b ? b[1] : null, minutes: n.minutes ?? (n.from && n.to && b ? b[1] - b[0] : null), vague: n.vague };
    if (said.start !== null && said.minutes !== null && said.end === null) said.end = said.start + said.minutes;
    if (said.end !== null && said.minutes !== null && said.start === null) said.start = said.end - said.minutes;
    let start: number, end: number, sure = n.vague ? 0.8 : 1;
    const told = (() => { for (let k = i - 1; k >= 0; k--) if (drafts[k]!.activity !== 'wake' && drafts[k]!.activity !== 'bed') return out[k]!.end; return morning + 30; })();
    const home = d.since?.map(([m]) => m).filter((m) => m >= told - 45 && m >= 660 && m >= (wake ?? 0) && m <= d.writtenAt).sort((x, y) => x - y)[0], next = drafts.findIndex((y, k) => k > i && best[k] !== null && needs[k]!.from !== undefined && y.activity !== 'wake' && y.activity !== 'bed');
    const before = home !== undefined && !(next >= 0 && best[next]![0] < home) ? Math.max(told, home) : told;
    const after = (from: number) => { for (let k = i + 1; k < drafts.length; k++) if (best[k] && needs[k]!.from && drafts[k]!.activity !== 'wake' && drafts[k]!.activity !== 'bed') return best[k]![0] > from ? best[k]![0] : Math.max(from + 30, Math.min(d.writtenAt, night)); return Math.max(from + 30, Math.min(d.writtenAt, night)); };
    if (said.start !== null) { start = said.start; end = said.end ?? (d.known && start < d.known.end ? d.known.end : start + usual); if (said.end === null) { const stop = busy.filter(([a]) => a > start).map(([a]) => a).sort((x, y) => x - y)[0]; if (stop !== undefined && stop < end && stop - start >= 10) end = stop; if (d.writtenAt - start >= 10) end = Math.min(end, Math.ceil(d.writtenAt / 5) * 5); sure *= 0.75; } }
    // "Chem class this morning": my timetable knows the hours.
    else if (d.known && (!n.time || (n.time.part !== undefined && !n.time.until && !n.time.before && !n.time.after && Math.min(d.known.end, window(n.time.part)[1]) - Math.max(d.known.start, window(n.time.part)[0]) >= 45))) { /* Up at 9:30, class or exam from 8: I came late. */ start = wake !== null && wake > d.known.start ? wake + 20 : d.known.start; end = said.end ?? (said.minutes !== null ? start + said.minutes : Math.max(d.known.end, start + (d.activity === 'exam' ? d.known.end - d.known.start : 30))); sure *= 0.8; }
    else if (said.end !== null) { end = said.end; const from = before < end - 10 ? before : end - usual; /* "class till 5": the whole day at school */ start = d.activity === 'class' && d.subject ? /* One lesson, not a day of school. */ Math.max(from, end - 120) : d.activity === 'class' ? Math.max(from, Math.min(Math.max(480, morning + 30), end - 60)) : Math.max(from, end - 2.5 * usual); sure *= 0.6; }
    else {
      const x = n.time, want = n.minutes ?? usual;
      sure *= n.minutes !== undefined ? 0.6 : 0.4;
      if (x?.until) { end = moment(x.until)[0]; const from = x.after ? moment(x.after)[1] : before < end - 10 ? before : end - usual; start = n.minutes !== undefined ? end - n.minutes : Math.max(from, end - 2.5 * usual); }
      else if (x?.part && x.full) {
        [start, end] = window(x.part);
        // "Class all day" ends when schools close, and "all day" ends where the next hour I gave begins.
        if (d.activity === 'class' || d.activity === 'exam') { start = Math.max(start, Math.min(480, end - 60)); end = Math.min(end, Math.max(start + 60, 1050)); }
        // "Beach all day" is not from the pillow to the pillow: the swim, the dinner and the book have their place.
        else if (x.part === 'day' && d.activity !== 'rest') { start = Math.max(start, Math.min(600, end - 60)); end = Math.min(end, Math.max(start + 60, 1140)); }
        const stop = busy.filter(([a]) => a >= start + 60 && a < end).map(([a]) => a).sort((p, q) => p - q)[0]; if (stop !== undefined) end = stop;
        if (n.minutes !== undefined) end = start + n.minutes;
      }
      else if (x?.before) { end = moment(x.before)[0]; start = end - want; /* Never before I got up: breakfast came later that day. */ if (wake !== null && start < wake) { start = wake + 5; end = start + want; } }
      else {
        let lo = x?.after ? moment(x.after)[1] : x?.during ? moment(x.during)[0] : before, hi = after(lo);
        if (x?.part) { const [a, b2] = window(x.part); lo = lo >= a && lo < b2 - 15 ? lo : a; hi = Math.max(lo + 20, Math.min(b2, hi > lo ? Math.max(hi, lo + 20) : b2)); }
        // "Went out with friends", and no hour: nobody does that at half past eight in the morning.
        if (!x && ['friends', 'watching', 'board games'].includes(d.title)) { const usually = (d.title === 'friends' ? 14 : 15) * 60; if (lo < usually && hi > usually + want && d.writtenAt >= usually + want) lo = usually; }
        if (eats(d) && d.title !== 'meal' && d.title !== 'snack' && !(/* "exam at 2, takeaway": after it */ d.title === 'food' && before > context.lunch + 60) && !(/* "Made pancakes, 2h of maths, lunch at 1": the pancakes were before. */ d.title === 'food' && drafts.some((y, k) => k > i && best[k] && needs[k]!.from && (eats(y) || best[k]![0] <= context.lunch + 60) && best[k]![0] > before)) && !x) lo = moment(d.title === 'dinner' ? 'dinner' : d.title === 'breakfast' ? 'breakfast' : 'lunch')[0], hi = lo + 120;
        // "Ate a pizza", said last and without an hour: dinner time, not midnight.
        if (d.activity === 'meal' && (d.title === 'meal' || d.title === 'food') && !x && lo > context.lunch + 120 && Math.abs(lo - context.dinner) > 120 && d.writtenAt > context.dinner && !saidMeal('dinner') && /* "goûter, maths, judo at 7": a snack */ hi > context.dinner && !drafts.some((y, k) => k > i && (y.title === 'dinner' || (best[k] && needs[k]!.from && y.activity !== 'wake' && y.activity !== 'bed')))) { lo = context.dinner; hi = Math.max(lo + 60, Math.min(lo + 150, d.writtenAt)); }
        [start, end] = n.minutes !== undefined && hi - lo < want ? [lo, lo + want] : hole(lo, hi, want, n.minutes !== undefined);
      }
    }
    // Nothing without an hour of its own begins before I got up: lunch at 12:30 is at 13:00 when I got up at 13:00.
    if (said.start === null && said.end === null && wake !== null && start < wake && start >= 240) { end += wake - start; start = wake; }
    start = Math.max(240, Math.round(start / 5) * 5); end = Math.max(start + 5, Math.round(end / 5) * 5);
    if (said.start !== null) start = said.start; if (said.end !== null) end = said.end;
    out.push({ start, end, said, sure });
    if (said.start === null) busy.push([start, end]);
  });
  // Nothing I tell can end after the moment I tell it. What has no hour of its own slides back, the last one first.
  let limit = Infinity;
  for (let i = drafts.length - 1; i >= 0; i--) {
    const d = drafts[i]!, p = out[i]!; if (d.activity === 'wake' || d.activity === 'bed' || p.said.start !== null || p.said.end !== null || d.known) continue;
    const most = Math.min(limit, Math.ceil(d.writtenAt / 5) * 5), over = p.end - most; if (over <= 0 || most <= morning) continue;
    const long = p.end - p.start, start = Math.max(Math.min(p.start, morning), p.start - over); out[i] = { ...p, start, end: Math.max(start + 5, Math.min(most, start + long)), sure: p.sure * 0.8 }; limit = start;
  }
  return { placed: out, wake: of('wake'), bed };
}
