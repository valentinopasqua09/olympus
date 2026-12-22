// Compares what Zeus understood with what the person meant, and with what really happened.
import type { Understood } from '../src/parser/types.ts';
import type { Claim, Said } from './speech/speak.ts';

export interface ReadingScore {
  texts: number; found: number; missed: number; invented: number;
  /** |start understood - real start|, in minutes, for every activity found, guessed or said. */
  startErrors: number[]; /** Same, for the length I said. */ lengthErrors: number[];
  slipsSaid: number; slipsFound: number; falseSlips: number; slipQuestions: number; trapTexts: number; falseSlipsOnTraps: number;
  facts: Record<'wake' | 'bed' | 'drinks' | 'grade' | 'money' | 'mood' | 'sick' | 'pain', { said: number; right: number; invented: number }>;
  questions: number; unknown: number; mistakes: string[];
}
const SLIPS = new Set(['scrolling', 'video-games', 'masturbation']);
const fact = () => ({ said: 0, right: 0, invented: 0 });
export const emptyScore = (): ReadingScore => ({
  texts: 0, found: 0, missed: 0, invented: 0, startErrors: [], lengthErrors: [], slipsSaid: 0, slipsFound: 0, falseSlips: 0, slipQuestions: 0, trapTexts: 0, falseSlipsOnTraps: 0,
  facts: { wake: fact(), bed: fact(), drinks: fact(), grade: fact(), money: fact(), mood: fact(), sick: fact(), pain: fact() }, questions: 0, unknown: 0, mistakes: [],
});
const FACTS = new Set(['wake', 'bed', 'drinks', 'grade', 'money', 'mood', 'sick', 'pain']);
const label = (c: { what?: string; activity?: string; subject?: string | null; sport?: string | null }) => [c.what ?? c.activity, c.subject, c.sport].filter(Boolean).join(':');

export function scoreText(s: ReadingScore, said: Said, got: Understood): void {
  s.texts++; s.questions += got.questions.length; s.unknown += got.unknown.length;
  const mistakes: string[] = [];
  const claims = said.claims.filter((c) => c.about === 'today' && !FACTS.has(c.what));
  const free = got.blocks.map((b, i) => ({ b, i }));
  // Best pairs first: same activity, and the closest in time when it was told twice.
  const same = (c: Claim, b: Understood['blocks'][number]) => c.what === b.activity && (!c.subject || c.subject === b.subject) && (!c.sport || c.sport === b.sport || b.sport === null);
  const pairs = claims.flatMap((c, k) => free.filter(({ b }) => same(c, b)).map(({ b, i }) => ({ c, k, b, i, gap: Math.abs(b.start - c.real![0]) }))).sort((a, b) => a.gap - b.gap);
  const doneClaims = new Set<number>(), doneBlocks = new Set<number>();
  for (const p of pairs) {
    if (doneClaims.has(p.k) || doneBlocks.has(p.i)) continue;
    doneClaims.add(p.k); doneBlocks.add(p.i); s.found++; s.startErrors.push(p.gap);
    if (p.gap > 60 && p.c.start !== undefined) mistakes.push(`time ${label(p.c)} said ${p.c.start} got ${p.b.start}`);
    if (p.c.minutes !== undefined) s.lengthErrors.push(Math.abs(p.b.end - p.b.start - p.c.minutes));
  }
  claims.forEach((c, k) => { if (!doneClaims.has(k)) { s.missed++; mistakes.push(`missed ${label(c)}`); } });
  got.blocks.forEach((b, i) => { if (!doneBlocks.has(i)) { s.invented++; mistakes.push(`invented ${label(b)} "${b.words}"`); } });

  let falseHere = 0;
  for (const habit of [...SLIPS, 'alcohol']) {
    const meant = habit === 'alcohol' ? Number(said.claims.some((c) => c.what === 'drinks')) : claims.filter((c) => c.what === habit).length;
    const n = habit === 'alcohol' ? Number((got.slips[habit] ?? 0) > 0) : got.slips[habit] ?? 0;
    s.slipsSaid += meant; s.slipsFound += Math.min(meant, n);
    if (n > meant) { falseHere += n - meant; mistakes.push(`FALSE SLIP ${habit} ${n}>${meant}`); }
  }
  s.falseSlips += falseHere; s.slipQuestions += got.questions.filter((q) => q.ask === 'slip').length;
  if (said.traps.length) { s.trapTexts++; s.falseSlipsOnTraps += falseHere; }

  const check = (name: keyof ReadingScore['facts'], meant: unknown[], heard: unknown[]) => {
    const f = s.facts[name], left = [...heard];
    f.said += meant.length;
    for (const m of meant) { const i = left.indexOf(m); if (i >= 0) { f.right++; left.splice(i, 1); } else mistakes.push(`${name} said ${m} got ${heard.join('/') || 'nothing'}`); }
    if (left.length > 0 && meant.length === 0) mistakes.push(`${name} invented ${left.join('/')}`);
    f.invented += Math.max(0, heard.length - meant.length);
  };
  const of = (w: string) => said.claims.filter((c) => c.what === w && c.about === 'today');
  const one = (x: unknown) => (x === null ? [] : [x]);
  check('wake', of('wake').map((c) => c.start), one(got.wake)); check('bed', of('bed').map((c) => c.start), one(got.bed)); check('mood', of('mood').map((c) => c.value), one(got.mood));
  check('drinks', of('drinks').length ? [of('drinks').reduce((n, c) => n + c.value!, 0)] : [], one(got.drinks || null));
  check('grade', of('grade').map((c) => `${c.subject} ${c.value}`), got.grades.map((g) => `${g.subject} ${g.value}`));
  check('money', of('money').map((c) => c.value), got.money.map((m) => (m.type === 'revenue' ? m.cents : -m.cents)));
  check('sick', of('sick').map(() => true), got.sick ? [true] : []);
  check('pain', of('pain').map((c) => c.title), [...got.pains]);
  if (mistakes.length) s.mistakes.push(`${said.day} | ${mistakes.join(' ; ')}\n    ${said.text}`);
}
export const median = (l: readonly number[]): number => (l.length ? [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]! : NaN);
export function summary(s: ReadingScore) {
  const precision = s.found / Math.max(1, s.found + s.invented), recall = s.found / Math.max(1, s.found + s.missed);
  return {
    texts: s.texts, precision, recall, f1: (2 * precision * recall) / Math.max(1e-9, precision + recall), startError: median(s.startErrors), lengthError: median(s.lengthErrors),
    slipRecall: s.slipsFound / Math.max(1, s.slipsSaid), falseSlips: s.falseSlips, falseSlipsOnTraps: s.falseSlipsOnTraps, trapTexts: s.trapTexts, questionsPerText: s.questions / s.texts,
    facts: Object.fromEntries(Object.entries(s.facts).map(([k, f]) => [k, `${Math.round((100 * f.right) / Math.max(1, f.said))}%${f.invented ? ` +${f.invented} invented` : ''}`])),
  };
}
