// The tests themselves: fast-check 5 answers with a promise. A property nobody waits for would fail outside its test.
import { spawnSync } from 'node:child_process';
import { globSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { joinLives, jobsFor, keepLives } from '../../simlab/compare.ts';

it('every property test waits for its result', () => {
  const lines = globSync('tests/{unit,sim}/*.test.ts').filter((f) => !f.endsWith('tests.test.ts')).flatMap((f) => readFileSync(f, 'utf8').split('\n').map((line, i) => ({ where: `${f}:${i + 1}`, line })));
  const used = lines.filter((x) => x.line.includes('fc.assert('));
  expect(used.length).toBeGreaterThan(8);
  expect(used.filter((x) => !/(=>|await|return) fc\.assert\(/.test(x.line)).map((x) => x.where)).toEqual([]);
});

// D146: the choice of the subject is judged alone. Its floor of 66% (with the margin of luck) did not move, and its number is always shown.
it('the right subject has its own check: always its number, red under the floor or when nothing was measured', () => {
  const folder = mkdtempSync(join(tmpdir(), 'olympus-')), check = (same: number, wide: number, count = 900) => { writeFileSync(join(folder, 'score-x.json'), JSON.stringify({ score: { right: { same, wide, count } } })); const r = spawnSync(process.execPath, ['scripts/right-subject.ts', 'x', folder], { encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: '' } }); return [r.status, r.stdout.trim()] as const; };
  const [good, orange, red, few] = [check(0.671, 0.02), check(0.638, 0.029), check(0.625, 0.034), check(0.7, 0.02, 12)];
  expect([good[0], orange[0], red[0], few[0]]).toEqual([0, 0, 1, 1]);
  expect(good[1]).toMatch(/^🟢.*67\.1%.*80%: not reached$/); expect(orange[1]).toMatch(/^🟠.*63\.8%.*66\.0%.*only with the margin/); expect(red[1]).toMatch(/^🔴.*62\.5%.*NOT reached/);
  expect(spawnSync(process.execPath, ['scripts/right-subject.ts', 'nowhere', folder], { encoding: 'utf8' }).status).toBe(1);
  expect(readFileSync('.github/workflows/right-subject.yml', 'utf8')).toMatch(/workflows: \[Night\][\s\S]*run: node scripts\/right-subject\.ts night/);
  // The night plays its lives with lives.yml, which keeps the scores under "<group>-scores": "night-scores" is what this check downloads.
  expect(readFileSync('.github/workflows/right-subject.yml', 'utf8')).toMatch(/name: night-scores/); expect(readFileSync('.github/workflows/nightly.yml', 'utf8')).toMatch(/uses: \.\/\.github\/workflows\/lives\.yml\n\s+with: \{ group: night,/);
  expect(readFileSync('.github/workflows/lives.yml', 'utf8')).toMatch(/name: '\$\{\{ inputs\.group \}\}-scores', path: '\.cache\/score-\$\{\{ inputs\.group \}\}\.json', include-hidden-files: true/);
});

// D199: a gate is played by several machines. Nothing may be lost or counted twice on the way.
describe('the parts of a big simulation', () => {
  const folder = mkdtempSync(join(tmpdir(), 'olympus-')), jobs = jobsFor(['a', 'b'], ['s-1', 's-2'], ['none', 'zeus'], 10, true), life = (j: (typeof jobs)[number]) => ({ person: j.person, seed: j.seed, who: j.who, fitness: [[NaN, 1]] }) as never;
  const file = (name: string, seed: string, skip = 0) => { const f = join(folder, name); keepLives(f, jobs.filter((j) => j.seed === seed).slice(skip).map(life)); return f; };
  it('come back whole, in the order of the jobs', () => { const all = joinLives([file('2', 's-2'), file('1', 's-1')], jobs); expect(all.map((x) => [x.person, x.seed, x.who])).toEqual(jobs.map((j) => [j.person, j.seed, j.who])); expect(all[0]!.fitness[0]![0]).toBeNaN(); });
  it('a missing part, a missing life or a part twice is refused', () => { const [one, two] = [file('1', 's-1'), file('2', 's-2')]; expect(() => joinLives([one], jobs)).toThrow(/expected/); expect(() => joinLives([one, file('3', 's-2', 1)], jobs)).toThrow(/expected/); expect(() => joinLives([one, one], jobs)).toThrow(/different/); expect(() => joinLives([one, two, two], jobs)).toThrow(/different/); });
});
it('a planted bug is judged by the small tests, even on the machine of a gate', () => {
  const r = spawnSync(process.execPath, ['scripts/planted.ts', 'nothing has this name'], { encoding: 'utf8', env: { ...process.env, OLYMPUS_GATE: '1' } }); expect(r.status).not.toBeNull();
  expect(readFileSync('scripts/planted.ts', 'utf8').match(/\{ cwd: dir, maxBuffer: 1e9(, env)? \}/g)).toEqual(['{ cwd: dir, maxBuffer: 1e9, env }', '{ cwd: dir, maxBuffer: 1e9, env }']);
  expect(readFileSync('.github/workflows/gate.yml', 'utf8').match(/part: \[1, 2, 3, 4\]/)).not.toBeNull(); expect(readFileSync('.github/workflows/gate.yml', 'utf8')).toMatch(/PART=\$\{\{ matrix\.part \}\}\/4/);
});
