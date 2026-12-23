// Reads the list of concepts another AI made from my PDF, even when it did not follow the format. Nothing is saved before I agree.
import type { Subject } from '../../core/model/kinds.ts';

export interface Draft { title: string; importance: number; difficulty: number; hours: number | null; prerequisites: string[]; /** What was missing and guessed. */ guessed: ('importance' | 'difficulty' | 'hours')[]; /** Same as a concept I already have, or as an earlier line. */ duplicate: string | null }
export interface Preview { drafts: Draft[]; /** Lines that look like something but could not be read. */ ignored: string[] }
export const NAMES: Record<Subject, string> = { maths: 'Maths', physics: 'Physics', chemistry: 'Chemistry', cs: 'Computer science' };

/** What I paste into any AI together with my PDF. */
export function promptFor(subject: Subject): string {
  return `You are reading my ${NAMES[subject]} course (the PDF I attached).
List every concept I must know for the exam. Only what is in the PDF. Between 5 and 60 concepts.
Answer with one line per concept and nothing else, no title, no explanation, exactly like this:
concept | importance (1 to 5) | difficulty (1 to 5) | hours to learn it | concepts needed before
- concept: a short name, 6 words at most
- importance: 5 = surely in the exam, 1 = a detail
- difficulty: 5 = very hard for a student, 1 = easy
- estimated hours: a number, time to learn it well from zero, for example 1.5
- prerequisites: names of other concepts of this list, separated by commas, or none
Example:
Derivatives | 5 | 3 | 2.5 | Limits, Functions`;
}

