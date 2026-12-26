// What people really type, said again in the plain words the reader knows. Written from 120 evenings read by hand (D269).
import { DICTIONARY, match } from './lexicon.ts';
import { NAMES } from './words.ts';
import type { Token } from './text.ts';

const FIRST: ReadonlySet<string> = new Set(NAMES.trim().split(/\s+/)), SIGN = /^[.,;!?]$/, HOURS = /^(h|hr|hrs|hours?|heures?)$/, MIN = /^(min|mins|minutes?)$/, STOP = /^([.,;!?]|then|puis|ensuite|et|and|but|mais)$/;
const DAY = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain|tomorrow)$/;
/** "8h-12h class → 12h30 lunch → 14h-16h maths", "class: 8 to 12 + maths: 14 to 16": when the whole message is a regular list of hours and names, whatever its signs, every pair becomes a line of its own. */
function regular(t: Token[]): void {
  const w = (k: number) => t[k]?.w ?? '', num = (k: number) => (t[k]?.kind === 'number' && /^\d+$/.test(w(k)) ? Number(w(k)) : NaN), words = t.map((x) => x.w), BETWEEN = /^([.,;/+&-]|then|puis|et|and|ensuite)$/;
  const one = (k: number): [end: number, signed: boolean] => !(num(k) >= 0 && num(k) <= 24) ? (/^(noon|midi|midnight|minuit)$/.test(w(k)) ? [k + 1, true] : /^\d{1,2}[.,][0-5]\d$/.test(w(k)) && Number(w(k).split(/[.,]/)[0]) <= 24 ? [k + 1, true] : [0, false]) : w(k + 1) === ':' && t[k + 2]?.glued && num(k + 2) < 60 ? [/^(am|pm)$/.test(w(k + 3)) ? k + 4 : k + 3, true] : /^(h|am|pm)$/.test(w(k + 1)) ? [num(k + 2) < 60 && (t[k + 2]!.glued || (w(k + 1) === 'h' && !t[k + 1]!.glued && w(k + 2).length === 2 && !/^(h|am|pm|min)$/.test(w(k + 3)) && !(w(k + 3) === ':' && num(k + 4) >= 0))) ? (w(k + 3) === 'min' && t[k + 3]!.glued ? k + 4 : k + 3) : k + 2, true] : [k + 1, false];
  type Part = { time: Token[] } | { name: Token[] }; const parts: Part[] = []; let i = 0, spans = 0;
  while (i < t.length) {
    if (BETWEEN.test(w(i)) || /^[:=()]$/.test(w(i))) { i++; continue; }
    if (parts.length % 2 === 0 && num(i) === parts.length / 2 + 1 && (i === 0 || w(i - 1) === '.') && !/^(h|am|pm|:|-|to|a)$/.test(w(i + 1))) { i++; continue; } // "1. 8h class"
    const a = /^(from|de|between|entre|at)$/.test(w(i)) || (w(i) === 'a' && i > 0) ? i + 1 : i, [b, s] = one(a);
    if (b) {
      const link = /^(-|to|a|until|till|and|et)$/.test(w(b)) && (!/^(and|et)$/.test(w(b)) || /^(between|entre)$/.test(w(i))), [e, s2] = link ? one(b + 1) : [0, false], hour = (k: number): number => num(k) >= 0 ? num(k) : Number(w(k).split(/[.,]/)[0]);
      if (e && (s || s2 || hour(b + 1) > hour(a) || link)) { parts.push({ time: [...t.slice(a, b), { ...t[b]!, w: '-', kind: 'sign' }, ...t.slice(b + 1, e)] }); i = e; spans++; continue; }
      if (!s || (w(a + 1) === 'h' && num(a) < 6) /* "1h" may be a length */) return; parts.push({ time: t.slice(a, b) }); i = b; continue;
    }
    if (t[i]!.kind !== 'word' || /^(with|avec|in|on|for|pour|no|not|pas|sans|without)$/.test(w(i))) return;
    const x = match(DICTIONARY, words, i); if (!x || !/^(act|subject|tag|fork|concept)$/.test(x.sense.k)) return;
    parts.push({ name: t.slice(i, i + x.words.length) }); i += x.words.length;
  }
  if (parts.length < 6 || parts.length % 2 || !spans || parts.some((p, k) => 'time' in p === 'time' in parts[(k + 1) % parts.length]! && k + 1 < parts.length)) return;
  const out: Token[] = []; for (let k = 0; k < parts.length; k += 2) { const p = parts[k]!, q = parts[k + 1]!, name = 'name' in p ? p.name : 'name' in q ? q.name : [], time = 'time' in p ? p.time : 'time' in q ? q.time : []; if (k) out.push({ w: '.', kind: 'sign', from: p === undefined ? 0 : ('time' in p ? p.time : p.name)[0]!.from, to: ('time' in p ? p.time : p.name)[0]!.from, glued: false }); out.push(...name, ...time.flatMap((x, n) => { const d = /^(\d{1,2})[.,]([0-5]\d)$/.exec(x.w), y = { ...x, glued: n > 0 }; return d ? [{ ...y, w: d[1]! }, { ...y, w: 'h', kind: 'word' as const, glued: true }, { ...y, w: d[2]!, glued: true }] : [y]; })); }
  t.splice(0, t.length, ...out);
}
/** "Maths: 1h30 → gym: 45 min → chem: 2h", "90m maths + 45m gym": a regular list of names and lengths, whatever its signs. */
function regularLengths(t: Token[]): void {
  const w = (k: number) => t[k]?.w ?? '', num = (k: number) => (t[k]?.kind === 'number' ? Number(w(k).replace(',', '.')) : NaN), words = t.map((x) => x.w), BETWEEN = /^([.,;/+&:=()-]|then|puis|et|and|ensuite)$/;
  const FRENCH = /^(physique|chimie|sieste|muscu|info|footing|cuisine|guitare|cours|diner|dejeuner|menage|puis|ensuite|marche|velo|natation)$/, ENGLISH = /^(physics|chemistry|class|gym|nap|cooking|guitar|then|lunch|dinner|of|walk|run)$/;
  type Part = { size: number; at: Token } | { name: Token[] }; const parts: Part[] = []; let i = 0;
  while (i < t.length) {
    if (BETWEEN.test(w(i)) || (/^(of|de|d|for|pendant)$/.test(w(i)) && parts.length > 0)) { i++; continue; }
    if (parts.length % 2 === 0 && num(i) === parts.length / 2 + 1 && (i === 0 || w(i - 1) === '.') && !/^(h|m|mn|min|mins|minutes?|hours?|heures?|:|-)$/.test(w(i + 1))) { i++; continue; }
    if (num(i) > 0 || (num(i) === 0 && w(i + 1) === 'h' && num(i + 2) > 0)) {
      const u = w(i + 1); let size = 0, e = i + 2;
      if (/^(min|mins|mn|minutes?)$/.test(u) || (u === 'm' && t[i + 1]!.glued && num(i) >= 10 && num(i) <= 240)) size = num(i);
      else if (/^(h|hours?|heures?)$/.test(u) && num(i) < 8) { size = num(i) * 60; if (Number.isInteger(num(i)) && num(i + 2) >= 0 && num(i + 2) < 60 && (t[i + 2]!.glued || /^(min|mins|mn|minutes?)$/.test(w(i + 3)))) { size += num(i + 2); e = i + 3; } if (/^(min|mins|mn|minutes?)$/.test(w(e))) e++; }
      if (!size || !Number.isInteger(size)) return; parts.push({ size, at: t[i]! }); i = e; continue;
    }
    if (t[i]!.kind !== 'word' || /^(with|avec|in|on|no|not|pas|sans|without|pause|pauses|break|breaks)$/.test(w(i))) return;
    const x = match(DICTIONARY, words, i); if (!x || !/^(act|subject|tag|fork|concept)$/.test(x.sense.k)) return;
    parts.push({ name: w(i) === 'lecture' && words.some((y) => FRENCH.test(y)) && !words.some((y) => ENGLISH.test(y)) ? [{ ...t[i]!, w: 'reading' }] : t.slice(i, i + x.words.length) }); i += x.words.length;
  }
  if (parts.length < 6 || parts.length % 2 || parts.some((p, k) => k + 1 < parts.length && 'size' in p === 'size' in parts[k + 1]!)) return;
  const out: Token[] = []; for (let k = 0; k < parts.length; k += 2) { const p = parts[k]!, q = parts[k + 1]!, name = 'name' in p ? p.name : 'name' in q ? q.name : [], s = 'size' in p ? p : 'size' in q ? q : null; if (!s) return; const at = { from: s.at.from, to: s.at.to }, first = 'name' in p ? p.name[0]! : p.at; if (k) out.push({ w: '.', kind: 'sign', from: first.from, to: first.from, glued: false }); out.push(...name.map((x, n) => (n ? x : { ...x, glued: false })), { w: String(s.size), kind: 'number', glued: false, ...at }, { w: 'min', kind: 'word', glued: true, ...at }); }
  t.splice(0, t.length, ...out);
}
export function plain(t: Token[]): void {
  regular(t); regularLengths(t);
  const w = (k: number) => t[k]?.w ?? '', num = (k: number) => (t[k]?.kind === 'number' ? Number(w(k).replace(',', '.')) : NaN), end = (k: number) => k >= t.length || STOP.test(w(k));
  const said = (k: number, ...words: string[]): Token[] => words.map((x) => ({ w: x, kind: SIGN.test(x) ? 'sign' : /^\d/.test(x) ? 'number' : 'word', from: (t[k] ?? t.at(-1))?.from ?? 0, to: (t[k] ?? t.at(-1))?.to ?? 0, glued: false }));
  /** The end of "14h30", "2:15", "5pm" or of a bare hour at `k`; 0 when it is none. */
  const clock = (k: number, bare = false): number => !(num(k) >= 0 && num(k) <= 24) ? 0 : w(k + 1) === ':' && num(k + 2) < 60 ? (/^(am|pm)$/.test(w(k + 3)) ? k + 4 : k + 3) : /^(h|am|pm)$/.test(w(k + 1)) ? (t[k + 2]?.glued && num(k + 2) < 60 ? k + 3 : k + 2) : bare && !HOURS.test(w(k + 1)) && !MIN.test(w(k + 1)) ? k + 1 : 0;
  /** The end of "2h", "1h30" or "20 min" at `k`. */
  const long = (k: number): number => !(num(k) > 0) ? 0 : HOURS.test(w(k + 1)) ? (t[k + 2]?.glued && num(k + 2) < 60 ? k + 3 : k + 2) : MIN.test(w(k + 1)) ? k + 2 : 0;
  /** An hour begins with "h", "am", ":"... here: these numbers are hours. */ const clockSign = (k: number): boolean => /^(h|am|pm|:|hours?|heures?|min|mins|minutes?)$/.test(w(k));
  const before = (k: number, n: number, re: RegExp) => t.slice(Math.max(0, k - n), k).some((x) => re.test(x.w)), subject = (k: number) => { const x = match(DICTIONARY, t.map((p) => p.w), k); return x?.sense.k === 'subject' ? x.words.length : 0; };
  /** "2h de" just before `i`, and nothing before it still waits for its length. */
  const ownHour = (i: number): boolean => { const a = long(i - 3) === i - 1 ? i - 3 : long(i - 4) === i - 1 ? i - 4 : -1; if (a < 0) return false; if (w(a - 1) !== ',') return true; let b = a - 1; while (b > 0 && !SIGN.test(w(b - 1))) b--; return t.slice(b, a - 1).some((x) => x.kind === 'number'); };
  for (let i = 0; i < t.length; i++) {
    // "Library until it closed at 7", "bibliothèque jusqu'à la fermeture 19h".
    if (/^(until|till|til)$/.test(w(i)) && ((w(i + 1) === 'it' && w(i + 2) === 'closed') || /^(closing|closure)$/.test(w(i + 1)))) { let k = i + (w(i + 1) === 'it' ? 3 : 2); while (/^(time|at|around|,)$/.test(w(k))) k++; if (clock(k, true)) { t.splice(i + 1, k - i - 1); } }
    if (w(i) === 'fermeture' && w(i - 1) === 'la' && w(i - 2) === 'a' && w(i - 3) === 'jusqu') { let k = i + 1; while (/^(a|vers|,)$/.test(w(k))) k++; if (clock(k)) { t.splice(i - 1, k - i + 1); i--; } }
  }
  // "Saw tom 1h", "vu léa et tom cet aprem", "saw mum 1h", "called tom 20 min": a name without its capital letter is still a person.
  const someone = (k: number): 'friend' | 'family' | '' => { if (/^(my|ma|mon|mes)$/.test(w(k))) k++; if (/^(mum|mom|dad|mother|father|parents|grandma|grandpa|sister|brother|maman|papa|mamie|papi|mere|pere|soeur|frere|grands)$/.test(w(k))) return 'family'; const x = match(DICTIONARY, t.map((p) => p.w), k); return x && x.words.length === 1 && x.sense.k === 'tag' && x.sense.t === 'person' && FIRST.has(w(k)) ? 'friend' : ''; };
  const TEST = /^(interros?|controles?|ds|exams?|examens?|partiels?|kholles?|colles?|oral|bac|tests?|quiz|midterms?|finals?)$/;
  // "9h30min": the "min" says nothing more.
  for (let i = 1; i + 1 < t.length; i++) if (/^h$/i.test(w(i)) && num(i - 1) >= 0 && num(i + 1) < 60 && t[i + 1]!.glued && /^(min|mins|mn)$/.test(w(i + 2)) && t[i + 2]!.glued) t.splice(i + 2, 1);
  // "8h-12h: class, 12h30: lunch, 14h-16h: maths": every part begins with its hour, so every part is a line of its own.
  { const span = (k: number): number => { const f = /^(from|de|between|entre)$/.test(w(k)) ? k + 1 : k, a = clock(f, true); if (!a) return 0; const b = /^(-|to|a|until|till|and|et)$/.test(w(a)) && (!/^(and|et)$/.test(w(a)) || f > k) ? clock(a + 1, true) : 0; return b || a; };
    const signed = (k: number, e: number): boolean => { for (let n = k; n < e; n++) if (/^(h|am|pm|:|-)$/.test(w(n))) return true; return false; }, starts: number[] = [], ends: number[] = []; let ok = true, a = 0;
    for (let k = 0; k <= t.length; k++) if (k === t.length || /^[.,;!?]$/.test(w(k))) { if (k > a) { const e = span(a), z = /^[:=]$/.test(w(e)) ? e + 1 : e; if (e && signed(a, e) && t[z]?.kind === 'word' && !/^(h|min|mins|minutes?|of|de|d|km|x|to|for|pour)$/.test(w(z)) && t[k - 1]!.kind === 'word' && !/^(h|am|pm|min|mins)$/.test(w(k - 1))) { starts.push(a); ends.push(e); } else ok = false; } a = k + 1; }
    if (ok && starts.length > 2) for (let n = starts.length - 1; n >= 0; n--) { if (/^[:=]$/.test(w(ends[n]!))) t.splice(ends[n]!, 1); if (w(starts[n]! - 1) === ',') t[starts[n]! - 1] = said(starts[n]! - 1, '.')[0]!; } }
  const dotted = (k: number): boolean => { const m = /^(\d{1,2})[.,]([0-5]\d)$/.exec(w(k)); return m !== null && Number(m[1]) <= 24; }, unit = (k: number): boolean => /^(€|\$|%|h|km|kg|k|l|eur|euros?|min|mins|\/|x)$/.test(w(k)), undot = (k: number): void => { const [a, b] = w(k).split(/[.,]/) as [string, string]; t.splice(k, 1, { ...t[k]!, w: a }, { ...t[k]!, w: 'h', kind: 'word', glued: true }, { ...t[k]!, w: b, glued: true }); };
  const dottedRange = (k: number): boolean => (dotted(k) && /^(-|to|a|till|until)$/.test(w(k + 1)) && (dotted(k + 2) || clock(k + 2, true) > 0)) || (/^h$/.test(w(k)) && t[k - 1]?.w !== undefined && num(k - 1) >= 0 && /^(-|to|a|till|until)$/.test(w(k + 2)));
  for (let i = 0; i < t.length; i++) {
    // "Sick of maths", "sick and tired of physics": enough of it, not ill.
    if (w(i) === 'sick' && (w(i + 1) === 'of' || (w(i + 1) === 'and' && w(i + 2) === 'tired'))) { t[i] = said(i, 'tired')[0]!; continue; }
    // "Foot with lucas 1h": the game. "My foot" is mine.
    if (w(i) === 'foot' && /^(with|avec)$/.test(w(i + 1)) && !/^(my|left|right|sore|on|by|a|the)$/.test(w(i - 1))) { t[i] = said(i, 'football')[0]!; continue; }
    // "Facture edf 60€": money that goes.
    if (w(i) === 'facture' && !/^(ai|j|a)$/.test(w(i - 1))) { let k = i + 1; while (/^(d|de|du|l|la|le|edf|engie|electricite|elec|eau|gaz|internet|box|free|orange|sfr|bouygues|sosh|telephone|tel|mobile|portable|chauffage|garage|dentiste|medecin|veto|veterinaire|:|payee?)$/.test(w(k))) k++; if (k > i + 1 && t.slice(i + 1, k).some((x) => x.w.length > 2 && x.w !== 'paye') && num(k) > 0 && /^(€|eur|euros?)$/.test(w(k + 1))) { t.splice(i, k + 2 - i, ...said(i, 'paye'), t[k]!, t[k + 1]!, ...said(i, 'de', 'facture')); i += 4; continue; } }
    // "Skipped class to finish the cs project, 5h": the work was done in its place.
    if (/^(skipped|missed|seche)$/.test(w(i))) { let k = i + 1; while (k < i + 6 && k < t.length && !SIGN.test(w(k)) && !/^(to|pour)$/.test(w(k))) k++; if (/^(to|pour)$/.test(w(k)) && k > i + 1 && /^(finish|finir|do|work|study|revise|faire|bosser|reviser|terminer|code|coder)$/.test(w(k + 1))) { const did: Record<string, string> = { finish: 'finished', do: 'did', work: 'worked', study: 'studied', revise: 'revised', code: 'coded', finir: 'fini', terminer: 'fini', faire: 'fait', bosser: 'bosse', reviser: 'revise', coder: 'code' }; t.splice(k, 2, ...said(k, ',', did[w(k + 1)]!)); i = k; continue; } }
    // "3h de maths mais que 1h30 utile": the same three hours.
    if (/^(que|only|just|seulement|maybe|genre)$/.test(w(i)) && long(i + 1)) { let e = long(i + 1); while (/^(de|d|was|were|of|it|vraiment|really|actually)$/.test(w(e))) e++; if (/^(utiles?|useful|efficaces?|productive|productif|concentree?|focused|concentration)$/.test(w(e)) && end(e + 1)) { let b = i; while (b > 0 && /^(mais|but|franchement|honestly|,|vraiment|et|and|i|j|ai|bosse|worked|with|avec)$/.test(w(b - 1))) b--; if (b > 0) { t.splice(b, e + 1 - b); i = b - 1; continue; } } }
    // "Travaillé au café 9h-12h sur le dossier client": the café is only the place.
    if (/^(travaille|bosse|worked|working)$/.test(w(i)) && ((w(i + 1) === 'au' && w(i + 2) === 'cafe') || (/^(at|in|from)$/.test(w(i + 1)) && /^(the|a)$/.test(w(i + 2)) && w(i + 3) === 'cafe'))) { const e = i + (w(i + 1) === 'au' ? 3 : 4); let k = e; while (k < t.length && !SIGN.test(w(k)) && !/^(on|sur|then|puis)$/.test(w(k)) && k - e < 7) k++; if (/^(on|sur)$/.test(w(k)) && !/^(my|mes)$/.test(w(k + 1) + (/^(feet|pieds)$/.test(w(k + 2)) ? '' : '!'))) { t.splice(i + 1, e - i - 1); continue; } }
    // "Chem all day: 9-12, 2-5, 8-9:30": the same subject each time.
    { const m = /^(class|classes|cours|lectures?)$/.test(w(i)) ? 1 : (() => { const x = match(DICTIONARY, t.map((p) => p.w), i); return x?.sense.k === 'subject' ? x.words.length : 0; })();
      if (m) { let k = i + m; const whole = /^(all|toute)$/.test(w(k)) ? (w(k + 1) === 'day' ? 2 : /^(la|l)$/.test(w(k + 1)) && /^(journee|aprem|apres)$/.test(w(k + 2)) ? 3 : 0) : 0; k += whole; if (/^[:,(]$/.test(w(k))) k++; if (/^(from|de)$/.test(w(k))) k++;
        const parts: [number, number][] = []; for (;;) { const a = clock(k, true), b = a && /^(-|to|a|till|until)$/.test(w(a)) ? clock(a + 1, true) : 0; if (!b) break; parts.push([k, b]); k = b; if (/^(,|and|et|\+|&|then|puis)$/.test(w(k))) { k++; if (/^(and|et|then|puis|from|de)$/.test(w(k))) k++; } }
        if (parts.length > 1 && (parts.length > 2 || whole) && !/^(x|%|\/|min|mins|minutes?|exos?|pages?)$/.test(w(parts.at(-1)![1]))) { const name = t.slice(i, i + m), out = parts.flatMap(([a, b], n) => [...(n ? said(a, ',') : []), ...name, ...t.slice(a, b)]), e = parts.at(-1)![1]; t.splice(i, e - i, ...out); i += out.length - 1; continue; } } }
    // "Exam in 2 days so chem 2h": the exam, then what I did for it.
    if (/^(so|donc|alors)$/.test(w(i)) && i > 0 && /^(days?|jours?|weeks?|semaines?|tomorrow|demain|monday|tuesday|wednesday|thursday|friday|saturday|sunday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)$/.test(w(i - 1)) && before(i, 8, /^(exam|exams|examen|test|ds|midterm|final|partiel|partiels|controle|interro|quiz|concours|colle)$/)) { const words = t.map((p) => p.w), sub = (k: number) => { const x = match(DICTIONARY, words, k); return x?.sense.k === 'subject' ? x.words.length : 0; }, n = sub(i + 1); let k = i - 1; while (k > 0 && !SIGN.test(w(k - 1))) k--; if (n && (long(i + 1 + n) || clock(i + 1 + n, true) || /^(all|toute)$/.test(w(i + 1 + n))) && !t.slice(k, i).some((_, x) => sub(k + x))) { let at = i - 1; while (at > k && !/^(exams?|examen|test|ds|midterm|final|partiels?|controle|interro|quiz|concours|colle)$/.test(w(at))) at--; const name = said(at, ...t.slice(i + 1, i + 1 + n).map((x) => x.w)); t[i] = said(i, '.')[0]!; t.splice(at, 0, ...name); i += n; continue; } }
    // "Missed my first class, went to the second one 11-12": a class.
    if (w(i) === 'one' && /^(first|second|third|other|next|last|afternoon|morning)$/.test(w(i - 1)) && before(i, 12, /^(class|classes|lecture|lectures|cours)$/)) { const b = /^(the|my)$/.test(w(i - 2)) ? i - 2 : i - 1; t.splice(b, i + 1 - b, ...said(b, 'class')); i = b; continue; }
    // "Helped my brother with his maths 1h, then mine for 1h30": the same subject, for me.
    if (w(i) === 'mine' && (long(i + 1) || (w(i + 1) === 'for' && long(i + 2)))) { let k = i - 1; while (k > 0 && match(DICTIONARY, t.map((p) => p.w), k)?.sense.k !== 'subject') k--; if (match(DICTIONARY, t.map((p) => p.w), k)?.sense.k === 'subject' && before(i, 12, /^(his|her|their)$/)) { t.splice(i, 1, ...said(i, w(k))); continue; } }
    if (/^(work|worked|working)$/.test(w(i)) && w(i + 1) === 'on' && /^(store|shop|website|startup|app)$/.test(w(i + 2))) { t.splice(i + 2, 0, ...said(i, 'my')); i += 2; continue; }
    // "Woke up late (10)": at ten.
    if (/^(late|tard)$/.test(w(i)) && before(i, 4, /^(up|woke|reveil|reveille|reveillee|leve|levee|debout)$/)) { const p = w(i + 1) === '(' ? 1 : 0, e = clock(i + 1 + p, true); if (e && num(i + 1 + p) >= 7 && num(i + 1 + p) <= 15 && (p ? w(e) === ')' : end(e))) { if (p) t.splice(e, 1); t.splice(i + 1, p, ...said(i, 'at')); i = e - 1; continue; } }
    if (/^(encore|again)$/.test(w(i)) && /^(tel|telephone|phone|insta|tiktok|youtube|scroll|scrolled)$/.test(w(i - 1)) && long(i + 1)) { t.splice(i, 1); i--; continue; }
    // "Réveil 9h30, tel 45 min au lit": in the morning, not before I sleep.
    if ((w(i) === 'au' && w(i + 1) === 'lit' || w(i) === 'in' && w(i + 1) === 'bed') && end(i + 2)) { let k = i; while (k > 0 && !SIGN.test(w(k - 1))) k--; if (t.slice(k, i).some((x) => /^(tel|telephone|phone|insta|tiktok|youtube|scroll|scrolled|scrolling)$/.test(x.w)) && k > 1 && t.slice(Math.max(0, k - 7), k).some((x) => /^(reveil|reveille|reveillee|leve|levee|woke|up)$/.test(x.w))) { t.splice(i, 2, ...said(i, 'au', 'reveil')); i++; continue; } }
    // "Journée au ski", "day at the beach": all day.
    if (/^(journee|day)$/.test(w(i)) && (i === 0 || STOP.test(w(i - 1))) && ((/^(au|a)$/.test(w(i + 1)) && /^(ski|plage|la)$/.test(w(i + 2))) || (w(i + 1) === 'at' && w(i + 2) === 'the'))) { let k = i + 2; if (/^(la|the)$/.test(w(k))) k++; if (/^(ski|plage|beach|pool|piscine|lake|lac|montagne|park|parc|zoo)$/.test(w(k)) && !clock(k + 1)) { t.splice(i, k + 1 - i, ...said(i, w(k), 'all', 'day')); i += 2; continue; } }
    // "14h-17h mais on a surtout parlé, vraiment bossé 1h": inside the same three hours.
    if (/^(vraiment|really|actually|reellement)$/.test(w(i)) && /^(bosse|travaille|worked|studied|revise|focused)$/.test(w(i + 1)) && before(i, 12, /^(mais|but)$/)) { const a = /^(for|only|que|just|like|genre|about|pendant)$/.test(w(i + 2)) ? i + 3 : i + 2, e = long(a); if (e && end(e)) { let b = i; while (b > 0 && /^(,|and|et|i|j|ai|only|on|a)$/.test(w(b - 1))) b--; t.splice(b, e - b); i = b - 1; continue; } }
    // "Maths 2h mais j'ai décroché la dernière demi-heure": not something else that I did.
    if (/^(decroche|zoned|drifted|lache)$/.test(w(i)) && before(i, 5, /^(mais|but)$/)) { let k = i + 1; while (/^(out|off|the|for|la|les|pour|pendant)$/.test(w(k))) k++; if (/^(last|derniere|dernieres|end|fin)$/.test(w(k))) { k++; while (k < t.length && !SIGN.test(w(k)) && !/^(then|puis|and|et)$/.test(w(k))) k++; let b = i; while (!/^(mais|but)$/.test(w(b))) b--; t.splice(b, k - b); i = b - 1; continue; } }
    // "Cs assignment 3h, still not done": three hours of work, and it is not finished. Without a length, nothing was done.
    if (/^(not|pas)$/.test(w(i)) && w(i + 1) === 'done') { const e = i + 2 + (/^(yet|though|tho)$/.test(w(i + 2)) ? 1 : 0); let b = i; if (/^(still|toujours|isnt|its|it|is)$/.test(w(b - 1))) b--; if (/^(but|mais|and)$/.test(w(b - 1))) b--; while (/^[,(]$/.test(w(b - 1))) b--; let k = b - 1; while (k > 0 && b - k < 4 && !long(k)) k--; if (end(e) && b < i + 1 && k >= 0 && long(k) === b && k > 0 && !SIGN.test(w(k - 1))) { t.splice(b, e - b); i = b - 1; continue; } }
    // "Code 2h pour le site": work for my business, not the subject.
    if (/^(code|coded|coding|dev|developed|programme)$/.test(w(i)) && long(i + 1)) { const a = long(i + 1); if (/^(for|pour|sur|on)$/.test(w(a)) && /^(the|my|le|mon|ma|la)$/.test(w(a + 1)) && /^(site|website|shop|store|boutique|startup|app|appli|business|saas|landing)$/.test(w(a + 2)) && end(a + 3)) { const size = t.slice(i + 1, a), what = t[a + 2]!; t.splice(i, a + 3 - i, ...said(i, 'worked', 'on', 'my'), what, ...size); i += 3 + size.length; continue; } }
    if (/^(orgo|ochem|orga)$/.test(w(i)) && !/^(chimie|chem|chemistry)$/.test(w(i - 1)) && (w(i) !== 'orga' || long(i + 1))) { t[i] = said(i, 'chemistry')[0]!; continue; }
    if (w(i) === 'sans' && /^(tel|telephone|portable)$/.test(w(i + 1)) && end(i + 2) && !SIGN.test(w(i - 1)) && i > 0) { t.splice(i, 2); i--; continue; }
    if (/^(dropped|drop|took|brought|depose|deposes|apporte)$/.test(w(i)) && /^(them|it|off|les)$/.test(w(i + 1))) { let k = i + 1; while (/^(them|it|off)$/.test(w(k))) k++; if (/^(at|to|a)$/.test(w(k)) && /^(the|la)$/.test(w(k + 1)) && /^(post|poste)$/.test(w(k + 2))) { t.splice(i, k + 1 - i, ...said(i, 'went', 'to')); i++; continue; } }
    // "Class 8-10 and 14-17, in between worked on my shop for an hour": it starts when the first one ends.
    if (w(i) === 'between' && w(i - 1) !== 'in' && (/^(them|both)$/.test(w(i + 1)) || (/^(the|my)$/.test(w(i + 1)) && /^(two|classes|lectures)$/.test(w(i + 2))))) { t.splice(i, /^(them|both)$/.test(w(i + 1)) ? 2 : 3, ...said(i, 'in', 'between')); }
    if ((w(i) === 'in' && w(i + 1) === 'between' && (end(i + 2) || t[i + 2]?.kind === 'word' || long(i + 2)) && !/^(classes|the|my|them|lessons|two)$/.test(w(i + 2))) || (w(i) === 'entre' && ((w(i + 1) === 'deux') || (w(i + 1) === 'les' && w(i + 2) === 'deux')) && !/^(cours|h|heures)$/.test(w(i + (w(i + 1) === 'deux' ? 2 : 3))))) {
      const ends: [number, number][] = []; for (let k = Math.max(0, i - 16); k < i; k++) { const a = clock(k, true), b = a && /^(-|to|a|till|until)$/.test(w(a)) ? clock(a + 1, true) : 0; if (b) { ends.push([a + 1, b]); k = b - 1; } }
      const n = w(i) === 'in' || w(i + 1) === 'deux' ? 2 : 3; if (ends.length === 2 && (long(i + n) || !clock(i + n, true))) { const [p, q] = ends[0]!, hour = num(p), pm = t.slice(p, q).some((x) => x.w === 'pm'), minutes = t.slice(p + 1, q).find((x) => x.kind === 'number')?.w, h = { ...said(i, 'h')[0]!, glued: true }; const at = [...said(i, 'at'), { ...t[p]!, w: String(hour < 8 || (pm && hour < 12) ? hour + 12 : hour) }, h, ...(minutes ? [{ ...t[p]!, w: minutes, glued: true }] : [])]; let last = i; if (end(i + n)) { last = i; while (last > 0 && !SIGN.test(w(last - 1))) last--; } let from = i + n + (w(i + n) === ',' && last === i ? 1 : 0); const size = long(from), one = num(from), clockAt = (hour < 8 || (pm && hour < 12) ? hour + 12 : hour) * 60 + Number(minutes ?? 0); if (size && one > 0) { const total = MIN.test(w(from + 1)) ? one : one * 60 + (t.slice(from + 1, size).find((x) => x.kind === 'number') ? Number(t.slice(from + 1, size).find((x) => x.kind === 'number')!.w) : 0), stop = clockAt + total; at.push(...said(i, 'to'), { ...t[p]!, w: String(Math.floor(stop / 60)) }, h, ...(stop % 60 ? [{ ...t[p]!, w: String(stop % 60).padStart(2, '0'), glued: true }] : [])); at[0] = said(i, 'from')[0]!; from = size + (/^(de|d|of)$/.test(w(size)) ? 1 : 0); } t.splice(i, from - i, ...at); i += at.length - 1; continue; }
    }
    // "22h30 lit": in bed at half past ten.
    if (/^(lit|bed)$/.test(w(i)) && end(i + 1)) { let k = i - 4; while (k < i && !(k >= 0 && clock(k) === i)) k++; if (k < i && !/^(at|a|to|until|till|jusqu|from|de|-|for|vers|before|avant|in|au)$/.test(w(k - 1))) { const at = t.splice(k, i - k); if (k > 0 && !STOP.test(w(k - 1))) { t.splice(k, 0, ...said(k, '.')); k++; } t.splice(k, 1, ...said(k, 'bed', 'at')); t.splice(k + 2, 0, ...at); i = k + 1 + at.length; continue; } }
    // "Livré" with its accent: delivered, not a book.
    if (w(i) === 'livre' && t[i]!.accent && end(i + 1)) { t[i] = said(i, 'livree')[0]!; continue; }
    // "Tried to study at 2, gave up at 2:20": it stopped there. Nobody woke up.
    if (w(i) === 'gave' && w(i + 1) === 'up') { const c = /^(at|around)$/.test(w(i + 2)) ? clock(i + 3, true) : 0; let b = i; if (SIGN.test(w(b - 1)) || /^(and|then|but)$/.test(w(b - 1))) b--; const start = c && /^(at|around)$/.test(w(b - 2)) && clock(b - 1, true) === b ? b - 2 : c && clock(b - 3) === b && /^(at|around)$/.test(w(b - 4)) ? b - 4 : -1; if (c && start > 0 && end(c)) { t.splice(b, i + 3 - b, ...said(i, 'to')); t[start] = said(start, 'from')[0]!; i = b; continue; } t.splice(i, 2, ...said(i, 'stopped')); continue; }
    // "Photoshoot for the shop 3h", "1h de compta pour la boutique": work for my business.
    if (/^(photoshoot|photoshoots|shoot|shooting|photos?|pictures|pics|videos?|content|contenu|reels?|design|designs|compta|comptabilite|accounting|accounts|bookkeeping|marketing|packaging|logo|poster|posters|flyers?|admin|paperwork|inventory|inventaire|stock|emails?|mails?|newsletter|ads|pub|pubs|montage)$/.test(w(i)) && /^(for|pour|de|of)$/.test(w(i + 1)) && /^(the|my|la|le|ma|mon)$/.test(w(i + 2)) && /^(shop|store|boutique|site|website|brand|marque|business|startup|app|appli)$/.test(w(i + 3)) && (end(i + 4) || long(i + 4) || clock(i + 4, true) || /^(from|de|for|pendant|at|a|until)$/.test(w(i + 4)))) { let b = i; while (b > 0 && /^(did|made|took|fait|a|an|the|un|une|des|some|edited|edite)$/.test(w(b - 1))) b--; const size = long(b - 2) === b - 1 && /^(de|d|of)$/.test(w(b - 1)) ? b - 1 : -1; if (size > 0) { t.splice(size, 1); b--; i--; } t.splice(b, i + 3 - b, ...said(b, 'worked', 'on', 'my')); i = b + 3; if (/^(boutique|marque|brand|appli)$/.test(w(i))) t[i] = said(i, 'shop')[0]!; continue; }
    // "Rdv banque 10h": the bank, not a doctor as well.
    if (/^(rdv|rendez|appointment|appt)$/.test(w(i))) { let k = i + (w(i) === 'rendez' && w(i + 1) === 'vous' ? 2 : 1); while (/^(a|la|l|au|at|the|with|avec|chez|my|ma|mon)$/.test(w(k))) k++; if (/^(banque|bank|mairie|prefecture|poste|ambassade|embassy|assurance|insurance|notaire)$/.test(w(k))) { t.splice(i, k - i); continue; } }
    if (w(i) === 'courses' && (i === 0 || STOP.test(w(i - 1))) && end(i + 1)) { t[i] = said(i, 'groceries')[0]!; continue; }
    // "A 3h movie": three hours.
    if (long(i) && /^(movie|film|documentary|documentaire)$/.test(w(long(i))) && !/^(for|pendant|de|then|puis|,)$/.test(w(i - 1)) && end(long(i) + 1)) { const e = long(i), size = t.slice(i, e), what = t[e]!; t.splice(i, e + 1 - i, what, ...size); i += size.length; continue; }
    if (/^(no|zero|0|pas|aucun)$/.test(w(i)) && /^(uni|school|college|university)$/.test(w(i + 1)) && w(i + 2) === 'work') { t.splice(i + 1, 1); continue; }
    if (w(i) === 'reseaux' && w(i + 1) !== 'sociaux' && before(i, 3, /^(pas|sans|zero|aucun)$/) && end(i + 1 + (w(i + 1) === 'de' && w(i + 2) === 'la' && w(i + 3) === 'journee' ? 3 : 0))) { t.splice(i + 1, 0, ...said(i, 'sociaux')); i++; continue; }
    if (/^(insta|tiktok|tel|telephone|ecrans?|sociaux)$/.test(w(i)) && w(i + 1) === 'de' && w(i + 2) === 'la' && w(i + 3) === 'journee' && before(i, 3, /^(pas|sans|zero|aucun)$/)) { t.splice(i + 1, 3); continue; }
    // "Journée exam: maths 9h-13h, anglais 14h30-16h": every line is an exam.
    if (/^(journee|exam|day|exams|examens?|partiels|matinee)$/.test(w(i)) && /^(exam|exams|examens?|partiels?|day|ds)$/.test(w(i + 1)) && w(i) !== w(i + 1) && w(i + 2) === ':') { let k = i + 3, n = 0; const at: number[] = []; while (k < t.length && !/^[.;!?]$/.test(w(k))) { const s = subject(k) || (/^(anglais|english|francais|french|philo|history|histoire|geo|spanish|espagnol|svt|bio|biology|economics|eco)$/.test(w(k)) ? 1 : 0); if (s && clock(k + s, true)) { at.push(k); n++; } k++; } if (n) { for (const x of at.reverse()) t.splice(x, 0, ...said(x, 'exam')); t.splice(i, 3); continue; } }
    // "Class 9.30-11.30. Dinner 19.45": the message writes its hours with a dot.
    if (dotted(i) && t.some((_, k) => k !== i && dottedRange(k)) && !unit(i + 1) && t[i - 1]?.kind === 'word' && !/^(sold|got|had|spent|earned|for|pour|paid|paye|gagne)$/.test(w(i - 1)) && !/^(-|to|a|till|until)$/.test(w(i + 1))) { undot(i); i += 2; continue; }
    // "Class 9.30-11.30": hours written with a dot.
    if (dotted(i) && ((/^(-|to|a|till|until)$/.test(w(i + 1)) && (dotted(i + 2) || clock(i + 2, true)) && !unit(i + 3)) || (/^(-|to|a|till|until)$/.test(w(i - 1)) && clock(i - 2, true) === 0 && w(i - 2).match(/^\d+$/) && !unit(i + 1)))) { undot(i); const k = i + 4; if (dotted(k) && !unit(k + 1)) undot(k); i += 2; continue; }
    // "Slept until 5" after lunch or once home: an afternoon.
    if (/^(slept|dormi)$/.test(w(i)) && (/^(until|till|til)$/.test(w(i + 1)) || (w(i + 1) === 'jusqu' && w(i + 2) === 'a')) && before(i, 10, /^(lunch|home|dej|dejeuner|rentre|rentree|midi|class|cours)$/)) { const a = w(i + 1) === 'jusqu' ? i + 3 : i + 2, e = clock(a, true); if (e && num(a) <= 7 && !t.slice(a, e).some((x) => x.w === 'am')) { t[i] = said(i, 'napped')[0]!; continue; } }
    // "4 blocs de 45 min (2 maths, 2 physique)": ninety minutes each.
    if (num(i) >= 1 && num(i) <= 12 && /^(blocs?|blocks?|sessions?|seances?|sprints?|creneaux|slots?)$/.test(w(i + 1)) && /^(de|d|of|x)$/.test(w(i + 2)) && long(i + 3)) {
      const e = long(i + 3), one = MIN.test(w(i + 4)) ? num(i + 3) : num(i + 3) * 60 + (num(e - 1) > 0 && e - 1 > i + 4 ? num(e - 1) : 0), out: Token[] = []; let k = e; if (/^[(:,]$/.test(w(k))) k++;
      while (num(k) >= 1 && num(k) <= 12) { const a = /^(de|d|of)$/.test(w(k + 1)) ? k + 2 : k + 1, n = subject(a); if (!n) break; out.push(...(out.length ? said(k, ',') : []), ...t.slice(a, a + n), ...said(k, String(num(k) * one), 'min')); k = a + n; if (/^(,|and|et|\+)$/.test(w(k)) && num(k + 1) > 0 && subject(k + 2)) k++; }
      if (out.length) { t.splice(i, k - i, ...out); i += out.length - 1; continue; }
      const total = num(i) * one, a = /^(de|d|of)$/.test(w(e)) ? e + 1 : e; if (subject(a)) { t.splice(i, a - i, ...said(i, String(total), 'min', 'of')); i += 2; continue; }
    }
    // "9 to noon with breaks, about 2h15 real work": inside the same hours.
    if (long(i) && i > 0 && /^((of|de|d) )?(real|actual|effective|vrai|vraies?|true) (work|travail|boulot|taf|focus)/.test([w(long(i)), w(long(i) + 1), w(long(i) + 2)].join(' ')) && before(i, 14, /^(to|-|a|h|min)$/)) { const f = long(i) + (/^(of|de|d)$/.test(w(long(i))) ? 3 : 2); let b = i; while (b > 0 && /^(about|like|maybe|environ|genre|dont|with|around|,|so|donc)$/.test(w(b - 1))) b--; if (b > 0 && end(f)) { t.splice(b, f - b); i = b - 1; continue; } }
    // "Médecin pour mon genou": my knee hurts.
    if (/^(medecin|doctor|physio|kine|osteo|doc)$/.test(w(i)) && /^(for|pour)$/.test(w(i + 1)) && /^(my|mon|ma)$/.test(w(i + 2)) && /^(knee|genou|back|dos|shoulder|epaule|ankle|cheville|wrist|poignet|neck|cou|elbow|coude|hip|hanche|foot|pied)$/.test(w(i + 3))) { const place = t[i + 3]!; t.splice(i + 1, 3); t.splice(i + 1, 0, ...said(i + 1, ',', 'my'), place, ...said(i, 'hurts'), ...(end(i + 1) ? [] : said(i, ','))); i += 4; continue; }
    if (/^(latte|cappuccino|espresso|americano|matcha|croissant|sandwich|smoothie)$/.test(w(i)) && num(i + 1) > 0 && /^(€|eur|euros?|\$)$/.test(w(i + 2)) && (i === 0 || STOP.test(w(i - 1)))) { t.splice(i, 1, ...said(i, 'bought', 'snack')); i += 1; continue; }
    if (w(i) === 'vol' && long(i + 1)) { t[i] = said(i, 'flight')[0]!; continue; }
    if (/^(on|sur)$/.test(w(i)) && w(i + 1) === 'youtube' && /^(lectures?|courses?|classes|cours|tutorials?|tutos?)$/.test(w(i - 1))) { t.splice(i, 2); i--; continue; }
    if (/^(cofounder|co-founder|associe|associee)$/.test(w(i)) && /^(my|mon|ma)$/.test(w(i - 1)) && before(i, 5, /^(call|meeting|met|appel|reunion|talked|call(ed)?)$/)) { t[i] = said(i, 'client')[0]!; continue; }
    // "Cours de physique (1h), fait les exos 1 à 6 (1h15)": two lengths, two things.
    if (/^(exos?|exercices?|exercises?|problems?|problemes?)$/.test(w(i))) { let z = i + 1; while (z < t.length && !/^[.,;!?]$/.test(w(z)) && !/^(then|puis)$/.test(w(z))) z++; let b = i; while (b > 0 && !SIGN.test(w(b - 1))) b--; let p = b - 1; while (p > 0 && !SIGN.test(w(p - 1))) p--; const has = (from: number, to: number): number => { for (let k = from; k < to; k++) if (subject(k)) return k; return -1; }, sized = (from: number, to: number): boolean => { for (let k = from; k < to; k++) if (long(k)) return true; return false; };
      if (b > 0 && w(b - 1) === ',' && p >= 0 && p < b && has(b, z) < 0 && sized(i, z) && sized(p, b - 1)) { const from = has(p, b - 1); if (from >= 0) { const name = said(i, ...t.slice(from, from + subject(from)).map((x) => x.w)); const e = num(i + 1) > 0 && !long(i + 1) ? (/^(to|-|a|through)$/.test(w(i + 2)) && num(i + 3) > 0 ? i + 4 : i + 2) : i + 1; t.splice(i + 1, e - i - 1, ...said(i, /^(exercises?|problems?)$/.test(w(i)) ? 'of' : 'de'), ...name); i += 1 + name.length; continue; } } }
    // "Réveil 5h30 pour l'avion": I woke up, then the plane.
    if (/^(pour|for)$/.test(w(i)) && /^(l|le|the|my|mon|a)$/.test(w(i + 1)) && /^(avion|train|vol|flight|plane|bus|aeroport|airport)$/.test(w(i + 2)) && before(i, 6, /^(reveil|leve|levee|debout|up|woke|alarm)$/) && before(i, 6, /^\d/)) { t[i] = said(i, ',')[0]!; continue; }
    // "Réveil 5h30, muscu": at half past five, not five hours and a half.
    if (/^(reveil|reveille|reveillee|leve|levee|debout|alarme)$/.test(w(i)) && w(i - 1) !== 'pas' && num(i + 1) >= 3 && num(i + 1) <= 5 && HOURS.test(w(i + 2)) && clock(i + 1) && !/^(de|d|of|par|en|plus|avant|apres)$/.test(w(clock(i + 1)))) { t.splice(i + 1, 0, { ...said(i, 'a')[0]!, accent: true }); i = clock(i + 2) - 1; continue; }
    // "Rattrapé le cours d'hier (1h)": yesterday's class, today's hour.
    if (w(i) === 'd' && w(i + 1) === 'hier' && before(i, 8, /^(rattrape|relu|revu|recopie|refait|repris|appris)$/) && !SIGN.test(w(i - 1))) { t.splice(i, 2); i--; continue; }
    if (w(i) === 'yesterday' && w(i + 1) === 's' && before(i, 5, /^(up|rewatched|reviewed|reread|copied|revised|redid)$/)) { t.splice(i, 2); i--; continue; }
    // "Maths 90m": minutes. "Ran 800m", "4x100m": metres.
    if (w(i) === 'm' && t[i]!.glued && num(i - 1) >= 15 && num(i - 1) <= 240 && num(i - 1) % 5 === 0 && w(i - 2) !== 'x') { let a = i, b = i; while (a > 0 && !SIGN.test(w(a - 1))) a--; while (b < t.length && !SIGN.test(w(b))) b++; if (!t.slice(a, b).some((x) => /^(ran|run|running|sprints?|sprinted|swam|swim|swimming|intervals?|laps?|metres?|meters?|x|couru|course|courir|nage|natation|fractionne|walked|marche|from|away|high|climbed|row|rowed|rowing|butterfly|crawl|denivele)$/.test(x.w))) { t[i] = { ...t[i]!, w: 'min' }; continue; } }
    // "Then lol until 1", "lol 2h": the game, not a laugh.
    if (w(i) === 'lol' && (i === 0 || STOP.test(w(i - 1))) && (long(i + 1) || (/^(until|till|til|jusqu|from|de)$/.test(w(i + 1)) && clock(i + (w(i + 2) === 'a' ? 3 : 2), true)))) { t.splice(i, 0, ...said(i, 'played')); i++; continue; }
    // "New price 4€ per unit": a price, not money that moved. "Sold 10 at 4€ per unit": each.
    if (/^(per|la|par|each)$/.test(w(i)) && (/^(unit|unite|piece|item)$/.test(w(i + 1)) || w(i) === 'each') && /^(€|eur|euros?|\$)$/.test(w(i - 1)) && num(i - 2) >= 0) { let b = i - 2; while (b > 0 && !SIGN.test(w(b - 1))) b--; if (t.slice(b, i).some((x) => /^(sold|vendu|vendus|vendues|ventes?|sales?|bought|achete)$/.test(x.w))) { if (w(i) !== 'each') t.splice(i, 2, ...said(i, 'each')); continue; } if (w(i) !== 'each') { t.splice(i - 2, 4); i -= 3; continue; } }
    // "1h reading for class": work, not a novel.
    if (/^(reading|readings|lecture|lectures)$/.test(w(i)) && w(i) !== 'lectures') { let k = long(i + 1) || i + 1; if (/^(for|pour)$/.test(w(k)) && (/^(class|school|uni|university|college|lycee|fac)$/.test(w(k + 1)) || (/^(my|the|la|le|mes)$/.test(w(k + 1)) && /^(class|classes|cours|fac|lycee|seminar)$/.test(w(k + 2))))) { const e = k + (/^(my|the|la|le|mes)$/.test(w(k + 1)) ? 3 : 2); t.splice(k, e - k); t[i] = said(i, 'studied')[0]!; continue; } }
    // "Fixing a bug on my site", "coder le site", "updated the store": work for my business.
    { const own = (k: number) => /^(my|mon|ma|the|le|la|l)$/.test(w(k)) && /^(site|website|shop|store|boutique|startup|app|appli|saas)$/.test(w(k + 1)) && !/^(for|pour|de|of|du)$/.test(w(k + 2)); let k = 0;
      if (/^(code|coded|coding|coder|codais|updated|updating|redesigned|redesigning)$/.test(w(i)) && own(i + 1)) k = i + 1; else if (/^(fixing|fixed|debugging|debugged|debug|corrige|repare)$/.test(w(i))) for (let n = i + 1; n < i + 8 && !STOP.test(w(n)) && !k; n++) if (/^(on|of|for|sur|de|pour)$/.test(w(n)) && own(n + 1)) k = n + 1;
      if (k) { t.splice(i, k + 1 - i, ...said(i, 'worked', 'on', 'my')); i += 3; if (/^(boutique|appli)$/.test(w(i))) t[i] = said(i, 'shop')[0]!; continue; } }
    // "La commande d'un client, livré, payé 90€": what he paid me.
    if (/^(paye|payee|paid)$/.test(w(i)) && SIGN.test(w(i - 1)) && num(i + 1) > 0 && /^(€|eur|euros?|\$)$/.test(w(i + 2)) && end(i + 3) && before(i, 18, /^(client|cliente|customer)$/)) { t[i] = said(i, 'got')[0]!; continue; }
    // "Slept 8am to 2pm" after a night of work: six hours of sleep.
    if (/^(slept|dormi)$/.test(w(i))) { const a = /^(from|de)$/.test(w(i + 1)) ? i + 2 : i + 1, b = clock(a, true), c = b && /^(-|to|a|till|until)$/.test(w(b)) ? clock(b + 1, true) : 0, from = num(a), to = num(b + 1), day = c > 0 && ((i === 0 && /^(am|h)$/.test(w(b - 1))) || before(i, 14, /^(night|nights|nuit|restaurant)$/)), until = w(c - 1) === 'pm' || to <= 5 ? to % 12 + 12 : to; if (day && end(c) && from >= 5 && from <= 10 && until >= 12 && until <= 17 && until - from >= 4 && w(c - 1) !== 'am') { t.splice(a, c - a, ...said(a, String(until - from)), { ...said(a, 'h')[0]!, glued: true }); t[a] = { ...t[a]!, kind: 'number' }; i = a + 1; continue; } }
    // "Night shift 10-6": ten in the evening to six in the morning. "Morning shift 6-10": before noon.
    if (w(i) === 'shift' || (w(i) === 'garde' && w(i + 1) === 'de')) {
      const late = /^(night|nights|overnight|graveyard)$/.test(w(i - 1)) || (/^(de|du)$/.test(w(i + 1)) && /^(nuit|soir)$/.test(w(i + 2))), early = /^(morning|early)$/.test(w(i - 1)) || (/^(de|du)$/.test(w(i + 1)) && w(i + 2) === 'matin');
      let a = /^(de|du)$/.test(w(i + 1)) && /^(nuit|soir|matin)$/.test(w(i + 2)) ? i + 3 : i + 1; if (/^(from|de)$/.test(w(a))) a++;
      const b = clock(a, true), c = b && /^(-|to|a|till|until)$/.test(w(b)) ? clock(b + 1, true) : 0, from = num(a), to = num(b + 1);
      if ((late || early) && c && end(c) && !t.slice(a, c).some((x) => /^(am|pm)$/.test(x.w)) && (late ? from >= 6 && from <= 12 && to <= 9 : from >= 4 && from < 12 && to <= 12)) { if (late) { t[a] = { ...t[a]!, w: from === 12 ? '0' : String(from + 12) }; if (!/^(h|:)$/.test(w(a + 1))) t.splice(a + 1, 0, { ...t[a]!, w: 'h', kind: 'word', glued: true }); if (w(a - 1) !== 'from' && w(a - 1) !== 'de') t.splice(i + 1, a - i - 1); } else if (!t.slice(a, c).some((x) => /^h/.test(x.w))) { if (to < 12) t.splice(c, 0, ...said(b + 1, 'am')); else t.splice(c, 0, ...said(b + 1, 'pm')); t.splice(b, 0, ...said(a, 'am')); } }
      if (w(i) === 'shift' && /^(night|nights|overnight|graveyard|morning|early|late|evening)$/.test(w(i - 1)) && clock(i + 1, true)) { t.splice(i - 1, 1); i--; }
    }
    if (w(i) === 'shift' && !/^(work|my|a|the|long|h)$/.test(w(i - 1)) && clock(i + 1, true) && /^(-|to|a|till|until)$/.test(w(clock(i + 1, true)))) { t.splice(i, 1, ...said(i, 'worked', 'at', 'the', 'restaurant')); i += 3; continue; }
    if (/^(sommeil|sleep)$/.test(w(i)) && w(i + 1) === ':' && long(i + 2)) { t.splice(i, 2, ...said(i, 'slept')); continue; }
    // "Went to work 10-14", "au taf 10h-14h": a shift. "48€ cash": what I got for it.
    if ((w(i) === 'work' && w(i - 1) === 'to' && /^(went|go|gone|was)$/.test(w(i - 2))) || (/^(taf|boulot)$/.test(w(i)) && w(i - 1) === 'au')) { const from = /^(from|de)$/.test(w(i + 1)) ? i + 2 : i + 1, a = clock(from, true); if (a && /^(to|-|a|until|till)$/.test(w(a)) && clock(a + 1, true)) { const b = w(i) === 'work' ? i - 2 : i - 1; t.splice(b, i + 1 - b, ...said(b, 'worked', 'at', 'the', 'restaurant')); i = b + 3; continue; } }
    if (num(i) > 0 && /^(€|eur|euros?|\$|£)$/.test(w(i + 1)) && (w(i + 2) === 'cash' || (w(i + 2) === 'en' && /^(liquide|especes|cash)$/.test(w(i + 3)))) && (i === 0 || SIGN.test(w(i - 1)))) { t.splice(i, 0, ...said(i, 'got')); i += 3; continue; }
    // "Mal dormi 5h, maths 1h", "bad night (4h), maths 1h", "nuit pourrie, 4h": the hours of my night, never hours of maths.
    { const words = [w(i), w(i + 1)].join(' '), n = /^(mal|bien|peu|trop) dormi$/.test(words) || /^(bad|rough|short|terrible|awful|horrible|crap|shit|good|great|poor) (night|sleep|sleeping)$/.test(words) || /^nuit (pourrie|horrible|courte|agitee|affreuse|difficile|dure|naze|nulle|merdique|blanche|cool)$/.test(words) || /^(slept|sleeping) (badly|bad|poorly|terribly|well|ok|okay|great)$/.test(words) ? 2 : /^(dormi|slept)$/.test(w(i)) && w(i + 1) === '(' ? 1 : 0;
      if (n) { let k = i + n; while (/^(,|:|\(|de|only|just|que|seulement|like|genre|environ|about|with|avec)$/.test(w(k)) && k < i + n + 3) k++; const e = long(k), m = e ? num(k) * (MIN.test(w(k + 1)) ? 1 : 60) : 0; if (e && m >= 120 && m <= 720 && (end(e) || w(e) === ')')) { const length = t.slice(k, e), how = t.slice(i, i + n), rest = w(e) === ')' ? e + 1 : e; t.splice(i, rest - i, ...how, ...said(i, ',', 'slept'), ...length, ...(end(rest) ? [] : said(i, ','))); i += how.length + 1 + length.length; continue; } } }
    // "16h30-18h BU physique": the university library, not a drink.
    if (w(i) === 'bu' && (w(i - 1) === 'h' || (num(i - 1) >= 0 && /^(h|:|-|a|to)$/.test(w(i - 2)))) && (end(i + 1) || subject(i + 1))) { t[i] = said(i, 'library')[0]!; if (subject(i + 1)) t.splice(i, 1); continue; }
    // "Started at 8, finished at 6, only lunch break. Maths and physics": worked from 8 to 6.
    if (/^(started|commence)$/.test(w(i)) && (i === 0 || /^[.;!?]$/.test(w(i - 1)) || (/^(i|ai)$/.test(w(i - 1)) && (i < 3 || /^[.;!?]$/.test(w(i - 2)) || /^[.;!?]$/.test(w(i - 3))))) && /^(at|a)$/.test(w(i + 1)) && clock(i + 2, true)) {
      const a = clock(i + 2, true); let k = a; while (/^(,|and|et|i|j|ai|puis|then)$/.test(w(k))) k++;
      if (/^(finished|stopped|ended|fini|termine|arrete)$/.test(w(k)) && /^(at|a)$/.test(w(k + 1)) && clock(k + 2, true)) { let e = clock(k + 2, true); const from = t.slice(i + 2, a), to = t.slice(k + 2, e); let b = e; while (/^(,|\.|with|avec|only|just|juste|seulement|a|one|une)$/.test(w(b))) b++; if (/^(lunch|pause)$/.test(w(b))) { b++; while (/^(break|dej|dejeuner|midi)$/.test(w(b))) b++; if (end(b)) e = b; } while (/^[.]$/.test(w(e)) && subject(e + 1)) { t[e] = said(e, ',')[0]!; break; } t.splice(i, e - i, ...said(i, 'worked', 'from'), ...from, ...said(i, 'to'), ...to); i += 2 + from.length + to.length; for (let x = i; x < t.length && !/^[.;!?]$/.test(w(x)); x++) if (w(x) === 'all' && w(x + 1) === 'day' && end(x + 2)) { t.splice(x, 2); break; } continue; }
    }
    // "Lib 2-6", "at the library 2h", "à la bibli 2h": hours of work there.
    if (w(i) === 'lib' && (i === 0 || STOP.test(w(i - 1)) || /^(the|at|to|in|la)$/.test(w(i - 1)))) t[i] = said(i, 'library')[0]!;
    if (/^(library|bibliotheque|bibli)$/.test(w(i)) && /^(the|la)$/.test(w(i - 1)) && /^(at|in|a)$/.test(w(i - 2)) && (i === 2 || STOP.test(w(i - 3))) && long(i + 1)) { t.splice(i - 2, 2); i -= 2; continue; }
    // "12 000 pas": steps, not a "no".
    if (w(i) === 'pas' && num(i - 1) >= 500) { t[i] = said(i, 'steps')[0]!; continue; }
    // "Babysitting 3h et maths 1h", "0 alcohol and maths 1h": two things, each with its own words. "Maths et physique 2h" share theirs.
    if (/^(et|and|&|\+)$/.test(w(i)) && i > 0 && !SIGN.test(w(i - 1)) && !STOP.test(w(i - 1))) {
      const words = t.map((p) => p.w), act = (k: number): number => { const x = w(k) === 'foot' ? null : match(DICTIONARY, words, k); return w(k) === 'foot' || w(k) === 'shift' ? 1 : x && (x.sense.k === 'act' || x.sense.k === 'subject') ? x.words.length : 0; };
      const hours = (k: number): number => long(k) || (() => { let a = /^(from|de|at|a)$/.test(w(k)) ? k + 1 : k; a = clock(a, true); return a && /^(-|to|a|till|until)$/.test(w(a)) ? clock(a + 1, true) : 0; })();
      const name = act(i + 1), of = long(i + 1), verb = !name && /^(worked|bosse|travaille|studied|revised|revise|watched|regarde|read|lu|played|joue|did|fait)$/.test(w(i + 1)) && Array.from({ length: 6 }, (_, x) => i + 2 + x).some((k) => hours(k) > 0 && t.slice(i + 2, k).every((x) => !STOP.test(x.w) && x.kind === 'word')), theirs = name ? hours(i + 1 + name) : verb ? 1 : of && /^(de|d|of)$/.test(w(of)) ? act(of + 1) : 0;
      if (theirs) { let s = i; while (s > 0 && !STOP.test(w(s - 1))) s--; let topic = false, length = false; for (let x = s; x < i; x++) { if (act(x)) topic = true; const e = hours(x) || clock(x); if ((e && e <= i) || num(x) >= 0) length = true; } if (/^(10|15|20|25|30|35|40|45|50|90)$/.test(w(i - 1)) && topic && subject(i - 2)) { t.splice(i, 0, ...said(i - 1, 'min')); i++; length = true; } if ((length || !topic) && !t.slice(s, i).some((x) => /^(before|avant)$/.test(x.w))) { t[i] = said(i, ',')[0]!; continue; } }
    }
    // "1h de maths, noté 12/20": an hour of maths, and its mark.
    if (long(i) && /^(de|d|of)$/.test(w(long(i))) && (i === 0 || STOP.test(w(i - 1)))) { const e = long(i), n = subject(e + 1), a = e + 1 + n; if (n && w(a) === ',' && /^(note|notee|graded|marked)$/.test(w(a + 1))) { const length = t.slice(i, e), name = t.slice(e + 1, a); t.splice(i, a - i, ...name, ...length); i += a - i - 1; continue; } }
    // "Foot 18h-19h30": the game, once it has its hours.
    if (w(i) === 'foot' && !/^(my|left|right|sore|on|by|a|the|hurt|broke|mon|le)$/.test(w(i - 1)) && (long(i + 1) || (clock(i + 1) && /^(-|to|a)$/.test(w(clock(i + 1)))))) { t[i] = said(i, 'football')[0]!; continue; }
    // "5km run", "20 km bike ride", "5 km de course": one outing, and its distance.
    if (num(i) > 0 && /^(k|km|kms|kilometers?|kilometres?|miles?)$/.test(w(i + 1))) { let k = i + 2; if (/^(de|d|of|en|a)$/.test(w(k))) k++; const x = match(DICTIONARY, t.map((p) => p.w), k), n = w(k) === 'pied' || (w(k) === 'course' && w(k - 1) === 'de') ? 1 : x && x.sense.k === 'act' && x.sense.a === 'sport' ? x.words.length : 0; if (n && !(num(k + n) > 0 && w(k + n + 1) === ':')) { const name = w(k) === 'pied' ? said(k, 'marche') : w(k) === 'course' ? said(k, 'run') : t.slice(k, k + n), size = t.slice(i, i + 2); t.splice(i, k + n - i, ...name, ...size); i += name.length + 1; continue; } }
    // "1h with tom": time with a friend.
    if (long(i) && (i === 0 || STOP.test(w(i - 1))) && /^(with|avec)$/.test(w(long(i))) && someone(long(i) + 1) && end(long(i) + 2 + (/^(my|ma|mon|mes)$/.test(w(long(i) + 1)) ? 1 : 0))) { const e = long(i), length = t.slice(i, e), who = t.slice(e + 1, e + 2 + (/^(my|ma|mon|mes)$/.test(w(e + 1)) ? 1 : 0)); t.splice(i, length.length + 1 + who.length, ...said(i, 'saw'), ...who, ...length); i += who.length + length.length; continue; }
    // "Wasted 3 hours", "headache for 3h", "no phone for 3h", "late 20 min", "waited 40 min": lengths of their own, never of the thing told next.
    { const e = (k: number) => { const a = /^(for|like|pendant|depuis|since|about|environ|de|d|other|the|last|past)$/.test(w(k)) ? k + 1 : k, b = long(a); return b && end(b) && !/^(then|puis)$/.test(w(a)) ? b : 0; };
      if (/^(wasted|lost|perdu|gaspille|gache)$/.test(w(i)) && e(i + 1)) { const n = t.slice(long(i + 1) ? i + 1 : i + 2, e(i + 1)); t.splice(i, e(i + 1) - i, ...said(i, 'procrastinated'), ...n); i += n.length; continue; }
      if (/^(headache|migraine|tete|stomachache|nausea|cramps|crampes)$/.test(w(i)) && /^(for|pendant|depuis|since)$/.test(w(i + 1)) && e(i + 1)) { t.splice(i + 1, e(i + 1) - i - 1); continue; }
      if (/^(phone|tel|telephone|insta|tiktok|screens?|ecrans?|portable|games?|jeux)$/.test(w(i)) && /^(no|pas|sans|zero|aucun|de)$/.test(w(i - 1)) && (w(i - 1) !== 'de' || w(i - 2) === 'pas') && /^(for|pendant|depuis|since)$/.test(w(i + 1)) && e(i + 1)) { t.splice(i + 1, e(i + 1) - i - 1); continue; }
      if (/^(late|waited|waiting|attendu)$/.test(w(i)) && e(i + 1)) { t.splice(i + 1, e(i + 1) - i - 1); continue; } }
    if (w(i) === 'meeting' && (i === 0 || STOP.test(w(i - 1))) && (long(i + 1) ? end(long(i + 1)) : clock(i + 1))) { t[i] = said(i, 'reunion')[0]!; continue; }
    if (w(i) === 'lecture' && clock(i + 1, true) && w(clock(i + 1, true)) === 'to') { t[i] = said(i, 'class')[0]!; continue; }
    // "Energy 5/10", "stress 8/10": how I feel, not a mark.
    if (/^(energy|energie|stress|fatigue|tiredness|motivation|focus|anxiety|concentration|forme|douleur|pain)$/.test(w(i))) { const k = /^(:|at|a|level|niveau|is|was)$/.test(w(i + 1)) ? i + 2 : i + 1; if (num(k) >= 0 && w(k + 1) === '/' && num(k + 2) > 0) { t.splice(i + 1, k + 2 - i); continue; } }
    // "Class 2 to 4, dormi de 23h à 7h": the night, wherever I say it.
    if (/^(slept|dormi)$/.test(w(i)) && i > 0) { const a = /^(from|de)$/.test(w(i + 1)) ? i + 2 : i + 1, b = clock(a, true), c = b && /^(to|-|a|till|until)$/.test(w(b)) ? clock(b + 1, true) : 0, from = num(a), to = num(b + 1); let s = i; while (s > 0 && !SIGN.test(w(s - 1))) s--; if (c && end(c) && (from >= 21 || from <= 3 || (from >= 9 && from <= 12 && w(i) === 'slept')) && to >= 4 && to <= 12 && s > 0 && i - s <= 2) { const night = t.splice(s, c - s); t.splice(0, 0, ...night, ...(SIGN.test(w(s - 1)) ? t.splice(s - 1, 1) : said(0, ','))); i = c; continue; } }
    // "Late for physics": the class of physics.
    if (/^(late|retard)$/.test(w(i)) && /^(for|to|en|au)$/.test(w(i + 1)) && subject(i + 2)) { const e = i + 2 + subject(i + 2); if (!/^(class|lesson|lecture|homework|exam|test|cours|dm|devoir|lab)$/.test(w(e))) { t.splice(e, 0, ...said(e - 1, 'class')); i = e; continue; } }
    // "Spent my morning on tiktok", "matinée perdue sur insta": the morning is gone.
    if (w(i) === 'spent' && w(i + 1) === 'my' && /^(whole|entire)?$|^(morning|afternoon|evening|night|day)$/.test(w(i + 2)) && w(i + 2)) { t[i + 1] = said(i + 1, 'the')[0]!; continue; }
    if (/^(matinee|soiree|aprem|journee|midi)$/.test(w(i)) && /^(perdue?|gachee?|gaspillee?|foutue?|cramee?)$/.test(w(i + 1)) && /^(sur|devant|a)$/.test(w(i + 2))) { const a = w(i) === 'midi' && w(i - 1) === 'apres' ? i - 1 : i; const name = t.slice(a, i + 1); t.splice(a, i + 2 - a, ...said(a, 'perdu', w(i) === 'aprem' || a < i ? 'l' : 'la'), ...name); i = a + 1 + name.length; continue; }
    // "Chem lab went long, out at 6", "cours de physique, sorti à 18h": the class ends then.
    if (/^(out|sorti|sortie|finished|fini)$/.test(w(i)) && /^(at|a)$/.test(w(i + 1)) && clock(i + 2, w(i + 1) === 'at') && end(clock(i + 2, w(i + 1) === 'at'))) {
      let c = i; while (c > 0 && /^(,|and|et|then|puis|got|was|i|je|j|suis|only|finally|enfin)$/.test(w(c - 1))) c--; let s = c; while (s > 0 && !SIGN.test(w(s - 1)) && !/^(then|puis|ensuite)$/.test(w(s - 1))) s--;
      const one = t.slice(s, c), words = one.map((x) => x.w), hasClass = words.some((x, n) => /^(class|classes|lab|labs|lecture|lectures|school|cours|lycee|bahut|fac|uni|college|tp|td|amphi)$/.test(x) || match(DICTIONARY, words, n)?.sense.k === 'act' && (match(DICTIONARY, words, n)!.sense as { a?: string }).a === 'class');
      if (c < i && one.length && one.length <= 7 && hasClass && !one.some((x) => x.kind === 'number' || /^(no|pas|skipped|seche|missed|to|before|after|avant|apres)$/.test(x.w))) { t.splice(c, i + 2 - c, ...said(c, 'until')); i = c + 1; continue; }
    }
    // "The login page 2 to 6": a page of a site, and its hours.
    if (w(i) === 'page' && /^(login|landing|home|web|sales|product|about|contact|shop|checkout|signup|instagram|insta|facebook|etsy|notion)$/.test(w(i - 1)) && num(i + 1) > 0 && num(i + 1) <= 24 && /^(to|-|a|until|till)$/.test(w(i + 2)) && num(i + 3) > 0 && num(i + 3) <= 24) { t.splice(i, 1, ...said(i, 'website', 'from')); i += 4; continue; }
    // "Maths ex 5 to 12", "questions 1 to 10", "exos 5 à 12", "chapters 3 to 5": numbers of a book, not hours.
    if (/^(ex|exo|exos|exercises?|exercices?|questions?|q|problems?|problemes?|pages?|p|chapters?|chapitres?|chap|ch|numeros?)$/.test(w(i))) { const a = w(i + 1) === '.' ? i + 2 : i + 1; if (num(a) > 0 && /^(to|-|a|through|until|till)$/.test(w(a + 1)) && num(a + 2) > num(a) && !clockSign(a + 1) && !clockSign(a + 3)) t.splice(i + 1, a + 2 - i); if (/^(ex|exs)$/.test(w(i)) && (end(i + 1) || long(i + 1) || num(i + 1) > 0 || /^(half|done|of|de|on|for)$/.test(w(i + 1)))) t[i] = { ...t[i]!, w: 'exercises' }; }
    // "Read a chapter of my book 1h": one thing.
    if (/^chapters?|chapitres?$/.test(w(i)) && /^(of|de)$/.test(w(i + 1)) && /^(my|a|the|mon|un|ma)$/.test(w(i + 2)) && /^(book|novel|livre|roman)$/.test(w(i + 3)) && before(i, 4, /^(read|reading|lu|lire)$/)) { t.splice(i, 2); if (/^(a|one|un)$/.test(w(i - 1))) t.splice(i - 1, 1); continue; }
    // "Prépa interro d'info 1h", "prep for the maths test 1h": revising, not the test itself.
    if (/^(prepa|prep|prepping|prepped|preparing|preparation)$/.test(w(i))) { let k = i + 1; while (/^(for|the|my|a|du|de|la|l|le|d|mon|ma|un|une|tomorrow|s)$/.test(w(k))) k++; const from = k; k += subject(k); if (TEST.test(w(k))) { t.splice(i, from - i, ...said(i, 'revised', 'for', 'my')); continue; } }
    // "11€/h", "10€ de l'heure": times the hours I said just before; without them, not an amount.
    if (/^(€|eur|euros?|\$|£)$/.test(w(i)) && num(i - 1) > 0) {
      const k = w(i + 1) === '/' && /^(h|hr|hour|heure)$/.test(w(i + 2)) ? i + 3 : /^(an|per|a)$/.test(w(i + 1)) && w(i + 2) === 'hour' ? i + 3 : w(i + 1) === 'de' && w(i + 2) === 'l' && w(i + 3) === 'heure' ? i + 4 : /^par$/.test(w(i + 1)) && w(i + 2) === 'heure' ? i + 3 : 0; if (!k || before(i, 8, /^(each|chacun|chacune)$/)) continue;
      let minutes = 0; for (let b = i - 2; b >= Math.max(0, i - 12) && !/^[.;!?]$/.test(w(b)) && !minutes; b--) { const e = long(b); if (e) minutes = num(b) * (MIN.test(w(b + 1)) ? 1 : 60) + (e === b + 3 ? num(b + 2) : 0); else { const m = clock(b, true); if (m && /^(-|to|a|till|until)$/.test(w(m)) && clock(m + 1, true)) minutes = ((num(m + 1) - num(b) + 24) % 12 || 12) * 60; } }
      if (minutes) t.splice(i - 1, k - i + 1, ...said(i - 1, String(Math.round((num(i - 1) * minutes) / 60)), '€')); else t.splice(i, k - i);
      continue;
    }
    // "6h total: 3 maths 2 physics 1 chem": the parts of the total.
    if (num(i) > 0 && /^(h|hours?|heures?)$/.test(w(i + 1)) && !(t[i + 2]?.glued && num(i + 2) >= 0)) {
      let k = i + 2; while (/^(total|in|of|au|en|tout|work|study|studying|travail|today)$/.test(w(k))) k++;
      if (/^[:,=]$/.test(w(k)) || (w(k) === '-' && k > i + 2)) { const parts: Token[] = []; let sum = 0, n = 0, m = k + 1; while (num(m) > 0 && subject(m + 1)) { const e = m + 1 + subject(m + 1); if (n++) parts.push(...said(m, ',')); parts.push(t[m]!, ...said(m, 'h'), ...t.slice(m + 1, e)); sum += num(m); m = e; while (/^(,|and|et|\+|&)$/.test(w(m)) && num(m + 1) > 0) m++; } if (n >= 2 && Math.abs(sum - num(i)) < 0.01) { t.splice(i, m - i, ...parts); i += parts.length - 1; continue; } }
    }
    // "Gym skipped", "maths lecture missed", "cours de maths séché": the verb goes first, or it would count as done.
    if (/^(skipped|missed|seche|sechee|zappe|zappee|loupe|loupee)$/.test(w(i)) && (end(i + 1) || /^(because|cause|cuz|coz|car|parce|too|trop|again|today|encore)$/.test(w(i + 1)))) { let s = i; while (s > 0 && !STOP.test(w(s - 1)) && i - s < 6) s--; const was = /^(was|got|completely|totally)$/.test(w(i - 1)) ? 1 : 0; if (i - s - was >= 1 && (s === 0 || STOP.test(w(s - 1))) && !/^(i|j|je|we|on|have|ai|he|she|they|il|elle|had|nearly|almost)$/.test(w(s)) && !t.slice(s, i).some((x) => x.kind === 'number')) { t.splice(i - was, 1 + was); t.splice(s, 0, ...said(s, 'skipped')); continue; } }
    // "Call w mum 30 min", "appel avec tom": a call I made.
    if (/^(call|appel|facetime|facetimed|skype|zoom)$/.test(w(i)) && /^(with|avec)$/.test(w(i + 1)) && someone(i + 2)) { const from = /^(phone|video|a|un|quick|long)$/.test(w(i - 1)) ? 1 : 0; let k = i + 2; const who = someone(k); if (/^(my|ma|mon|mes)$/.test(w(k))) k++; k++; t.splice(i - from, k - i + from, ...said(i, 'called', 'my', who === 'family' ? 'mum' : 'friend')); i -= from; continue; }
    // "The etsy shop": mine, nobody buys anything there.
    if (/^(etsy|shopify|vinted)$/.test(w(i)) && /^(shop|store|boutique)$/.test(w(i + 1))) { const a = /^(the|my|an|a|our|la|ma|une)$/.test(w(i - 1)) ? 1 : 0; t.splice(i - a, 2 + a, ...said(i, 'my', 'shop')); i += 1 - a; continue; }
    // "Printed 6 tees 1h": things to sell, like posters.
    if (/^(printed|imprime)$/.test(w(i)) && /^(tees?|tshirts?|t|shirts?|hoodies?|mugs?|caps?|casquettes?|stickers?|totes?|flyers?|labels?|etiquettes?)$/.test(w(i + 1 + (num(i + 1) > 0 ? 1 : 0)))) { const q = i + 1 + (num(i + 1) > 0 ? 1 : 0), k = q + (w(q) === 't' ? 2 : 1); if (long(k)) { t.splice(i, k - i, ...said(i, 'printed', 'posters')); continue; } }
    // "Printed 6 tees 1h": six is not an hour, and the hour is the work.
    if (/^(printed|made|sewed|painted|crafted|engraved|imprime|fabrique|cousu|peint)$/.test(w(i)) && num(i + 1) > 0 && /^[a-z]{3,}s$/.test(w(i + 2)) && !HOURS.test(w(i + 2)) && !MIN.test(w(i + 2)) && long(i + 3)) { t.splice(i + 1, 1); continue; }
    // "Revised cs 3h, parsing + past paper": the paper is in the three hours.
    if (w(i) === 'past' && /^papers?$/.test(w(i + 1)) && /^(\+|and|&)$/.test(w(i - 1)) && end(i + 2)) { let s = i; while (s > 0 && !/^[.;!?]$/.test(w(s - 1)) && i - s < 9) s--; if (t.slice(s, i).some((_, k) => long(s + k)) && t.slice(s, i).some((_, k) => subject(s + k))) { t.splice(i - 1, 3); i -= 2; continue; } }
    // "Problem sheet 4 done, took 2h".
    if (/^(done|finished|fini|finie)$/.test(w(i))) { const k = w(i + 1) === ',' ? i + 2 : i + 1; if ((w(k) === 'took' || w(k) === 'pris') && long(k + (w(k + 1) === 'me' ? 2 : 1))) { t.splice(i, k - i + (w(k + 1) === 'me' ? 2 : 1)); continue; } }
    // "Saw a friend 2h", "vu un pote": one friend is time with friends.
    if (/^(saw|met|seen|visited|vu|vue|retrouve|rejoint)$/.test(w(i)) && /^(a|an|one|my|un|une|mon|ma)$/.test(w(i + 1))) { const k = /^(good|old|best|close|bon|bonne|vieux|vieil|vieille|meilleur|meilleure)$/.test(w(i + 2)) ? i + 3 : i + 2; if (/^(friend|mate|buddy|bestie|ami|amie|pote|copain|copine)$/.test(w(k)) && !/^(s|play|perform|in|on|dans|sur|jouer)$/.test(w(k + 1)) && !someone(k + 1)) { t.splice(i + 1, k - i, ...said(i + 1, 'friends')); continue; } }
    if (/^(saw|met|vu)$/.test(w(i)) && /^(the|my|our|les|mes)$/.test(w(i + 1)) && /^(lads?|boys|girls|guys|gang|crew|squad|mates|gars|filles|potes|copains|copines)$/.test(w(i + 2)) && (end(i + 3) || long(i + 3) || clock(i + 3))) { t.splice(i + 1, 2, ...said(i + 1, 'friends')); continue; }
    // "Un pote est passé 2h", "des amis sont venus": they came to see me.
    if (/^(pote|potes|ami|amie|amis|amies|copain|copine|copains|copines|voisin|voisine)$/.test(w(i)) && /^(est|sont)$/.test(w(i + 1)) && /^(passe|passee|passes|passees|venu|venue|venus|venues)$/.test(w(i + 2)) && !subject(i + 3)) { const a = /^(un|une|des|mon|ma|mes|deux)$/.test(w(i - 1)) ? 1 : 0; let k = i + 3; if (/^(a|chez)$/.test(w(k)) && /^(la|moi)$/.test(w(k + 1))) k += w(k + 2) === 'maison' ? 3 : w(k + 1) === 'moi' ? 2 : 0; t.splice(i - a, k - i + a, ...said(i, 'saw', 'friends')); i += 1 - a; continue; }
    // "Date 2h": an evening with somebody, not a day of the calendar.
    if (w(i) === 'date' && (long(i + 1) || (/^(with|avec)$/.test(w(i + 1)) && (someone(i + 2) || /^(my|ma|mon|her|him)$/.test(w(i + 2))))) && (i === 0 || STOP.test(w(i - 1)) || /^(a|had|on|first|second|hot|cute)$/.test(w(i - 1)))) { const a = /^(a|on|first|second|hot|cute)$/.test(w(i - 1)) ? 1 : 0; t.splice(i - a, 1 + a, ...said(i, 'saw', 'friends')); i += 1 - a; continue; }
    // "Tiktok 1h dans mon lit", "scrolling in my bed": in bed, said shorter.
    if (/^(in|dans|on)$/.test(w(i)) && /^(my|the|le|mon)$/.test(w(i + 1)) && /^(bed|lit)$/.test(w(i + 2)) && before(i, 6, /^(scrolled|scrolling|scrolle|scroller|scroll|tiktok|insta|instagram|youtube|reels|phone|tel|telephone|portable)$/)) t.splice(i, 3, ...said(i, 'in', 'bed'));
    // "Tiktok in bed 1h": for an hour, not at one o'clock.
    if (/^(bed|lit)$/.test(w(i)) && /^(in|au)$/.test(w(i - 1)) && num(i + 1) <= 3 && w(i + 2) === 'h' && end(long(i + 1)) && /^(scrolled|scrolling|scrolle|scroller|scroll|tiktok|insta|instagram|youtube|reels|phone|tel|telephone|portable)$/.test(w(i - 2))) { const n = t.splice(i + 1, long(i + 1) - i - 1); t.splice(i - 1, 0, ...n); i += n.length; continue; }
    // "45 min de téléphone au lit", "an hour of phone": on my phone. "De téléphone avec maman" is a call; "2h de tel" may be one, and Zeus asks.
    if (/^(phone|tel|telephone|portable)$/.test(w(i)) && /^(de|of)$/.test(w(i - 1)) && ([3, 4].some((n) => long(i - n) === i - 1) || (HOURS.test(w(i - 2)) && /^(an?|une|demi)$/.test(w(i - 3)))) && !/^(with|avec|a|to|calls?|cases?)$/.test(w(i + 1)) && (w(i) !== 'tel' || (/^(in|au|dans|on)$/.test(w(i + 1)) && /^(bed|lit)$/.test(w(i + 2)) || (w(i + 1) === 'dans' && w(i + 3) === 'lit')))) { t.splice(i - 1, 2, ...said(i, 'on', 'my', 'phone')); i += 1; continue; }
    // "Phone in bed 1h": on my phone.
    if (/^(phone|tel|telephone)$/.test(w(i)) && /^(in|on|dans)$/.test(w(i + 1)) && /^(my|the|le|mon)$/.test(w(i + 2)) && /^(bed|lit)$/.test(w(i + 3))) t.splice(i + 2, 1);
    if (/^(phone|tel|telephone)$/.test(w(i)) && (i === 0 || STOP.test(w(i - 1))) && /^(in|on|au|dans)$/.test(w(i + 1)) && /^(bed|sofa|couch|lit|canape)$/.test(w(i + 2))) { t.splice(i, long(i + 3) ? 3 : 1, ...said(i, 'on', 'my', 'phone')); i += 2; continue; }
    // "Call maman 15 min": the call was mine.
    if (/^(call|facetime|facetimed|skyped|ftd)$/.test(w(i)) && (i === 0 || STOP.test(w(i - 1))) && someone(i + 1)) { const my = /^(my|ma|mon)$/.test(w(i + 1)) ? 1 : 0; t.splice(i, 2 + my, ...said(i, 'called', 'my', someone(i + 1) === 'family' ? 'mum' : 'friend')); i += 2; continue; }
    // "Called my coach 10 min", "call with supplier", "5 restaurants called 1h30".
    if (/^(called|call|phoned|appele|appel|rang|visio|visioconf|zoom)$/.test(w(i))) {
      let k = i + 1; while (/^(with|avec|my|the|a|an|mon|ma|le|la|un|une|our|potential|new)$/.test(w(k)) && k < i + 4) k++; const n = num(k) > 0 && !clockSign(k + 1) ? 1 : 0;
      const about = /^(suppliers?|fournisseurs?|investors?|investisseurs?|customers?|partners?|restaurants?|cafes?|shops?|prospects?|companies|agencies|printer|imprimeur)$/.test(w(k + n)) ? 'client' : !n && /^(coach|teacher|prof|professor|boss|landlord|bank|banque|insurance|assurance|proprio|proprietaire|mutuelle|patron)$/.test(w(k)) ? 'admin' : '';
      if (about) { t.splice(i, k + n + 1 - i, ...(about === 'client' ? said(i, 'client', 'call') : said(i, 'paperwork'))); continue; }
      if (num(i - 2) > 0 && /^(suppliers?|fournisseurs?|customers?|restaurants?|cafes?|shops?|prospects?|companies|agencies|clients?)$/.test(w(i - 1)) && (end(i + 1) || long(i + 1))) { t.splice(i - 2, 3, ...said(i - 2, 'client', 'call')); i--; continue; }
    }
    // "Courses 30 min": the French word, food for the house. Nobody has a class of half an hour.
    if (w(i) === 'courses' && (i === 0 || STOP.test(w(i - 1))) && long(i + 1) && (MIN.test(w(i + 2)) || num(i + 1) === 1)) { t.splice(i, 1, ...said(i, 'groceries')); continue; }
    // "All day on the client site 7h", "worked on it 7h": how long, not when.
    if (num(i) >= 5 && num(i) <= 12 && w(i + 1) === 'h' && end(i + 2) && !/^(a|at|from|de|des|jusqu|til|till|until|vers|around|to|by|before|avant|apres|after|since|depuis|le|the)$/.test(w(i - 1))) { let s = i; while (s > 0 && !STOP.test(w(s - 1)) && i - s < 9) s--; const c = t.slice(s, i).map((x) => x.w).join(' '); if (/^(all day|toute la journee)\b|\b(all day|toute la journee)$|^(i |j ai |on a )?(worked|bosse|travaille|spent)\b/.test(c) && !t.slice(s, i).some((x) => x.kind === 'number')) { t.splice(i, 2, { ...t[i]!, w: String(num(i) * 60) }, { ...t[i + 1]!, w: 'min' }); if (/^(all day|toute la journee)\b/.test(c)) t.splice(s, c.startsWith('all') ? 2 : 3); continue; } }
    if (num(i) >= 5 && num(i) <= 12 && w(i + 1) === 'h' && /^(worked|bosse|travaille)$/.test(w(i - 1)) && t[i + 2]?.kind === 'word' && !/^(aujourd|today|a|to|till|til|until|jusqu)$/.test(w(i + 2))) { t.splice(i, 2, { ...t[i]!, w: String(num(i) * 60) }, { ...t[i + 1]!, w: 'min' }); continue; }
    // "Handed in the worksheet": it left my hands, and took no time.
    if ((/^(handed|turned|sent)$/.test(w(i)) && w(i + 1) === 'in') || (/^(rendu|submitted)$/.test(w(i)) && (i === 0 || /^([.,;!?]|ai|i|and|et|puis|then)$/.test(w(i - 1))) && /^(my|the|mon|ma|le|la)$/.test(w(i + 1)))) { let k = i + 1; while (k < t.length && !STOP.test(w(k)) && !t[k]!.kind.startsWith('num') && k - i < 8) k++; if (end(k) && t.slice(i, k).some((x) => /^(worksheet|sheet|homework|hw|essay|report|assignment|project|coursework|dm|devoir|devoirs|rapport|fiche|dissertation|expose|copie|paper|lab)$/.test(x.w))) { t.splice(i, k - i); i--; continue; } }
    // "Match vs Lyon won 72-65, scored 14": I played it.
    if (/^(match|game)$/.test(w(i)) && (/^(vs|v|versus|against|contre)$/.test(w(i + 1)) || (/^(won|lost|gagne|perdu)$/.test(w(i + 1)) && num(i + 2) >= 0)) && (i === 0 || /^([.,;!?]|then|puis|et|and|played|joue|basketball|football|rugby|handball|volleyball|hockey|tennis|big|first|home|away|our|my|the|le|un|a|mon)$/.test(w(i - 1))) && !before(i, 4, /^(watched|watching|regarde|saw|vu|tv|screen|stream)$/)) {
      let k = i + 1; while (k < t.length && !/^[.,;!?]$/.test(w(k)) && !long(k) && !clock(k) && !/^(at|a|from|de|then|puis|and|et)$/.test(w(k)) && k - i < 7) k++; if (w(k) === ',' && /^(scored|marque|got)$/.test(w(k + 1)) && num(k + 2) >= 0) { k += 3; while (/^(points?|pts?|goals?|buts?|tries)$/.test(w(k))) k++; }
      if (k > i + 1) { t.splice(i + 1, k - i - 1); if (i === 0 || STOP.test(w(i - 1))) t.splice(i, 1, ...said(i, 'training')); continue; }
    }
    // "Lab writeup done 1h", "emmas birthday til 1:30".
    if (/^(write ?up|writeup|writeups)$/.test(w(i)) || (w(i) === 'write' && w(i + 1) === 'up')) { const two = w(i) === 'write' ? 2 : 1, a = /^(lab|tp)$/.test(w(i - 1)) ? 1 : 0; t.splice(i - a, two + a, ...(a ? said(i, 'lab', 'report') : said(i, 'report'))); i += a ? 0 : 0; continue; }
    if (/^(birthday|bday|wedding|party)$/.test(w(i)) && /^[a-z]{3,}s$/.test(w(i - 1)) && FIRST.has(w(i - 1).slice(0, -1)) && !FIRST.has(w(i - 1))) { t.splice(i - 1, 2, ...said(i - 1, 'birthday', 'party')); continue; }
    // "2k till 11": the game, not two kilometres.
    if (w(i) === '2' && w(i + 1) === 'k' && (/^(until|till|til|jusqu|with|avec)$/.test(w(i + 2)) || (long(i + 2) && num(i + 2) <= 5 && HOURS.test(w(i + 3)))) && !before(i, 3, /^(ran|run|running|couru|swam|nage|natation|walk|walked|jog)$/)) { t.splice(i, 2, ...said(i, 'fifa')); continue; }
    if (/^(coworking|cowork|coworked)$/.test(w(i))) { t.splice(i, 1, ...said(i, 'worked')); continue; }
    if (/^(scrimmage|scrimmages|scrimmaged|shootaround|shoot-around)$/.test(w(i))) { t.splice(i, 1, ...said(i, 'practice')); continue; }
    if (w(i) === 'game' && w(i + 1) === 'day' && (i === 0 || STOP.test(w(i - 1)))) { t.splice(i, 2, ...said(i, 'training')); continue; }
    // "Partiel de maths révisé 2h": I revised for it.
    if (TEST.test(w(i))) { const s = /^(de|d|of|in|en)$/.test(w(i + 1)) ? i + 2 : i + 1, n = subject(s); let k = s + n; if (n && /^(bien|pas|mal|well)$/.test(w(k)) && w(k) !== 'pas') k++; if (n && /^(revise|revised|prepare|prepared|prep|prepa|studied|bosse|travaille)$/.test(w(k)) && long(k + 1)) { const name = t.slice(s, s + n); t.splice(i, k + 1 - i, ...said(i, 'revised'), ...name); i += n; continue; } }
    // "5k run 26:10", "10k 52 min", "parkrun 24:30": how long I ran, not a time of day.
    if (w(i) === 'parkrun') { t.splice(i, 1, ...said(i, 'ran', '5', 'k')); continue; }
    if (num(i) > 0 && /^(k|km|kms)$/.test(w(i + 1)) && !before(i, 4, /^(swam|swim|swimming|nage|natation|bike|biked|cycled|cycling|velo|rode|ride|walked|walk|marche|hike|hiked|rando|km|k)$/)) {
      let k = i + 2; if (/^(run|race|jog|course|footing|en|in)$/.test(w(k))) k++; const said_ = /^(in|en)$/.test(w(k)) || /^(in|en)$/.test(w(k - 1)); if (/^(in|en)$/.test(w(k))) k++;
      const pace = num(k) / num(i), clocked = num(k) >= 3 && num(k) < 60 && w(k + 1) === ':' && num(k + 2) < 60 && pace >= 2.6 && pace <= 12 && (said_ || num(k) > 23), timed = MIN.test(w(k + 1)) && pace >= 2.6 && pace <= 14;
      const own = before(i, 5, /^(ran|run|running|couru|cours|course|footing|jog|jogged|jogging|race|sprint)$/) && !(i > 0 && STOP.test(w(i - 1)));
      if (clocked || (timed && !own)) { t.splice(k, clocked ? 3 : 2, ...said(k, String(num(k)), 'min')); if (k > i + 2) t.splice(i + 2, k - i - 2); if (!own && (i === 0 || STOP.test(w(i - 1)) || /^(a|did|fait|un|easy|quick|slow)$/.test(w(i - 1)))) { t.splice(i, 0, ...said(i, 'ran')); i++; } i += 3; continue; }
    }
    // "Library 11 to 4, parsing + past paper q1-3": what I did in those hours.
    if (w(i) === 'past' && /^papers?$/.test(w(i + 1)) && /^(\+|and|&)$/.test(w(i - 1))) { let s = i - 1; while (s > 0 && !/^[.;!?]$/.test(w(s - 1)) && i - s < 16) s--; let k = i + 2; while (k < t.length && !STOP.test(w(k)) && k - i < 7) k++; if (t.slice(s, i).some((_, y) => num(s + y) > 0 && /^(to|-|a)$/.test(w(s + y + 1)) && num(s + y + 2) > 0) && !t.slice(i, k).some((_, y) => long(i + y)) && t.slice(s, i).some((x) => /^(library|bibliotheque|bu|cdi|studied|revised|revision|study|revise|bosse)$/.test(x.w))) { t.splice(i - 1, k - i + 1); i -= 2; continue; } }
    // "The exam was brutal, slept after": not the night.
    if (w(i) === 'slept' && i > 0 && w(i + 1) === 'after' && (end(i + 2) || (/^(that|it|class|school|lunch|work)$/.test(w(i + 2)) && end(i + 3)))) { t.splice(i, end(i + 2) ? 2 : 3, ...said(i, 'nap')); continue; }
    if (w(i) === 'code' && w(i + 1) === 'de' && w(i + 2) === 'la' && w(i + 3) === 'route') { t.splice(i, 4, ...said(i, 'driving', 'lesson')); i++; continue; }
    if (w(i) === 'cinoche') { t.splice(i, 1, ...said(i, 'cine')); continue; }
    if (/^dej$/.test(w(i)) && /^(famille|en|avec|chez|midi)$/.test(w(i + 1)) && w(i - 1) !== 'petit') { t.splice(i, 1, ...said(i, 'dejeuner')); continue; }
    // "1h de foot avec les cousins": one cousin or five.
    if (w(i) === 'avec' && /^(les|mes|nos|des)$/.test(w(i + 1)) && /^(cousins|cousines|freres|soeurs|neveux)$/.test(w(i + 2)) && before(i, 6, /^(foot|football|basket|tennis|ping|velo|piscine|natation|rando|ski|jeux|jeu|fifa|badminton|volley|rugby)$/)) { t.splice(i + 1, 2, ...said(i + 1, 'mon', 'cousin')); i += 2; continue; }
    // "Gave 2 lessons 40€", "donné 2 cours de maths, 40€", "gave 3 maths lessons": given by me, not a class I sat in, nor work of mine in maths.
    if (/^(gave|given|donne)$/.test(w(i)) && num(i + 1) >= 1 && num(i + 1) <= 6) { const a = i + 2 + subject(i + 2); if (/^(lessons?|cours|lecons?)$/.test(w(a))) { const b = /^(de|d|of|in)$/.test(w(a + 1)) ? (subject(a + 2) ? a + 2 + subject(a + 2) : /^soutien$/.test(w(a + 2)) ? a + 3 : a + 1) : a + 1; let k = b; while (k < t.length && !/^[.;!?]$/.test(w(k)) && k - i < 12) k++; if (!t.slice(b, k).some((x, y) => clockSign(b + y) || /^(chacun|chacune|each|a|aux?|to)$/.test(x.w))) { const n = t[i + 1]!; t.splice(i, b - i, ...said(i, 'gave', 'lessons'), n, ...said(i, 'h')); i += 3; continue; } } }
    // "Donné 2 cours de soutien 40€", and no length anywhere: an hour each.
    if (/^(gave|given|donne|did|fait|taught)$/.test(w(i)) && num(i + 1) >= 1 && num(i + 1) <= 5 && /^(lessons?|cours|tutoring)$/.test(w(i + 2)) && !(w(i) === 'fait' && w(i + 3) !== 'de')) { let k = i + 3; while (k < t.length && !/^[.;!?,]$/.test(w(k)) && k - i < 12) k++; if (t.slice(i, k).some((x) => /^(€|euros?|eur|\$|£|soutien|quid|tutoring|particuliers?)$/.test(x.w)) && !t.slice(i + 3, k).some((_, y) => clockSign(i + 3 + y))) { t.splice(i + 2, 0, ...said(i + 2, 'h', w(i) === 'donne' || w(i) === 'fait' ? 'de' : 'of')); i += 4; continue; } }
    // "Skipped 9am, gym legs": the class of that hour.
    if (/^(skipped|missed)$/.test(w(i)) && clock(i + 1) && end(clock(i + 1)) && !/^(until|till|to)$/.test(w(i - 1))) { t.splice(i + 1, clock(i + 1) - i - 1, ...said(i + 1, 'class')); i++; continue; }
    // "Sunday roast at mums", "dinner at nans".
    if (/^(at|to)$/.test(w(i)) && /^(mums|moms|dads|nans|grans|nanas|grandmas|grandpas)$/.test(w(i + 1))) { t.splice(i + 1, 1, ...said(i + 1, 'my', 'parents')); if (w(i - 1) === 'roast') t[i - 1] = { ...t[i - 1]!, w: 'lunch' }; i += 2; continue; }
    // "Marché de créateurs 9h-17h", "craft market 9-5": I sold there. Never a walk of eight hours.
    if (w(i) === 'marche' && w(i + 1) === 'de' && /^(createurs?|createurs|artisans?)$/.test(w(i + 2))) { t.splice(i, 3, ...said(i, 'my', 'shop')); continue; }
    if (w(i) === 'market' && /^(craft|artisan|flea|makers?|street|farmers?)$/.test(w(i - 1))) { t.splice(i - 1, 2, ...said(i - 1, 'my', 'shop')); continue; }
    if (w(i) === 'market' && /^(christmas|xmas)$/.test(w(i - 1))) { t.splice(i - 1, 2, ...said(i - 1, 'marche', 'de', 'noel')); i += 1; continue; }
    // "Netflix 2 eps": episodes, not a gym class.
    if (w(i) === 'eps' && (num(i - 1) > 0 || /^(few|some|of|couple|quelques)$/.test(w(i - 1)) || w(i + 1) === 'of')) { t[i] = said(i, 'episodes')[0]!; continue; }
    if (w(i) === 'ill' && /^(bit|little|feel|feeling|felt|very|really|so|quite|pretty|still|kinda|been|totally)$/.test(w(i - 1))) { t[i] = said(i, 'sick')[0]!; continue; }
    // "Boulot sur mon site 2h", "gros taf sur mon dm": worked on it.
    if (/^(boulot|taf)$/.test(w(i)) && w(i + 1) === 'sur') { const big = /^(gros|petit|du|un)$/.test(w(i - 1)) ? 1 : 0; t[i] = said(i, 'travaille')[0]!; if (/^(le|la)$/.test(w(i + 2)) && /^(site|boutique)$/.test(w(i + 3))) t[i + 2] = said(i + 2, 'mon')[0]!; if (big) t.splice(--i, 1); continue; }
    // "Commandé des chaussures 90€", "ordered new shoes 90€": I paid. "Un client a commandé", "3 commandes": I am paid. A pizza stays a meal.
    if (/^(commande|ordered)$/.test(w(i)) && (i === 0 || /^([.,;!?:]|et|and|then|puis|i|also|aussi|ai|just|today|finally|enfin)$/.test(w(i - 1))) && (w(i) === 'ordered' ? !(num(i + 1) > 0 && t.slice(i, i + 9).some((x) => /^(shop|store|business)$/.test(x.w))) && !/^(in|by|from)$/.test(w(i + 1)) : /^(un|une|des|du|mon|ma|mes|le|la|les|deux|trois)$/.test(w(i + 1)) || num(i + 1) > 0) && t.slice(i, i + 10).some((x) => /^(€|eur|euros?|\$|£)$/.test(x.w))) {
      let food = false; for (let k = i + 1; k < i + 5 && k < t.length; k++) { const x = match(DICTIONARY, t.map((p) => p.w), k); if ((x?.sense.k === 'act' && x.sense.a === 'meal') || /^(food|pizzas?|sushis?|burgers?|kebabs?|takeaway|takeout|tacos)$/.test(w(k))) food = true; }
      if (!food && !/^(food|pizza|sushi|burger|kebab)$/.test(w(i + 2))) { t[i] = said(i, w(i) === 'ordered' ? 'bought' : 'achete')[0]!; continue; }
    }
    // "Physique 14h-16h, pause, repris jusqu'à 18h", "then back to it until 1": the same subject again.
    const again = /^(repris|resumed|restarted)$/.test(w(i)) ? i + 1 : w(i) === 'back' && /^(to|at)$/.test(w(i + 1)) && /^(it|work)$/.test(w(i + 2)) ? i + 3 : w(i) === 'started' && w(i + 1) === 'again' ? i + 2 : 0;
    if (again && (/^(until|till|til|jusqu|from|at|for|after|apres|pendant|de|a|vers)$/.test(w(again)) || num(again) > 0)) { let s = i - 1; while (s >= 0 && !(subject(s) && !/^(class|cours|lecture|exam|ds)$/.test(w(s - 1)))) s--; if (s >= 0) { const name = t.slice(s, s + subject(s)).map((x) => x.w); t.splice(i, again - i, ...said(i, 'studied', ...name)); i += name.length; continue; } }
    // "Beers with the boys til 1": one in the night.
    if (/^(beers?|drinks|bieres?|pints?|verres|apero)$/.test(w(i))) { let k = i + 1; while (k < i + 6 && !STOP.test(w(k)) && !/^(til|till|until|jusqu)$/.test(w(k))) k++; if (/^(til|till|until)$/.test(w(k)) && num(k + 1) <= 5 && end(k + 2)) t.splice(k + 2, 0, ...said(k + 1, 'am')); }
    // "Studied 2 to 5, mostly maths, bit of physics": the two share these hours.
    if (/^(mostly|mainly|surtout)$/.test(w(i)) && subject(i + 1)) { let k = i + 1 + subject(i + 1); const cut = k; while (/^(,|and|et|with|avec|a|un|also|some)$/.test(w(k))) k++; if (/^(bit|little|peu)$/.test(w(k)) && /^(of|de)$/.test(w(k + 1)) && subject(k + 2) && (/^(,|to|-)$/.test(w(i - 1)) || num(i - 1) >= 0)) { t.splice(cut, k + 2 - cut, ...said(cut, 'and')); t.splice(i, 1); } }
  }
  for (let i = 0; i < t.length; i++) {
    const saw = /^(saw|seen|met|vu|vue|retrouve)$/.test(w(i)), call = /^(called|phoned|appele)$/.test(w(i)); if (!saw && !call) continue;
    if (call && /^(a|un|une)$/.test(w(i + 1)) && /^(friend|mate|pote|ami|amie)$/.test(w(i + 2))) { t.splice(i, 3, ...said(i, 'called', 'my', 'friend')); continue; }
    const who = someone(i + 1); if (!who) continue; let k = i + 1; for (;;) { if (/^(my|ma|mon|mes)$/.test(w(k))) k++; k += w(k) === 'grands' ? 2 : 1; if (/^(,|and|et|&)$/.test(w(k)) && someone(k + 1)) k++; else break; }
    if (!end(k) && !long(k) && !/^(for|pendant|today|yesterday|hier|tonight|this|ce|cet|cette|after|apres|before|avant|aujourd|in|vite|quickly|earlier)$/.test(w(k)) && !(/^(at|a|vers|around|from|de)$/.test(w(k)) && clock(k + 1, true))) continue;
    t.splice(i, k - i, ...(call ? said(i, 'called', 'my', who === 'family' ? 'mum' : 'friend') : who === 'family' ? said(i, 'went', 'to', 'see', 'my', 'mum') : said(i, 'saw', 'friends')));
  }
  const body = (k: number): boolean => k >= 0 && /^(body|muscle)$/.test(match(DICTIONARY, t.map((p) => p.w), k)?.sense.k ?? '');
  /** From 0:00 to 5:59, when nothing of the day was told before it: the night that ended this morning. */
  const atNight = (k: number, first: number): void => { const e = clock(k, true); if (!e || num(k) > 5 || /^(am|pm)$/.test(w(e - 1)) || /^(am|pm|on|for|pour|pendant)$/.test(w(e)) || t.slice(0, first).some((x) => x.kind === 'number') || t.slice(e, e + 8).some((x) => /^(woke|up|reveil|reveille|reveillee|leve|levee)$/.test(x.w))) return; if (w(e - 1) === 'h') t.splice(e - 1, 1, ...said(e - 1, 'am')); else t.splice(e, 0, ...said(k, 'am')); };
  for (let i = 0; i < t.length; i++) {
    // "2 students, 5 to 6 and 6:15 to 7:15, at 20€ each": two lessons, 40€.
    const head = /^(students|pupils|eleves)$/.test(w(i)) ? i - 1 : w(i) === 'particuliers' && w(i - 1) === 'cours' ? i - 2 : -1;
    if (head >= 0) {
      const n = num(head) || { two: 2, three: 3, four: 4, deux: 2, trois: 3, quatre: 4 }[w(head)] || 0, hours: Token[][] = []; let k = i + 1; while (/^(today|aujourd|hui|this|evening|afternoon|ce|cet|aprem|soir|,|:|from|de|at|a)$/.test(w(k))) k++;
      for (;;) { let a = k; while (/^(from|de)$/.test(w(a))) a++; const m = clock(a, true); if (!m || !/^(-|to|a|till|until)$/.test(w(m))) break; const e = clock(m + 1, true); if (!e) break; hours.push(t.slice(a, e)); k = e; if (/^(,|and|et|then|puis)$/.test(w(k)) && clock(/^(from|de)$/.test(w(k + 1)) ? k + 2 : k + 1, true)) k++; else break; }
      let p = k; while (/^(,|at|a|for|pour|paid|payes?)$/.test(w(p))) p++; const price = num(p) > 0 && /^(€|euros?|balles)$/.test(w(p + 1)) ? num(p) * (/^(each|chacun|chacune|l|per|par)$/.test(w(p + 2)) ? n : 1) : 0;
      if (n >= 2 && hours.length) { const e = price ? Math.min(t.length, p + (/^(l|per|par|en|in)$/.test(w(p + 2)) ? 4 : /^(each|chacun|chacune|total|altogether)$/.test(w(p + 2)) ? 3 : 2)) : k, made = hours.flatMap((h, x) => [...(x ? said(i, ',') : []), ...said(i, 'gave', 'a', 'lesson'), ...h]); t.splice(head, e - head, ...made, ...(price ? said(i, ',', 'earned', String(price), '€') : [])); i = head + made.length; continue; }
    }
    // "No phone all day": the whole day belongs to the phone I did not touch, not to the thing said before.
    if (/^(no|zero|0|pas|aucun|aucune)$/.test(w(i)) && (end(i - 1) || i === 0)) { let k = i + 1; while (!end(k) && k < i + 6 && !(w(k) === 'all' && w(k + 1) === 'day') && !(w(k) === 'toute' && w(k + 1) === 'la')) k++; const n = w(k) === 'all' && w(k + 1) === 'day' ? 2 : w(k) === 'toute' && w(k + 2) === 'journee' ? 3 : 0; if (n && k > i + 1) t.splice(k, n); }
    // "Scrolled an hour in bed": just before I sleep, unless it was the morning.
    if (((w(i) === 'in' && w(i + 1) === 'bed') || (w(i) === 'au' && w(i + 1) === 'lit')) && /^(scrolled|scrolling|scrolle|scroller|scroll|tiktok|insta|instagram|youtube|reels|phone|tel|telephone|netflix)$/.test(w([1, 2, 3, 4, 5].map((n) => i - n).find((k) => !/^(a|an|une?|for|pendant|on|my|sur|mon)$/.test(w(k)) && !HOURS.test(w(k)) && !MIN.test(w(k)) && !(num(k) > 0)) ?? -1))) {
      let a = i, b = i; while (a > 0 && !SIGN.test(w(a - 1))) a--; while (b < t.length && !SIGN.test(w(b))) b++; const line = t.slice(a, b);
      if (!line.some((x) => /^(morning|matin|woke|wake|waking|reveil|reveille|reveillee|levee?|still|encore|until|till|jusqu|sick|malade|afternoon|aprem|noon|midi)$/.test(x.w)) && !line.some((_, n) => /^(at|from|de|a|vers|to|-)$/.test(line[n - 1]?.w ?? '') && line[n]!.kind === 'number')) { t.splice(i, 2, ...said(i, 'before', 'bed')); continue; }
    }
    // "Maths 1h then physics 45 then cs 30", "yoga 20 min and stretching 10": minutes, once a length was said.
    if (/^(10|15|20|25|30|35|40|45|50|90)$/.test(w(i)) && end(i + 1) && t[i - 1]?.kind === 'word' && !MIN.test(w(i - 1)) && (num(i) >= 25 ? /* "Chem 15" may be a grade. */ ['act', 'subject'] : ['act']).includes(match(DICTIONARY, t.map((p) => p.w), i - 1)?.sense.k ?? '')) { let a = i - 1; while (a > 0 && !/^[.;!?]$/.test(w(a - 1))) a--; if (t.slice(a, i - 1).some((_, n) => long(a + n) > 0)) { t.splice(i + 1, 0, ...said(i, 'min')); i++; continue; } }
    // "Anki 15 min physics 30 cards": cards of physics, a quarter of an hour.
    if (w(i) === 'anki' && long(i + 1) && subject(long(i + 1))) { const a = long(i + 1), n = subject(a); t.splice(i + 1, a + n - i - 1, ...t.slice(a, a + n), ...t.slice(i + 1, a)); continue; }
    // "10€ each and one for 4€".
    if (/^(and|et)$/.test(w(i)) && /^(one|another|un|une)$/.test(w(i + 1)) && /^(for|at|a|pour)$/.test(w(i + 2)) && num(i + 3) > 0 && w(i + 4) === '€' && before(i, 3, /^(each|chacun|chacune|€)$/)) { t.splice(i + 1, 2); continue; }
    // "Pomodoro 4x25 maths": a hundred minutes.
    if (/^(pomodoros?|pomo)$/.test(w(i))) { const k = num(i + 1) > 0 ? i + 1 : num(i - 1) > 0 ? -1 : 0; if (k > 0 && w(k + 1) === 'x' && num(k + 2) > 0) { const m = num(k) * num(k + 2); if (m <= 600) { t.splice(i, k + 3 - i + (MIN.test(w(k + 3)) ? 1 : 0), ...said(i, String(m), 'min', 'of')); continue; } } }
    // "Reporté au 12 janvier": the day, not noon.
    if (/^(au|to)$/.test(w(i)) && /* "3 to 7 july" are two days */ !before(i, 3, /^\d+$/) && num(i + 1) >= 1 && num(i + 1) <= 31 && /^(january|february|march|april|may|june|july|august|september|october|november|december|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)$/.test(w(i + 2))) { t[i] = said(i, w(i) === 'au' ? 'le' : 'on')[0]!; continue; }
    if (w(i) === 'foot' && /^(played|play|playing)$/.test(w(i - 1))) { t[i] = said(i, 'football')[0]!; continue; }
    // "Knee and ankle pain", "my wrist and my knee hurt", "mal au genou, au dos et à la cheville": each of them.
    if (body(i) && /^(and|et|,)$/.test(w(i + 1))) { const k = /^(my|the)$/.test(w(i + 2)) ? i + 3 : i + 2; if (body(k) && /^(pain|pains|hurts?|aches?|hurting|aching)$/.test(w(k + 1))) { t.splice(i + 1, 1, ...said(i, 'hurts', ',')); i += 2; continue; } }
    if (/^(et|,|and)$/.test(w(i)) && body(i - 1) && before(i, 5, /^(mal|douleurs?)$/) && /^(au|aux|a)$/.test(w(i + 1))) { const k = /^(la|l)$/.test(w(i + 2)) ? i + 3 : i + 2; if (body(k)) { t.splice(i, 1, ...said(i, ',', 'mal')); i++; continue; } }
    // The names of an injury: "shin splints", "torticolis", "claquage à la cuisse", "entorse cheville", "mal en bas du dos".
    if (w(i) === 'shin' && /^(splints?|pain)$/.test(w(i + 1))) { t.splice(i, 2, ...said(i, 'my', 'shin', 'hurts')); i += 2; continue; }
    if (/^(periostite|torticolis|lumbago)$/.test(w(i))) { if (w(i - 1) === 'de' && w(i - 2) === 'plus') { t.splice(i - 1, 1); i--; } t.splice(i, 1, ...said(i, 'mal', 'au', { periostite: 'tibia', torticolis: 'cou', lumbago: 'dos' }[w(i)]!)); i += 2; continue; }
    // "Broke my wrist", "je me suis cassé le poignet", "broken toe".
    if (/^(broke|broken|casse|cassee|fractured)$/.test(w(i))) { const k = /^(my|le|la|un|une|l|a|the)$/.test(w(i + 1)) ? i + 2 : i + 1, b = match(DICTIONARY, t.map((p) => p.w), k); if (b?.sense.k === 'body' && !/^(tete|head|pied|feet|foot)$/.test(w(k))) { t.splice(i, k - i, ...said(i, 'mal', 'au')); i++; continue; } }
    if (w(i) === 'stiff' && w(i + 1) === 'neck') { t.splice(i, 2, ...said(i, 'my', 'neck', 'hurts')); i += 2; continue; }
    if (/^(claquage|dechirure|elongation|contracture|entorse|foulure|fracture)$/.test(w(i))) { let k = i + 1; while (/^(musculaire|a|au|aux|la|le|l|du|de|des|dans)$/.test(w(k))) k++; if (match(DICTIONARY, t.map((p) => p.w), k)?.sense.k === 'body') { t.splice(i, k - i, ...said(i, 'mal', 'au')); i++; continue; } }
    if (w(i) === 'mal' && /^(en|au|dans)$/.test(w(i + 1))) { const k = w(i + 2) === 'le' ? i + 3 : i + 2; if (w(k) === 'bas' && w(k + 1) === 'du' && w(k + 2) === 'dos') { t.splice(i + 1, k + 2 - i, ...said(i, 'au', 'dos')); i += 2; continue; } }
    if (w(i) === 'mal' && w(i + 1) === 'aux' && w(i + 2) === 'cotes') { t[i + 2] = said(i, 'ribs')[0]!; continue; }
    if (/^(lombaires?)$/.test(w(i)) && (w(i + 1) === 'en' || w(i - 1) === 'aux')) { t[i] = said(i, 'dos')[0]!; if (w(i + 1) === 'en' && /^(feu|vrac|compote|miettes)$/.test(w(i + 2))) t.splice(i, 3, ...said(i, 'mal', 'au', 'dos')); continue; }
    if (/^(genou|epaule|dos|cheville|poignet|coude|mollet|cuisse|hanche|tendon|ischio)$/.test(w(i)) && w(i + 1) === 'qui' && /^(tire|lance|brule)$/.test(w(i + 2))) { const b = w(i); t.splice(i, 3, ...said(i, 'mal', 'au', b)); i += 2; continue; }
    // "Courbatures aux jambes": yesterday's work, not a session of today.
    if (/^courbatures?$/.test(w(i)) && /^(aux|au|a|dans|des|partout)$/.test(w(i + 1))) { let k = i + 1; while (!end(k)) k++; t.splice(i + 1, k - i - 1); continue; }
    // One arm that hurts is an injury; "my arms hurt" is yesterday's session.
    if (/^(arm|hands)$/.test(w(i)) && /^(hurts?|aches?|hurting|aching)$/.test(w(i + 1))) { t.splice(i, 2, ...said(i, 'mal', 'au', w(i) === 'arm' ? 'bras' : 'main')); i += 2; continue; }
    if (w(i) === 'arm' && /^(my|left|right|sore)$/.test(w(i - 1))) { t[i] = said(i, 'arms')[0]!; continue; }
    if (/^(lats?|traps|trapezes?|dorsaux)$/.test(w(i)) && (/^(my|sore|aux|au|mes)$/.test(w(i - 1)))) { t[i] = said(i, /^(lats?|dorsaux)$/.test(w(i)) ? 'back' : 'neck')[0]!; continue; }
    // "My foot hurts": not the football.
    if (w(i) === 'foot' && /^(my|left|right|sore)$/.test(w(i - 1))) { t[i] = said(i, 'feet')[0]!; continue; }
    // "New exam: cs on january 20", "nouveau contrôle: anglais le 20 janvier": the two points only introduce it.
    if (w(i) === ':' && /^(exam|test|controle|ds|partiel|midterm|quiz|interro)$/.test(w(i - 1)) && subject(i + 1)) { const n = subject(i + 1), k = i + 1 + n, on = /^(on|le|this|next|in|mardi|lundi|mercredi|jeudi|vendredi|samedi|tomorrow|demain)$/.test(w(k)) || (/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|fev|avr|mai|juin|juil|aout)/.test(w(k)) && num(k + 1) > 0) || DAY.test(w(k)); if (on) { t.splice(i, 1); if (/^(new|nouveau|nouvelle|nouvel)$/.test(w(i - 2))) t.splice(i - 2, 1); i--; continue; } }
    // "Cancelled: the physics test of monday".
    if (/^(cancelled|canceled|annule|annulee)$/.test(w(i)) && w(i + 1) === ':' && (i === 0 || end(i - 1))) { let k = i + 2; while (k < t.length && !SIGN.test(w(k))) k++; t.splice(k, 0, ...said(i, 'is', 'cancelled')); t.splice(i, 2); continue; }
    // "Endormi vers 3h", "couldn't sleep until 3": that was last night.
    if (/^(endormie?|asleep)$/.test(w(i)) && /^(vers|a|at|around|qu)$/.test(w(i + 1)) && clock(i + (w(i + 1) === 'qu' ? 3 : 2), true) && !before(i, 3, /^(fell|falling|not)$/)) { t.splice(i, w(i + 1) === 'qu' ? 3 : 2, ...said(i, 'fell', 'asleep', 'at')); i += 2; atNight(i + 1, i - 2); continue; }
    if (w(i) === 'sleep' && /^(until|till|before)$/.test(w(i + 1)) && clock(i + 2, true) && before(i, 3, /^(couldn|couldnt|cant|can|didn|didnt)$/)) { let k = i; while (k > 0 && !end(k - 1) && i - k < 4) k--; t.splice(k, i + 2 - k, ...said(i, 'fell', 'asleep', 'at')); i = k + 2; atNight(i + 1, 0); continue; }
    if (w(i) === 'fell' && w(i + 1) === 'asleep' && /^(at|around)$/.test(w(i + 2))) { i += 2; atNight(i + 1, i - 2); continue; }
    // "72 kg, up 0.5", "71,5 kg ce matin": what I weigh, when nothing before it was lifted.
    if (num(i) >= 40 && num(i) <= 160 && /^(kg|kgs|kilos?)$/.test(w(i + 1)) && i === 0 && (SIGN.test(w(i + 2)) || i + 2 >= t.length || /^(this|ce|today|aujourd|on|sur)$/.test(w(i + 2))) && !/^\d/.test(w(i + 3)) && !t.slice(i, i + 8).some((x) => /^(reps?|sets?|series|squat|bench|deadlift|rowing|curls?|x)$/.test(x.w))) { t.splice(i, 0, ...said(i, 'weight')); i += 2; continue; }
    // "Nuit de 6h30": how long I slept.
    if (w(i) === 'nuit' && w(i + 1) === 'de' && long(i + 2) && num(i + 2) >= 2 && num(i + 2) <= 13 && (num(i + 2) >= 3 && num(i + 2) < 7 && end(long(i + 2)) /* a short night counts, even next to its wake-up */ || !t.slice(i, i + 9).some((x) => /^(reveil|reveille|reveillee|leve|levee|debout)$/.test(x.w)))) { t.splice(i, 2, ...said(i, 'dormi')); continue; }
    // "13 en physique au contrôle de lundi": a grade that came back, not an exam on monday.
    if (num(i) >= 0 && num(i) <= 20 && /^(en|in)$/.test(w(i + 1)) && subject(i + 2) && /^(au|a|in|on)$/.test(w(i + 2 + subject(i + 2)))) { let k = i + 3 + subject(i + 2); while (/^(l|the|le|la|dernier)$/.test(w(k))) k++; if (/^(controle|ds|interro|partiel|examen|test|exam|dm|eval|evaluation)$/.test(w(k))) { let e = k + 1; if (/^(de|d|from|of|on)$/.test(w(e)) && DAY.test(w(e + 1))) e += 2; if (/^(dernier|last)$/.test(w(e))) e++; if (end(e)) { const a = i; t.splice(i + 2 + subject(i + 2), e - i - 2 - subject(i + 2)); if (!/^(eu|got|had)$/.test(w(a - 1))) t.splice(a, 0, ...said(a, 'got')); i++; continue; } } }
    // "DM de maths à rendre pour mardi, bossé 1h dessus": one hour of maths.
    if (w(i) === 'a' && w(i + 1) === 'rendre' && /^(pour|le|avant)$/.test(w(i + 2)) && DAY.test(w(i + 3))) { t.splice(i, 4); if (w(i) === ',' && /^(bosse|travaille)$/.test(w(i + 1)) && long(i + 2) && w(long(i + 2)) === 'dessus') { t.splice(long(i + 2), 1); t.splice(i + 1, 1); } i--; continue; }
    // "Homework for monday: exercises 3 to 7 in maths": one thing.
    if (/^(homework|devoirs?|dm)$/.test(w(i)) && /^(for|pour)$/.test(w(i + 1)) && DAY.test(w(i + 2)) && w(i + 3) === ':') { let k = i + 4; while (!end(k) && !subject(k)) k++; if (subject(k)) { t.splice(i, 4); i--; continue; } }
    // "Taught maths to my neighbour": a lesson that I gave.
    if (w(i) === 'taught' && subject(i + 1) && w(i + 1 + subject(i + 1)) === 'to' && !/^(brother|sister|cousins?|mum|mom|dad|son|daughter|friends?)$/.test(w(i + 3 + subject(i + 1)))) { t.splice(i, 1 + subject(i + 1), ...said(i, 'gave', 'a', 'lesson')); continue; }
    // "A tutoring session with my physics teacher": I am the student.
    if (w(i) === 'tutoring' || (w(i) === 'cours' && /^particuliers?$/.test(w(i + 1)))) { let k = i + 1; while (k < i + 8 && !SIGN.test(w(k)) && !/^(teacher|prof|professeur|professor|tutor)$/.test(w(k))) k++; if (/^(teacher|prof|professeur|professor|tutor)$/.test(w(k)) && t.slice(i, k).some((x, n) => /^(with|avec)$/.test(x.w) && /^(my|mon|ma|un|a|le)$/.test(w(i + n + 1)))) { t.splice(i, w(i + 1) === 'session' || w(i) === 'cours' ? 2 : 1, ...said(i, 'revision')); continue; } }
    if (/^(paid|paye)$/.test(w(i)) && /^(the|my|la|ma)$/.test(w(i + 1)) && /^(invoice|facture)$/.test(w(i + 2)) && before(i, 3, /^(client|customer|he|she|they|il|elle)$/)) { t.splice(i + 1, 2); continue; }
    // "Invoice sent 120€": not paid yet. "Courses 23€": food.
    if (/^(invoice|facture)$/.test(w(i)) && /^(sent|envoyee)$/.test(w(i + 1)) && num(i + 2) > 0 && w(i + 3) === '€') { t.splice(i, 2, ...said(i, 'sent', 'an', 'invoice', 'of')); i += 3; continue; }
    if (w(i) === 'courses' && num(i + 1) > 0 && w(i + 2) === '€') { t[i] = said(i, 'shopping')[0]!; continue; }
    // "Up late around 10": when I got up. "Up late until 2" is my night.
    if (w(i) === 'up' && w(i + 1) === 'late' && /^(around|at|about|like)$/.test(w(i + 2)) && clock(i + 3, true)) { t.splice(i, 2, ...said(i, 'woke', 'up')); continue; }
    // "2 to 5 with breaks", "avec des pauses": still two to five.
    if (/^(with|avec)$/.test(w(i)) && i > 0) { let k = i + 1; while (/^(some|a|few|lots|of|many|short|small|des|plein|de|quelques|petites?)$/.test(w(k))) k++; if (/^(breaks|pauses)$/.test(w(k)) && k > i) { t.splice(i, k + 1 - i); i--; continue; } }
    // "Le train avait 1h de retard donc…", "the train was 1h late so…": an hour of nobody's work.
    if (/^(avait|a|was|is|were)$/.test(w(i)) && long(i + 1)) { const e = long(i + 1), late = w(e) === 'late' ? e + 1 : w(e) === 'de' && w(e + 1) === 'retard' ? e + 2 : 0; if (late) { let b = i; while (b > 0 && /^(le|la|l|the|my|mon|train|bus|tram|metro|rer)$/.test(w(b - 1))) b--; t.splice(b, late - b, ...said(i, 'late')); i = b; if (/^(so|donc)$/.test(w(i + 1))) t.splice(i + 1, 1, ...said(i, ',')); continue; } }
    // "Mais ça marche enfin", "il marche": nobody walks.
    if (w(i) === 'marche' && /^(ca|il|elle|code|algo|site|programme|script|qui|tout)$/.test(w(i - 1)) && !long(i + 1)) { t[i] = said(i, 'works')[0]!; continue; }
    // "Bibliothèque jusqu'à 19h", "library until 7": I worked there.
    if (/^(library|bibliotheque|biblio|bibli|cdi)$/.test(w(i)) && (i === 0 || STOP.test(w(i - 1)) || /^(the|la|a|au)$/.test(w(i - 1)) && (i === 1 || STOP.test(w(i - 2)))) && (/^(until|till|til)$/.test(w(i + 1)) || (w(i + 1) === 'jusqu' && w(i + 2) === 'a')) && clock(i + (w(i + 1) === 'jusqu' ? 3 : 2), true)) { t.splice(i, 1, ...said(i, ...(w(i) === 'library' ? ['studied', 'at', 'the', 'library'] : ['bosse', 'a', 'la', 'bibliotheque']))); i += 3; continue; }
    // "Il a signé pour 200€", "he signed for 200€": a client pays.
    if (/^(signe|signed)$/.test(w(i)) && /^(pour|for)$/.test(w(i + 1)) && num(i + 2) > 0 && /^(€|euros?|eur|\$|£|bucks|quid)$/.test(w(i + 3))) { t.splice(i, 2, ...said(i, 'client', 'paid')); let a = i; while (a > 0 && /^(il|elle|a|ont|ils|he|she|they|has|have|and|et|client|customer)$/.test(w(a - 1))) a--; t.splice(a, i - a, ...said(i, ',')); i = a + 2; continue; }
    // "40 min + 20 min": one hour.
    if (w(i) === '+' && MIN.test(w(i - 1)) && num(i - 2) > 0 && num(i + 1) > 0 && MIN.test(w(i + 2))) { t[i - 2] = { ...t[i - 2]!, w: String(num(i - 2) + num(i + 1)) }; t.splice(i, 3); i--; continue; }
    // "Extinction 22h45", "extinction des feux à 23h": my bed.
    if (w(i) === 'extinction' && (clock(i + 1) || /^(a|vers|des)$/.test(w(i + 1)))) { let k = i + 1; while (/^(des|feux|lumieres|a|vers)$/.test(w(k))) k++; if (clock(k)) { t.splice(i, k - i, ...said(i, 'couche', 'a')); i++; continue; } }
    // "Insomnie jusqu'à 4h": asleep at four. "La tête dans le cul toute la journée": tired, not an activity.
    if (w(i) === 'insomnie' && w(i + 1) === 'jusqu' && w(i + 2) === 'a' && clock(i + 3)) { t.splice(i, 3, ...said(i, 'endormi', 'a')); i++; continue; }
    if (w(i) === 'tete' && w(i + 1) === 'dans' && w(i + 2) === 'le' && /^(cul|pate|gaz|brouillard)$/.test(w(i + 3))) { let k = i + 4; if (/^(toute|tout)$/.test(w(k))) k += 3; t.splice(i, Math.min(k, t.length) - i, ...said(i, 'fatigue')); continue; }
    // "Reread the physics lesson": revision.
    if (/^(reread|rereading)$/.test(w(i))) { t[i] = said(i, 'revised')[0]!; continue; }
    // "J'ai fini les 3 chapitres que je devais relire, ça m'a pris 1h45": one thing, and its length.
    if (/^(que|qu|i)$/.test(w(i)) && before(i, 7, /^(fini|finished|relu|lu|read|fait|did|done|termine)$/)) { const fr = w(i) !== 'i', k = fr ? (w(i + 1) === 'je' && /^(devais|dois)$/.test(w(i + 2)) ? i + 3 : 0) : /^(had|needed)$/.test(w(i + 1)) && w(i + 2) === 'to' ? i + 3 : 0; if (k && /^(relire|lire|faire|finir|revoir|rendre|apprendre|reread|read|do|finish|review|learn|hand)$/.test(w(k))) { t.splice(i, k + 1 - i); i--; continue; } }
    if ((w(i) === 'ca' && w(i + 1) === 'm' && w(i + 2) === 'a' && w(i + 3) === 'pris') && long(i + 4) && i > 1) { const sign = SIGN.test(w(i - 1)) ? i - 1 : i; t.splice(sign, i + 4 - sign, ...said(i, 'pendant')); i = sign; continue; }
    // "2 annales de maths (3h), corrigé (1h)", "corrected them 1h": of the same subject.
    if (/^(corrige|corrected)$/.test(w(i))) { let k = i + 1; while (/^(les|them|it|le|la|tout|,)$/.test(w(k)) || (w(k) === '(')) k++; while (w(k) === 'in' || w(k) === 'the' || w(k) === 'afternoon' || w(k) === 'evening' || w(k) === '(') k++; let n = i - 1; while (n > 0 && n > i - 24 && !subject(n)) n--; if (long(k) && subject(n)) { const about = t.slice(n, n + subject(n)).map((x) => ({ ...x, glued: false })), more = t.slice(i + 1, k).filter((x) => /^(in|the|afternoon|evening)$/.test(x.w)); let b = i; while (b > 0 && !SIGN.test(w(b - 1)) && b > i - 6) b--; t.splice(i, k - i, ...said(i, 'revised'), ...about, ...more); if (b > 0 && w(b - 1) === ',') t[b - 1] = said(b - 1, '.')[0]!; i += about.length + more.length; continue; } }
    // "2h de taf" after "fini le chapitre sur les intégrales," is the length of the chapter: the reader knows that one.
    // "2h de taf", "2h of work for monday": my studies. "Taf de 18h à 22h" is a job.
    if (/^(taf|taff|travail)$/.test(w(i)) && /^(de|d)$/.test(w(i - 1)) && ownHour(i) && (end(i + 1) || (w(i + 1) === 'pour' && DAY.test(w(i + 2))))) { t.splice(i, w(i + 1) === 'pour' ? 3 : 1, ...said(i, 'revisions')); continue; }
    // "Préparé le colis 30 min", "a customer ordered 4 cases, packed them 30 min": the work of my shop.
    if (/^(packed|emballe|prepare|envoye|shipped)$/.test(w(i)) && (/^(them|it)$/.test(w(i + 1)) || (/^(le|les|la)$/.test(w(i + 1)) && /^(colis|commandes?|paquets?)$/.test(w(i + 2)))) && before(i, 20, /^(ordered|orders?|commande|commandes|customer|client|clients|customers|etsy|vinted|boutique|shop)$/)) { t.splice(i, /^(them|it)$/.test(w(i + 1)) ? 2 : 3, ...said(i, 'packed', 'orders')); i++; continue; }
    // "Cours 14h 16h salle 17h 18h", "cours 9h midi": from, to. "Class, 14h, 16h" is not one thing.
    if (t[i]!.kind === 'number' && i > 0 && t[i - 1]!.kind === 'word' && !/^(a|at|vers|around|about|de|from|jusqu|until|till|to|par|entre|between|pendant|for|avant|apres|before|after|des|x)$/.test(w(i - 1))) { const a = clock(i); if (a && w(a - 1) !== 'min' && (clock(a) > 0 || /^(midi|noon|minuit|midnight)$/.test(w(a))) && (num(a) > num(i) || t[a]!.kind === 'word')) { const e = clock(a) || a + 1; if (e >= t.length || t[e]!.kind !== 'number' || t[e + 1]?.w !== 'h') { t.splice(a, 0, ...said(a, '-')); t[a]!.kind = 'sign'; i = a + 1; continue; } } }
    if (w(i) === 'salle' && clock(i + 1) && !/^(la|en|de|une|ma|cette)$/.test(w(i - 1)) && i > 0) { t[i] = said(i, 'muscu')[0]!; continue; }
    // "Trou 10-12 (anki 20 min)", "free 10-12 (anki 20 min)": twenty minutes, at ten.
    if (/^(trou|free|perm|permanence|gap|pause|break)$/.test(w(i)) && num(i + 1) > 0) { const a = clock(i + 1, true), b = w(a) === '-' ? clock(a + 1, true) : 0; if (b && t[b]?.kind === 'word' && !STOP.test(w(b))) { let e = b; while (!end(e)) e++; const inner = t.slice(b, e); if (inner.some((_, n) => long(b + n))) { const h = num(i + 1), from = t.slice(i + 1, a), fr = /^(trou|perm|permanence|pause)$/.test(w(i)), at = [...said(i, fr ? 'a' : 'at'), ...from, ...(a === i + 2 ? said(i, fr ? 'h' : h >= 7 && h < 12 ? 'am' : 'pm') : [])]; t.splice(i, e - i, ...inner, ...at); i += inner.length + at.length - 1; continue; } } }
    // "1h de vélo pour aller chez un pote, resté là-bas jusqu'à 19h", "stayed there until 7": with this friend.
    if (/^(reste|restee|stayed)$/.test(w(i)) && (w(i + 1) === 'there' || (w(i + 1) === 'la' && /^(-|bas|jusqu)$/.test(w(i + 2))) || /^(jusqu|until|till)$/.test(w(i + 1))) && before(i, 12, /^(pote|potes|ami|amie|amis|friend|friends|copain|copine)$/)) { let k = i + 1; while (/^(there|la|-|bas)$/.test(w(k))) k++; if (/^(jusqu|until|till)$/.test(w(k))) { t.splice(i, k - i, ...said(i, w(i) === 'stayed' ? 'friends' : 'amis')); continue; } }
    // "Boulot de 18h à 22h30 au mcdo": where I work, not what I ate.
    if (/^(au|at|chez)$/.test(w(i)) && /^(mcdo|mcdonalds?|kfc|subway|starbucks|quick)$/.test(w(i + 1)) && before(i, 12, /^(boulot|taf|taff|job|shift|bosse|worked|travaille|service)$/)) { let b = i; while (b > 0 && !SIGN.test(w(b - 1))) b--; if (t.slice(b, i).some((x) => /^(boulot|taf|taff|job|shift|bosse|worked|travaille|service)$/.test(x.w)) && t.slice(b, i).some((x) => x.kind === 'number')) { t.splice(i, 2); i--; continue; } }
    // "Football with my cousins 2 to 5": the football is from two to five.
    if (/^(with|avec)$/.test(w(i)) && /^(my|mes|mon|ma)$/.test(w(i + 1)) && /^(cousins?|cousines?|brothers?|sisters?|freres?|soeurs?)$/.test(w(i + 2)) && i > 0) { const k = [i - 1, i - 2].find((x) => match(DICTIONARY, t.map((p) => p.w), x)?.sense.k === 'act' && (match(DICTIONARY, t.map((p) => p.w), x)!.sense as { a?: string }).a === 'sport'); if (k !== undefined && num(i + 3) > 0) { t.splice(i, 3, ...said(i, ...(w(i) === 'with' ? ['with', 'friends'] : ['avec', 'des', 'amis']))); i++; continue; } }
  }
}
