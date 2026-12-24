// Tests the tests: puts one bug at a time in a throwaway copy, and checks that the tests notice. Run: node scripts/planted.ts
// CHECK=1 only says which bugs no longer match the code. No test is run.
import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';

type Bug = [name: string, file: string, good: string, bad: string, test: string];
const LIFE = 'tests/sim/life.test.ts', WALL = 'tests/sim/wall.test.ts', MODEL = 'tests/unit/model.test.ts', PARSER = 'tests/unit/parser.test.ts', READING = 'tests/sim/reading.test.ts';
const GRADE = 'tests/unit/grade.test.ts', SOLVE = 'tests/unit/solve.test.ts', BOOKS = 'tests/unit/money.test.ts', BODY = 'tests/unit/hercules.test.ts', DREAMS = 'tests/unit/life.test.ts', ZEUS = 'tests/unit/zeus.test.ts', LIVES = 'tests/sim/zeus.test.ts';
const G = 'src/agents/zeus/grade.ts', PLAN = 'src/agents/zeus/plan.ts', COND = 'src/agents/zeus/conditions.ts', NOTE = 'src/agents/zeus/notices.ts', REPORT = 'src/agents/zeus/report.ts', MONEY = 'src/agents/money/books.ts', LIFES = 'src/agents/life/life.ts', HERC = 'src/agents/hercules/hercules.ts', BODYS = 'src/agents/hercules/body.ts', TYPES = 'src/agents/types.ts', HABITS = 'src/agents/zeus/habits.ts';
const MEMORIES = 'tests/unit/memory.test.ts', JUDGE = 'tests/sim/judge.test.ts', VERSIONS = 'src/agents/job/versions.ts';
const READ = 'src/parser/read.ts', UNDERSTAND = 'src/parser/understand.ts';
const ENGINE = 'tests/unit/app.test.ts', HEART = 'tests/unit/core.test.ts', OLY = 'src/app/olympus.ts', CORE = 'src/app/core.ts', GAME = 'src/app/game.ts', REPLAN = 'src/app/replan.ts', IMPORT = 'tests/unit/import.test.ts', SCREENS = 'tests/unit/views.test.ts';
const TOUR = 'tests/unit/setup.test.ts', FIRST = 'tests/sim/start.test.ts', SETUP = 'src/app/setup.ts', WEEK = 'src/app/week.ts', UNITS = 'src/agents/hercules/units.ts', SECRET = 'src/core/secret.ts';
const SYNC = 'tests/unit/sync.test.ts', CARE = 'tests/unit/care.test.ts', HARD = 'tests/server/disasters.test.ts', RULES = 'tests/server/backend.test.ts', QUEUE = 'tests/server/queue.test.ts', TAP = 'tests/unit/tap.test.ts';
const EXCHANGE = 'src/core/exchange.ts', BETWEEN = 'src/app/between.ts', CALLS = 'src/app/calls.ts', CARES = 'src/app/care.ts', FAULTS = 'src/app/report.ts', SQL = 'supabase/migrations/0001_olympus.sql';
const BUGS: Bug[] = [
  ['3:30 is cut in two', READ, "(w[k] === ':' && !(/^\\d+$/.test(w[k - 1] ?? '') && /^\\d/.test(w[k + 1] ?? '')))", "w[k] === ':'", PARSER],
  ['an impossible hour blocks the whole day', 'src/agents/zeus/timetable.ts', '...possibleHours(b.start, b.end)', 'start: b.start, end: Math.max(b.start, b.end)', PARSER],
  ['a detail of the business counts as a second activity', UNDERSTAND, "x.activity === 'business' && !item.times.length && ['comma'", "false && ['comma'", PARSER],
  ['forgetting goes backwards', 'simlab/mind.ts', '** -(P.forgettingPower', '** (P.forgettingPower', LIFE],
  ['study teaches nothing', 'simlab/mind.ts', '-1.9 * quality', '-0.0 * quality', LIFE],
  ['tiredness ignored for bad habits', 'simlab/params.ts', "slipEvening: p(0.9", "slipEvening: p(-0.9", LIFE],
  ['trust grows when too much is asked', 'simlab/life.ts', '- 1) * 1.6)', '- 1) * -1.6)', LIFE],
  ['bad month forgotten', 'simlab/life.ts', '- (bad ? 0.75 : 0);', ';', LIFE],
  ['injury ignored', 'simlab/body.ts', '> 0.25; }', '> 25; }', LIFE],
  ['sick people work normally', 'simlab/life.ts', '- 2.6 * tired - (sick ? 2.5 : 0)', '- 2.6 * tired', LIFE],
  ['hole in the day', 'simlab/life.ts', 't = end;\n    };', 't = end + 5;\n    };', LIFE],
  ['luck depends on the advice', 'simlab/life.ts', 'this.year = buildYear(person, start, days, this.#rng.fork(\'year\'))', 'this.year = buildYear(person, start, days, new Rng(String(Math.random())))', LIFE],
  ['time zone never changes', 'simlab/life.ts', 'tz: trip?.tz ?? HOME', 'tz: HOME', LIFE],
  ['claims one hour late', 'simlab/speech/speak.ts', 'const start = round(b.start)', 'const start = round(b.start + 60)', LIFE],
  ['nobody ever lies', 'simlab/speech/speak.ts', 'r.chance(person.optimism) ? r.range(1.15, 1.6)', 'r.chance(0) ? r.range(1.15, 1.6)', LIFE],
  ['delivery is free again', 'simlab/money.ts', "'service', 15000, 500, 720]", "'service', 1500000, 500, 1]", LIFE],
  ['the wall passes living objects', 'simlab/window.ts', 'freeze(structuredClone(x))', 'x', WALL],
  ['the truth leaks with the text', 'simlab/window.ts', 'text: said.text, changes: quickLog', 'text: said.text, ...({ claims: said.claims }), changes: quickLog', WALL],
  ['late text arrives too early', 'simlab/window.ts', 'if (said.writtenAt > 28 * 60) late = { message, said, truth };\n      else ', '', WALL],
  ['locked seeds always open', 'simlab/seeds.ts', 'locked && !gate', 'false', WALL],
  ['the app imports the truth', 'src/core/day.ts', '\nexport ', "\nimport '../../simlab/rng.ts';\nexport ", WALL],
  ['decimal cents accepted', 'src/core/model/schema.ts', 'Number.isSafeInteger(v)', "typeof v === 'number'", MODEL],
  ['missing date accepted', 'src/core/model/read.ts', 'else if (f.fallback === undefined) return null;', '', MODEL],
  ['"didn\'t" ignored', READ, "neg: use('neg')", 'neg: false', PARSER],
  ['other people counted as me', READ, "other: use('other')", 'other: false', PARSER],
  ['"almost" counts as done', READ, "almost: use('almost')", 'almost: false', PARSER],
  ['plans count as done', READ, "intent: use('intent')", 'intent: false', PARSER],
  ['yesterday counts for today', UNDERSTAND, "if (g.day === 'yesterday' || g.other ||", 'if (g.other ||', PARSER],
  ['a doubt becomes a bad habit', UNDERSTAND, 'if (item.slip && item.sure < 0.6)', 'if (item.slip && item.sure < 0)', PARSER],
  ['one wrong correction is enough', UNDERSTAND, 'times >= (clear || mine ? 2 : 1)', 'times >= 1', PARSER],
  ['guitar can become a bad habit', UNDERSTAND, 'harmless && SLIP_ACTS.has(activity as Activity) ? false : ', '', PARSER],
  ['my project loses its name for one letter', UNDERSTAND, '(Math.min(a.length, b.length) >= 4 && typos(a, b, 1) <= 1)', 'false', PARSER],
  ['one word called a bad habit changes its whole family', READ, ' && (known.sense.a === l.activity || !SLIP_ACTS.has(l.activity))', '', PARSER],
  ['posted, one letter short, is scrolling', 'src/parser/lexicon.ts', 'pose dessus sur insta, ', '', PARSER],
  ['corrections never learned', 'src/parser/context.ts', '.filter((l) => lessonCounts(l, names))', '.filter(() => false)', PARSER],
  ['my project can become a bad habit', UNDERSTAND, 'const harmless = mine ||', 'const harmless =', PARSER],
  ['a fourth question', UNDERSTAND, '.slice(0, 3).map((a) => a.q)', '.map((a) => a.q)', PARSER],
  ['late after 29 minutes', UNDERSTAND, 'wake > context.wakeTarget + 30', 'wake > context.wakeTarget + 29', PARSER],
  ['unknown words hidden', UNDERSTAND, 'for (const [a, b] of reading.leftovers)', 'for (const [a, b] of [] as [number, number][])', PARSER],
  ['"no wait 9 30" ignored', READ, '  fixTimes(t, w, times, atoms);\n', '', PARSER],
  ['typing mistakes not repaired', 'src/parser/text.ts', 'if (w.length < 4 || this.#known.has(w)) return null;', 'if (w.length > 0) return null;', PARSER],
  ['order of the story ignored', 'src/parser/place.ts', 'if (a < s.last - 5) cost += 0.9 + Math.min(1.5, (s.last - a) / 400);', 'if (a < s.last - 5) cost += 0;', PARSER],
  ['distress not seen', READ, 'const distress = SERIOUS_PHRASES.some(', 'const distress = SERIOUS_PHRASES.slice(0, 3).some(', PARSER],
  ['the wrong word repairs a typing mistake', 'src/parser/text.ts', 'if (c === 1) c = this.#typing(w, t);', '', PARSER],
  ['a second time is one more bad habit', READ, '(!isSlip(g) || w.slice(said.j, time.i).every((x) => LINK_WORDS.test(x)))', 'true', PARSER],
  ['making is the same as using', READ, 'if (onlyAbout(g, before, w, t, inTime)) g.about = true;', '', PARSER],
  ['a drunk uncle counts as me', READ, 'function wasDrunk(g: Group, w: readonly string[]): boolean {', 'function wasDrunk(g: Group, w: readonly string[]): boolean {\n  if (g && w) return true;', PARSER],
  ['others had beers, so did I', READ, '{ g.other = true; break; }', '{ break; }', PARSER],
  ['times one hour late', 'src/parser/place.ts', 'if (said.start !== null) start = said.start; if', 'if (said.start !== null) start = said.start + 60; if', READING],
  // --- step 4: the agents and Zeus ---
  ['a slip counts once, however often', G, '** times }', '** 1 }', GRADE],
  ['a missing day is a zero', G, "if (!d?.told) return { grade: null, why: 'no-log' };", '', ZEUS],
  ['one line eats the time of another line', G, 'Math.min(pool.get(name) ?? 0, w.minutes - got[i]!)', '(pool.get(name) ?? 0)', GRADE],
  ['the advice part forgotten', G, 'o * objectives + (1 - o) * followed', 'objectives', GRADE],
  ['a sick day is graded', G, "if (d.sick || world.period(day, 'sick')) return { grade: null, why: 'sick' };", '', GRADE],
  ['the same hour told twice counts twice', G, 'b.end - Math.max(b.start, until.get(name) ?? 0)', 'b.end - b.start', GRADE],
  ['the planner ignores the least length', 'src/agents/zeus/solve.ts', 'RULES.over * Math.max(0, minutes)', '0 * Math.max(0, minutes)', SOLVE],
  ['revenue counted as a cost', MONEY, "else if (e.type === 'cost') cost += e.cents; else revenue += e.cents;", 'else cost += e.cents;', BOOKS],
  ['doubles not seen', MONEY, "if (seen.has(same) && ", "if (false && ", BOOKS],
  ['a gap in my cash not seen', MONEY, 'if (gap > Math.max(20_000,', 'if (gap > Math.max(2e12,', BOOKS],
  ['a forecast from nothing', MONEY, 'weeks < 8 || list.length < 8', 'weeks < 1 || list.length < 1', BOOKS],
  ['dead business never told', 'src/agents/money/money.ts', 'if (quiet >= 45 && a.silent >= 1200)', 'if (quiet >= 4500 && a.silent >= 1200)', BOOKS],
  ['a tired muscle works again', HERC, 'export function options(world: World): Option[] {', 'export function options(world: World): Option[] {\n  if (world.days.length > 0) return [];', BODY],
  ['pain forgotten', HERC, 'const words = [...new Set([...world.last(7)', 'const words = [...new Set([...world.last(0).slice(0, 0)', BODY],
  ['the jump of training not seen', COND, 'if (body.jump > 1.6 &&', 'if (body.jump > 16 &&', BODY],
  ['wrong estimated max', BODYS, 'kg * (1 + reps / 30)', 'kg * (1 + reps / 20)', BODY],
  ['alcohol is good for the test', 'src/agents/hercules/index.ts', 'parts.alcohol = clamp(1 - ', 'parts.alcohol = clamp(', BODY],
  ['a dream waits for nothing', LIFES, 'const missing = d.prerequisites.filter((p) => known.has(p) && !done.has(p)).length', 'const missing = 0', DREAMS],
  ['the preparation of a dream forgotten', LIFES, '- d.prepDays : null', ': null', DREAMS],
  ['a link after one week', LIFES, 'export function links(world: World): Link[] {', 'export function links(world: World): Link[] {\n  if (world.days.length < 21) return [{ what: \'x\', change: 1, days: 1, label: LINK }];', DREAMS],
  ['silence counts as days without fun', LIFES, 'Math.round((7 * minutes) / last.length)', 'minutes', DREAMS],
  ['maximum minutes ignored', TYPES, 'if (p.what.rest || limit >= p.minutes.max) return [p];', 'return [p];', ZEUS],
  ['a forbidden muscle works', TYPES, "c.kind === 'forbidTag' && p.tags.includes(c.params.tag!)", 'false', ZEUS],
  ['rest ordered, work proposed', TYPES, 'if (rest && !p.what.rest) return [];', '', ZEUS],
  ['orders that contradict each other', COND, 'if (!against && !same) kept.push(c);', 'if (!same) kept.push(c);', ZEUS],
  ['appointments forgotten in the plan', PLAN, "for (const e of world.all('fixedEvent')) if (e.day === day)", "for (const e of world.all('fixedEvent')) if (e.day === 'never')", ZEUS],
  ['all done, says Zeus, when something was not', REPORT, " && !g.steps.some((s) => s.kind !== 'habit' && s.points < -0.4)", '', ZEUS],
  ['my usual price looks like a mistake', 'src/agents/money/books.ts', ' && days.get(priceOf(e))!.size <= 3', '', BOOKS],
  ['an order weighs less than a proposal', 'src/agents/zeus/solve.ts', 'least: 40,', 'least: 3,', SOLVE],
  ['short nights never seen in the evening', 'src/agents/zeus/habits.ts', 'let i = world.sleep(day) === null ? 1 : 0', 'let i = 0', ZEUS],
  ['pain said with a verb is not heard', READ, ' || feels(w.slice(a.j, x.i))', '', PARSER],
  ['late sport after a short night', COND, "(const a of ['job', 'money', 'hercules'] as const)", "(const a of ['job', 'money'] as const)", ZEUS],
  ['a full day right after the fever', HABITS, 'easing(world, day) || quiet(world, day) ? PACE.easy', 'quiet(world, day) ? PACE.easy', ZEUS],
  ['a month without news, then three hours of work', HABITS, 'easing(world, day) || quiet(world, day) ? PACE.easy', 'easing(world, day) ? PACE.easy', ZEUS],
  ['silence after the fever means healthy', HABITS, 'Math.min(3, ill.length) : 4)', 'Math.min(3, ill.length) : 0)', ZEUS],
  ['old healthy weeks hide a month of illness', 'src/agents/zeus/habits.ts', 'const all = lately(world, day), most', 'const all = world.last(90).slice(-28).map(usefulMinutes), most', ZEUS],
  ['ill days without news are forgotten', 'src/agents/zeus/habits.ts', 'i <= 28 && ill > 0', 'i <= 28 && ill > 9', ZEUS],
  ['the list never gets shorter', 'src/agents/zeus/habits.ts', 'clamp(Math.round(PACE.few + PACE.more * done), 3, 7)', '7', ZEUS],
  ['the month says all is well with low grades', REPORT, 'average < 10 || ', 'average < -1 || ', ZEUS],
  ['a second training the same day', PLAN, "if (before.some((b) => b.activity === 'sport'))", 'if (false)', ZEUS],
  ['ill, but the usual day', COND, "now?.sick || before?.sick || world.period(day, 'sick') ? 'sick'", "false ? 'sick'", ZEUS],
  ['bed later than my target', HABITS, 'export function bedtime(world: World, day: Day): { bed: number; why: \'target\' | \'early\' | \'debt\' | \'exam\' } {', 'export function bedtime(world: World, day: Day): { bed: number; why: \'target\' | \'early\' | \'debt\' | \'exam\' } {\n  if (day) return { bed: world.me.bed + 45, why: \'target\' };', ZEUS],
  ['a new plan every morning', PLAN, 'return given && given.basis === basisOf(world, day) ? null :', 'return', ZEUS],
  ['the same words every day', 'src/agents/zeus/voice.ts', "daysBetween('2020-01-01', day) + ", '', ZEUS],
  ['missing days hidden in the week', REPORT, 'missing = silent.filter((d) => d >= begun).length', 'missing = 0', ZEUS],
  ['five notifications', NOTE, 'export const MOST = 4', 'export const MOST = 9', ZEUS],
  ['a notification during a class', NOTE, '!in_(minute) && ', '', ZEUS],
  ['done, but still reminded', NOTE, 'return done < 0.8 * n.about!.minutes;', 'return true;', ZEUS],
  ['a value the log refuses', 'src/core/model/kinds.ts', 'weight: number(0, 1e6, 1), rest', 'weight: number(0, 40, 1), rest', ZEUS],
  ['heavy work two days in a row', HERC, '(body.lastHard >= 2 || body.readiness >= 55) && body.days6 < 5', 'true', BODY],
  ['the judge counts one hour on a topic as three sessions', 'simlab/judge.ts', 'm.learn(concepts.get(id)!, n * 20, 0.75, time);', 'for (let q = 0; q < n; q++) m.learn(concepts.get(id)!, 20, 0.75, time);', JUDGE],
  ['chapters of the exam not seen yet are forgotten', 'src/agents/job/study.ts', 'v.usualWeight(e.subject) * e.concepts', '0 * e.concepts', MEMORIES],
  ['real grades change nothing', VERSIONS, 'see(e.grade, guess, DOUBT.grade, 20);', 'void see;', MEMORIES],
  ['a bad card score changes nothing', VERSIONS, 'Math.exp(DOUBT.believe * Math.sign(gap)', 'Math.exp(0 * Math.sign(gap)', MEMORIES],
  ['a silent day is an empty day', VERSIONS, 'DOUBT.silent * luck.pick(days2)', '0 * luck.pick(days2)', MEMORIES],
  ['a fact told later the same day is not seen', VERSIONS, '${world.today}/${world.state.size}/', '${world.today}/', MEMORIES],
  ['trying something changes what I know', 'src/agents/job/study.ts', 't.known[k] = a; t.strength[k] = b; t.last[k] = c; return out;', 't.strength[k] = b; t.last[k] = c; return out;', MEMORIES],
  ['two evenings apart help no more than one', 'src/agents/job/memory.ts', '(Math.exp(MEMORY.space * (1 - left)) - 1)', '0.2', MEMORIES],
  ['a corrected hour is forgotten', OLY, 'if (e.start !== null || e.end !== null) u =', 'if (false) u =', ENGINE],
  ['a line I removed comes back', OLY, '(edits.get(a)?.removed ? [i] : [])', '(false ? [i] : [])', ENGINE],
  ['more than three questions a day', OLY, 'Math.max(0, QUESTIONS - done.length)', 'Math.max(0, 9 - done.length)', ENGINE],
  ['a second tap does not take it back', OLY, "if (share <= 0) { this.save([remove('block', `${day}/${name}`)], at);", 'if (share <= 0) { this.save([], at);', ENGINE],
  ['ticked and told: counted twice', OLY, "if (t.day === day && 'ta'.includes(t.key[day.length + 1]!)", 'if (false', ENGINE],
  ['points taken back', GAME, 'best.set(k, Math.max(best.get(k) ?? 0, x.points));', 'best.set(k, x.points);', ENGINE],
  ['an illness breaks the streak', GAME, "world.period(d, 'sick') !== undefined", 'false', ENGINE],
  ['"saved" before it is written', CORE, 'try { await this.#disk.append(events); } catch (e) { await this.reload(); throw e; }', 'void this.#disk.append(events).catch(() => {});', HEART],
  ['undo does nothing', CORE, 'if (b) app.undo(b, at);', 'void b;', HEART],
  ['a tap overtakes another one', CORE, 'return this.#next(() => this.#act(a, at));', 'return this.#act(a, at);', HEART],
  ['a backup is read, not added', CORE, 'app.adopt(missing); return', 'return', HEART],
  ['a subject without exam counts like an exam tomorrow', 'src/agents/job/job.ts', 'return JOB.far + (e ? (1 - JOB.far) * Math.exp(-Math.max(0, daysBetween(world.today, e.day) - 1) / JOB.near) : 0);', 'return e ? JOB.far + (1 - JOB.far) * Math.exp(-Math.max(0, daysBetween(world.today, e.day) - 1) / JOB.near) : 1;', ZEUS],
  ['a lesson name is cut at "and"', 'src/agents/job/import.ts', "while (j > i && !known.has(key(parts.slice(i, j + 1).join('')))) j -= 2;", 'j = i;', IMPORT],
  ['a subject I never touched vanishes', 'src/agents/world.ts', 'get subjects(): readonly Subject[] { return SUBJECTS; }', "get subjects(): readonly Subject[] { const known = new Set(this.all('subject').map((s) => s.subject)); return SUBJECTS.filter((s) => known.has(s)); }", SCREENS],
  ['one gym session, told and in a form, counts twice', OLY, 'if (i >= 0) known.add(i); }', 'void i; }', ENGINE],
  ['the first day, what I add changes nothing', OLY, 'if (first && changes.some((c) => SETUP.has(c.kind)))', 'if (false)', ENGINE],
  ['an exam added today has no forecast', OLY, "if (started && changes.some((c) => c.kind === 'exam'))", 'if (false)', ENGINE],
  ['a new plan at noon breaks an order of Zeus', REPLAN, 'limits.some((l) => l.of(b) && total(all.filter(l.of)) > l.most)', 'false', ENGINE],
  ['a ninth thing in the day', REPLAN, 'all.length > THINGS || ', '', ENGINE],
  ['one long night is worth a week', GAME, 'Math.min(FULL, minutes) + Math.max(0, Math.min(MOST, minutes) - FULL) / 3', 'minutes', ENGINE],
  ['revision for an exam that is over', 'src/agents/job/job.ts', 'const nextExam = (world: World, s: Subject) => world.comingExams(s)[0];', 'const nextExam = (world: World, s: Subject) => world.exams.find((e) => e.subject === s);', LIVES],
  // Found while playing three days by hand.
  ['Hercules reproaches a past nobody told', 'src/agents/world.ts', 'this.last(7).length >= 5', 'this.last(7).length >= 0', SCREENS],
  ['the first evening is a wall', 'src/agents/zeus/plan.ts', 'const FIRST = { things: 2, minutes: 60 }', 'const FIRST = { things: 9, minutes: 600 }', SCREENS],
  ['a day told the next morning is read as today', OLY, 'late: writtenAt >= NEXT_MORNING', 'late: false', ENGINE],
  ['the plan does not follow what was told this morning', OLY, 'else if (next === today) this.#follow(day, at);', ';', ENGINE],
  ['the order of the day is the smallest thing', 'src/agents/zeus/report.ts', 'mainOf(', '((_w: World, _d: string, l: any) => l.at(-1))(', ZEUS],
  ['six hours of business become six hours of study', 'src/agents/zeus/habits.ts', 'Math.min(most, small, ', 'Math.min(most, ', ZEUS],
  ['a low day is a day like another', 'src/agents/zeus/report.ts', 'm.value <= 2)', 'm.value <= 0)', ZEUS],
  ['two weeks of low mood, and Life speaks of dreams', 'src/agents/life/life.ts', 'mean(lately) <= 2.4', 'mean(lately) <= 0.4', DREAMS],
  ['Money praises what it does not put first', 'src/agents/money/money.ts', 'best = whatWorks(world)[0]', 'best = whatWorks(world).at(-1)', BOOKS],
  ['an empty week on Monday morning', 'src/app/views/reports.ts', '(lately ? addDays(lately, 7 - weekday(lately)) : sunday)', 'sunday', SCREENS],
  ['no extra hour in the week of an exam', 'src/agents/zeus/habits.ts', '(soon ? PACE.exam : 0)', '0', ZEUS],
  ['drunk yesterday, and accused today', READ, ' && !against(a.i), when', ', when', PARSER],
  ['a thin line is drawn over the next one', 'src/ui/kit/lanes.ts', 'lower = Math.max(0, (feet[k] ?? low) + 1 - top)', 'lower = 0', SCREENS],
  ['two short lines beside a long one take three columns', 'src/ui/kit/lanes.ts', 'ends[k] = Math.max(l.end, l.start + 5)', 'ends[k] = Math.max(l.end, l.start + 25)', SCREENS],
  ['a thin line answers in place of its neighbour', 'src/ui/kit/lanes.ts', 'up = Math.max(0, Math.floor(above))', 'up = need', SCREENS],
  ['one number in the verdict, another in the list', 'src/agents/hercules/hercules.ts', 'for (const d of world.last(7)) for (const [h, k]', 'for (const d of world.last(14)) for (const [h, k]', BODY],
  ['a wrong tap can never be repaired', OLY, 'if (found.answered !== undefined) this.#unanswer', 'if (false) this.#unanswer', ENGINE],
  ['numbers typed at 23:00 count the cards twice', 'src/ui/told.ts', "l.subject === x.subject", "l.subject !== x.subject", SCREENS],
  ['the same gym session two days in a row, because yesterday is not told', 'src/agents/hercules/hercules.ts', ' && !asked(x, world)', '', 'tests/unit/hercules.test.ts'],
  ['heavy legs after a full body nobody confirmed', 'src/agents/hercules/hercules.ts', '(o.muscles.thighs ?? 0) >= 0.6)', '(o.muscles.thighs ?? 0) >= 8)', 'tests/unit/hercules.test.ts'],
  ['a run in the morning and the gym in the evening', 'src/app/replan.ts', "k === 'sport' && later > 0 ? asked : ", '', ENGINE],
  ['five minutes of a rest stay in a changed plan', 'src/app/replan.ts', 'if (b.end - b.start >= SMALL) kept.push(b); continue;', 'kept.push(b); continue;', ENGINE],
  ['an early plan after a late night', PLAN, 'usualWake(world), rested(world, day)) + 30', 'usualWake(world)) + 30', ZEUS],
  ['the days before I started count as forgotten', REPORT, 'silent.filter((d) => d >= begun).length', 'silent.length', ZEUS],
  ['the screen of the first week blames the days before', 'src/app/views/reports.ts', '?.told && d >= (world.days.find((x) => x.told)?.day ?? world.today)).length, minutes', '?.told).length, minutes', 'tests/unit/views.test.ts'],
  ['drinks with friends are not an evening with friends', 'src/parser/understand.ts', "has('company', 'people') && g.times.length && !free && real(g)", "has('company', 'people') && !g.times.length && !free && real(g)", PARSER],
  ['a sale without a verb of earning is lost', 'src/parser/understand.ts', "tradeAt(reading, g.i, SOLD) !== null ? 'revenue' as const : ", '', PARSER],
  ['lessons that I sold become a class', 'src/parser/understand.ts', "item.activity === 'class' && tradeAt(reading, g.i, SOLD) !== null", 'false', PARSER],
  ['a friend invited the day after a fever', 'src/agents/life/life.ts', "if (ill && x.activity === 'social') continue;", '', DREAMS],
  ['a lesson I give brings nothing', 'src/parser/understand.ts', 'const type = lesson && ', 'const type = false && lesson && ', PARSER],
  ['a book I buy becomes an hour of reading', 'src/parser/understand.ts', ": type === 'cost' ? tradeAt(reading, g.i, BOUGHT) : null", ': null', PARSER],
  ['the internal code of a business on the screen', 'src/parser/understand.ts', 'context.businesses.find((b) => b.id === id)?.title', 'id', 'tests/unit/views.test.ts'],
  ['a rest says its name twice', 'src/app/views/day.ts', "rest = b.rest ? '' : after", 'rest = after', 'tests/unit/views.test.ts'],
  ['"Yes, a bad habit" about a line of my day counts for nothing', 'src/agents/zeus/timetable.ts', "(u.slips[q.habit] ?? 0) + 1 } }", "(u.slips[q.habit] ?? 0) } }", 'tests/unit/app.test.ts'],
  ['a doubtful line is drawn and never asked', 'src/agents/zeus/ask.ts', 'return open ? [...first.slice(0, 2), open] : first;', 'return first;', 'tests/unit/app.test.ts'],
  ['a changed answer erases the answer about another line', 'src/app/olympus.ts', 'if (line) { if', 'if (false) { if', 'tests/unit/app.test.ts'],
  ['a clear bad habit melts into a doubtful line', 'src/parser/understand.ts', 'same(x as never, wish) && !x.asks &&', 'same(x as never, wish) &&', 'tests/unit/app.test.ts'],
  ['a tired leg becomes a training', 'src/parser/understand.ts', "&& (FEELS.test(after) ||", '&& (false ||', PARSER],
  ['dinner with the team becomes a training', 'src/parser/understand.ts', "return theirs && !before.some((x) => TRAINED.test(x)) ? 'people' : null;", 'return null;', PARSER],
  ['coming home does not end the party', 'src/parser/understand.ts', 'night.times = [{ ...t, to: x.from }];', ';', PARSER],
  ['an exam on friday is an exam today', 'src/parser/read.ts', "g.day = 'tomorrow';\n  }", ';\n  }', PARSER],
  ['next friday is shown as tomorrow', 'src/parser/understand.ts', '{ ...wish, later: true }', 'wish', PARSER],
  ['slept 8h means in bed at 8', 'src/parser/read.ts', "w[x.i + 1] !== 'h' ||", 'true ||', PARSER],
  ['two lengths of one subject lose the second', 'src/parser/read.ts', 'return !!(a && b && c && d) &&', 'return false &&', PARSER],
  ['money lost at poker is earned', 'src/parser/understand.ts', "'chores' && last.title === 'shopping') ? 'cost' : null;", "'chores' && last.title === 'shopping') ? 'revenue' : null;", PARSER],
  ['three papers of an hour are one hour', 'src/parser/understand.ts', 'minutes: one.minutes * some', 'minutes: one.minutes', PARSER],
  ['the gym was closed, and the push-ups at home are lost', 'src/parser/read.ts', '(g.closed &&', '(false &&', PARSER],
  ['a nap at my desk becomes the end of the night', 'src/parser/understand.ts', 'if (dozed &&', 'if (false &&', PARSER],
  ['a later exam loses its subject on the screen', 'src/app/views/day.ts', "w.activity === 'exam' ||", 'false ||', 'tests/unit/views.test.ts'],
  ['nothing for school, and still asked about it', 'src/parser/understand.ts', "wish.activity = 'study';", ';', PARSER],
  ['out until 1:30, up at 8', PLAN, 'if (!up) return 0;', 'if (night?.bed == null) return 0;', ZEUS],
  ['a date written like a computer', COND, 'dayName(until)', 'until', ZEUS],
  ['Hercules sends me to train the muscle that hurts', 'src/agents/hercules/hercules.ts', "s === 'neglected' && !hurts.has(m)", "s === 'neglected'", 'tests/unit/hercules.test.ts'],
  ['the week shows the old end of a pain', 'src/agents/zeus/report.ts', '?.conditions ?? []).reverse().filter', '?.conditions ?? []).filter', ZEUS],
  ['forgotten muscles after three days', 'src/agents/hercules/hercules.ts', 'told < 14 ? [] : ', '', 'tests/unit/hercules.test.ts'],
  ['noon adds a second full day of work', 'src/app/replan.ts', '(work(b) && load() > room + OVER) || ', '', ENGINE],
  ['a task falls on me at 22:20', OLY, ' || world.minute > world.me.bed - DUSK', '', ENGINE],
  ['an exam about nothing', 'simlab/calendar.ts', 'if (final && mine.some((c) => c.taughtOn < final))', 'if (final)', LIFE],
  // Step 6: the tour
  ['the tour forgets where I stopped', SETUP, "s.state === 'new' && s.id !== 'plan'", "s.id !== 'plan'", TOUR],
  ['a skipped screen never comes back', SETUP, 'FIRST.filter((id) => open.has(id))', 'FIRST.filter(() => false)', TOUR],
  ['the same side quest every day', SETUP, '% list.length]!', '* 0]!', TOUR],
  ['"not now" is not heard', SETUP, 'if (quiet && world.today <= quiet) return null;', '', TOUR],
  ['a side quest on the evening of the tour', SETUP, 's.ended >= world.today', 's.ended > world.today', TOUR],
  ['an agent lacks something and nobody says it', SETUP, "s.who === who && s.state !== 'done'", "s.who === who && s.state === 'new'", TOUR],
  ['the tour ends without a plan for tomorrow', OLY, 'this.#tomorrow(at, false);', '', TOUR],
  ['the first plan is a thing of the past', OLY, "this.planFor(next, at).fields as never) as Change]), at);\n  }", "this.planFor(world.today, at).fields as never) as Change]), at);\n  }", FIRST],
  ['played again, the tour replaces my plan', OLY, 'world.plans.has(next) !== again', 'false', TOUR],
  ['what I add after the tour changes nothing', OLY, 'as never) as Change], at); this.#tomorrow(at, true); }', 'as never) as Change], at); }', TOUR],
  ['two classes at the same hour', WEEK, 'if (c.end <= from || c.start >= to) continue;', 'continue;', TOUR],
  ['1m8 is one metre eight', UNITS, 'm[2]!.length === 1 ? Number(m[2]) * 10 : Number(m[2])', 'Number(m[2])', TOUR],
  ['pounds are taken for kilos', UNITS, 'n * 0.45359237', 'n', TOUR],
  ['160 without a unit is believed', UNITS, "if (!unit && n >= 130) return { ask: 'In kilos? Write 140 kg, or 140 lb.' };", '', TOUR],
  ['easy secret words are accepted', SECRET, "kinds < 6 || [...rest].length < 10 ? 'easy' : 'ok'", "'ok'", TOUR],
  ['a capital letter locks me out of my days', SECRET, "' ').toLowerCase()", "' ')", TOUR],
  // The lock of the page online.
  ['an engine can change without closing the page', 'scripts/lab.ts', "todo.push(normalize(join(dirname(f), m[1]!)))", "f === start && todo.push(normalize(join(dirname(f), m[1]!)))", 'tests/unit/lab.test.ts'],
  ['a gain that is only luck opens the page', 'scripts/lab.ts', '?? -1) > 0', '?? -1) > -9', 'tests/unit/lab.test.ts'],
  // Step 7: two devices, calls, updates, self-check, disasters.
  ['the number is kept before the entries are saved', BETWEEN, "case 'take': {", "case 'take': {\n        k.meta = { ...k.meta, cursor: q.cursor }; await this.#marks.meta(k.meta);", SYNC],
  ['a pack is marked as sent before the server has it', EXCHANGE, 'await wire.push([{ id,', 'await shelf.sent(events.map((e) => e.id)); await wire.push([{ id,', SYNC],
  ['one bad pack hides the next ones', EXCHANGE, "/* one bad pack must not hide the next ones */ trip.damaged++; }", 'throw e; }', SYNC],
  ['a pack of a newer app is skipped for ever', EXCHANGE, 'if (e instanceof NewerFormatError) { trip.newer = true; return; }', '', SYNC],
  ['the same pack gets a new name each time', EXCHANGE, "events.map((e) => e.id).sort().join(' ')", 'String(Math.random())', SYNC],
  ['a pack can be put in the place of another', 'src/core/crypto.ts', "iv, additionalData: enc.encode(context) }, key, small)", "iv, additionalData: enc.encode('') }, key, small)", SYNC],
  ['a pack is too big for the server', EXCHANGE, 'size + n > ROOM || out.length >= MANY', 'false', SYNC],
  ['a day told on two devices is not read again', BETWEEN, "if (k.meta.touched.length) await this.#core.act({ do: 'mend', days: k.meta.touched }, at);", '', SYNC],
  ['another space is thought to have everything', BETWEEN, 'this.#known = { meta, sent: new Set() }; }', 'this.#known = { meta, sent: this.#known!.sent }; }', SYNC],
  ['what already rang is forgotten: more than four', CALLS, 'MOST - rang', 'MOST', SYNC],
  ['a call for something already done', CALLS, '.filter((n) => useful(world, n))', '', SYNC],
  ['old calls are used when my day changed meanwhile', CALLS, 'if (app.state.size !== size) return null;', '', SYNC],
  ['a lost permission is not said', CARES, ': f.wasOn ? {', ': false ? {', CARE],
  ['a week without exchange is only a note', CARES, 's.trouble && (since === null || since >= 3)', 'false && s.trouble', CARE],
  ['entries that disappeared are not seen', CARES, 'Math.max(0, f.most - h.size)', '0', CARE],
  ['the diagnostic repeats what I wrote', FAULTS, "text: e instanceof Error ? clean(e.message) : ''", "text: e instanceof Error ? e.message : ''", CARE],
  ['the evening alarm rings once', 'src/app/alarm.ts', "'RRULE:FREQ=DAILY', ", '', CARE],
  ['an impossible value is not repaired', OLY, "out.set(id, { kind: p.kind, key: p.key, fields: { ...old?.fields, [p.field]: v } } as Change)", 'void 0', CARE],
  ['a day is no longer told when the clock goes back', OLY, "return row(this.state, 'dayFacts', day)?.told ?? false;", "return Boolean(this.state.size) && (rows(this.state, 'dayFacts').find((f) => f.day === day && f.day <= [...rows(this.state, 'setting')].find((x) => x.key === 'day-started')!.value)?.told ?? false);", HARD],
  ['an answer that was lost makes the server hold it twice', SQL, "  select p_space, (i ->> 'id')::uuid, i ->> 'body' from jsonb_array_elements(p_items) i\n  on conflict do nothing;", "  select p_space, gen_random_uuid(), i ->> 'body' from jsonb_array_elements(p_items) i\n  on conflict do nothing;", RULES],
  ['the server opens to wrong words', SQL, "and s.auth_hash = sha256(convert_to(p_token, 'UTF8'))", '', HARD],
  ['the sender of the calls is open to everyone', SQL, 'to service_role;', 'to service_role, anon;', RULES],
  ['calls that became useless stay in the queue', SQL, 'delete from private.push_queue q where q.space_id = p_space and q.sent_at is null;', '', QUEUE],
  ['the first empty answer of a hotel counts as the server', 'src/core/backend.ts', "catch { throw new BackendError('offline', 'Something else answered in the place of the sync server.'); }", 'catch { return [] as T; }', HARD],
  ['two quick taps count twice', 'src/ui/tap.ts', 'const QUICK = 350', 'const QUICK = 35', TAP],
  ['a skipped evening leaves a day without a plan', OLY, "for (const next of [addDays(day, 1), addDays(day, 2)]) if", 'for (const next of [] as Day[]) if', ENGINE],
  ['a plan made in advance replaces a real one', 'src/agents/world.ts', "[...this.all('draft').filter((p) => p.day < this.today), ...this.all('plan')]", "[...this.all('plan'), ...this.all('draft').filter((p) => p.day <= addDays(this.today, 1))]", ENGINE],
];
const only = process.argv[2]; // part of a name, to run just that one
const root = resolve('.');
mkdirSync(join(root, '.cache'), { recursive: true });
const work = mkdtempSync(join(root, '.cache/planted-'));
const vitest = join(root, 'node_modules/vitest/vitest.mjs');
const chosen = BUGS.filter(([name, , , , test]) => !only || name.includes(only) || test.includes(only));
let missed = 0;
/** One picture of the code, taken at the start: work can go on while the bugs run. */
const clean = join(work, 'clean'); for (const d of ['src', 'simlab', 'scripts', 'tests', 'supabase', 'package.json', 'vite.config.ts', 'tsconfig.json']) cpSync(join(root, d), join(clean, d), { recursive: true });

