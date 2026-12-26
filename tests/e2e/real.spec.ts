// The "real app" lane (spec 14f): a virtual student lives whole days in the real interface, with fingers and a keyboard.
// First SimLab writes the days with the engine alone. Then the same person types and taps the same things here. Both must end with the same life.
// More days or another person: REAL_DAYS=30 REAL_WHO=founder npx playwright test real --project=mac
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { Critic } from '../../simlab/absurd.ts';
import { Olympus as Engine } from '../../simlab/olympus.ts';
import { PEOPLE } from '../../simlab/people.ts';
import { seeds } from '../../simlab/seeds.ts';
import { simulate, type Message } from '../../simlab/window.ts';
import { gradeDay } from '../../src/agents/zeus/grade.ts';
import { say } from '../../src/agents/zeus/voice.ts';
import { World } from '../../src/agents/world.ts';
import { activityName, spell, SPORT_LIST } from '../../src/ui/names.ts';
import { readBackup, writeBackup } from '../../src/core/log/backup.ts';
import { LogState } from '../../src/core/log/state.ts';
import type { Change } from '../../src/core/model/read.ts';
import { rows } from '../../src/core/model/read.ts';
import type { Question } from '../../src/parser/types.ts';
import { calm, message, ready, visit, watch } from './help.ts';

const TZ = 'Europe/Paris', DAYS = Number(process.env.REAL_DAYS ?? 5), START = '2026-09-07', BORN = '2007-04-02', NAMES = { maths: 'Maths', physics: 'Physics', chemistry: 'Chemistry', cs: 'CS' } as const, HABITS: Record<string, string> = { scrolling: 'Scrolling', 'video-games': 'Video games', masturbation: 'Masturbation' }, MOODS = ['Awful', 'Low', 'Okay', 'Good', 'Great'];
const time = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
interface Step { message: Message; /** What the engine understood and asked, just after the text. */ questions: Question[]; lines: { start: number; activity: string }[]; /** A morning: the app is only opened and read, and these lines are planned. */ morning?: string[] }
/** SimLab's person, with the engine alone. Every message is kept, to be played again with fingers. */
class Recorder extends Engine {
  readonly steps: Step[] = [];
  /** A form only offers the lessons already in the app, and the welcome asks for a birth date. */
  #typed(m: Message): Message {
    const lessons = new Set([...rows(this.state, 'concept').map((c) => c.key), ...m.changes.filter((c) => c.kind === 'concept').map((c) => c.key)]), only = (l: string[]) => l.filter((k) => lessons.has(k));
    return { ...m, changes: m.changes.map((c) => { const x = c.fields as Loose; return { ...c, fields: { ...x, ...(x.concepts ? { concepts: only(x.concepts) } : {}), ...(x.prerequisites ? { prerequisites: only(x.prerequisites) } : {}), ...(c.kind === 'profile' ? { birthDate: BORN } : {}) } } as Change; }) };
  }
  override receive(sent: Message): void { const m = this.#typed(sent); super.receive(m); this.steps.push({ message: m, questions: this.questions(m.day), lines: this.timetable(m.day) }); }
  override guide(now: number, tz: string, day: string): ReturnType<Engine['guide']> { const g = super.guide(now, tz, day); this.steps.push({ message: { now, tz, day, text: null, changes: [], fixes: [], answers: [] }, questions: [], lines: [], morning: this.world(now, tz, day).plans.get(day)!.blocks.map((b) => time(b.start)) }); return g; }
}
const main = (page: Page) => page.locator('main'), sheet = (page: Page) => page.locator('dialog.sheet[open]'), button = (from: Page | Locator, name: string | RegExp) => from.getByRole('button', { name, exact: typeof name === 'string' });
const shut = (page: Page) => expect(sheet(page)).toHaveCount(0);

