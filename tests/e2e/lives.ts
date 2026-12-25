// Before the browser tests: writes the lives of two virtual students as backup files. Never a real person.
import { execFile } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';

export const LIVES = '.cache/e2e', WHO = { student: ['athlete', '60'], founder: ['founder', '120'], /** The second week with the app: little to draw. */ newcomer: ['founder', '9'], /** Three years, for the speed test. Slow to write, so only when asked: OLYMPUS_LONG=1. */ long: ['founder', '1095'] } as const;
export const file = (life: keyof typeof WHO): string => join(LIVES, `${life}.json`);
const newest = (dir: string): number => Math.max(0, ...readdirSync(dir, { withFileTypes: true }).map((f) => (f.isDirectory() ? newest(join(dir, f.name)) : statSync(join(dir, f.name)).mtimeMs)));
export default async function make(): Promise<void> {
  const code = Math.max(newest('src/core'), newest('src/agents'), newest('src/app'), newest('src/parser'), newest('simlab'));
  await Promise.all((Object.keys(WHO) as (keyof typeof WHO)[]).filter((l) => l !== 'long' || process.env.OLYMPUS_LONG).filter((l) => !existsSync(file(l)) || (l !== 'long' && statSync(file(l)).mtimeMs < code) /* an older long life measures the speed just as well */).map((l) => promisify(execFile)(process.execPath, ['scripts/demo-life.ts', ...WHO[l], file(l)])));
}
