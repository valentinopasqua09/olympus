// The whole app without a screen: what happens when I write, tap, correct or open it. The screens and the simulator use this same code.
// Nothing here reads a clock or draws luck: the moment is given, and new names come from `id`.
import { World, type Plan } from '../agents/world.ts';
import { questionsFor } from '../agents/zeus/ask.ts';
import { twiceInARow } from '../agents/hercules/hercules.ts';
import { conditionsFor } from '../agents/zeus/conditions.ts';
import { usualLength } from '../agents/zeus/habits.ts';
import { noticesOf, useful } from '../agents/zeus/notices.ts';
import { basisOf, morningPlan, planDay, whyChange, type DayPlan } from '../agents/zeus/plan.ts';
import { answer, confirm, fix, settle, untangle } from '../agents/zeus/timetable.ts';
import { frozen } from '../agents/zeus/zeus.ts';
import { addDays, dayOf, dayStart, momentOf, weekday, type Day } from '../core/day.ts';
import { createEvent, DELETED, type Json, type LogEvent } from '../core/log/event.ts';
import { LogState } from '../core/log/state.ts';
import type { Activity, FieldsOf, RowOf, Subject } from '../core/model/kinds.ts';
import { stepIn } from '../agents/life/life.ts';
import { blank, change, checkFields, problems, remove, row, rows, type Change, usualValue } from '../core/model/read.ts';
import { didStep, finishedTasks } from '../parser/step.ts';
import { contextOf } from '../parser/context.ts';
import type { Question, ReadBlock, Understood } from '../parser/types.ts';
import { lessonFrom, understand } from '../parser/understand.ts';
import { earned, type Player } from './game.ts';
import { merge } from './replan.ts';
import { ENDED } from './setup.ts';

export const SEED = 'olympus';
/** The moment something happens, given by whoever calls. */
export interface At { now: number; tz: string }
type Right = { activity: Activity; subject: Subject | null; sport: string | null };
type Row = RowOf<'block'>;
const HABITS = new Set<string>(['scrolling', 'video-games', 'alcohol', 'masturbation']);
/** Told less than this long before my bedtime: the day is over, Zeus can grade it. */
const EVENING = 240;
/** 4:00 in the morning, in minutes of the day told: what I write after that is written the day after. */
const NEXT_MORNING = 28 * 60;
/** The last three hours before bed. */
const DUSK = 180;
const without = <T extends { key: string }>({ key: _, ...fields }: T): Omit<T, 'key'> => fields;
/** Why today's plan is new when yesterday is told this morning. */
const FOLLOWS = 'it follows what you did yesterday';
/** Questions about one day, at most. */
const QUESTIONS = 3;
const FUN = new Set<string>(['hobby', 'social', 'family']);
/** What I add the first day, that changes what a good plan is. */
const SETUP: ReadonlySet<string> = new Set(['profile', 'subject', 'concept', 'exam', 'studyTask', 'mySport', 'classBlock', 'fixedEvent', 'period', 'business', 'dream', 'habit', 'planStep', 'cash']);
const thing = (b: { activity: string; subject: string | null; sport?: string | null }): string => `${b.activity}/${b.subject ?? b.sport ?? ''}`;
/** A task I ticked, where the app put it: not a line I told, nor one I moved. */
const placed = (day: Day, b: { key: string; guessed: boolean; confidence: number }): boolean => (/^a\d+$/.test(b.key.slice(day.length + 1)) && b.confidence < 1) || (/^t\d+$/.test(b.key.slice(day.length + 1)) && b.guessed);
const isTold = (day: Day, key: string): boolean => /^\d+$/.test(key.slice(day.length + 1));

/** The day as Zeus read it, with my corrections. `anchors[i]` says where block i was said. */
export interface Reading { u: Understood; anchors: string[]; texts: RowOf<'dayText'>[] }
export interface Outcome { /** Points won now. */ won: Partial<Record<Player, number>> }
/** "Cycling: done? Yes", planned at 18:15, but I was climbing from 18:00 to 20:00: the nearest free place. Never before I got up. Later than what I told only until `until`: now, or my bedtime. */
export function free(b: { start: number; end: number }, told: readonly { start: number; end: number }[], up = 300, until = 0): { start: number; end: number } {
  const long = b.end - b.start, clash = (s: number) => told.some((x) => Math.min(x.end, s + long) - Math.max(x.start, s) > 0), last = Math.max(b.end, until, ...told.map((x) => x.end));
  if (b.start >= up && !clash(b.start)) return { start: b.start, end: b.end };
  const places = [up, ...told.flatMap((x) => [x.end, x.start - long])].filter((s) => s >= up && s + long <= last && !clash(s)).sort((x, y) => Math.abs(x - b.start) - Math.abs(y - b.start) || x - y);
  const start = places[0] ?? /* no room at all: on top of something, but not in my sleep */ Math.max(b.start, up); return { start, end: start + long };
}


