// The same known day, written in every shape people use for hours, separators and order (D279). Before the rule, one day in five was misread in some shape.
import { describe, expect, it } from 'vitest';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { understand } from '../../src/parser/understand.ts';

type L = [en: string, fr: string, what: string, start: number, end: number | null];
const DAYS: L[][] = [
  [['class', 'cours', 'class', 480, 720], ['lunch', 'déjeuner', 'meal', 750, null], ['maths', 'maths', 'maths', 840, 960], ['gym', 'muscu', 'gym', 1080, 1140], ['chem', 'chimie', 'chemistry', 1230, 1290]],
  [['physics', 'physique', 'physics', 570, 690], ['nap', 'sieste', 'nap', 810, 840], ['class', 'cours', 'class', 870, 1050], ['football', 'foot', 'football', 1110, 1200]],
  [['run', 'footing', 'running', 390, 435], ['class', 'cours', 'class', 495, 735], ['cs', 'info', 'cs', 825, 915], ['dinner', 'dîner', 'meal', 1185, null], ['anki', 'anki', 'anki', 1260, 1280]],
];
const p = (n: number) => String(n).padStart(2, '0'), ap = (m: number) => { const h = Math.floor(m / 60); return `${h % 12 || 12}${m % 60 ? ':' + p(m % 60) : ''}${h >= 12 ? 'pm' : 'am'}`; };
const CLOCK: Record<string, (m: number) => string> = { '9h30': (m) => `${Math.floor(m / 60)}h${m % 60 ? p(m % 60) : ''}`, '9:30': (m) => `${Math.floor(m / 60)}:${p(m % 60)}`, '09:30': (m) => `${p(Math.floor(m / 60))}:${p(m % 60)}`, '9.30': (m) => `${Math.floor(m / 60)}.${p(m % 60)}`, '9am': ap, '9 am': (m) => ap(m).replace(/(am|pm)/, ' $1'), '9H30': (m) => `${Math.floor(m / 60)}H${m % 60 ? p(m % 60) : ''}`, '9h30min': (m) => `${Math.floor(m / 60)}h${m % 60 ? p(m % 60) + 'min' : ''}`, '9h00': (m) => `${Math.floor(m / 60)}h${p(m % 60)}`, '9 h 30': (m) => `${Math.floor(m / 60)} h${m % 60 ? ' ' + p(m % 60) : ''}`, 'bare': (m) => { const h = Math.floor(m / 60); return m % 60 ? `${h}:${p(m % 60)}` : `${h}`; } };
const RANGE: Record<string, (a: string, b: string, fr: boolean) => string> = { '-': (a, b) => `${a}-${b}`, ' - ': (a, b) => `${a} - ${b}`, '–': (a, b) => `${a}–${b}`, '→': (a, b) => `${a}→${b}`, '->': (a, b) => `${a}->${b}`, 'to': (a, b, fr) => (fr ? `${a} à ${b}` : `${a} to ${b}`), 'from': (a, b, fr) => (fr ? `de ${a} à ${b}` : `from ${a} to ${b}`), 'between': (a, b, fr) => (fr ? `entre ${a} et ${b}` : `between ${a} and ${b}`) };
const JOIN: Record<string, (l: string[]) => string> = { ', ': (l) => l.join(', '), '. ': (l) => l.join('. ') + '.', '\\n': (l) => l.join('\n'), ' / ': (l) => l.join(' / '), '; ': (l) => l.join(' ; '), '- ': (l) => l.map((x) => '- ' + x).join('\n'), '• ': (l) => l.map((x) => '• ' + x).join('\n'), '1. ': (l) => l.map((x, i) => `${i + 1}. ${x}`).join('\n'), '1) ': (l) => l.map((x, i) => `${i + 1}) ${x}`).join('\n'), ' + ': (l) => l.join(' + '), ' | ': (l) => l.join(' | '), ' > ': (l) => l.join(' > '), ' → ': (l) => l.join(' → '), 'then': (l) => l.join(' then '), 'puis': (l) => l.join(' puis '), ' ': (l) => l.join(' '), ' && ': (l) => l.join(' & ') };
const ORDER: Record<string, (w: string, n: string) => string> = { 'time name': (w, n) => `${w} ${n}`, 'time: name': (w, n) => `${w}: ${n}`, 'time : name': (w, n) => `${w} : ${n}`, 'time = name': (w, n) => `${w} = ${n}`, 'name time': (w, n) => `${n} ${w}`, 'name: time': (w, n) => `${n}: ${w}`, 'name (time)': (w, n) => `${n} (${w})`, 'time - name': (w, n) => `${w} - ${n}` };

/** Every pair of choices is tried at least once, and one full combination in seven. All 63,492 were run once by hand: 0 wrong. */
describe('one day, every shape', () => {
  it.each(Object.keys(CLOCK))('hours like %s', (ck) => {
    const wrong: string[] = []; let turn = 0;
    for (const day of DAYS) for (const fr of [false, true]) for (const [rk, r] of Object.entries(RANGE)) for (const [jk, j] of Object.entries(JOIN)) for (const [ok, o] of Object.entries(ORDER)) {
      if ((ok === 'time - name' && rk !== '-') || (jk === ' → ' && rk === '→') || turn++ % 7) continue;
      const c = CLOCK[ck]!, text = j(day.map(([en, f, , a, b]) => o(b === null ? c(a) : r(c(a), c(b), fr), fr ? f : en)));
      const got = understand([{ text, writtenAt: 1400 }], EMPTY_CONTEXT).blocks.map((b) => `${b.subject ?? b.sport ?? b.activity} ${b.start}-${b.activity === 'meal' ? '' : b.end}`).sort().join('|');
      if (got !== day.map(([, , x, a, b]) => `${x} ${a}-${x === 'meal' ? '' : b}`).sort().join('|')) wrong.push(text);
    }
    expect(wrong).toEqual([]);
  });
});