/** The fields of any form, read as they come. */
type Loose = Record<string, any>;
const fieldsOf = (c: Change): Loose => c.fields as Loose;
/** Every form a student fills, with its real screen. */
class Hands {
  readonly titles = new Map<string, string>(); readonly subjects = new Map<string, string>(); taps = 0; readonly page: Page; readonly missing: string[] = [];
  constructor(page: Page) { this.page = page; }
  /** The next things saved get the names SimLab gave them. The last one stays, because a form may ask for its name several times. */
  async keys(...list: string[]): Promise<void> { await this.page.evaluate((l) => { (window as unknown as { keys: string[] }).keys = l; }, list); }
  async start(list: readonly Change[], today: string): Promise<void> {
    const { page } = this, f = fieldsOf, of = (kind: string) => list.filter((c) => c.kind === kind), me = f(of('profile')[0]!);
    /* The tour itself has its own robot (start.spec.ts). Here every form is typed on its own screen. */ await button(main(page), 'Look around first').click(); await expect(page.locator('.next')).toBeVisible(); await visit(page, '#/settings/me'); await page.getByLabel('Birth date').fill(BORN); await page.getByLabel(/Height/).fill(String(me.heightCm)); await page.getByLabel('I get up at').fill(time(me.wake)); await page.getByLabel('Lights out at').fill(time(me.bed)); await button(main(page), 'Save').click(); await message(page, 'Saved');
    await visit(page, '#/settings/subjects');
    for (const c of of('subject')) { const name = NAMES[f(c).subject as 'maths'], box = page.getByRole('group', { name: `${name} target`, exact: true }), shown = async () => Number((await box.getByRole('status').innerText()).split('/')[0]); for (let i = 0; i < 40; i++) { const v = await shown(), want = Number(f(c).target); if (v === want) break; await box.getByRole('button', { name: v < want ? /More/ : /Less/ }).click(); await expect(box.getByRole('status')).not.toHaveText(`${v}/20`); } }
    await visit(page, '#/settings/sports'); for (const c of of('mySport')) { const name = SPORT_LIST.find(([id]) => id === f(c).sport)![1], b = button(main(page), name); if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'true'); }
    await visit(page, '#/settings/week');
    for (const c of of('classBlock')) { const x = f(c); await button(main(page), 'Add a class').click(); await this.keys(c.key); const s = sheet(page); if (Number(x.weekday) !== 1) { await button(s, 'Mon').click(); await button(s, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][Number(x.weekday) - 1]!).click(); } await s.getByLabel('From').fill(time(x.start)); await s.getByLabel('To', { exact: true }).fill(time(x.end)); if (x.subject) await s.getByLabel('Subject').selectOption({ label: NAMES[x.subject as 'maths'] }); else await s.getByLabel('Name').fill(x.title); await button(s, 'Add').click(); await shut(page); }
    for (const c of of('period')) await this.period(f(c), c.key); await this.forms(list.filter((c) => !['profile', 'subject', 'mySport', 'classBlock', 'period'].includes(c.kind)), today);
  }
  async period(x: Loose, key: string): Promise<void> { const { page } = this; await this.keys(key); await visit(page, '#/settings/week'); await button(main(page), 'Add a holiday or a trip').click(); const s = sheet(page); if (x.type === 'trip') await s.getByText('I am away').click(); if (x.title) await s.getByLabel('Name').fill(x.title); await s.getByLabel('First day').fill(x.from); await s.getByLabel('Last day').fill(x.until); await button(s, 'Add').click(); await shut(page); }
  /** What school and work bring on a day: lessons, exams, homework, grades, a new business. */
  async forms(list: readonly Change[], today: string): Promise<void> {
    const { page } = this, lessons = new Map<string, Change[]>();
    for (const c of list) if (c.kind === 'concept') { const s = String(fieldsOf(c).subject); lessons.set(s, [...(lessons.get(s) ?? []), c]); this.titles.set(c.key, String(fieldsOf(c).title)); }
    // A lesson arrives the way it will for real: the answer of an AI, pasted.
    for (const [subject, l] of lessons) {
      await visit(page, `#/job/${subject}`); await button(main(page), /^Import/).first().click(); const s = sheet(page);
      await s.getByLabel('Paste the answer here').fill(`Here is the list:\n\`\`\`json\n${JSON.stringify(l.map(fieldsOf).map((x) => ({ title: x.title, importance: x.importance, difficulty: x.difficulty, hours: x.hours, prerequisites: (x.prerequisites as string[]).map((k) => this.titles.get(k)).filter(Boolean) })))}\n\`\`\``);
      await this.keys(...l.map((c) => c.key)); await button(s, `Save ${l.length} ${l.length === 1 ? 'concept' : 'concepts'}`).click(); await shut(page);
    }
    for (const c of list) {
      const x = fieldsOf(c); await this.keys(c.key);
      if (c.kind === 'exam' && 'day' in x) {
        this.titles.set(c.key, x.title); this.subjects.set(c.key, x.subject); await visit(page, '#/job'); await button(main(page), 'Add an exam').first().click(); const s = sheet(page); await button(s, NAMES[x.subject as 'maths']).click(); await s.getByLabel('Name').fill(x.title); await s.getByLabel('Day').fill(x.day); await s.getByLabel('Starts at').fill(/* an hour nobody told stays empty */ typeof x.start === 'number' ? time(x.start) : ''); await s.getByLabel('Coefficient').fill(String(x.coefficient));
        for (const k of x.concepts as string[]) { const name = this.titles.get(k), chip = name ? button(s, name) : null; if (chip && (await chip.count())) await chip.click(); }
        await button(s, 'Add').click(); await shut(page);
      } else if (c.kind === 'exam' && 'grade' in x) { const name = this.titles.get(c.key)!; await visit(page, `#/job/${this.subjects.get(c.key)}`); await main(page).getByRole('button', { name: new RegExp(name) }).first().click(); await sheet(page).getByLabel(/grade/i).fill(String(x.grade)); await button(sheet(page), 'Save').click(); await shut(page); await calm(page); }
      else if (c.kind === 'studyTask' && 'title' in x) { this.titles.set(c.key, x.title); await visit(page, '#/job'); await button(main(page), 'Add homework').click(); const s = sheet(page); await button(s, NAMES[x.subject as 'maths']).click(); await s.getByLabel('What').fill(x.title); await s.getByLabel('For').fill(x.due); await button(s, 'Add').click(); await shut(page); }
      else if (c.kind === 'business') { this.titles.set(c.key, x.title); await visit(page, '#/money'); await button(main(page), 'New business').click(); const s = sheet(page); await s.getByLabel('Name').fill(x.title); if (x.type === 'product') await s.getByText('I sell a thing').click(); await s.getByLabel('Budget').fill(String(Number(x.budget) / 100)); await button(s, 'Create').click(); await shut(page); }
      else if (c.kind === 'period') await this.period(x, c.key);
      else if (c.kind === 'dream') {
        await visit(page, '#/life'); await button(main(page), 'Add a dream').click(); const s = sheet(page), age = s.getByRole('group', { name: 'Age', exact: true }), shown = async () => Number(await age.getByRole('status').innerText()); await s.getByLabel('My dream').fill(x.title);
        for (let i = 0; i < 60; i++) { const v = await shown(); if (v === Number(x.deadlineAge)) break; await age.getByRole('button', { name: v < Number(x.deadlineAge) ? /More/ : /Less/ }).click(); await expect(age.getByRole('status')).not.toHaveText(String(v)); }
        await s.getByRole('radiogroup', { name: 'Importance' }).getByText(String(x.importance), { exact: true }).click(); if (x.step) await s.getByLabel('First small step').fill(x.step); await button(s, 'Add this dream').click(); await shut(page);
      } else if (c.kind === 'fixedEvent') { await visit(page, '#/settings/week'); await button(main(page), 'Add an appointment').click(); const s = sheet(page); await s.getByLabel('What').fill(x.title); await s.getByLabel('Day').fill(x.day); await s.getByLabel('From').fill(time(x.start)); await s.getByLabel('To', { exact: true }).fill(time(x.end)); await button(s, 'Add').click(); await shut(page); }
      else if (c.kind === 'planStep') { await visit(page, '#/money'); await main(page).getByLabel('Next step').first().fill(x.title); await button(main(page), 'Add this step').first().click(); await expect(main(page)).toContainText(x.title); }
      else if (c.kind === 'cash') { await visit(page, '#/money'); await main(page).locator('.card').filter({ has: page.getByRole('heading', { name: 'Cash' }) }).getByRole('button').first().click(); const s = sheet(page); await s.getByLabel(/Cash I have now/).fill(String(Number(x.cents) / 100)); await button(s, 'Save').click(); await shut(page); }
      else if (c.kind === 'habit') { await visit(page, '#/settings/habits'); await button(main(page), 'Add a habit').click(); const s = sheet(page); await s.getByLabel('Name').fill(x.title); await s.getByLabel('Words I use for it').fill((x.words as string[]).join(', ')); await button(s, 'Add').click(); await shut(page); }
      else if (c.kind !== 'concept') this.missing.push(`${today} ${c.kind}`);
    }
  }
  /** The quick taps under the text. */
  async quick(list: readonly Change[], day: string): Promise<void> {
    const { page } = this;
    for (const c of list) {
      const x = fieldsOf(c), on = String(x.day ?? day);
      if (c.kind === 'anki') continue; // after the text, with the other lines
      await visit(page, `#/tell/${on}`);
      if (c.kind === 'mood') { await page.getByRole('radio', { name: MOODS[Number(x.value) - 1]! }).first().click(); await expect(page.getByRole('radio', { name: MOODS[Number(x.value) - 1]! }).first()).toHaveAttribute('aria-checked', 'true'); }
      if (c.kind === 'dayFacts') {
        for (const [k, label] of [['wake', 'Got up'], ['bed', 'Going to bed']] as const) if (k in x) { if (!(await page.getByLabel(label).count())) await button(main(page), 'Change something').click(); await page.getByLabel(label).fill(time(x[k])); await page.getByLabel(label).blur(); await expect(page.getByLabel(label)).toHaveValue(time(x[k])); }
        for (const [h, n] of Object.entries((x.tapped ?? {}) as Record<string, number>)) for (let i = 0; i < n; i++) { await button(main(page), `${HABITS[h]}: ${i}. Add one`).click(); await expect(button(main(page), `${HABITS[h]}: ${i + 1}. Add one`)).toBeVisible(); }
      }
      if (c.kind === 'healthDay') {
        const more = page.getByRole('button', { name: 'More: Drinks' }), count = page.getByRole('group', { name: 'Drinks' }).getByRole('status'); for (let i = 0; i < Number(x.drinks); i++) { await more.click(); await expect(count).toHaveText(String(i + 1)); }
        await page.getByRole('radiogroup', { name: 'Food, 1 to 5' }).getByText(String(x.food), { exact: true }).click(); await page.getByRole('radiogroup', { name: 'Protein' }).getByText({ low: 'Low', ok: 'Enough', high: 'High' }[String(x.protein)]!, { exact: true }).click();
      }
    }
  }
  /** The numbers the flash-card app shows after a session. */
  async cards(x: Loose, key: string): Promise<void> { const { page } = this; await visit(page, `#/tell/${x.day}`); await this.keys(key); await button(main(page), 'Add a line').click(); const s = sheet(page); await button(s, 'Cards').click(); await button(s, NAMES[x.subject as 'maths']).click(); const from = await s.getByLabel('From').inputValue(), [h, m] = from.split(':').map(Number); await s.getByLabel('To', { exact: true }).fill(time(h! * 60 + m! + Number(x.minutes))); await s.getByLabel('Reviewed').fill(String(x.reviewed)); await s.getByLabel('New', { exact: true }).fill(String(x.fresh)); await s.getByLabel(/^Correct/).fill(String(Math.round(x.correct * 100))); await button(s, 'Add').click(); await shut(page); }
  /** One tap under a question. */
  async reply(q: Question, value: number | string | boolean, lines: Step['lines']): Promise<void> {
    const open = asked(this.page, q, lines), chip = (name: string) => button(open, name);
    const name = q.ask === 'minutes' ? spell(Number(value)) : q.ask === 'activity' ? activityName(value as never) : q.ask === 'subject' ? NAMES[value as 'maths'] : q.ask === 'slip' ? (value ? 'Yes' : 'Not me') : q.ask === 'done' ? (value === 1 ? 'Yes' : value ? 'Half' : 'No') : q.ask === 'habit' ? (value === 0 ? 'None' : value === q.options.at(-1) ? `${value} or more` : String(value)) : time(Number(value));
    await expect(open).toBeVisible().catch(() => undefined); // a slow machine shows it later
    if (!(await chip(name).count())) { if (q.ask === 'wake' || q.ask === 'bed') { await chip('Other').click(); await open.locator('input[type=time]').fill(name); return; } if (q.ask === 'minutes' && (await open.count())) { await chip('Other').click(); await open.locator('input').fill(String(value)); await chip('OK').click(); return; } this.missing.push(`${q.ask === 'done' ? q.title : q.ask} ${name} (asked: ${(await this.page.locator('.ask p').allInnerTexts()).join(' / ') || 'nothing'})`); return; }
    await chip(name).click();
  }
}
/** The question on the screen that says the same thing: the same hour, the same habit, the same quest. */
const asked = (page: Page, q: Question, lines: Step['lines']): Locator => {
  const at = 'block' in q && q.block !== null ? `at ${time(lines[q.block]!.start)}` : '', has = (...words: string[]) => words.reduce((l, w) => l.filter({ hasText: w }), page.locator('.ask')).first();
  return q.ask === 'minutes' ? has(at, 'how long?') : q.ask === 'activity' ? has('What was', at) : q.ask === 'subject' ? has('Which subject', at) : q.ask === 'slip' ? has(q.quote, 'a bad habit') : q.ask === 'wake' ? has('When did you get up?') : q.ask === 'bed' ? has('When do you go to bed?') : q.ask === 'done' ? has(`${q.title}: done?`) : has(`${('habit' in q && HABITS[q.habit]) || 'Alcohol'}: how many times?`);
};

