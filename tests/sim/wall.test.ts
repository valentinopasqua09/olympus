// Rule 14e: nobody but SimLab may see the hidden truth, and generator and parser share no words.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PARAMS } from '../../simlab/params.ts';
import { PEOPLE } from '../../simlab/people.ts';
import { seeds } from '../../simlab/seeds.ts';
import { pass, simulate, type AppUnderTest, type Message } from '../../simlab/window.ts';

const files = (dir: string): string[] => readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => join(dir, f));
const importsOf = (code: string) => [...code.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]!);
const leaks = (code: string) => importsOf(code).filter((i) => i.includes('simlab'));

describe('the wall around the truth', () => {
  it('no app file imports SimLab (and the check really sees such an import)', () => {
    expect(leaks(`import { Life } from '../../simlab/life.ts'`)).toHaveLength(1);
    expect(leaks(`const x = await import("../simlab/window.ts")`)).toHaveLength(1);
    const app = files('src');
    expect(app.length).toBeGreaterThan(10);
    for (const f of app) expect(leaks(readFileSync(f, 'utf8')), f).toEqual([]);
  });
  it('the way people talk takes nothing from the app except types', () => {
    for (const f of files('simlab/speech')) for (const line of readFileSync(f, 'utf8').split('\n')) if (/from '.*\/src\//.test(line)) expect(line, f).toMatch(/^import type /);
  });
  it('a spy playing the app finds only what was said or typed', () => {
    const seen: Message[] = [];
    const spy: AppUnderTest = { receive: (m) => void seen.push(m), guide: () => ({ items: [{ activity: 'study', subject: 'maths', minutes: 40, priority: 3 }] }) };
    const run = simulate(PEOPLE[9]!, 'training-spy', '2026-09-07', 120, spy);
    expect(seen.length).toBeGreaterThan(80);
    const keys = new Set<string>();
    const walk = (x: unknown) => { if (typeof x === 'object' && x !== null) for (const [k, v] of Object.entries(x)) { if (!Array.isArray(x)) keys.add(k); walk(v); } };
    seen.forEach(walk);
    for (const secret of ['mastery', 'understanding', 'hoursNeeded', 'sleepDebt', 'trust', 'motivation', 'stress', 'claims', 'lie', 'real', 'traps', 'quality', 'strength', 'cardio', 'hormone', 'blocks', 'sleepHours', 'truth', 'diligence', 'obedience', 'optimism']) expect(keys, secret).not.toContain(secret);
    for (const m of seen) expect(Object.keys(m).sort()).toEqual(['answers', 'changes', 'day', 'fixes', 'now', 'text', 'tz']);
    expect(run.days.some((d) => d.said?.claims.some((c) => c.lie))).toBe(true);
  });
  it('what crosses is a frozen copy: the app cannot reach back into the life', () => {
    const inside = { list: [{ n: 1 }] };
    const outside = pass(inside);
    expect(() => { outside.list[0]!.n = 2; }).toThrow();
    expect(() => pass({ f: () => 1 })).toThrow();
    expect(inside.list[0]!.n).toBe(1);
  });
  it('the future never crosses: messages are in order and never about unknown exams', () => {
    let last = 0; const log: Message[] = [];
    simulate(PEOPLE[0]!, 'training-order', '2026-09-07', 60, { receive: (m) => void log.push(m), guide: () => ({ items: [] }) });
    for (const m of log) { expect(m.now).toBeGreaterThanOrEqual(last); last = m.now; for (const c of m.changes) if ('grade' in c.fields) expect(m.day > '2026-09-07').toBe(true); }
  });
  it('locked seeds stay closed outside a gate', () => {
    expect(() => seeds('locked', 2, false)).toThrow(/only at a gate/);
    expect(() => seeds('locked-b', 2, false)).toThrow(/only at a gate/);
    expect(seeds('locked', 2, true)).toHaveLength(2);
    expect(new Set([...seeds('training', 9), ...seeds('validation', 9), ...seeds('locked', 9, true), ...seeds('locked-b', 9, true)]).size).toBe(36);
  });
  it('every number of the virtual human has a source or says "assumption"', () => {
    for (const [name, p] of Object.entries(PARAMS)) expect(p.why, name).toMatch(/^assumption$|https:\/\/|doi /);
  });
  it('the critic judges from outside: it takes nothing from the agents', () => {
    for (const f of ['simlab/absurd.ts', 'simlab/judge.ts']) for (const line of readFileSync(f, 'utf8').split('\n')) if (/from '/.test(line)) expect(line, f).not.toMatch(/src\/agents|olympus|watched/);
  });
  it('engines have no hidden clock and no hidden luck', () => {
    for (const f of [...files('simlab'), ...files('src/core/model'), ...files('src/core/log'), ...files('src/agents'), ...files('src/parser')]) if (!f.endsWith('store.ts')) expect(readFileSync(f, 'utf8'), f).not.toMatch(/Math\.random|Date\.now|new Date\(\)/);
  });
});
