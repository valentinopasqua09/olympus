// The tests themselves: fast-check 5 answers with a promise. A property nobody waits for would fail outside its test.
import { spawnSync } from 'node:child_process';
import { globSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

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
  expect(readFileSync('.github/workflows/nightly.yml', 'utf8')).toMatch(/name: night-scores, path: \.cache\/score-night\.json, include-hidden-files: true/);
});