/** The grade that stays: for less than a tenth of a second a day may still show what it was before the news of today. */
async function calmGrade(page: Page): Promise<number | null> { const g = page.locator('.reveal .g b'); let old: string | null = ''; for (let i = 0; i < 20; i++) { const now = (await g.count()) ? await g.innerText() : null; if (now === old) break; old = now; await page.waitForTimeout(250); } return old === null ? null : Number(old); }
/** How many there are, once the screen has finished changing. */
async function settled(l: Locator): Promise<number> { let old = -1; for (let i = 0; i < 20; i++) { const n = await l.count(); if (n === old) return n; old = n; await new Promise((ok) => setTimeout(ok, 150)); } return old; }
/** The same, on a machine so slow that the screen has not begun to change yet: waits for the number expected, then says what is really there. */
async function reaches(l: Locator, n: number): Promise<number> { await expect(l).toHaveCount(n).catch(() => undefined); return settled(l); }
test.use({ timezoneId: TZ, locale: 'en-GB', contextOptions: { reducedMotion: 'reduce' } });
for (const who of (process.env.REAL_WHO ?? 'athlete,founder').split(',')) test(`${who}: ${DAYS} days in the real app end like the same days in SimLab`, async ({ page }, info) => {
  // GitHub's iPhone engine needs about 32 seconds a day, a Mac 5. A real freeze still fails: no single action may take more than 8 seconds.
  test.setTimeout(60_000 + DAYS * (process.env.CI ? 55_000 : 25_000)); const begun = performance.now(); page.setDefaultTimeout(8000); const faults = watch(page), person = PEOPLE.find((p) => p.id === who)!, engine = new Recorder(); simulate(person, seeds('training', 3)[2]!, START, DAYS, engine);
  await page.addInitScript(() => { const old = crypto.randomUUID.bind(crypto), w = window as unknown as { keys: string[] }; w.keys = []; crypto.randomUUID = () => ((w.keys.length > 1 ? w.keys.shift() : w.keys[0]) ?? old()) as ReturnType<typeof old>; if (matchMedia('(pointer: coarse)').matches) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '17px'; }); });
  const hands = new Hands(page), at = async (now: number): Promise<void> => { if (now > clock) { clock = now; await page.clock.setSystemTime(now); } /* a real clock never goes back */ }, graded: string[] = [], grades = new Map<string, number | null>(); let clock = 0, first = true, wrong = 0, lines = 0; const odd: string[] = [];
  await page.clock.install({ time: engine.steps[0]!.message.now }); await page.goto(''); await ready(page);
  const mornings: string[] = []; let read = 0;
  for (const { message: m, questions, lines: heard, morning } of engine.steps) {
    await at(m.now); if (first) { first = false; await hands.start(m.changes, m.day); continue; }
    if (morning) { await page.reload(); await ready(page); await visit(page, '#/plan'); const planned = await reaches(page.locator('.tt .col:not(.real) .tb'), morning.length); read++; if (planned !== morning.length) mornings.push(`${m.day}: ${planned} planned, ${morning.length} in SimLab`); continue; }
    // The app is closed between two moments of a day, like on a phone.
    if (m.text !== null || m.changes.length) { await page.reload(); await ready(page); await calm(page); }
    if (m.text === null && m.changes.length) { await hands.forms(m.changes, m.day); continue; }
    if (m.text !== null) {
      await hands.quick(m.changes, m.day); await visit(page, `#/tell/${m.day}`); await page.getByLabel('My day').fill(m.text); await button(main(page), 'Send').click(); await expect(page.getByLabel('My day')).toHaveValue('', { timeout: 8000 });
      const shown = await reaches(page.locator('.tt .real .tb'), heard.length); lines += heard.length; if (shown !== heard.length) odd.push(`${m.day}: ${shown} lines, ${heard.length} in SimLab`); wrong += Math.abs(shown - heard.length); expect(await page.locator('.ask').count(), `${m.day}: at most 3 questions`).toBeLessThanOrEqual(3); for (const c of m.changes) if (c.kind === 'anki') await hands.cards(fieldsOf(c), c.key); continue;
    }
    for (const f of m.fixes) { const l = heard[f.line]!, line = page.locator('.tt .real .tb').filter({ hasText: time(l.start) }).first(); await line.click(); const s = sheet(page); if (!(await button(s, activityName(f.activity)).isVisible())) await s.getByText('Something else').click(); await button(s, activityName(f.activity)).click(); if (f.subject && f.activity !== 'sport') await button(s, NAMES[f.subject]).click(); if (f.sport) await s.getByLabel('Which sport').selectOption(f.sport); await button(s, 'Save').click(); await shut(page); }
    for (const a of m.answers) await hands.reply(questions[a.question]!, a.value, heard);
    await button(main(page), /Grade me$/).click(); await expect(page.locator('.reveal')).toBeVisible(); await calm(page, 700); graded.push(m.day);
  }
  // Read again at the end: telling my bedtime the next day may change the grade of the day before.
  const readAll = async (say: (day: string) => number | null): Promise<void> => { for (const day of graded) { await visit(page, `#/tell/${day}`); await expect(main(page).locator('header.top')).toContainText(`${Number(day.slice(8))} ${new Date(day).toLocaleString('en-GB', { month: 'long' })}`); await expect(page.locator('.reveal')).toBeVisible(); /* A slow machine shows the grade of before for a moment: it must become the one of the file, and stay. */ await expect.poll(() => calmGrade(page), { timeout: 10_000 }).toBe(say(day)).catch(() => undefined); grades.set(day, await calmGrade(page)); } };
  // The life in the app, as its own copy gives it.
  const last = engine.steps.at(-1)!.message; await visit(page, '#/settings/copy'); const [file] = await Promise.all([page.waitForEvent('download'), button(main(page), 'Save a copy').click()]), state = new LogState(), { events, damaged } = readBackup(readFileSync(await file.path(), 'utf8')); state.applyAll(events); expect(damaged).toBe(0);
  if (process.env.REAL_KEEP) { copyFileSync(await file.path(), `.cache/real-${who}-app.json`); writeFileSync(`.cache/real-${who}-sim.json`, writeBackup(engine.state.events(), last.now)); }
  const told = (s: LogState) => rows(s, 'block').filter((b) => b.day <= last.day && b.activity !== 'anki' /* logged with its numbers, so with another hour */).map((b) => `${b.day} ${b.anchor ? `${time(b.start)}-${time(b.end)}` : 'tapped'} ${b.activity} ${b.subject ?? b.sport ?? ''}`.trim()).sort(), mine = told(state), theirs = told(engine.state), lost = theirs.filter((x) => !mine.includes(x)), more = mine.filter((x) => !theirs.includes(x));
  const world = new World(state, last.now, TZ), other = new World(engine.state, last.now, TZ), close: string[] = []; let far = 0; await readAll((day) => gradeDay(world, day).grade?.shown ?? null);
  for (const [day, g] of grades) { const e = gradeDay(other, day).grade?.shown ?? null, x = gradeDay(world, day).grade?.shown ?? null; if (x !== g && g !== null) close.push(`${day}: screen ${g}, file ${x}`); if (e !== null && g !== null) far = Math.max(far, Math.abs(e - g)); if ((e === null) !== (g === null)) close.push(`${day}: screen ${g}, SimLab ${e}`); }
  // The same critic as in SimLab reads every plan the student saw.
  const critic = new Critic(person); for (const plan of rows(state, 'plan').filter((p) => p.day <= last.day)) { /* with what the app knew at that moment, not with what came later */ const then = new LogState(); then.applyAll(events.filter((e) => e.at <= plan.madeAt + 1000)); critic.morning(plan.day, then, plan, plan.advice.map((a) => ({ code: a.code, about: a.title, text: say(a.code, a.data, plan.day) })), []); }
  console.log(`${info.project.name} ${who}: ${DAYS} days, ${grades.size} evenings graded, ${mine.length} lines (${theirs.length} in SimLab, ${lost.length} lost, ${more.length} more), ${Math.round((performance.now() - begun) / 1000)} s, lines shown ${lines - wrong}/${lines}, mornings ${read - mornings.length}/${read}${mornings.length ? ` (${mornings.slice(0, 4).join(' ; ')})` : ''}, widest difference of grade ${far.toFixed(1)}, not typed: ${hands.missing.join('\n   ') || 'nothing'}${odd.length ? `\n  ${odd.join('\n  ')}` : ''}${lost.length || more.length ? `\n  lost: ${lost.slice(0, 6).join(' | ')}\n  more: ${more.slice(0, 6).join(' | ')}` : ''}`);
  expect(faults).toEqual([]); expect(close, 'the grade on the screen is the grade in the file').toEqual([]); expect(critic.faults, 'nothing absurd').toEqual([]); expect(wrong / Math.max(1, lines)).toBeLessThan(0.02); expect(lost.length + more.length).toBeLessThanOrEqual(0.03 * theirs.length); expect(mornings.length, 'the same plan every morning').toBeLessThanOrEqual(1); expect(far, 'the same grade').toBeLessThanOrEqual(1); expect(grades.size).toBeGreaterThanOrEqual(DAYS * person.logs * 0.5);
});