export class Olympus {
  readonly state: LogState;
  readonly #id: () => string; readonly #device: string;
  /** Written since the last `take`: whoever owns the disk saves them. */
  #fresh: LogEvent[] = []; #back: Change[] = [];
  #world: { name: string; world: World } | null = null;
  constructor(state = new LogState(), id: () => string = () => `sim-${state.size}`, device = 'sim') { this.state = state; this.#id = id; this.#device = device; }

  world(at: At, day: Day = dayOf(at.now, at.tz)): World {
    const name = `${this.state.size}/${Math.floor(at.now / 60_000)}/${at.tz}/${day}`;
    if (this.#world?.name !== name) this.#world = { name, world: new World(this.state, at.now, at.tz, day) };
    return this.#world.world;
  }
  /** What to write on the disk, and what would put everything back as it was. Points stay won, whatever is undone. */
  take(): { events: LogEvent[]; back: Change[] } { const l = { events: this.#fresh, back: this.#back.reverse() }; this.#fresh = []; this.#back = []; return l; }
  /** A value the log would refuse is lost data: it must never pass in silence. */
  save(changes: readonly Change[], at: At): void {
    for (const c of changes) { const bad = checkFields(c.kind, c.fields as Record<string, Json>, true, c.key).filter((b) => b.field !== DELETED); if (bad.length) throw new Error(`Refused by the log: ${bad.map((b) => `${b.kind}.${b.field} (${b.what}): ${JSON.stringify((c.fields as Record<string, Json>)[b.field])?.slice(0, 200)}`).join(', ')}`); }
    for (const c of changes) this.#write(c, at);
  }
  #write(change: Change, at: At): void {
    // Something erased and written again starts as new: nothing of its first life comes back.
    const c = this.state.erased(change.kind, change.key) && !(DELETED in change.fields) ? ({ ...change, fields: { ...blank(change.kind), ...change.fields, [DELETED]: false } } as Change) : change;
    if (c.kind !== 'xp') this.#back.push(...this.inverse([c]));
    const e = createEvent({ id: this.#id(), now: at.now, tz: at.tz, deviceId: this.#device, seen: this.state.seen }, c.kind, 1, c.key, c.fields as Record<string, Json>);
    this.state.apply(e); this.#fresh.push(e);
  }
  /** What to write to put things back as they are now. Asked before a change, used by "Undo". */
  inverse(changes: readonly Change[]): Change[] {
    return changes.map((c) => {
      const old = this.state.get(c.kind, c.key); if (!old) return remove(c.kind, c.key);
      return { ...c, fields: Object.fromEntries(Object.keys(c.fields).flatMap((f): [string, Json][] => { const v = f === DELETED ? false : old.fields.get(f)?.value ?? usualValue(c.kind, f); return v === undefined ? [] : [[f, v]]; })) } as Change;
    }).reverse();
  }
  undo(changes: readonly Change[], at: At): void { for (const c of changes) this.#write(c, at); }

  /** Entries written elsewhere (a backup): added to the log as they are. */
  adopt(events: readonly LogEvent[]): void { this.state.applyAll(events); this.#fresh.push(...events); }

  // --- the texts of a day ---
  /** Is this day over for me? After that hour, telling my day also closes it. */
  over(day: Day, at: At): boolean { const w = this.world(at); return day < w.today || w.minute >= w.me.bed - EVENING; }
  /** I write something about a day. Several texts add up. */
  tell(day: Day, text: string, at: At, closes = this.over(day, at)): void {
    const before = this.raw(day, at), order = Math.max(at.now, (before.texts.at(-1)?.order ?? 0) + 1);
    this.save([change('dayText', `${day}/${order.toString(36)}${this.#device.slice(0, 4)}`, { day, text: text.slice(0, 20_000), order }) as Change], at);
    this.#lastWord(day, before, this.raw(day, at), at);
    this.#ask(day, closes, at);
    this.reread(day, at, closes);
    if (closes) this.#next(day, at); else if (day === this.world(at).today) this.adapt(at);
  }
  /** I change or erase a text. What only this text said is forgotten first. */
  rewrite(day: Day, key: string, text: string, at: At): void {
    this.save([text.trim() ? change('dayText', key, { text: text.slice(0, 20_000) }) as Change : remove('dayText', key), change('dayFacts', day, { day, wake: null, bed: null, slept: null, slips: {}, sick: false, distress: false, pains: [], healed: [], wishes: [] }) as Change], at);
    const told = this.#told(day);
    this.#ask(day, told, at); this.reread(day, at, told); if (told) this.#next(day, at);
  }
  /** What Zeus reads, before my corrections. */
  raw(day: Day, at: At): Reading {
    const texts = rows(this.state, 'dayText').filter((t) => t.day === day).sort((a, b) => a.order - b.order || (a.key < b.key ? -1 : 1));
    const u = understand(texts.map((t) => { const writtenAt = Math.round((t.order - dayStart(day, at.tz)) / 60_000) + 240; return { text: t.text, writtenAt, late: writtenAt >= NEXT_MORNING }; }), contextOf(this.state, day)), seen = new Map<string, number>();
    const anchors = u.blocks.map((b) => { const s = b.spans[0]!, place = `${texts[s.text]!.key}:${s.from}`, n = seen.get(place) ?? 0; seen.set(place, n + 1); return `${place}:${n}`; });
    return { u, anchors, texts };
  }
  /** What Zeus understood, with what I corrected and tapped. */
  reading(day: Day, at: At): Reading {
    const raw = this.raw(day, at), world = this.world(at, day), edits = new Map(rows(this.state, 'dayEdit').filter((e) => e.day === day).map((e) => [e.anchor, e])), fixed = row(this.state, 'dayFix', day);
    let u = settle(raw.u, world.plans.get(day)?.blocks ?? [], usualLength(world));
    raw.anchors.forEach((a, i) => {
      const e = edits.get(a); if (!e) return;
      if (e.relabel && e.activity) u = fix(u, i, { activity: e.activity, subject: e.subject, sport: e.sport });
      const b = u.blocks[i]!, start = e.start ?? b.start, end = Math.max(start + 5, e.end ?? (e.start === null ? b.end : start + b.end - b.start));
      if (e.start !== null || e.end !== null) u = { ...u, blocks: u.blocks.map((x, k) => (k === i ? { ...x, start, end, confidence: 1, said: { start, end, minutes: end - start, vague: false } } : x)) };
    });
    const gone = new Set(raw.anchors.flatMap((a, i) => (edits.get(a)?.removed ? [i] : []))), slips = { ...u.slips };
    for (const i of gone) { const h = u.blocks[i]!.activity; if (HABITS.has(h) && slips[h]) { slips[h]!--; if (!slips[h]) delete slips[h]; } }
    for (const [h, n] of Object.entries(fixed?.counts ?? {})) if (n > 0) slips[h] = n; else delete slips[h];
    const keep = <T,>(l: readonly T[]): T[] => l.filter((_, i) => !gone.has(i));
    // A line that moved, went away or is already corrected is not asked about any more.
    const place = new Map<number, number>(); let n = 0; u.blocks.forEach((_, i) => { if (!gone.has(i)) place.set(i, n++); });
    const settled = (q: Question): boolean => { if (q.ask === 'wake' || q.ask === 'bed') return Boolean(fixed && fixed[q.ask] !== null); if (!('block' in q) || q.block === null) return false; const e = edits.get(raw.anchors[q.block]!); return Boolean(e && (e.relabel || (q.ask === 'minutes' && (e.start !== null || e.end !== null)))); };
    const questions = u.questions.filter((q) => !settled(q)).flatMap((q): Question[] => (!('block' in q) || q.block === null ? [q] : place.has(q.block) ? [{ ...q, block: place.get(q.block)! } as Question] : []));
    u = { ...u, slips, questions, blocks: keep(u.blocks), wake: fixed?.wake ?? u.wake, bed: fixed?.bed ?? u.bed, mood: fixed?.mood ?? u.mood, drinks: fixed?.drinks ?? u.drinks, sick: fixed?.sick ?? u.sick, ...(fixed?.fine.length ? { pains: u.pains.filter((p) => !fixed.fine.includes(p)), healed: [...new Set([...u.healed, ...fixed.fine])] } : {}) };
    if (fixed?.drinks === 0) delete u.slips.alcohol; else if (fixed?.drinks) u.slips.alcohol = Math.max(1, u.slips.alcohol ?? 0);
    // Last, once my answers and corrections are in: an answer can make a line longer too.
    return { u: untangle(u, (n) => Math.round((raw.texts[n]!.order - dayStart(day, at.tz)) / 60_000) + 240, u.wake ?? world.me.wake), anchors: keep(raw.anchors), texts: raw.texts };
  }
  /** Days I wrote on two devices: read again as one. Nothing is written when nothing changes, so two devices never answer each other for ever. */
  mend(days: readonly Day[], at: At): void {
    for (const day of days) {
      if (!row(this.state, 'dayFacts', day) && !rows(this.state, 'dayText').some((t) => t.day === day)) continue;
      const size = this.state.size; this.reread(day, at); if (this.state.size === size) continue;
      const told = this.#told(day); this.#ask(day, told, at); if (told) this.#next(day, at); else if (day === this.world(at).today) this.adapt(at);
    }
  }
  /** Impossible values get their usual one back. An entry that makes no sense without it is erased, and "Undo" brings it back. */
  repair(at: At): void {
    const out = new Map<string, Change>();
    for (const p of problems(this.state)) { const id = `${p.kind}/${p.key}`, v = usualValue(p.kind, p.field), old = out.get(id); if (v === undefined) out.set(id, remove(p.kind, p.key)); else if (!old || !(DELETED in old.fields)) out.set(id, { kind: p.kind, key: p.key, fields: { ...old?.fields, [p.field]: v } } as Change); }
    this.save([...out.values()], at);
  }
  /** Read from what is written, not from the calendar: when the clock of the device jumps back, a day told tomorrow is still told. */
  #told(day: Day): boolean { return row(this.state, 'dayFacts', day)?.told ?? false; }
  /** Reads the day again and writes the facts. */
  reread(day: Day, at: At, closes = this.#told(day)): void {
    const { u, anchors } = this.reading(day, at), mine = rows(this.state, 'block').filter((b) => b.day === day && !isTold(day, b.key)), out: Change[] = [];
    // The same thing tapped and told is one thing. A form knows more than the text; the text knows more than a tap.
    const near = (a: { start: number; end: number }, b: { start: number; end: number }) => a.start <= b.end + 90 && b.start <= a.end + 90, same = (a: ReadBlock, b: Row) => thing(a) === thing(b) || (a.activity === b.activity && !a.subject && !a.sport);
    const forms = mine.filter((b) => b.key[day.length + 1] === 'f'), known = new Set(u.blocks.flatMap((b, i) => (forms.some((f) => same(b, f) && near(b, f)) ? [i] : [])));
    // "Gym today" without any hour, and a gym session in a form at another hour than my guess: still one session.
    for (const f of forms) if (!u.blocks.some((b) => same(b, f) && near(b, f))) { const i = u.blocks.findIndex((b, k) => !known.has(k) && same(b, f) && b.said.start === null && b.said.end === null); if (i >= 0) known.add(i); }
    const kept = u.blocks.map((b, i) => ({ b, a: anchors[i]! })).filter((_, i) => !known.has(i));
    for (const c of confirm(this.state, day, { ...u, blocks: kept.map((k) => k.b) })) {
      if (c.kind === 'block' && isTold(day, c.key) && !(DELETED in c.fields)) Object.assign(c.fields, { anchor: kept[Number(c.key.slice(day.length + 1))]!.a, [DELETED]: false });
      if (c.kind === 'dayFacts' && c.key === day) Object.assign(c.fields, { told: closes, confirmed: row(this.state, 'dayFacts', day)?.confirmed ?? false });
      out.push(c);
    }
    this.save(this.#changed(out), at);
    // Ticked before I said when I got up: now that I know the hour, the task leaves my sleep. A line I moved myself stays.
    for (const b of u.wake === null ? [] : mine.filter((x) => placed(day, x) && x.start < u.wake!)) {
      const world = this.world(at, day), rest = (world.day(day)?.blocks ?? []).filter((x) => x.key !== b.key), short = b.guessed && b.end - u.wake! >= 10;
      this.save(this.#changed([change('block', b.key, short ? { start: u.wake! } : free(b, rest, u.wake!, Math.min(world.minute, u.bed ?? world.me.bed))) as Change]), at);
    }
  }
  /** Only what is really new is written: reading a day ten times must not fill the log. */
  #changed(list: readonly Change[]): Change[] {
    return list.flatMap((c) => { const old = this.state.get(c.kind, c.key), fields = Object.fromEntries(Object.entries(c.fields).filter(([f, v]) => (f === DELETED && v === false ? !old : JSON.stringify(old?.fields.get(f)?.value) !== JSON.stringify(v)))); return Object.keys(fields).length ? [{ ...c, fields: old ? fields : c.fields } as Change] : []; });
  }
  /** The last word wins: a later text that says something new cancels my earlier tap about the same thing. */
  #lastWord(day: Day, before: Reading, after: Reading, at: At): void {
    const out: Change[] = [], f = row(this.state, 'dayFix', day);
    if (f) {
      const again: Record<string, Json> = {};
      for (const k of ['wake', 'bed', 'mood', 'drinks'] as const) if (f[k] !== null && after.u[k] !== null && after.u[k] !== before.u[k]) again[k] = null;
      const counts = { ...f.counts }; let more = false;
      for (const h of Object.keys(counts)) { const plus = (after.u.slips[h] ?? 0) - (before.u.slips[h] ?? 0); if (plus > 0) { counts[h]! += plus; more = true; } }
      if (more) again.counts = counts;
      const times = (r: Reading, p: string) => r.u.pains.filter((x) => x === p).length, fine = f.fine.filter((p) => times(after, p) <= times(before, p)); if (fine.length < f.fine.length) again.fine = fine;
      if (Object.keys(again).length) out.push({ kind: 'dayFix', key: day, fields: again } as Change);
    }
    const was = new Map(before.anchors.map((a, i) => [a, before.u.blocks[i]!])), news = after.u.blocks.filter((_, i) => !was.has(after.anchors[i]!));
    // The same thing tapped and then told is one thing: the text knows more.
    for (const t of rows(this.state, 'block')) if (t.day === day && 'ta'.includes(t.key[day.length + 1]!) && news.some((b) => thing(b) === thing(t) || (FUN.has(b.activity) && FUN.has(t.activity)))) out.push(remove('block', t.key));
    after.anchors.forEach((a, i) => { const b = after.u.blocks[i]!, o = was.get(a), e = row(this.state, 'dayEdit', `${day}/${a}`); if (e && o && (e.start !== null || e.end !== null) && (o.start !== b.start || o.end !== b.end)) out.push(change('dayEdit', `${day}/${a}`, { start: null, end: null }) as Change); });
    if (out.length) this.save(out, at);
  }

  // --- the quick questions ---
  #ask(day: Day, closes: boolean, at: At): void {
    // "Fini le compte rendu de chimie": that homework is done, nobody asks for it tomorrow. When the words go, it is open again.
    const mark = `finished/${day}`, mine: string[] = JSON.parse(row(this.state, 'setting', mark)?.value || '[]'), all = rows(this.state, 'studyTask'), said = finishedTasks(all.filter((t) => (!t.done && (!t.due || t.due >= day)) || mine.includes(t.key)), rows(this.state, 'dayText').filter((t) => t.day === day).map((t) => t.text));
    if (said.join() !== mine.join()) this.save([...all.filter((t) => said.includes(t.key) && !t.done).map((t) => change('studyTask', t.key, { done: true, doneOn: day }) as Change), ...all.filter((t) => mine.includes(t.key) && !said.includes(t.key) && t.done && t.doneOn === day).map((t) => change('studyTask', t.key, { done: false, doneOn: null }) as Change), change('setting', mark, { value: JSON.stringify(said).slice(0, 1000) }) as Change], at);
    const asked = rows(this.state, 'question').filter((q) => q.day === day), done = asked.filter((q) => q.answer !== ''), { u, anchors } = this.reading(day, at), world = this.world(at, day);
    const taps = world.day(day)?.blocks.filter((b) => !isTold(day, b.key)) ?? [];
    // What I tapped or typed in a form is known: nothing to ask about it. During the day, only the words are asked, not the whole day.
    const heard: Understood = { ...u, blocks: [...u.blocks, ...taps.map((b): ReadBlock => ({ ...b, said: { start: b.start, end: b.end, minutes: b.end - b.start, vague: false }, spans: [], words: '' }))] };
    const list = (closes ? questionsFor(world, day, heard) : u.questions.filter((q) => ['slip', 'activity', 'subject', 'minutes'].includes(q.ask))).filter((q) => !('block' in q) || q.block === null || q.block < u.blocks.length);
    const name = (q: Question) => ('block' in q && q.block !== null ? `${q.ask}/${anchors[q.block]}` : q.ask === 'slip' || q.ask === 'habit' ? `habit/${q.habit}` : q.ask === 'done' ? `done/${q.activity}/${q.subject ?? q.sport ?? q.start}` : q.ask), old = new Set(done.map((q) => q.key.slice(day.length + 1)));
    const fresh = list.filter((q) => !old.has(name(q))).slice(0, Math.max(0, QUESTIONS - done.length)), names = new Set(fresh.map((q) => `${day}/${name(q)}`));
    this.save([...asked.filter((q) => q.answer === '' && !names.has(q.key)).map((q) => remove('question', q.key)), ...this.#changed(fresh.map((q, order) => ({ kind: 'question', key: `${day}/${name(q)}`, fields: { day, order, anchor: 'block' in q && q.block !== null ? anchors[q.block]! : '', question: JSON.stringify(q), answer: '', [DELETED]: false } }) as unknown as Change))], at);
    // "Sold my old bike 80€", and that was the step: Zeus answers his own question. I can still tap another answer.
    const texts = this.reading(day, at).texts.map((t) => t.text); for (const q of fresh) if (q.ask === 'done' && didStep(q.title, texts)) { this.answer(day, `${day}/${name(q)}`, 1, at); break; }
  }
  /** The questions about a day, with their line of the timetable found again. A question about a line that is gone is gone too. */
  questions(day: Day, at: At): { key: string; q: Question; answered: Json | undefined }[] {
    const { anchors } = this.reading(day, at);
    return rows(this.state, 'question').filter((q) => q.day === day).sort((a, b) => a.order - b.order || (a.key < b.key ? -1 : 1)).flatMap((r) => {
      const q = JSON.parse(r.question) as Question, line = r.anchor ? anchors.indexOf(r.anchor) : null; if (line === -1) return [];
      return [{ key: r.key, q: line === null ? q : { ...q, block: line } as Question, answered: r.answer === '' ? undefined : JSON.parse(r.answer) as Json }];
    });
  }
  answer(day: Day, key: string, value: number | string | boolean, at: At): void {
    const found = this.questions(day, at).find((x) => x.key === key); if (!found) return; if (found.answered !== undefined) this.#unanswer(day, key, found.q, at);
    const { q } = found, { u, anchors } = this.reading(day, at), after = answer(u, q, value), out: Change[] = [change('question', key, { answer: JSON.stringify(value) }) as Change];
    if ('block' in q && q.block !== null && after.blocks[q.block] !== u.blocks[q.block]) {
      const b = after.blocks[q.block]!, o = u.blocks[q.block]!, same = b.activity === o.activity && b.subject === o.subject && b.sport === o.sport;
      out.push(this.#edit(day, anchors[q.block]!, { ...(same ? {} : { relabel: true, activity: b.activity, subject: b.subject, sport: b.sport }), ...(q.ask === 'minutes' ? { start: b.start, end: b.end } : {}) }));
      if (q.ask === 'slip' && value !== true) out.push(this.#fix(day, { counts: { ...row(this.state, 'dayFix', day)?.counts, [q.habit]: u.slips[q.habit] ?? 0 } })); // it was never counted: nothing to take away
      else if (!same) out.push(...this.#lesson(o, b));
    } else if (q.ask === 'done') { for (const b of after.blocks.slice(u.blocks.length)) out.push(this.#block(day, `a${q.start}`, { ...b, ...free(b, (this.world(at).day(day)?.blocks ?? []).filter((x) => x.key !== `${day}/a${q.start}`), u.wake ?? 300, Math.min(this.world(at, day).minute, u.bed ?? this.world(at, day).me.bed)), guessed: false, confidence: 0.8 })); if (value === 1) out.push(...this.#step(day, q.title, true)); }
    else if (q.ask === 'slip' || q.ask === 'habit') { const n = after.slips[q.habit] ?? 0; out.push(this.#fix(day, { counts: { ...row(this.state, 'dayFix', day)?.counts, [q.habit]: n } })); }
    else if (q.ask === 'wake' || q.ask === 'bed') out.push(this.#fix(day, { [q.ask]: value }));
    this.save(out, at); this.#again(day, at);
  }

  /** I tapped the wrong answer: what it changed goes back first, so the last answer counts as if it was the only one. */
  #unanswer(day: Day, key: string, q: Question, at: At): void {
    const out: Change[] = [], anchor = row(this.state, 'question', key)?.anchor ?? '', counts = { ...row(this.state, 'dayFix', day)?.counts };
    if (anchor && row(this.state, 'dayEdit', `${day}/${anchor}`)) out.push(this.#edit(day, anchor, q.ask === 'minutes' ? { start: null, end: null } : { relabel: false, activity: null, subject: null, sport: null }));
    if (q.ask === 'done' && row(this.state, 'block', `${day}/a${q.start}`)) out.push(remove('block', `${day}/a${q.start}`), ...this.#step(day, q.title, false));
    // A line drawn already counted for one, on its own: only this one goes back, the other lines keep their answers.
    const raw = this.raw(day, at), line = q.ask === 'slip' && anchor && raw.u.blocks[raw.anchors.indexOf(anchor)]?.activity === q.habit;
    if (line) { if (row(this.state, 'question', key)?.answer === 'true' && q.habit in counts) { counts[q.habit] = Math.max(0, counts[q.habit]! - 1); out.push(this.#fix(day, { counts })); } }
    else if ((q.ask === 'slip' || q.ask === 'habit') && q.habit in counts) { delete counts[q.habit]; out.push(this.#fix(day, { counts })); }
    if (out.length) this.save(out, at);
  }

  // --- my corrections ---
  #edit(day: Day, anchor: string, fields: Partial<FieldsOf<'dayEdit'>>): Change { return change('dayEdit', `${day}/${anchor}`, { day, anchor, ...fields }) as Change; }
  #fix(day: Day, fields: Record<string, Json>): Change { return { kind: 'dayFix', key: day, fields: { day, ...fields } } as Change; }
  #block(day: Day, name: string, b: Partial<FieldsOf<'block'>> & Pick<FieldsOf<'block'>, 'activity' | 'start' | 'end'>): Change {
    const start = Math.round(Math.min(Math.max(0, b.start), 2155)), end = Math.round(Math.min(Math.max(start + 5, b.end), 2160));
    return change('block', `${day}/${name}`, { day, start, end, activity: b.activity, title: (b.title ?? '').slice(0, 300), subject: b.subject ?? null, concepts: b.concepts ?? [], business: b.business ?? null, part: b.part ?? null, action: (b.action ?? '').slice(0, 60), sport: b.sport ?? null, effort: b.effort ?? null, details: b.details ?? {}, confidence: b.confidence ?? 1, guessed: b.guessed ?? false, [DELETED]: false } as never) as Change;
  }
  /** The word that fooled Zeus: he learns it. */
  #lesson(block: ReadBlock, right: Right): Change[] {
    const past = rows(this.state, 'learnedWord').find((l) => l.word === block.words && l.activity === right.activity), lesson = lessonFrom(block, right, past?.times ?? 0);
    return lesson && block.words.length <= 100 ? [change('learnedWord', block.words, lesson) as Change] : [];
  }
  /** After a correction: the facts, tomorrow's plan, the points. */
  #again(day: Day, at: At): void { const told = this.#told(day); this.reread(day, at, told); if (told) this.#next(day, at); else if (day === this.world(at).today) this.adapt(at); }
  /** What I corrected on one line of the timetable: its hours, or what it was. */
  editBlock(key: string, to: { start?: number; end?: number; right?: Right; title?: string }, at: At): void {
    const b = row(this.state, 'block', key); if (!b) return;
    const hours = { ...(to.start === undefined ? {} : { start: to.start }), ...(to.end === undefined ? {} : { end: to.end }) };
    if (b.anchor) {
      const { u, anchors } = this.reading(b.day, at), i = anchors.indexOf(b.anchor); if (i < 0) return;
      const out: Change[] = [this.#edit(b.day, b.anchor, { ...hours, ...(to.right ? { relabel: true, activity: to.right.activity, subject: to.right.subject, sport: to.right.sport } : {}) })];
      if (to.right) out.push(...this.#lesson(u.blocks[i]!, to.right));
      this.save(out, at);
    } else this.save([change('block', key, { ...hours, ...(to.title === undefined ? {} : { title: to.title }), ...(to.right ?? {}), guessed: false, confidence: 1 }) as Change], at);
    this.#again(b.day, at);
  }
  removeBlock(key: string, at: At): void {
    const b = row(this.state, 'block', key); if (!b) return;
    this.save([b.anchor ? this.#edit(b.day, b.anchor, { removed: true }) : remove('block', key)], at); this.#again(b.day, at);
  }
  /** "Not me": this bad habit did not happen. */
  notMe(day: Day, habit: string, at: At): void {
    const { u, anchors } = this.reading(day, at), out: Change[] = u.blocks.flatMap((b, i) => (b.activity === habit ? [this.#edit(day, anchors[i]!, { removed: true })] : []));
    if (habit === 'late-wake') out.push(this.#fix(day, { wake: this.world(at).me.wake })); else if (habit === 'late-bed') out.push(this.#fix(day, { bed: this.world(at).me.bed }));
    else out.push(this.#fix(day, { counts: { ...row(this.state, 'dayFix', day)?.counts, [habit]: 0 }, ...(habit === 'alcohol' ? { drinks: 0 } : {}) }), change('dayFacts', day, { day, tapped: { ...row(this.state, 'dayFacts', day)?.tapped, [habit]: 0 } }) as Change);
    if (habit === 'alcohol' && row(this.state, 'healthDay', day)?.drinks) out.push(change('healthDay', day, { day, drinks: 0 }) as Change);
    this.save(out, at); this.#again(day, at);
  }
  /** The quick log: one tap each. */
  quick(day: Day, tap: { fine?: string; wake?: number | null; bed?: number | null; mood?: number; drinks?: number | null; food?: number | null; protein?: 'low' | 'ok' | 'high' | null; sick?: boolean; habit?: { key: string; times: number } }, at: At): void {
    const out: Change[] = [], facts: Record<string, Json> = {}, fixed: Record<string, Json> = {}, health: Record<string, Json> = {};
    if (tap.wake !== undefined) { facts.wake = tap.wake; fixed.wake = tap.wake; } if (tap.bed !== undefined) { facts.bed = tap.bed; fixed.bed = tap.bed; }
    if (tap.sick !== undefined) { facts.sick = tap.sick; fixed.sick = tap.sick; }
    if (tap.fine) { const f = row(this.state, 'dayFacts', day), p = tap.fine; facts.pains = (f?.pains ?? []).filter((x) => x !== p); facts.healed = [...new Set([...(f?.healed ?? []), p])].slice(-20); fixed.fine = [...new Set([...(row(this.state, 'dayFix', day)?.fine ?? []), p])].slice(-20); }
    if (tap.mood !== undefined) { out.push(change('mood', day, { day, value: tap.mood }) as Change); fixed.mood = tap.mood; }
    if (tap.drinks !== undefined) { health.drinks = tap.drinks; fixed.drinks = tap.drinks; } if (tap.food !== undefined) health.food = tap.food; if (tap.protein !== undefined) health.protein = tap.protein;
    if (tap.habit) facts.tapped = { ...row(this.state, 'dayFacts', day)?.tapped, [tap.habit.key]: tap.habit.times };
    if (Object.keys(facts).length) out.push({ kind: 'dayFacts', key: day, fields: { day, ...facts } } as Change);
    if (Object.keys(health).length) out.push({ kind: 'healthDay', key: day, fields: { day, ...health } } as Change);
    if (Object.keys(fixed).length) out.push(this.#fix(day, fixed));
    this.save(out, at);
    // The worst mood can change how my words are understood, and the hour I got up where they are placed.
    if ((tap.mood !== undefined || tap.wake !== undefined) && (rows(this.state, 'dayText').some((t) => t.day === day) || rows(this.state, 'block').some((b) => b.day === day && placed(day, b)))) this.reread(day, at);
    if (this.#told(day)) this.#again(day, at); else if (day === this.world(at).today) this.adapt(at);
  }
  /** "Find five clients: done? Yes": a small step I finish is finished, and does not come back tomorrow. Taking the answer back opens it again. */
  #step(day: Day, title: string, done: boolean): Change[] {
    const out: Change[] = [];
    for (const s of rows(this.state, 'planStep')) if (s.business === null && s.title === title && (done ? !s.done : s.done && s.doneOn === day)) out.push(change('planStep', s.key, { done, doneOn: done ? day : null }) as Change);
    for (const d of rows(this.state, 'dream')) { const step = stepIn(d, title); if (step === null) continue; const others = d.did.filter((x) => x.step !== step), had = d.did.find((x) => x.step === step); if (done ? !had : had?.day === day) out.push(change('dream', d.key, { did: done ? [...others, { step, day }] : others }) as Change); }
    return out;
  }
  /** A quest ticked: done as planned, or half of it. A second tap takes it back. */
  tick(day: Day, index: number, share: number, at: At): void {
    const plan = this.world(at).plans.get(day), b = plan?.blocks[index]; if (!b) return;
    const world = this.world(at), name = `t${b.start}`, minutes = Math.max(5, Math.round(((b.end - b.start) * share) / 5) * 5);
    if (share <= 0) { this.save([remove('block', `${day}/${name}`), ...this.#step(day, b.title, false)], at); this.#again(day, at); return; }
    // Ticked long before or after its hour: it was really done just now.
    const now = day === world.today ? world.minute : b.end, end = now < b.start + minutes / 2 || now > b.end + 90 ? Math.max(minutes, Math.round(now / 5) * 5) : b.start + minutes;
    this.save([this.#block(day, name, { ...b, sport: b.sport ?? null, start: end - minutes, end, details: b.sport && b.action ? { session: b.action } : {}, guessed: true }), ...(share >= 1 ? this.#step(day, b.title, true) : [])], at); this.#again(day, at);
  }
  /** Something added by hand, or from a form (a training session, an hour on a business, flash cards). Returns its name. */
  add(day: Day, block: Partial<FieldsOf<'block'>> & Pick<FieldsOf<'block'>, 'activity' | 'start' | 'end'>, at: At, more: readonly Change[] = []): string {
    const name = `f${this.#id().replace(/[^a-z0-9]/gi, '').slice(0, 20)}`; this.save([this.#block(day, name, block), ...more], at); this.#again(day, at); return `${day}/${name}`;
  }
  /** Any form: the profile, an exam, a business... The plan follows at once. */
  form(changes: readonly Change[], at: At): void {
    this.save(changes, at); const w = this.world(at), day = w.today, given = w.plans.get(day), started = row(this.state, 'setting', 'day-started')?.value === day;
    // An exam of today, added today, gets its forecast too.
    if (started && changes.some((c) => c.kind === 'exam')) this.save(frozen(w, day, SEED), at);
    // The very first day, while I fill the app: each lesson, class or sport makes the first plan better. Nothing was promised yet, so nothing to explain.
    const first = started && given && !w.day(day)?.told && !w.day(day)?.blocks.length && [...w.plans.keys()].every((d) => d >= day) && !w.days.some((d) => d.told && d.day < day);
    if (first && changes.some((c) => SETUP.has(c.kind))) { this.save([change('plan', day, planDay(w, day, SEED, w.minute <= w.me.wake ? {} : { from: w.minute + 5 }).fields as never) as Change], at); this.#tomorrow(at, true); } else this.adapt(at);
    if (w.day(day)?.told) this.#next(day, at);
  }

  // --- the day turns ---
  /** Every time the app opens, and when a new day starts. */
  open(at: At): Outcome {
    // A device that does not know me yet plans nothing: its empty plan would win over the real one when my backup or my other device arrives.
    if (!row(this.state, 'profile', 'me')) return { won: {} };
    const world = this.world(at), day = world.today, started = row(this.state, 'setting', 'day-started')?.value === day, out: Change[] = [], won: Partial<Record<Player, number>> = {};
    if (!started) {
      // A day I told and did not look at again: what Zeus understood is taken as right.
      for (const f of rows(this.state, 'dayFacts')) if (f.told && !f.confirmed && f.day < day) { this.save([change('dayFacts', f.day, { confirmed: true }) as Change], at); for (const [k, p] of Object.entries(this.#award(f.day, at)) as [Player, number][]) won[k] = (won[k] ?? 0) + p; }
      out.push(...frozen(world, day, SEED), change('setting', 'day-started', { value: day }) as Change);
      const given = world.plans.get(day), first = given?.blocks[0]?.start ?? 9999, draft = world.minute > world.me.bed - DUSK ? row(this.state, 'draft', day) : undefined;
      // Early enough, or the evening's plan still holds: the word of the evening is kept. Opened late without any plan: only the hours left. In the evening nothing is left: the day keeps the plan made in advance.
      const made = world.minute <= Math.min(world.me.wake + 60, first) ? morningPlan(world, day, SEED) : given ? null : draft ? { fields: without(draft) } : planDay(world, day, SEED, { from: Math.max(world.minute + 5, world.me.wake) });
      if (made) out.push(change('plan', day, made.fields as never) as Change);
      for (const next of [addDays(day, 1), addDays(day, 2)]) if (!world.plans.has(next) && row(this.state, 'draft', next)?.basis !== basisOf(this.#dawn(next, at), next)) out.push(change('draft', next, this.planFor(next, at).fields as never) as Change);
      this.save(out, at);
    }
    if (started || out.length) this.adapt(at);
    this.inbox(at); return { won };
  }
  /** The tutorial is over: what is left of today, then a real plan for tomorrow. Played again later, it changes no plan I already have. */
  begin(at: At): Outcome {
    if (!row(this.state, 'profile', 'me')) this.save([change('profile', 'me', {}) as Change], at);
    const done = this.open(at), day = this.world(at).today; this.#tomorrow(at, false);
    if (!row(this.state, 'setting', ENDED)?.value) this.save([change('setting', ENDED, { value: day }) as Change, change('notice', `${day}/welcome`, { at: at.now, title: 'Welcome to Olympus', body: 'I write to you here, even without internet. A red dot means something new. You read it, it goes.', read: false, code: 'welcome' }) as Change], at);
    return done;
  }
  /** Tomorrow's plan before the first evening. As soon as a day is told, only the evening decides. `again`: only if there is one, made again with what I just added. */
  #tomorrow(at: At, again: boolean): void {
    const world = this.world(at), next = addDays(world.today, 1); if (world.days.some((d) => d.told) || world.plans.has(next) !== again) return;
    this.save(this.#changed([change('plan', next, this.planFor(next, at).fields as never) as Change]), at);
  }
  /** Something important changed during the day: a new plan for the hours left, with the reason. */
  adapt(at: At): void {
    const world = this.world(at), day = world.today, given = world.plans.get(day);
    if (!given || world.day(day)?.told || row(this.state, 'setting', 'day-started')?.value !== day) return;
    const why = whyChange(world, given); if (!why) return;
    if (world.minute <= world.me.wake) { this.save([change('plan', day, planDay(world, day, SEED, { promised: given }).fields as never) as Change], at); return; }
    const fresh = planDay(world, day, SEED, { promised: given, from: Math.max(world.minute + 5, world.me.wake) });
    this.#replace(world, given, fresh, at, why);
  }
  /** I am late: a new plan for what is left of today. */
  replan(at: At): void {
    const world = this.world(at), given = world.plans.get(world.today), fresh = planDay(world, world.today, SEED, { from: Math.max(world.minute + 5, world.me.wake) });
    if (given) this.#replace(world, given, fresh, at, 'you asked'); else this.save([change('plan', world.today, fresh.fields as never) as Change], at);
  }
  #replace(world: World, given: Plan, fresh: DayPlan, at: At, changed: string): void {
    const orders = conditionsFor(world, world.today), rest = orders.some((c) => c.agent === 'hercules' && c.kind === 'requireRest'), light = fresh.fields.light;
    const fields = merge(given, fresh.fields, world.minute, world.day(world.today)?.blocks ?? [], (b) => (rest && b.activity === 'sport') || (light && b.activity !== 'rest') || (b.activity === 'sport' && twiceInARow(world, b.sport, b.action)), fresh.capacity);
    this.save([change('plan', world.today, { ...fields, changed } as never) as Change], at);
  }
  /** The day is told: Zeus gives tomorrow at once. If tomorrow has already begun, today's plan follows what I just told. */
  #next(day: Day, at: At): Partial<Record<Player, number>> {
    const next = addDays(day, 1), today = this.world(at).today;
    if (next > today) this.save(this.#changed([change('plan', next, this.planFor(next, at).fields as never) as Change]), at); else if (next === today) this.#follow(day, at);
    return row(this.state, 'dayFacts', day)?.confirmed ? this.#award(day, at) : {};
  }
  /** Yesterday told only now: today was planned without knowing it. Nothing is done yet, so the plan is made again. Not in the evening: a task added two hours before bed only costs points. */
  #follow(day: Day, at: At): void {
    const world = this.world(at), given = world.plans.get(world.today), first = Math.min(...rows(this.state, 'dayText').filter((t) => t.day === day).map((t) => t.order)), now = world.day(world.today);
    if (!given || now?.told || now?.blocks.length || world.minute > world.me.bed - DUSK || !Number.isFinite(first) || (first <= given.madeAt && given.changed !== FOLLOWS)) { this.adapt(at); return; }
    this.#replace(world, given, planDay(world, world.today, SEED, { from: Math.max(world.minute + 5, world.me.wake) }), at, FOLLOWS);
  }
  /** The plan of a day to come, seen from its own morning. */
  planFor(day: Day, at: At): DayPlan { return planDay(this.#dawn(day, at), day, SEED, { now: at.now }); }
  #dawn(day: Day, at: At): World { return new World(this.state, momentOf(day, 300, at.tz), at.tz, day); }
  /** "That was all": the day can be graded even if I told it early. */
  close(day: Day, at: At): void { this.save([change('dayFacts', day, { day, told: true }) as Change], at); this.#ask(day, true, at); this.reread(day, at, true); this.#next(day, at); }
  /** "That's right": I agree with the timetable, the grade can be shown. */
  seal(day: Day, at: At): Outcome { this.save([change('dayFacts', day, { day, told: true, confirmed: true }) as Change], at); return { won: this.#next(day, at) }; }
  #award(day: Day, at: At): Partial<Record<Player, number>> {
    const world = this.world(at), had = new Map<string, number>(), won: Partial<Record<Player, number>> = {}, out: Change[] = [];
    for (const x of world.all('xp')) if (x.day === day) had.set(x.agent, Math.max(had.get(x.agent) ?? 0, x.points));
    for (const [agent, p] of Object.entries(earned(world, day)) as [Player, number][]) { const old = had.get(agent) ?? 0; if (p > old) { out.push(change('xp', `${day}/${agent}/${p}`, { day, agent, points: p }) as Change); won[agent] = p - old; } }
    if (out.length) this.save(out, at); return won;
  }

  // --- the notification section ---
  /** Writes what Zeus had to say until now. Works without any permission and without network. */
  inbox(at: At): void {
    const world = this.world(at), day = world.today, plan = world.plans.get(day), old = new Set(rows(this.state, 'notice').map((n) => n.key)), out: Change[] = [], today = () => [...old].filter((k) => k.startsWith(day)).length + out.length;
    const add = (key: string, n: FieldsOf<'notice'>) => { if (!old.has(key) && today() < 4) out.push(change('notice', key, n) as Change); };
    const minute = (m: number) => Math.min(at.now, momentOf(day, m, at.tz));
    /** A week or a month I told nothing about has no page to read. */ const since = (from: Day) => world.days.some((d) => d.told && d.day < day && d.day >= from), lastWeek = since(addDays(day, -7)), lastMonth = since(`${addDays(day, -1).slice(0, 8)}01` as Day);
    if (lastWeek && weekday(day) === 1) add(`${day}/week`, { at: minute(world.me.wake), title: 'Your week is ready', body: 'Seven days, one page. Look at it before you start.', read: false, code: 'week' });
    if (lastMonth && day.endsWith('-01')) add(`${day}/month`, { at: minute(world.me.wake), title: 'Your month is ready', body: 'Trends, records, and one decision to take.', read: false, code: 'month' });
    if (plan) for (const n of noticesOf(world, day, plan)) {
      // Not yet, or about a plan that did not exist at that hour: opened for the first time at 18:30, nothing was said at 7:15.
      if (n.at > at.now || n.at < plan.madeAt) continue;
      // Hours late, or already done: it is kept, without the red dot.
      const then = new World(this.state, n.at - 1, at.tz, day), stale = at.now - n.at > 3 * 3_600_000 || !useful(then, n);
      add(`${day}/${n.code}/${n.minute}`, { at: n.at, title: n.title, body: n.body, read: stale, code: n.code });
    }
    if (out.length) this.save(out, at);
  }
}