const plain = (s: string): string => s.replace(/\x1b\[[0-9;]*m/g, '');
/** The tests must be green on the code without any bug. If not, "caught" would mean nothing. */
function healthy(): Promise<boolean> {
  const dir = join(work, 'healthy'); cpSync(clean, dir, { recursive: true }); symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
  return new Promise((done) => execFile(process.execPath, [vitest, 'run', ...new Set(chosen.map((b) => b[4]))], { cwd: dir, maxBuffer: 1e9 }, (error, stdout, stderr) => { if (error) console.log(`🔴 The tests are red without any planted bug: this run proves nothing.\n${plain(`${stdout}\n${stderr}`).split('\n').filter((l) => /FAIL|Error:/.test(l)).slice(0, 6).join('\n')}`); done(error === null); }));
}
function run(bug: Bug, n: number): Promise<void> {
  const [name, file, good, bad, test] = bug;
  const dir = join(work, String(n));
  cpSync(clean, dir, { recursive: true });
  symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
  const code = readFileSync(join(dir, file), 'utf8');
  if (process.env.CHECK && code.includes(good)) return Promise.resolve();
  if (!code.includes(good)) { missed++; console.log(`🟠 ${name}: the code changed, update this bug`); return Promise.resolve(); }
  writeFileSync(join(dir, file), code.replace(good, () => bad));
  return new Promise((done) => execFile(process.execPath, [vitest, 'run', test], { cwd: dir, maxBuffer: 1e9 }, (error, stdout, stderr) => {
    // Only a wrong answer counts. A copy that can't even start proves nothing, and a test that is only too slow proves nothing either.
    const out = plain(`${stdout}\n${stderr}`), failed = error !== null && /Tests .*failed/.test(out), slow = failed && !/^\s*(?!TestTimeoutError|Error: Test timed out|Error: Hook timed out)\w*Error\b/m.test(out), caught = failed && !slow;
    if (!caught) { missed++; console.log(`🔴 missed: ${name}${slow ? ' (only too slow)' : error && !failed ? ' (did not start)' : ''}`); }
    done();
  }));
}
try {
  if (!process.env.CHECK && chosen.length && !(await healthy())) { missed = chosen.length; chosen.length = 0; }
  const queue = chosen.map((b, i) => [b, i] as const);
  await Promise.all(Array.from({ length: Number(process.env.WORKERS) || Math.max(2, Math.floor(availableParallelism() / 2)) }, async () => { for (let x = queue.shift(); x; x = queue.shift()) await run(...x); }));
} finally { rmSync(work, { recursive: true, force: true }); }
const all = Math.max(chosen.length, missed); console.log(`${all - missed}/${all} planted bugs ${process.env.CHECK ? 'match the code' : 'caught'}`);
process.exitCode = missed / all > 0.1 ? 1 : 0;
