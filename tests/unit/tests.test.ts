// The tests themselves: fast-check 5 answers with a promise. A property nobody waits for would fail outside its test.
import { globSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('every property test waits for its result', () => {
  const lines = globSync('tests/{unit,sim}/*.test.ts').filter((f) => !f.endsWith('tests.test.ts')).flatMap((f) => readFileSync(f, 'utf8').split('\n').map((line, i) => ({ where: `${f}:${i + 1}`, line })));
  const used = lines.filter((x) => x.line.includes('fc.assert('));
  expect(used.length).toBeGreaterThan(8);
  expect(used.filter((x) => !/(=>|await|return) fc\.assert\(/.test(x.line)).map((x) => x.where)).toEqual([]);
});
