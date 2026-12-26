// Numbers, the way I would say them.
import { duration as spell } from '../agents/words.ts';

export const euro = (cents: number): string => { const s = (Math.abs(cents) / 100).toFixed(Math.abs(cents) % 100 && Math.abs(cents) < 100_000 ? 2 : 0).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); return `${cents < 0 ? '−' : ''}€${s}`; };
/** A number with its unit, the way I would say it. */
export function fact({ value, unit }: { value: number; unit: string }): string {
  const n = Math.round(value * 10) / 10; if (unit === '€') return euro(Math.round(value * 100)); if (unit === 'min') return spell(Math.round(value)); if (unit.startsWith('%') || unit.startsWith('/')) return `${n}${unit}`; return unit ? `${n} ${/* 1 point, 1 month */ Math.abs(n) === 1 ? unit.replace(/s$/, '') : unit}` : String(n);
}

/** "Maths exam tomorrow. Light sport only." after "Maths exam tomorrow. Money: 30 min at most.": the same reason is written once. */
export function once(lines: readonly string[]): string[] {
  const said = new Set<string>();
  return lines.map((line) => { const cut = line.indexOf('. ') + 1, reason = line.slice(0, cut); if (!cut || !said.has(reason)) { said.add(reason); return line; } return line.slice(cut + 1); });
}
