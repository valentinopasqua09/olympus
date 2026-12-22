// Tests the tests: puts one bug at a time in a throwaway copy, and checks that the tests notice. Run: node scripts/planted.ts
import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';

type Bug = [name: string, file: string, good: string, bad: string, test: string];
const LIFE = 'tests/sim/life.test.ts', WALL = 'tests/sim/wall.test.ts', MODEL = 'tests/unit/model.test.ts', PARSER = 'tests/unit/parser.test.ts', READING = 'tests/sim/reading.test.ts';
const READ = 'src/parser/read.ts', UNDERSTAND = 'src/parser/understand.ts';
const BUGS: Bug[] = [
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
  ['the truth leaks with the text', 'simlab/window.ts', 'text: said.text, changes: [], fixes: [] };', 'text: said.text, changes: [], fixes: [], ...({ claims: said.claims }) };', WALL],
  ['late text arrives too early', 'simlab/window.ts', 'if (said.writtenAt > 28 * 60) late = message;\n      else ', '', WALL],
  ['locked seeds always open', 'simlab/seeds.ts', "group === 'locked' && !gate", 'false', WALL],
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
];
const only = process.argv[2]; // part of a name, to run just that one
const root = resolve('.');
mkdirSync(join(root, '.cache'), { recursive: true });
const work = mkdtempSync(join(root, '.cache/planted-'));
const vitest = join(root, 'node_modules/vitest/vitest.mjs');
const chosen = BUGS.filter(([name]) => !only || name.includes(only));
let missed = 0;

function run(bug: Bug, n: number): Promise<void> {
  const [name, file, good, bad, test] = bug;
  const dir = join(work, String(n));
  for (const d of ['src', 'simlab', 'tests', 'package.json', 'vite.config.ts', 'tsconfig.json']) cpSync(join(root, d), join(dir, d), { recursive: true });
  symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
  const code = readFileSync(join(dir, file), 'utf8');
  if (!code.includes(good)) { missed++; console.log(`🟠 ${name}: the code changed, update this bug`); return Promise.resolve(); }
  writeFileSync(join(dir, file), code.replace(good, () => bad));
  return new Promise((done) => execFile(process.execPath, [vitest, 'run', test], { cwd: dir, maxBuffer: 1e9 }, (error, stdout) => {
    // Only a failing test counts. A copy that can't even start proves nothing.
    const caught = error !== null && /Tests .*failed/.test(stdout);
    if (!caught) { missed++; console.log(`🔴 missed: ${name}${error ? ' (did not start)' : ''}`); }
    done();
  }));
}
try {
  const queue = chosen.map((b, i) => [b, i] as const);
  await Promise.all(Array.from({ length: Math.max(2, Math.floor(availableParallelism() / 2)) }, async () => { for (let x = queue.shift(); x; x = queue.shift()) await run(...x); }));
} finally { rmSync(work, { recursive: true, force: true }); }
console.log(`${chosen.length - missed}/${chosen.length} planted bugs caught`);
process.exitCode = missed / chosen.length > 0.1 ? 1 : 0;