type Column = 'title' | 'importance' | 'difficulty' | 'hours' | 'prerequisites' | 'skip';
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const clean = (s: string) => s.replace(/\*\*|__|`|<br\s*\/?>/g, ' ').replace(/^\s*(?:[-*•▪◦‣–—>]|\d{1,3}\s*[.):]|#+|\[[ x]\])\s+/i, '').replace(/^\s*(?:[-*•▪◦‣])\s*/, '').replace(/\s+/g, ' ').trim();
/** What a heading or a label means. */
function columnOf(label: string): Column | null {
  const l = plain(clean(label)).replace(/[^a-z ]+/g, ' ').trim();
  if (!l || l.length > 60) return null;
  if (/prereq|pre req|requis|depend|needs|before|avant/.test(l)) return 'prerequisites';
  if (/hour|heure|time|temps|duree|duration|estimat|^h$|min/.test(l)) return 'hours';
  if (/diffic|hard|level|niveau|complex/.test(l)) return 'difficulty';
  if (/import|priorit|weight|poids|relev/.test(l)) return 'importance';
  if (/concept|topic|notion|name|nom|title|titre|chapter|chapitre|sujet|theme|chapitre/.test(l)) return 'title';
  if (/^(n|no|num|numero|id|index|rank)$/.test(l)) return 'skip';
  return null;
}
const WORDS: [RegExp, number][] = [[/very (high|hard|difficult|important)|essential|critical|crucial|tres (haut|dur|difficile|important|eleve)|essentiel/, 5], [/very (low|easy)|tres (faible|facile|bas)|trivial/, 1], [/high|hard|difficult|haut|dur|difficile|eleve|important/, 4], [/medium|moderate|average|moyen/, 3], [/low|easy|minor|faible|facile|bas|secondaire/, 2]];
/** "4", "4/5", "8/10", "★★★★☆", "high", "Importance: 4". */
function level(text: string): number | null {
  const stars = [...text].filter((c) => c === '★' || c === '⭐' || c === '●' || c === '🔴').length;
  if (stars) return Math.min(5, stars);
  const m = /(\d+(?:[.,]\d+)?)\s*(?:\/|sur|out of|of)?\s*(\d+)?/.exec(text.replace(/1\s*[-–]\s*5/g, ''));
  if (m) { const n = Number(m[1]!.replace(',', '.')), top = m[2] ? Number(m[2]) : 5; if (top > 0 && n <= top) return Math.min(5, Math.max(1, Math.round((n / top) * 5))); if (n <= 10) return Math.min(5, Math.max(1, Math.round(n / 2))); if (n <= 100) return Math.min(5, Math.max(1, Math.round(n / 20))); return null; }
  const p = plain(text); return WORDS.find(([r]) => r.test(p))?.[1] ?? null;
}
/** "2.5", "2h30", "90 min", "1,5 heures", "2-3 hours", "~2h", "½". */
function hoursIn(text: string): number | null {
  const t = plain(text).replace(/½/g, '.5').replace(/(\d),(\d)/g, '$1.$2');
  const hm = /(\d+)\s*h(?:ours?|eures?)?\s*(?:and|et)?\s*(\d{1,2})(?:\s*m|\b)/.exec(t);
  if (hm) return Number(hm[1]) + Number(hm[2]) / 60;
  const range = /(\d*\.?\d+)\s*(?:-|–|to|a)\s*(\d*\.?\d+)/.exec(t), one = /(\d*\.?\d+)/.exec(t);
  const n = range ? (Number(range[1]) + Number(range[2])) / 2 : one ? Number(one[1]) : NaN;
  if (!Number.isFinite(n) || n <= 0) return null;
  const h = /min/.test(t) && !/\d\s*h/.test(t) ? n / 60 : n;
  return h > 0 && h <= 200 ? h : null;
}
const NONE = /^(none|no|nil|n\/?a|aucune?s?|rien|nothing|non|null|0|x|[-–—/.]*)\.?$/;
const key = (title: string): string => plain(title).replace(/[^a-z0-9]+/g, ' ').trim();
/** The names in a list. A name I know is never cut: "Acids and bases, Limits" are two lessons, not three. The longest known name wins. */
function namesIn(text: string, known: ReadonlyMap<string, string>): string[] {
  const parts = text.replace(/^[[(]|[\])]$/g, '').split(/(\s*(?:[,;+&→]|\band\b|\bet\b)\s*)/i), out: string[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    let j = parts.length - 1; while (j > i && !known.has(key(parts.slice(i, j + 1).join('')))) j -= 2;
    const said = clean(parts.slice(i, j + 1).join('')).replace(/^["']|["'.]$/g, '').trim(), name = known.get(key(said)) ?? said; i = j;
    if (name && !NONE.test(plain(name))) out.push(name);
  }
  return [...new Set(out)];
}

function build(cells: Partial<Record<Column, string>>): Draft | null {
  const title = clean(cells.title ?? '').replace(/^["']|["':;,]$/g, '').trim();
  if (!title || title.length > 200 || !/\p{L}/u.test(title)) return null;
  const importance = cells.importance === undefined ? null : level(cells.importance), difficulty = cells.difficulty === undefined ? null : level(cells.difficulty), hours = cells.hours === undefined ? null : hoursIn(cells.hours);
  if (importance === null && difficulty === null && hours === null) return null;
  return { title, importance: importance ?? 3, difficulty: difficulty ?? 3, hours: hours === null ? null : Math.round(hours * 100) / 100, prerequisites: cells.prerequisites ? [cells.prerequisites] : [], guessed: [...(importance === null ? ['importance' as const] : []), ...(difficulty === null ? ['difficulty' as const] : []), ...(hours === null ? ['hours' as const] : [])], duplicate: null };
}

const ORDER: Column[] = ['title', 'importance', 'difficulty', 'hours', 'prerequisites'];
function splitCsv(line: string, by: string): string[] {
  const out: string[] = []; let cell = '', quoted = false;
  for (const c of line) { if (c === '"') quoted = !quoted; else if (c === by && !quoted) { out.push(cell); cell = ''; } else cell += c; }
  return [...out, cell].map((x) => x.trim());
}
function cellsOf(line: string): string[] | null {
  if ((line.match(/\|/g) ?? []).length >= 2) { const c = line.split('|').map((x) => x.trim()); if (c[0] === '') c.shift(); if (c.at(-1) === '' && c.length > 5) c.pop(); return c; }
  if ((line.match(/\t/g) ?? []).length >= 2) return line.split('\t').map((x) => x.trim());
  if ((line.match(/;/g) ?? []).length >= 2) return splitCsv(line, ';');
  // "Limits, 5, 3, 2, none": commas only when numbers follow the name.
  const c = splitCsv(line, ',');
  if (c.length >= 4 && c.slice(1).findIndex((x) => /^\s*~?[\d.]+\s*(\/\s*\d+|h.*|min.*)?$/i.test(x)) === 0) { const [a, b, d, h, ...rest] = c; return [a!, b!, d!, h!, rest.join(', ')]; }
  if (/\s[–—]\s.*\s[–—]\s.*\s[–—]\s/.test(line)) return line.split(/\s[–—]\s/);
  return null;
}
const LABEL = /(importance|importante?|priorit[ey]|difficult[yé]?|difficulte|difficulty|hours?|heures?|estimated(?: hours| time)?|temps(?: estime)?|estimation|dur[ée]e|time|pr[ée]requis|prerequisites?|pre-requisites?|depends on)\s*(?:\([^)]*\))?\s*[:=]\s*/gi;
/** "Limits (importance: 5, difficulty: 3, hours: 2, prerequisites: none)" or the same on several lines. */
function labelled(text: string): Partial<Record<Column, string>> {
  const marks = [...text.replace(/\*\*/g, '').matchAll(LABEL)], t = text.replace(/\*\*/g, ''), cells: Partial<Record<Column, string>> = {};
  if (!marks.length) return cells;
  const head = t.slice(0, marks[0]!.index).replace(/[\s(,;:–—|[-]+$/, '');
  const named = /^\s*(?:[-*•\d.)\s]*)?(?:concept|topic|notion|name|nom|chapitre)\s*[:=]\s*/i.exec(clean(head));
  cells.title = named ? clean(head).slice(named[0].length) : head;
  marks.forEach((m, i) => { const c = columnOf(m[1]!); if (c) cells[c] = t.slice(m.index + m[0].length, marks[i + 1]?.index ?? t.length).replace(/[\s,;)\]|–—-]+$/, ''); });
  return cells;
}
function fromJson(text: string): Draft[] {
  const from = text.search(/[[{]/), to = Math.max(text.lastIndexOf(']'), text.lastIndexOf('}'));
  if (from < 0 || to <= from) return [];
  let data: unknown;
  try { data = JSON.parse(text.slice(from, to + 1).replace(/,\s*([\]}])/g, '$1')); } catch { return []; }
  const list = Array.isArray(data) ? data : typeof data === 'object' && data !== null ? Object.values(data).find(Array.isArray) ?? [] : [];
  return (list as unknown[]).flatMap((x) => {
    if (typeof x !== 'object' || x === null) return [];
    const cells: Partial<Record<Column, string>> = {};
    for (const [k, v] of Object.entries(x)) { const c = columnOf(k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ')); if (c && cells[c] === undefined) cells[c] = Array.isArray(v) ? v.join(', ') : String(v ?? ''); }
    const d = build(cells); return d ? [d] : [];
  });
}

export function readConcepts(answer: string, known: readonly string[] = []): Preview {
  const text = answer.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' '), ignored: string[] = [];
  let drafts = fromJson(text);
  if (!drafts.length) {
    let columns: Column[] | null = null, open: Partial<Record<Column, string>> | null = null;
    const close = () => { if (open) { const d = build(open); if (d) drafts.push(d); open = null; } };
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      if (!line || /^```/.test(line) || /^[|\s:+=-]+$/.test(line)) { if (!line && open && Object.keys(open).length > 2) close(); continue; }
      const cells = cellsOf(line.includes('\t') ? line : clean(line));
      if (cells && cells.length >= 3) {
        close();
        const heads = cells.map(columnOf);
        if (heads.filter((h) => h && h !== 'skip').length >= 3 && !cells.slice(1).some((c) => /^\s*\d/.test(c))) { columns = heads.map((h) => h ?? 'skip'); continue; }
        // "1 | Limits | 5 | ...": a number before the name.
        const shift = !columns && /^\d+\.?$/.test(cells[0]!) && cells.length >= 5 ? 1 : 0, by: Partial<Record<Column, string>> = {};
        (columns ?? [...Array<Column>(shift).fill('skip'), ...ORDER]).forEach((c, i) => { if (c !== 'skip' && cells[i] !== undefined && by[c] === undefined) by[c] = cells[i]!; });
        if (!columns && cells.length > 5 + shift) by.prerequisites = cells.slice(4 + shift).join(', ');
        for (const c of ['importance', 'difficulty', 'hours', 'prerequisites'] as const) if (by[c]) by[c] = by[c]!.replace(LABEL, '');
        const d = build(by); if (d) drafts.push(d); else ignored.push(line);
        continue;
      }
      const l = labelled(line), keys = Object.keys(l).filter((k) => k !== 'title');
      if (keys.length >= 2 && l.title) { close(); const d = build(l); if (d) drafts.push(d); else ignored.push(line); continue; }
      if (keys.length && open) { for (const k of keys as Column[]) open[k] = l[k]!; continue; }
      const name = clean(line).replace(/^(concept|topic|notion|name|nom|chapitre)\s*\d*\s*[:=]\s*/i, '').replace(/:$/, '');
      if (keys.length) { close(); open = l; continue; }
      close();
      if (/^(here|voici|sure|of course|bien s|note|total|let me|i hope|these|this|ces)\b/i.test(name) || /[.!?]$/.test(name) || name.length > 90) { if (/\d.*\d/.test(name)) ignored.push(line); continue; }
      open = { title: name };
    }
    close();
  }
  // Doubles, then links between concepts by name.
  const seen = new Map(known.map((k) => [key(k), k]));
  for (const d of drafts) { const k = key(d.title); d.duplicate = seen.get(k) ?? null; if (!seen.has(k)) seen.set(k, d.title); }
  for (const d of drafts) d.prerequisites = namesIn(d.prerequisites.join(', '), seen).filter((p) => key(p) !== key(d.title));
  return { drafts, ignored };
}
