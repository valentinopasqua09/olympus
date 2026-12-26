// From words to statements: what was done, denied, planned, corrected, by whom and on which day.
import type { Activity } from '../core/model/kinds.ts';
import type { Lift } from '../core/model/lifts.ts';
import { PLAIN } from './words.ts';
import { DICTIONARY, DICTIONARY_WORDS, ORDINARY_WORDS, RISKY_WORDS, HEAVY, SERIOUS_EXCEPT, SERIOUS_PHRASES, WEARY, addTo, languageAt, match, type Entry, type Index, type Sense, type Tag } from './lexicon.ts';
import { darkness } from './distress.ts';
import { tokenize, Vocabulary, type Token } from './text.ts';
import { sentences } from './list.ts';
import { bareAt, findTimes, number, NUMBER_WORDS, UNIT_WORDS, type Time } from './times.ts';
import type { ReadingContext } from './types.ts';

export type Fact =
  | { f: 'sets'; sets: number; reps: number; kg?: number } | { f: 'km'; km: number } | { f: 'kg'; kg: number } | { f: 'cards'; n: number; fresh: boolean } | { f: 'percent'; p: number }
  | { f: 'money'; cents: number } | { f: 'grade'; value: number };
interface Atom { i: number; j: number; sense: Sense | null; fact?: Fact; time?: Time; words: string; repaired: boolean }
export type Link = 'none' | 'verb' | 'me' | 'and' | 'or' | 'comma' | 'but' | 'then' | 'stop';
export interface Group {
  i: number; j: number; senses: Sense[]; facts: Fact[]; times: Time[]; words: string[]; /** Each exercise with its own weight. */ lifts: Lift[];
  link: Link; tags: Set<Tag>;
  neg: boolean; intent: boolean; almost: boolean; skip: boolean; other: boolean; avoided: boolean; about: boolean; future: boolean;
  day: 'today' | 'yesterday' | 'tomorrow'; /** I met this customer: it took time, even when money is told too. */ met?: boolean; /** "The gym was closed": what follows is something else. */ closed?: boolean; doubt: boolean; repaired: boolean; count: number; dropped: boolean; unknown: boolean;
  /** The most telling words of the group: what a correction teaches. */ key: string; /** The small word just before. */ prep: string; from: number; to: number; /** Only completes another activity. */ minor?: boolean; /** Times said before this word were only the plan. */ only?: number;
}
export interface Reading { tokens: Token[]; groups: Group[]; leftovers: [i: number, j: number][]; distress: boolean; /** Signs that only count together: 2 for a heavy one, 1 for a weary one. */ heavy: number; lonelyTimes: Time[] }

const TIME_WORDS = 'minute minutes hours heure heures quarter midnight minuit midday until jusqu pendant between around environ about half demie morning afternoon evening matin soir'.split(' ');
const LAST_WORD_MAY_BE_TIME = new Set('avant before at by around a au until till til jusqu from'.split(' '));
const SUBJECT_PRONOUNS = new Set(['i', 'j', 'je', 'we', 'nous']);
const NUMBERS = new Set(NUMBER_WORDS);
const PAST = new Set('went did had got spent ran drank ate slept woke saw took made read wrote drew swam met hung sat lay studied tried played fait eu bu vu lu perdu dormi pris sorti alle allee ete'.split(' '));
const RANK: Link[] = ['none', 'verb', 'me', 'or', 'and', 'comma', 'but', 'then', 'stop'];
const stronger = (a: Link, b: Link): Link => (RANK.indexOf(a) >= RANK.indexOf(b) ? a : b);
const SLIP_ACTS = new Set<Activity>(['scrolling', 'video-games', 'masturbation']);
const isTag = (s: Sense | null | undefined, ...t: Tag[]) => s?.k === 'tag' && t.includes(s.t);
const words = (s: string) => tokenize(s).map((t) => t.w).filter((w) => w !== '.');

const root = (w: string): string => (w.length > 4 ? w.replace(/(s|x)$/, '') : w);
/** The names of lessons the dictionary knows, by subject and by root: "maths/limit". */
const TOPICS = new Map<string, Entry[]>();
for (const e of [...DICTIONARY.values()].flat()) if (e.sense.k === 'concept' && e.sense.s) { const k = `${e.sense.s}/${e.words.map(root).join(' ')}`; TOPICS.set(k, [...(TOPICS.get(k) ?? []), e]); }
/** Dictionary + everything I named myself. Built once per context. */
export interface Lexicon { index: Index; vocabulary: Vocabulary; /** Corrections that also apply to every synonym. */ overrides: Map<string, Sense> }
/** "maths tutoring" is also "math tutoring". */
function variants(w: string[]): string[][] {
  const at = w.findIndex((x) => match(DICTIONARY, [x], 0)?.sense.k === 'subject');
  if (at < 0) return [w];
  const s = match(DICTIONARY, [w[at]!], 0)!.sense;
  return [...new Set([w[at]!, ...[...DICTIONARY.values()].flat().filter((e) => e.words.length === 1 && e.sense.k === 'subject' && s.k === 'subject' && e.sense.s === s.s).map((e) => e.words[0]!)])].map((x) => w.map((y, i) => (i === at ? x : y)));
}
const PLAIN_WORDS = PLAIN.trim().split(/\s+/);
let cache: { context: ReadingContext; lexicon: Lexicon } | null = null;
export function lexiconFor(context: ReadingContext): Lexicon {
  if (cache?.context === context) return cache.lexicon;
  const index: Index = new Map(DICTIONARY);
  const own = (list: string[], sense: Sense) => { if (list.length) { index.set(list[0]!, [...(index.get(list[0]!) ?? [])]); addTo(index, list, sense); } };
  const mine: string[] = [], overrides = new Map<string, Sense>();
  const short = new Map<string, { words: string[]; from: Set<ReadingContext['concepts'][number]> }>();
  for (const c of context.concepts) {
    const w = words(c.title), known = match(index, w, 0); mine.push(...w); if (!known || w.length > 1 || known.sense.k === 'concept') own(w, { k: 'concept', id: c.id, s: c.subject, title: c.title });
    // "Limits again, 40 min" is my lesson "Limits of functions".
    const r = w.map(root); for (let i = 0; i < r.length; i++) for (let j = i + 1; j <= Math.min(r.length, i + 4); j++) for (const e of TOPICS.get(`${c.subject}/${r.slice(i, j).join(' ')}`) ?? []) { const k = e.words.join(' '), o = short.get(k); if (o) o.from.add(c); else short.set(k, { words: e.words, from: new Set([c]) }); }
  }
  // Two lessons share the word: only the subject is sure.
  for (const { words: w, from } of short.values()) { const [c] = from; if (from.size === 1 && !context.concepts.some((x) => words(x.title).join(' ') === w.join(' '))) own(w, { k: 'concept', id: c!.id, s: c!.subject, title: c!.title }); }
  const parts = new Map<string, string[]>();
  for (const b of context.businesses) {
    const w = words(b.title); mine.push(...w);
    for (const v of variants(w)) own(v, { k: 'business', id: b.id });
    // "the stickers thing": one telling word is enough, if it belongs to one business only.
    for (const x of w) if (x.length >= 5 && !ORDINARY_WORDS.has(x) && !DICTIONARY_WORDS.has(x)) parts.set(x, [...(parts.get(x) ?? []), b.id]);
  }
  for (const [w, ids] of parts) if (ids.length === 1 && context.businesses.every((b) => words(b.title).join(' ') !== w)) own([w], { k: 'business', id: ids[0]! });
  // I sell lessons: "tutoring 5 to 6" is my business, whatever I called it.
  const teaching = context.businesses.filter((b) => /tutor|lesson|teach|coach|soutien|cours\b|prof\b/i.test(b.title)); if (teaching.length === 1) for (const x of ['tutoring', 'tutoring lesson', 'tutoring lessons', 'tutoring session', 'tutoring sessions', 'cours particulier', 'cours particuliers']) own(x.split(' '), { k: 'business', id: teaching[0]!.id });
  for (const h of context.habits) for (const x of h.words) { const w = words(x); mine.push(...w); own(w, { k: 'habit', key: h.key }); }
  for (const l of context.learned) {
    const w = words(l.word); mine.push(...w);
    const sense: Sense = { k: 'act', a: l.activity, id: `learned:${l.word}`, title: l.word, learned: true, ...(l.subject ? { subject: l.subject } : {}), ...(l.sport ? { sport: l.sport } : {}) };
    const known = match(DICTIONARY, w, 0);
    // "Chemistry" corrected twice into cards: true when the word stands alone (see `understand`), never for "chemistry exam" or "chemistry homework".
    if (known && known.words.length === w.length && ['subject', 'concept', 'tag'].includes(known.sense.k)) continue;
    // One word I called a bad habit is that word only: "gaming" said once as scrolling must not turn "the ps5" into scrolling.
    if (known && known.words.length === w.length && known.sense.k === 'act' && (known.sense.a === l.activity || !SLIP_ACTS.has(l.activity))) overrides.set(known.sense.id, { ...sense, title: known.sense.title });
    own(w, sense);
  }
  const lexicon = { index, overrides, vocabulary: new Vocabulary(ORDINARY_WORDS, [...mine, ...DICTIONARY_WORDS, ...TIME_WORDS, ...NUMBER_WORDS, ...UNIT_WORDS], new Set([...RISKY_WORDS, ...NUMBER_WORDS]), PLAIN_WORDS) };
  cache = { context, lexicon };
  return lexicon;
}

function findFacts(t: Token[], taken: boolean[], atoms: Atom[]): void {
  const w = (i: number) => t[i]?.w ?? '';
  const put = (i: number, j: number, fact: Fact) => { if (taken.slice(i, j).some(Boolean)) return; for (let k = i; k < j; k++) taken[k] = true; atoms.push({ i, j, sense: null, fact, words: '', repaired: false }); };
  const digits = (i: number) => (t[i]?.kind === 'number' ? Number(t[i]!.w.replace(',', '.')) : null);
  for (let i = 0; i < t.length; i++) {
    if (taken[i] || (t[i]!.kind === 'number' && t[i]!.glued && /^(:|h)$/.test(w(i - 1)) && digits(i - 2) !== null)) continue;
    // "2 clients!! 2 x 25€": fifty euros.
    if (/^(x|\*|fois|times)$/.test(w(i + 1)) && digits(i) !== null && digits(i + 2) !== null && /^(€|euros?|eur|balles|bucks)$/.test(w(i + 3)) && Number.isInteger(digits(i)!) && digits(i)! >= 1 && digits(i)! <= 50) { put(i, i + 4, { f: 'money', cents: Math.round(digits(i)! * digits(i + 2)! * 100) }); continue; }
    // €13 · 13€ · 13€50 · 13 euros · 1 200 €
    const symbol = w(i) === '€' ? 1 : 0;
    let n = digits(i + symbol), j = i + symbol + 1;
    if (n === null) continue;
    if (/^\d{1,3}$/.test(w(i + symbol)) && /^\d{3}$/.test(w(j)) && (symbol || /^(€|euros?|eur)$/.test(w(j + 1)))) { n = n * 1000 + digits(j)!; j++; }
    // "payé 15e", as many people type it; never "le 15e cours".
    const typed = w(j) === 'e' && t[j]!.glued && /(^| )(spent|paid|pay|bought|cost|sold|earned|made|got|paye|depense|achete|coute|coutait|vendu|gagne|touche|pour|for|recu|gave|give|lent|lost|donne|prete|perdu|won|found)( |$)/.test(t.slice(Math.max(0, i - 5), i).map((x) => x.w).join(' ')) && !/^(du|le|la|au)$/.test(w(i - 1));
    if (symbol || typed || /^(€|euros?|eur|balles|bucks|quid)$/.test(w(j))) {
      if (!symbol) { j++; if (w(j - 1) === '€' && t[j]?.glued && /^\d\d$/.test(w(j))) { n += digits(j)! / 100; j++; } }
      if (/^(each|chacun|chacune|piece)$/.test(w(j)) || (w(j) === 'l' && w(j + 1) === 'unite')) for (let k = i - 1; k >= Math.max(0, i - 8); k--) { const many = /^(both|deux)$/.test(w(k)) ? 2 : number(t, k)?.n; if (many && many <= 100 && Number.isInteger(many) && !/^(from|to|at|until|till|between|h|:)$/.test(w(k - 1)) && !/^(h|:|am|pm|heures?|hours?|min|mins|minutes?)$/.test(w(k + 1))) { n *= many; break; } }
      // "12€ de midi": what lunch cost, not an hour.
      put(i, /^(de|for)$/.test(w(j)) && /^(midi|lunch)$/.test(w(j + 1)) ? j + 2 : j, { f: 'money', cents: Math.round(n * 100) }); continue;
    }
    // "Bike sold, 80 in cash", "my neighbour paid me 20".
    const cash = /^(cash|liquide|especes)$/.test(w(j)) ? j + 1 : /^(in|en)$/.test(w(j)) && /^(cash|liquide|especes)$/.test(w(j + 1)) ? j + 2 : 0; if (cash) { put(i, cash, { f: 'money', cents: Math.round(n * 100) }); continue; }
    if ((j >= t.length || /^([.,;!?]|for|pour|and|et)$/.test(w(j))) && / (paid me|m a paye|m ont paye|gave me) $/.test(` ${w(i - 3)} ${w(i - 2)} ${w(i - 1)} `) && (w(i - 2) !== 'gave' || (n > 0 && / (helped?|sold|washed|babysat|mowed|walked|fixed|worked|aide|vendu) /.test(` ${t.slice(0, i).map((x) => x.w).join(' ')} `) && !/ (teacher|prof|grade|mark) /.test(` ${t.slice(0, i).map((x) => x.w).join(' ')} `)))) { put(i, i + 1, { f: 'money', cents: Math.round(n * 100) }); continue; }
    if (n <= 20 && /^(at|on|in|for|a|au|en|pour|dans)$/.test(w(j)) && /^(got|eu|scored|obtenu|had|ai|recu)$/.test(w(i - 1)) && Array.from({ length: 4 }, (_, x) => match(DICTIONARY, t.map((y) => y.w), j + 1 + x)?.sense).some((x) => x?.k === 'tag' && x.t === 'exam')) { put(i, i + 1, { f: 'grade', value: n }); continue; }
    // "Payé 12,50 de resto et 30 de courses": euros, even without the sign. Never a length ("spent 30 on maths") nor an hour.
    const buys = Array.from({ length: 3 }, (_, x) => match(DICTIONARY, t.map((y) => y.w), j + 1 + x)?.sense).find((x) => x && x.k !== 'tag'), pays = (/^(paye|paid|depense|payer|claque)$/.test(w(i - 1)) || (/^(spent)$/.test(w(i - 1)) && buys?.k === 'act')) && /^(de|d|pour|en|on|for|au|a|at)$/.test(w(j)), more = /^(et|and|,|plus)$/.test(w(i - 1)) && /^(de|d|on|for|pour)$/.test(w(j)) && atoms.some((x) => x.fact?.f === 'money' && i - x.j <= 6);
    if ((pays || more) && !(buys?.k === 'subject' || buys?.k === 'concept' || buys?.k === 'exercise' || (buys?.k === 'act' && !['meal', 'social', 'chores', 'transport', 'hobby'].includes(buys.a)))) { put(i, i + 1, { f: 'money', cents: Math.round(n * 100) }); continue; }
    // "Paid my rent 450€ and groceries 38,20": cents make it money, after money.
    if (/^\d{1,4}[.,]\d\d$/.test(w(i)) && (j >= t.length || /^([.,;!?]|and|et)$/.test(w(j))) && t[i - 1]?.kind === 'word' && atoms.some((x) => x.fact?.f === 'money' && i - x.j <= 5) && t.slice(Math.max(0, i - 4), i).some((x) => /^(and|et|,|plus)$/.test(x.w))) { put(i, i + 1, { f: 'money', cents: Math.round(n * 100) }); continue; }
    // "Maths grade: 13.5", "note de maths: 12", "DS de chimie rendu : 12,5".
    if (n <= 20 && w(i - 1) === ':' && !/^([:h%€$/]|sur|x|min|am|pm|heures?|hours?)$/.test(w(j))) {
      const clause = t.slice(0, i - 1).map((x) => x.w).slice(Math.max(0, i - 9)), cut = Math.max(-1, ...clause.map((x, k) => (/^[.;!?]$/.test(x) ? k : -1))), here = clause.slice(cut + 1);
      if (here.some((x) => /^(grades?|notes?|marks?|results?|resultats?|rendue?|corrigee?|back|colles?|kholl?es?|ds|dst|controle|interro|partiel|examen|exam|test|quiz|midterm)$/.test(x)) && here.some((_, k) => match(DICTIONARY, here, k)?.sense.k === 'subject')) { put(i, i + 1, { f: 'grade', value: n }); continue; }
    }
    // "He gave me back my maths paper, 16".
    if (n <= 20 && /^[,:]$/.test(w(i - 1)) && (j >= t.length || /^[.!;,]$/.test(w(j))) && match(DICTIONARY, t.map((x) => x.w), i - 2)?.sense.k === 'subject' && / (copie|copies|rendu|rendue|paper|back) /.test(` ${t.slice(Math.max(0, i - 10), i).map((x) => x.w).join(' ')} `)) { put(i, i + 1, { f: 'grade', value: n }); continue; }
    // "Maths mark 14", "my maths grade is 14", "got my maths test back, 14".
    if (n <= 20 && (j >= t.length || /^[.!;,]$/.test(w(j)))) {
      const words = t.map((x) => x.w), before = words.slice(Math.max(0, i - 10), i), here = before.slice(Math.max(-1, ...before.map((x, k) => (/^[.;!?]$/.test(x) ? k : -1))) + 1), about = here.some((_, k) => match(DICTIONARY, words, i - here.length + k)?.sense.k === 'subject'), end = here.join(' ');
      if (about && (/ (grade|mark|note)( (is|was|est|etait|of|de|:))?$/.test(` ${end}`) || / (test|exam|quiz|paper|copie|ds|controle|interro) (back|rendue?|returned|corrigee?) [,:]$/.test(` ${end}`))) { put(i, i + 1, { f: 'grade', value: n }); continue; }
    }
    // "12,5 en info", said alone.
    if (n <= 20 && (i === 0 || t[i - 1]!.kind === 'sign') && /^(en|in)$/.test(w(j)) && match(DICTIONARY, t.map((x) => x.w), j + 1)?.sense.k === 'subject' && (j + 2 >= t.length || t[j + 2]!.kind === 'sign' || /^(et|and)$/.test(w(j + 2)))) { put(i, i + 1, { f: 'grade', value: n }); continue; }
    // "Kholle de maths, j'ai eu 11", "notes de chimie : 8,5".
    const said = t.slice(Math.max(0, i - 12), i).map((x) => x.w), ends = j >= t.length || t[j]!.kind === 'sign' || /^(et|and|but|mais|so|donc|du|finally|lol|yay|youpi|enfin|pas|not|only|seulement)$/.test(w(j));
    if (n <= 20 && ends && !/^([:h%€$/]|sur|x)$/.test(w(j)) && ((/^(got|eu|scored|obtenu|chope)$/.test(w(i - 1)) && said.some((x) => /^(exams?|examen|test|quiz|midterm|controle|ds|interro|partiel|kholl?e|colle|concours|bac|eval|evaluation)$/.test(x)))
      || (/ (notes?|grades?|marks?|results?|resultats?|bulletin) (\S+ ){0,3}: /.test(` ${said.join(' ')} `) && !said.slice(said.lastIndexOf(':')).some((x) => /^[.;!?]$/.test(x)) && match(DICTIONARY, t.map((x) => x.w), i - 1)?.sense.k === 'subject')
      || (/^(:|=|est|was|is|a|got|c|eu|of|de)$/.test(w(i - 1)) && / (notes?|grades?|marks?|results?|resultats?) (de|d|en|in|for|of|du) (la |le |l )?\S+ [^.;!?]{0,8}$/.test(` ${said.join(' ')} `) && match(DICTIONARY, t.map((x) => x.w), i - 2)?.sense.k === 'subject'))) { put(i, i + 1, { f: 'grade', value: n }); continue; }
    // "The maths exam, I think I got maybe 11": a guess. Neither a grade to write down, nor eleven o'clock.
    if (n <= 20 && ends && /(^| )(got|scored|eu|obtenu|have|avoir) (maybe|around|about|like|probably|roughly|peut etre|environ|genre|vers)$/.test(said.slice(-3).join(' ')) && t.slice(Math.max(0, i - 30), i).some((x, k, l) => /^(exams?|examen|test|quiz|midterm|controle|ds|interro|partiel|kholl?e|colle|bac|eval|evaluation)$/.test(x.w) || match(DICTIONARY, l.map((y) => y.w), k)?.sense.k === 'subject')) { taken[i] = true; continue; }
    // "7/10 in maths", "maths test: 28/40": out of something else than 20.
    const over = w(j) === '/' || w(j) === 'sur' ? j + 1 : w(j) === 'out' && w(j + 1) === 'of' ? j + 2 : 0, most = over ? digits(over) : null;
    if (most !== null && [5, 10, 15, 25, 30, 40, 50, 60, 80, 100].includes(most) && n <= most && w(over + 1) !== '/' && !/^(on|le|du|the|au)$/.test(w(i - 1))) {
      const words = t.map((x) => x.w), subject = (k: number) => match(DICTIONARY, words, k)?.sense.k === 'subject', clause = t.slice(Math.max(0, i - 8), i).map((x) => x.w), here = clause.slice(Math.max(-1, ...clause.map((x, k) => (/^[.;!?]$/.test(x) ? k : -1))) + 1);
      const mark = here.some((x) => /^(exams?|examen|test|quiz|midterm|controle|ds|interro|partiel|kholl?e|colle|eval|evaluation|grades?|notes?|marks?|results?|resultats?|paper|copie)$/.test(x)), got = /^(got|eu|scored|obtenu|had|ai|recu|:)$/.test(w(i - 1));
      if ((/^(in|en|at|on|for|au|a)$/.test(w(over + 1)) && (subject(over + 2) || subject(over + 3))) || (mark && (got || here.some((_, k) => subject(i - here.length + k)))) || (got && here.some((_, k) => subject(i - here.length + k)))) { put(i, over + 1, { f: 'grade', value: Math.round((n / most) * 200) / 10 }); continue; }
    }
    if ((w(j) === '/' && w(j + 1) === '20') || (w(j) === 'sur' && w(j + 1) === '20')) { if (n <= 20) put(i, j + 2, { f: 'grade', value: n }); continue; }
    if (w(j) === 'out' && w(j + 1) === 'of' && w(j + 2) === '20') { if (n <= 20) put(i, j + 3, { f: 'grade', value: n }); continue; }
    if (w(j) === 'x' && (digits(j + 1) ?? 0) >= 100 && /^(m|meters?|metres?)$/.test(w(j + 2))) { put(i, j + 3, { f: 'km', km: (n * digits(j + 1)!) / 1000 }); continue; }
    const by = /^(x|by)$/.test(w(j)) ? j + 1 : /^(sets?|series?)$/.test(w(j)) && /^(of|de|x)$/.test(w(j + 1)) ? j + 2 : 0;
    const reps = by ? digits(by) : null;
    if (reps !== null && !/^(min|mins|minutes?|h|heures?|hours?|hrs?)$/.test(w(by + 1)) && n <= 30 && Number.isInteger(n) && Number.isInteger(reps)) {
      j = by + 1;
      const at = /^(at|a|with|avec|@|de)$/.test(w(j)) ? j + 1 : j;
      if (/^reps?$/.test(w(at))) j = at + 1;
      const kg = digits(/^(at|a|with|avec|@|de)$/.test(w(j)) ? j + 1 : j), k = /^(at|a|with|avec|@|de)$/.test(w(j)) ? j + 1 : j;
      const unit = /^(kg|kgs|kilos?|k)$/.test(w(k + 1));
      const looksLikeWeight = kg !== null && (unit || (!/^(h|:|am|pm|min|mins|minutes|km|x|heures?|hours?)$/.test(w(k + 1)) && (kg >= 25 || !Number.isInteger(kg) || k > j)));
      put(i, looksLikeWeight ? k + (unit ? 2 : 1) : j, { f: 'sets', sets: n, reps, ...(looksLikeWeight ? { kg: kg! } : {}) }); continue;
    }
    if (/^(km|kms|k|kilometers?|kilometres?|bornes)$/.test(w(j)) && n <= 400) { put(i, j + 1, { f: 'km', km: n }); continue; }
    if (/^(miles?|mi)$/.test(w(j)) && n <= 200) { put(i, j + 1, { f: 'km', km: Math.round(n * 16.09) / 10 }); continue; }
    if (/^(m|meters?|metres?)$/.test(w(j)) && n >= 50) { put(i, j + 1, { f: 'km', km: n / 1000 }); continue; }
    if (/^(kg|kgs|kilos?)$/.test(w(j))) { put(i, j + 1, { f: 'kg', kg: n }); continue; }
    // "3x8 bench at 62.5": no hour looks like that, so it is a weight.
    if ((n >= 25 || !Number.isInteger(n)) && n <= 400 && /^(at|a|@)$/.test(w(i - 1)) && !/^(min|mins|minutes?|h|heures?|hours?|hrs?|:|%|am|pm|km|s|sec|seconds?|secondes?|bpm)$/.test(w(j)) && [2, 3, 4].some((k) => { const m = match(DICTIONARY, t.map((x) => x.w), i - k); return m?.sense.k === 'exercise' && m.words.length === k - 1; })) { put(i, j, { f: 'kg', kg: n }); continue; }
    // "got 11 in chemistry, 17 in maths"
    const about = match(DICTIONARY, t.map((x) => x.w), j + 1)?.sense;
    if (n <= 20 && /^(in|en)$/.test(w(j)) && (about?.k === 'subject' || (about?.k === 'concept' && about.s === null)) && ((/^(got|eu|scored|obtenu|had|mark|note|recu|a|ai)$/.test(w(i - 1)) || (/^(a|an|un|de|of)$/.test(w(i - 1)) && /^(got|eu|scored|note|mark)$/.test(w(i - 2)))) || atoms.some((x) => x.fact?.f === 'grade' && i - x.j <= 5))) { put(i, i + 1, { f: 'grade', value: n }); continue; }
    if (w(j) === '%') { put(i, j + 1, { f: 'percent', p: n }); continue; }
    const fresh = /^(new|nouvelles?)$/.test(w(j));
    if (/^(cards?|cartes?|flashcards?)$/.test(w(j + (fresh ? 1 : 0))) || (/^(anki)$/.test(w(j)) && /^(cards?|cartes?)$/.test(w(j + 1)))) { put(i, j + (fresh ? 1 : 0), { f: 'cards', n, fresh }); continue; }
    if (/^(cards?|cartes?)$/.test(w(j)) && /^nouvelles?$/.test(w(j + 1))) put(i, j, { f: 'cards', n, fresh: true });
  }
}

/** "Photography class", "cours de piano" are one thing. "At school for 7h, a bit of reading" and "was at school trained" are two. */
const apart = (w: readonly string[], g: { i: number; j: number }, at: number): boolean => {
  const between = w.slice(g.j, at), before = w.slice(Math.max(0, at - 3), at).join(' ');
  return /(^| )(some|sum|bit of|peu de|peu d|trained|enjoyed|did|fait)$/.test(before) || (/^(at|au|en|a|l|was|etais|la|in)$/.test(w[g.i - 1] ?? '') && !/(^| )(de|d|of|for|pour)$/.test(between.join(' ')));
};
/** Who is speaking about whom: is this person the one who acts? */
function acts(t: readonly Token[], i: number, j: number, next: Atom | undefined): boolean {
  const w = (k: number) => t[k]?.w ?? '';
  let k = i - 1;
  while (/^(my|mon|ma|mes|the|le|la|les|a|an|un|une|this|some|his|her|our|petit|grand|petite|grande|little|big|best|meilleur|old)$/.test(w(k))) k--;
  if (/^(and|et)$/.test(w(k)) && /^(i|me|moi|myself|we)$/.test(w(k - 1))) return false;
  // "I saw him scrolling", "watched my brother play": not me.
  if (/^(saw|seen|see|caught|watched|heard|vu|vus|vue|surpris|regarde)$/.test(w(k)) && (/^(scroll|play|drink|smok|gam|sleep|jou|fum|boi|buv)/.test(w(j)) || (/ing$/.test(w(j)) && next?.i === j) || (/^(en|qui|a)$/.test(w(j)) && /^(train|scroll|jou|boi|buv|fum)/.test(w(j + 1))))) return true;
  if (/^(with|avec|chez|to|a|au|aux|for|pour|of|de|du|des|at|from|called|visited|saw|seen|see|helped|met|meet|vu|vus|voir|aide|aider|by|par|than|s|appele|texted|without|sans|dit|told|asked|about|sur|call|text|appeler|rappeler|rappelle|appelle|visit|help|ask|tell|thank|ring|invite|remercier|rejoindre|rejoint|join|joined)$/.test(w(k)) && !/^(he|she|they|il|elle|ils|elles)$/.test(w(i))) return false;
  if ((/^(and|et)$/.test(w(j)) && /^(i|me|moi|je|j)$/.test(w(j + 1))) || w(j) === 's') return false;
  if (w(i) === 'il' && (/^(faut|fallait|y|pleuvait|pleut|faisait|neige|neigeait|reste|restait)$/.test(w(j)) || (/^(a|est|etait)$/.test(w(j)) && /^(plu|neige|fallu|ete|temps|tard|tot|presque|\d+)$/.test(w(j + 1))) || (w(j) === 'fait' && /^(beau|froid|chaud|moche|gris|nuit|bon)$/.test(w(j + 1))))) return false;
  if (/^(he|she|they|il|elle|ils|elles|everyone|everybody|someone|somebody)$/.test(w(i))) return true;
  // "the guy next to me on the bus was scrolling"
  if (/^(next|on|in|from|sitting|behind|beside|who|qui|a|dans|assis|assise|devant)$/.test(w(j))) for (let m = j + 1; m < j + 10; m++) { if (/^([.,;!?]|i|j|je)$/.test(w(m)) || m >= t.length) break; if (/^(was|were|is|kept|etait|jouait|scrollait|buvait|had|drank|played)$/.test(w(m))) return true; }
  if (/^(en|y|n|ne|l|lui|nous|m)$/.test(w(j)) && /^(a|ont|avait|est|etait)$/.test(w(j + 1))) return true;
  const verb = w(j);
  return isTag(next?.sense, 'play', 'drank', 'watch', 'verb', 'drunk', 'offer', 'cancel', 'got', 'spend', 'earn') && next!.i <= j + 1 || (next?.sense?.k === 'act' && next.i === j) || /^(was|were|is|are|had|has|did|went|came|told|asked|said|made|kept|spent|stayed|wanted|a|m|est|etait|avait|ont|sont|etaient|voulait|fait|est)$/.test(verb) || /[a-z]{3}ed$/.test(verb);
}

const flat = (lexicon: Lexicon, all: string[], accents: boolean[], e: Entry, i: number): Sense | null => {
  let s: Sense | null = e.sense;
  // "Basket 18h-20h", "foot 1h30": the sport, at the start of a sentence and with its hours, whatever the rest is written in.
  // "On holiday, train 4h": a journey, not four hours of training.
  const ride = all[i] === 'train' && ((Number(all[i + 1]) >= 3 && Number(all[i + 1]) <= 14 && /^(h|hours?)$/.test(all[i + 2] ?? '')) || (/^\d+$/.test(all[i + 1] ?? '') && all.some((x) => /^(holidays?|vacations?|trip|station|flight|airport|suitcase|luggage)$/.test(x))));
  if (s.k === 'fork') s = ride ? s.fr : languageAt(all, i, accents) === 'fr' || (/^(basket|foot|hand)$/.test(all[i] ?? '') && /^[.,;]?$/.test(all[i - 1] ?? '') && /^[,:]? ?\d+ (h|mn|min|minutes?)( |$)/.test(all.slice(i + 1, i + 5).join(' '))) || (/^(basket|foot|hand)$/.test(all[i] ?? '') && /^\d+$/.test(all.slice(0, i).filter((x) => x !== ':' && x !== 'h').at(-1) ?? '') && all.slice(Math.max(0, i - 4), i).includes('h')) ? s.fr : s.en;
  if (s?.k === 'act' && !s.learned) s = lexicon.overrides.get(s.id) ?? s;
  return s;
};

/** "my shoulder IS STILL painful": the words between the place and the pain. */
const feels = (between: readonly string[]): boolean => between.length <= 4 && between.every((x) => /^(is|are|was|were|s|still|really|so|very|too|bit|a|est|sont|etait|encore|tres|trop|super|un|peu|toujours|feels)$/.test(x));
/** `late` = written the next morning. */
export function read(text: string, context: ReadingContext, late = false): Reading {
  const lexicon = lexiconFor(context), t = sentences(tokenize(text));
  for (const token of t) if (token.kind === 'word') { const good = lexicon.vocabulary.repair(token.w); if (good) { token.w = good; token.fixed = true; } }
  const accents = t.map((x) => x.accent === true);
  const w = t.map((x) => x.w), taken = t.map(() => false), atoms: Atom[] = [];
  const add = (i: number, e: Entry) => { const j = i + e.words.length; atoms.push({ i, j, sense: flat(lexicon, w, accents, e, i), words: e.words.join(' '), repaired: t.slice(i, j).some((x) => x.fixed) }); for (let k = i; k < j; k++) taken[k] = true; };

  // 1. Names with a number inside ("ps5"), then facts with units, then times, then every other word.
  for (let i = 0; i < t.length; i++) if (!taken[i]) { const e = match(lexicon.index, w, i); const after = t[i + (e?.words.length ?? 0)]; if (e && e.words.some((x) => /\d/.test(x)) && e.words.length > 1 && !(after && (/^(h|:|-|to|min|mins|minutes|km|kg|am|pm|heures?|hours?)$/.test(after.w)))) add(i, e); }
  findFacts(t, taken, atoms);
  const times = findTimes(t, taken.map((x) => !x));
  // "we had 2h free", "30 min late": not an activity.
  for (let k = times.length - 1; k >= 0; k--) { const x = times[k]!, j = /^(de|d|of)$/.test(w[x.j] ?? '') ? x.j + 1 : x.j; if (x.minutes !== undefined && /^(libre|libres|free|spare|break|pause|retard|late|ago)$/.test(w[j] ?? '')) { for (let m = x.i; m < x.j; m++) taken[m] = true; times.splice(k, 1); } }
  // "Chem 1h, break, chem 30": minutes, as I just said lengths.
  // "Chem 45 + maths 45": two of them say the same.
  const pairs = t.filter((x, k) => k > 0 && x.kind === 'number' && Number(x.w) >= 25 && Number(x.w) <= 90 && Number(x.w) % 5 === 0 && (t[k + 1] === undefined || /^[.,;!?+]$/.test(w[k + 1]!)) && match(DICTIONARY, w, k - 1)?.sense.k === 'subject').length > 1 && !w.some((x) => /^(got|scored|grades?|marks?|scores?|notes?|percent|%|eu)$/.test(x));
  if (pairs || times.some((x) => x.minutes !== undefined && !x.from)) for (let k = 1; k < t.length; k++) { const n = Number(w[k]); if (t[k]!.kind === 'number' && !taken[k] && n >= 25 && n <= 90 && n % 5 === 0 && (t[k + 1] === undefined || /^[.,;!?+]$/.test(w[k + 1]!)) && !times.some((x) => x.i <= k && x.j > k) && match(DICTIONARY, w, k - 1)?.sense.k === 'subject') times.push({ i: k, j: k + 1, minutes: n, vague: true }); }
  for (const x of times) {
    // "stayed up until 2": at night. "since 3 and it's 6 now": until 6.
    if (x.to && !x.from && /^(up|late|awake|debout|tard)$/.test(w[x.i - 1] ?? '')) x.to = x.to.map(([m, c]) => [m, m < 1200 ? c + 3 : c] as const);
    if (x.from && !x.to && /^(s|est)$/.test(w[x.i - 1] ?? '') && /^(it|il)$/.test(w[x.i - 2] ?? '') && /^(now|maintenant|la)$/.test(w[x.j] ?? '')) { x.to = x.from; delete x.from; }
  }
  // "Maths 2h this morning, nothing this afternoon": the afternoon belongs to the nothing.
  for (let k = times.length - 1; k >= 0; k--) { const x = times[k]!, empty = /^(nothing|rien|rest|free|libre)$/; if (times.length > 1 && x.part && !x.from && !x.to && x.minutes === undefined && ((empty.test(w[x.j] ?? '') && (t[x.j + 1] === undefined || t[x.j + 1]!.kind === 'sign')) || (empty.test(w[x.i - 1] ?? '') && (x.i < 2 || t[x.i - 2]!.kind === 'sign' || /^(and|et|but|mais|then|puis)$/.test(w[x.i - 2]!))))) { for (let m = x.i; m < x.j; m++) taken[m] = true; times.splice(k, 1); } }
  const inTime = t.map(() => false);
  for (const time of times) { for (let k = time.i; k < time.j; k++) { taken[k] = true; inTime[k] = true; } atoms.push({ i: time.i, j: time.j, sense: null, time, words: '', repaired: false }); }
  for (let i = 0; i < t.length; i++) {
    if (taken[i]) continue;
    // "dinner, bed 10 45"
    // "passé la soirée chez Léo"
    if (w[i] === 'chez' && !/^(moi|nous|le|la|mes|ma|mon|mamie|papi|papy)$/.test(w[i + 1] ?? 'moi') && times.some((x) => x.j === i && x.part && /^passer?$/.test(w[x.i - 1] ?? ''))) { add(i, { words: ['chez'], sense: { k: 'act', a: 'social', id: 'social:friends', title: 'friends' } }); continue; }
    if (/^(home|maison)$/.test(w[i]!) && inTime[i + 1] && !/^(at|from|my|the|la|a|stayed|worked|from)$/.test(w[i - 1] ?? '')) { add(i, { words: [w[i]!], sense: { k: 'tag', t: 'neutral' } }); continue; }
    if (/^(bed|lit)$/.test(w[i]!) && inTime[i + 1] && !/^(my|the|in|made|on|to|of|a|his|her|their|new|from|mon|ton|du|de|au|un|le|ce|dans|en)$/.test(w[i - 1] ?? '')) { add(i, { words: [w[i]!], sense: { k: 'tag', t: 'bed' } }); continue; }
    if (/^(him|her|them)$/.test(w[i]!) && /^(saw|see|seen|caught|watched|heard)$/.test(w[i - 1] ?? '')) { add(i, { words: [w[i]!], sense: { k: 'tag', t: 'person' } }); continue; }
    // "Saw him after for a burger", "saw Leo for a coffee": time with a friend.
    if (/^(saw|see|met|vu|vus|vue)$/.test(w[i]!)) {
      const him = /^(him|them|her)$/.test(w[i + 1] ?? '') && /^(after|afterwards|later|for|at|again|around|before|from|until|then|and|tonight|[.,;!?])?$/.test(w[i + 2] ?? ''), lui = /^(l|les)$/.test(w[i - 2] ?? '') && /^(ai|a)$/.test(w[i - 1] ?? '');
      const name = t[i + 1]?.kind === 'word' && /^\p{Lu}/u.test(text.slice(t[i + 1]!.from, t[i + 1]!.to)) && isTag(match(lexicon.index, w, i + 1)?.sense ?? { k: 'tag', t: 'person' }, 'person'), k = i + (lui ? 1 : 2), about = /^(after|afterwards|later|apres|vite|quickly)$/.test(w[k] ?? '') ? k + 1 : k;
      if (him || ((name || lui) && /^(for|pour)$/.test(w[about] ?? '') && /^(a|an|un|une|lunch|dinner|coffee|drinks|breakfast|some|manger|boire|le|la)$/.test(w[about + 1] ?? ''))) { add(i, { words: lui ? [w[i]!] : [w[i]!, w[i + 1]!], sense: { k: 'act', a: 'social', id: 'social:friends', title: 'friends' } }); continue; }
    }
    // "Salle à 18h" is the gym. "Cours en salle 204" and "salle de bain" are rooms.
    if (w[i] === 'salle' && !match(lexicon.index, w, i) && /^([.,;!?]|et|and|puis|then|apres|hier|ensuite|soir|matin|aprem|midi|coup|donc|direction)?$/.test(w[i - 1] ?? '') && (inTime[i + 1] || /^([.,;!?]|et|puis|avec)?$/.test(w[i + 1] ?? '')) || (w[i] === 'salle' && inTime[i - 1] && /^[.,;!?]?$/.test(w[i + 1] ?? ''))) { const gym = match(lexicon.index, ['gym'], 0); if (gym) { add(i, { words: ['salle'], sense: gym.sense }); continue; } }
    // "Then my phone for an hour", "maths puis mon tel 1h": a length and no verb. Zeus asks.
    if (/^(tel|telephone|phone)$/.test(w[i]!) && !times.some((x) => x.i === i + 1 && /^(with|avec|to|a|call|calls)$/.test(w[x.j] ?? '')) && /^([.,;]|then|puis|ensuite)?$/.test(w[i - 1] ?? '') && inTime[i + 1] && times.some((x) => x.i === i + 1 && x.minutes !== undefined)) { add(i, { words: [w[i]!], sense: { k: 'act', a: 'scrolling', id: 'scrolling:scrolling', title: 'scrolling', doubt: true } as Sense }); continue; }
    if (/^(my|mon)$/.test(w[i]!) && /^(phone|tel|telephone|portable)$/.test(w[i + 1] ?? '') && /^([.,;]|then|and|puis|et|ensuite|after)?$/.test(w[i - 1] ?? '') && times.some((x) => x.i >= i + 2 && x.i <= i + 3 && x.minutes !== undefined) && (i + 2 >= w.length || inTime[i + 2])) { add(i, { words: [w[i]!, w[i + 1]!], sense: { k: 'act', a: 'scrolling', id: 'scrolling:scrolling', title: 'scrolling', doubt: true } as Sense }); continue; }
    // "Drove 3 hours to see them".
    if (/^(drove|conduit|roule)$/.test(w[i]!) && times.some((x) => x.i === i + 1 && x.minutes !== undefined)) { add(i, { words: [w[i]!], sense: { k: 'act', a: 'transport', id: 'transport:transport', title: 'transport' } as Sense }); continue; }
    // "Bed early last night (10pm)".
    if (w[i] === 'bed' && /^[.,;]?$/.test(w[i - 1] ?? '') && /^(early|late)$/.test(w[i + 1] ?? '') && w[i + 2] === 'last' && w[i + 3] === 'night' && times.some((x) => x.i >= i + 4 && x.i <= i + 6 && x.from && !x.to)) { add(i, { words: [w[i]!], sense: { k: 'tag', t: 'bed' } }); continue; }
    // "Library 2-6": work, even without the subject.
    if (/^(library|bibliotheque|bibli)$/.test(w[i]!) && /^([.,;]|then|puis|ensuite)?$/.test(w[i - 1] ?? '') && inTime[i + 1] && times.some((x) => x.i === i + 1 && ((x.from && x.to) || x.minutes !== undefined))) { add(i, { words: [w[i]!], sense: { k: 'tag', t: 'work' } }); continue; }
    // "Up 7:15, bus 25 min".
    if (w[i] === 'up' && inTime[i + 1] && (i === 0 || t[i - 1]!.kind === 'sign') && times.some((x) => x.i === i + 1 && x.from && x.minutes === undefined)) { add(i, { words: ['up'], sense: { k: 'tag', t: 'wake' } }); continue; }
    // "2h de lol": the game, not a laugh.
    if (w[i] === 'lol' && /^(de|of)$/.test(w[i - 1] ?? '') && inTime[i - 2]) { add(i, { words: ['lol'], sense: { k: 'act', a: 'video-games', id: 'video-games:video-games', title: 'video-games' } as Sense }); continue; }
    // "2h drive to my parents' place", "2h de voiture".
    if (/^(drive|voiture|route)$/.test(w[i]!) && (inTime[i - 1] || (/^(de|of)$/.test(w[i - 1] ?? '') && inTime[i - 2]))) { add(i, { words: [w[i]!], sense: { k: 'act', a: 'transport', id: 'transport:transport', title: 'transport' } as Sense }); continue; }
    // "TD jusqu'à 15h30, BU jusqu'à 18h pour la physique": the library, not "drunk".
    if (w[i] === 'bu' && /^([.,;!?]|puis|et|ensuite|apres|then|and)?$/.test(w[i - 1] ?? '') && inTime[i + 1]) { add(i, { words: ['bu'], sense: { k: 'tag', t: 'work' } }); continue; }
    for (let n = 0; ; n++) {
      const e = match(lexicon.index, w, i, n);
      if (!e) break;
      const j = i + e.words.length;
      // "spent time on my phone cases thing": my own names win over "on my phone".
      if (Array.from({ length: j - i - 1 }, (_, k) => i + 1 + k).some((k) => ownEndsAt(lexicon.index, w, k) > j)) continue;
      const clash = Array.from({ length: j - i }, (_, k) => i + k).filter((k) => taken[k]);
      if (clash.length === 0 || (clash.length === 1 && clash[0] === j - 1 && inTime[j - 1] && LAST_WORD_MAY_BE_TIME.has(w[j - 1]!) && j - i > 1)) { const keep = taken[j - 1]; add(i, e); if (keep) taken[j - 1] = true; break; }
    }
  }
  atoms.sort((a, b) => a.i - b.i);

  // 2. Walk through the story.
  const groups: Group[] = [], lonely: Atom[] = [];
  interface Scope { on: boolean; used: boolean; at: number }
  const off = (): Scope => ({ on: false, used: false, at: 0 });
  const scope = { neg: off(), intent: off(), almost: off(), skip: off(), future: off(), other: off(), about: off(), avoid: off(), offer: off() };
  const set = (s: keyof typeof scope, at = lastAtomEnd) => { scope[s] = { on: true, used: false, at }; };
  const clear = (onlyUsed = false, ...keep: (keyof typeof scope)[]) => { for (const k of Object.keys(scope) as (keyof typeof scope)[]) if (!keep.includes(k) && (!onlyUsed || scope[k].used)) scope[k] = off(); };
  let day: Group['day'] = 'today', dayUsed = false, link: Link = 'stop', last: Group | null = null, fixAt = -9, fixSoft = false, cut = 0, lastAtomEnd = 0, clauseHasGroup = false, consume = -9, loose: Tag[] = [], dream = false, brief = false, stay = false;
  /** How many words later each small word still counts. */
  const REACH: Record<keyof typeof scope, number> = { neg: 9, intent: 9, almost: 7, skip: 7, future: 8, other: 5, about: 9, avoid: 8, offer: 9 };
  const tellsPast = (i: number) => PAST.has(w[i]!) || (/[a-z]{2}ed$/.test(w[i]!) && !/^(need|bed|speed|weed)$/.test(w[i]!)) || (/é(e|s|es)?$/i.test(text.slice(t[i]!.from, t[i]!.to).normalize('NFC')) && w[i]!.length > 3);
  /** "no maths, physics or gym": the "no" covers the whole list. */
  const listGoesOn = (k: number) => { for (let m = k + 1; m < Math.min(w.length, k + 8); m++) { if (/^(or|nor|ni|ou)$/.test(w[m]!)) return true; if (/^[.;!?]$/.test(w[m]!) || SUBJECT_PRONOUNS.has(w[m]!) || inTime[m]) return false; } return false; };
  /** "Tomorrow up at 6, maths test at 8": all of it is tomorrow. "Demain contrôle, j'ai révisé 2h" is not. */
  const stillTomorrow = (k: number): boolean => { if (day !== 'tomorrow') return false; let a = k; while (a > 0 && !/^[.;!?]$/.test(w[a - 1]!)) a--; if (!/^(tomorrow|demain|tmrw|tmr)$/.test(w[a] ?? '')) return false; let b = k + 1; while (b < w.length && !/^[.;!?,]$/.test(w[b]!)) b++; const rest = w.slice(k + 1, b), hour = times.find((x) => x.i > k && x.j <= b); return !!hour?.from && hour.minutes === undefined && !hour.part && !rest.some((x, y) => tellsPast(k + 1 + y) || /^(i|j|je|today|aujourd|ce|now|la|hier|yesterday|did|ai|but|mais)$/.test(x)); };
  /** "je me lève à 6h, je vais courir": a day told in the present. */
  const story = / (je me leve|je me reveille|i wake up|i get up) /.test(` ${w.join(' ')} `);
  const isAct = (a: Atom | undefined) => !!a && (a.sense ? !['tag', 'body', 'mood'].includes(a.sense.k) || isTag(a.sense, 'work', 'play', 'watch', 'exam', 'class', 'homework', 'cards', 'alcohol', 'drank', 'company') : false);

  const fieldsOf = (g: Group) => ({
    act: g.senses.find((s) => s.k === 'act') as Extract<Sense, { k: 'act' }> | undefined, subject: g.senses.some((s) => s.k === 'subject' || s.k === 'concept'), business: g.senses.some((s) => s.k === 'business' || s.k === 'part'),
    muscle: g.senses.some((s) => s.k === 'muscle' || s.k === 'exercise'), has: (...x: Tag[]) => x.some((y) => g.tags.has(y)),
  });
  const drinkTags: Tag[] = ['alcohol', 'drank', 'glass', 'soft', 'drunk'];
  /** Does this word complete the group, or start another activity? */
  const joins = (g: Group, a: Atom, l: Link, timeBetween: boolean, prep: string, nextIsTime: boolean): boolean => {
    const s = a.sense, f = fieldsOf(g), far = Math.max(0, a.i - g.j - inTime.slice(Math.max(0, g.j), a.i).filter(Boolean).length);
    if (a.fact) {
      // "The chemistry exam was at 8, and got 15/20 in cs": the subject comes after the grade.
      if (a.fact.f === 'grade' && /^(in|en)$/.test(w[a.j] ?? '') && match(lexicon.index, w, a.j + 1)?.sense.k === 'subject') return false;
      if (a.fact.f === 'grade' && f.has('exam') && f.subject && !g.facts.some((x) => x.f === 'grade') && ['none', 'verb', 'comma'].includes(l)) return true;
      if (a.fact.f === 'grade') return !g.facts.some((x) => x.f === 'grade') && !timeBetween && !g.times.length && f.subject && !f.has('work') && (!f.has('homework') || g.words.some((x) => /^notes?$/.test(x))) && (!f.act || f.act.a === 'business') && far <= 3 && (l === 'none' || l === 'verb' || (l === 'comma' && (f.has('got', 'exam', 'homework') || loose.includes('got') || w.slice(Math.max(0, g.i - 7), g.i).some((x) => /^(copie|copies|rendu|rendue|paper|back)$/.test(x)))));
      if (a.fact.f === 'money') return !timeBetween && f.business && !g.facts.some((x) => x.f === 'money') && !f.has('work') && !g.times.length && far <= 5 && ['none', 'verb', 'comma'].includes(l);
      if (a.fact.f === 'cards' || a.fact.f === 'percent') return f.has('cards', 'work') && l !== 'stop' && l !== 'then';
      // "Bench 3x8 at 60 then 2x5 at 70": still the same session.
      return (f.act?.a === 'sport' || f.muscle) && l !== 'stop' && (l !== 'then' || (a.fact.f === 'sets' && !timeBetween)) && far <= 8;
    }
    if (!s || (g.closed && ['act', 'exercise', 'muscle', 'subject', 'concept'].includes(s.k))) return false;
    // "Skipped legs today, did chest".
    if (g.skip && l !== 'none' && ['exercise', 'muscle', 'act'].includes(s.k) && /^(did|fait|worked|trained|bosse|made|only|just)$/.test(w[a.i - 1] ?? '')) return false;
    // "rested from 18:55 to 19:40 tiktok 20:40-21:15": a time each, so two things.
    if (timeBetween && nextIsTime && (s.k === 'act' || isTag(s, 'company'))) return false;
    if (isTag(s, 'cards') && g.facts.some((x) => x.f === 'cards') && !f.has('cards')) return far <= 1;
    // "so I worked on it for 40 minutes"
    if (isTag(s, 'work') && /^(it|that|this|dessus|ca)$/.test(w[a.j] ?? '') && !timeBetween && (f.subject || f.business || f.has('work', 'homework'))) return true;
    const gym = f.act?.sport === 'gym' || f.muscle || f.act?.id === 'sport:sport' || g.facts.some((x) => x.f === 'sets'), linking = /^(on|in|of|de|en|sur|for|pour|du|d|with|avec|my|mes|mon|ma|a|at)$/.test(prep);
    // "Saw him for a burger": one moment, with a friend.
    if (s.k === 'act' && s.a === 'meal' && f.act?.id === 'social:friends' && /^(for|pour)$/.test(prep)) return !timeBetween && far <= 4;
    if ((s.k === 'exercise' || s.k === 'muscle') && gym) return !['stop', 'then', 'me'].includes(l) || (s.k === 'exercise' && (l === 'stop' || l === 'then') && !timeBetween);
    if (isTag(s, 'company') || (s.k === 'act' && s.a === 'family' && /^(with|avec) /.test(a.words))) return (l === 'none' || l === 'and' || l === 'verb') && !f.has('wake', 'bed') && !g.facts.some((x) => x.f === 'grade' || x.f === 'money');
    if (isTag(s, 'hurt') && g.senses.length > 0 && g.senses.every((x) => x.k === 'body' || (x.k === 'muscle' && !g.times.length && /^(my|mon|ma|mes|the|le|la|les)$/.test(w[g.i - 1] ?? '')))) return far <= 1 || feels(w.slice(g.j, a.i)); // "mon dos me tue"
    if (s.k === 'act' && s.a === 'business' && f.subject && linking && l === 'none') return true;
    if (g.facts.some((x) => x.f === 'grade')) return (s.k === 'subject' ? !f.subject : isTag(s, 'exam', 'got')) && ['none', 'verb'].includes(l) && far <= 4;
    if (g.facts.some((x) => x.f === 'money')) return (s.k === 'business' || s.k === 'part') && ['none', 'verb'].includes(l) && far <= 5 && !g.senses.some((x) => x.k === s.k);
    // "revised on the bus": where, not what.
    if (s.k === 'act' && s.a === 'transport' && /^(on|in|dans) /.test(a.words) && l === 'none' && far <= 2) return false;
    if (f.act?.id === 'chores:helping' && ['none', 'verb', 'and'].includes(l) && far <= 5 && !w.slice(g.j, a.i).some((x) => /^(i|j|je)$/.test(x)) && (s.k === 'subject' || s.k === 'concept' || isTag(s, 'homework', 'work', 'exam', 'cards'))) return true;
    if (f.act?.id === 'scrolling:youtube' && (s.k === 'subject' || s.k === 'concept') && ['none', 'verb'].includes(l) && far <= 4) return true;
    // "chem at 3:30 for an hour chem homework noon-12:30": a time in between, so two sessions.
    if (s.k === 'subject' && l === 'none' && far === 0 && !(f.has('cards') && inTime.slice(g.i, a.i).some(Boolean)) && !(timeBetween && times.some((x) => x.i >= a.j && x.i - a.j <= 3 && (x.from || x.minutes !== undefined))) && !g.times.length && g.senses.some((x) => x.k === 'subject' && x.s === s.s)) return true;
    // "My store at 4 for 1 hour cs homework 30 min": the store has its hours, the homework is another thing.
    if (f.act?.id === 'business:business' && s.k === 'subject' && timeBetween && !f.subject && l === 'none' && !/^(d|de|of|in|en|on|sur)$/.test(prep)) return false;
    if (f.act?.id === 'business:business' && s.k === 'subject' && (far === 0 || /^(d|de|of|in|en)$/.test(prep)) && far <= 1) return true;
    if ((s.k === 'business' || s.k === 'part') && g.senses.some((x) => x.k === 'subject' && x.s === 'cs') && ['none', 'verb'].includes(l) && !g.times.length && (!timeBetween || linking) && far <= 5) return true;
    // "tidied my notes", "bike in front of a series"
    if (f.act?.id === 'chores:cleaning' && isTag(s, 'class', 'homework') && l === 'none' && far <= 2) return true;
    // "answered client emails for logo design", "compte rendu de TP de chimie"
    if (s.k === 'act' && s.id === 'chores:paperwork' && /mail/.test(a.words) && f.business && l === 'none' && far <= 2) return true;
    if (s.k === 'business' && f.act?.id === 'chores:paperwork' && ['none', 'verb'].includes(l) && far <= 5) return true;
    if (isTag(s, 'class') && f.has('homework') && !f.subject && /^(de|d|du|of|for|pour)$/.test(prep) && l === 'none' && far <= 2) return true;
    if (s.k === 'subject' && !f.subject && !f.act && f.has('work', 'homework') && /^(was|etait)$/.test(w[a.i - 1] ?? '') && /^(it|c)$/.test(w[a.i - 2] ?? '')) return true;
    if (['stop', 'then', 'but', 'me'].includes(l) || far > (s.k === 'act' && s.id === 'business:business' ? 14 : 5)) return false;
    // "bike cleaning from 5 to 6, my project": only repeats what it was.
    if ((l === 'comma' || l === 'none') && s.k === 'act' && s.id === 'business:business' && f.business && !nextIsTime) return true;
    // "stayed in bed until 7:15 scrolling"
    if (f.act?.a === 'rest' && !last!.words.some((x) => /^medit/.test(x)) && s.k === 'act' && s.a === 'scrolling' && l === 'none' && far <= 1) return true;
    // "Lectures 8-12 a run session at 5", "DS de maths jusqu'à 10h en cours 10h05-15h": another moment.
    if (timeBetween && (!linking || (prep === 'a' && s.k === 'act' && languageAt(w, a.i) !== 'fr') || (prep === 'en' && isTag(s, 'class')))) return false;
    // "My cards 30 min 56 cards did some physics at 1": the cards are finished.
    if (f.has('cards') && inTime.slice(g.i, a.i).some(Boolean) && ((s.k === 'subject' && w.slice(g.j, a.i).some((x) => /^(did|do|studied|worked|revised|grinded|tried|fait|bosse|taffe|travaille|revise|sat|had|some)$/.test(x))) || (s.k === 'subject' && match(lexicon.index, w, a.j)?.sense.k === 'tag' && isTag(match(lexicon.index, w, a.j)!.sense, 'homework')))) return false;
    if (l === 'comma' && s.k === 'act' && s.a === 'sport' && f.act?.id === 'sport:sport' && !g.times.length && far <= 2) return true;
    if (l === 'comma' || l === 'and') return (s.k === 'muscle' && f.muscle) || (drinkTags.some((x) => isTag(s, x)) && f.has(...drinkTags)) || (isTag(s, 'people') && f.has('people')) || (l === 'and' && s.k === 'act' && s.a === 'family' && f.act?.a === 'family');
    // Only a general word so far ("worked on", "played", "watched"): what comes next completes it.
    // "dessiner des logos pour un client"
    if ((s.k === 'business' || s.k === 'part') && f.act?.a === 'hobby' && /^hobby:(drawing|painting|crafts|photography)$/.test(f.act.id) && l === 'none' && far <= 3) return true;
    // "coding on my school project": where the work comes from.
    if (isTag(s, 'class') && f.subject && f.has('work', 'homework') && linking) return !(timeBetween && /(^| )(was|were|had|went|etais)( |$)/.test(w.slice(g.j, a.i).join(' '))); // "studied maths 9:45-10 was at school 8-5": two things
    const vague = !f.act && !f.subject && !f.business && !f.muscle && !f.has('exam', 'class', 'homework', 'cards', ...drinkTags, 'people', 'company');
    if (vague && f.has('work', 'play', 'watch', 'session')) return s.k !== 'mood' && s.k !== 'body' && !(f.has('work') && isTag(s, 'play', 'watch', 'people', ...drinkTags)) && !(f.has('work') && s.k === 'act' && ['scrolling', 'video-games', 'masturbation', 'rest', 'nap', 'meal', 'social'].includes(s.a));
    if (drinkTags.some((x) => isTag(s, x))) return f.has(...drinkTags);
    if (f.has(...drinkTags)) return false;
    switch (s.k) {
      case 'subject': if (f.subject && linking && !timeBetween && far <= 3 && g.senses.some((x) => (x.k === 'subject' || x.k === 'concept') && x.s === s.s)) return true; return !f.subject && (f.has('homework', 'exam', 'cards', 'class') || (f.act?.a === 'study')) && !f.act?.sport;
      case 'concept': return s.s === null ? !f.subject && f.has('homework', 'exam', 'cards', 'work', 'class') : f.has('homework', 'exam', 'cards', 'work') || f.subject;
      case 'business': case 'part': return f.business || f.act?.a === 'business' || (f.act?.a === 'scrolling' && g.tags.has('post'));
      case 'muscle': case 'exercise': return gym;
      case 'act': {
        if (!f.act) return (f.has('session') || (f.has('people', 'company') && ['social', 'family', 'meal'].includes(s.a)) || (f.has('class') && ['hobby', 'sport', 'transport'].includes(s.a) && !(s.a !== 'transport' && apart(w, g, a.i))) || (f.muscle && s.sport === 'gym') || (f.business && s.a === 'business')) && !f.subject;
        if (f.act.id === s.id) return true;
        if (f.has('watch') && (s.a === 'hobby' || f.act.a === 'hobby')) return true;
        if (f.act.a === 'sport' && s.a === 'sport') return f.act.id === 'sport:sport' || s.id === 'sport:sport' || (f.act.sport === s.sport);
        if (['social', 'family', 'meal'].includes(f.act.a) && ['social', 'family', 'meal'].includes(s.a)) return true;
        if (f.act.a === 'rest' && ['scrolling', 'nap'].includes(s.a) && !g.words.some((x) => /^medit/.test(x))) return true;
        if (['chores:cooking', 'chores:shopping'].includes(f.act.id) && s.a === 'meal') return true;
        if (f.act.id === 'chores:helping' && s.a === 'chores') return true;
        // "foot sur la play"
        if (f.act.a === 'sport' && s.a === 'video-games' && far === 0 && /^(sur|on|a) /.test(a.words)) { g.senses = []; return true; }
        // "foot à la télé", "football on tv"
        if (f.act.a === 'sport' && s.id === 'hobby:watching' && far <= 2 && /^(on|a)$/.test(prepBefore(a.i) === 'la' ? w[a.i - 2] ?? '' : prepBefore(a.i))) { g.senses = []; return true; }
        // "sorti courir"
        if (f.act.id === 'social:friends' && s.a === 'sport' && /^(sorti|sortie|sortir|went|out|going)/.test(w[g.i]!) && far === 0) { g.senses = []; return true; }
        return f.act.a === s.a && s.a === 'scrolling';
      }
      case 'tag': {
        if (isTag(s, 'work')) return (f.has('homework') || (/^practi[cs]e$/.test(a.words) && (f.muscle || ['sport', 'hobby'].includes(f.act?.a ?? '')))) && far <= 1;
        // "Sat the chemistry exam flashcards 11:50-12:20": the exam is over, then cards.
        if (isTag(s, 'cards') && f.has('exam') && !linking && !f.has('cards', 'work', 'homework')) return false;
        // "Cs homework at 6 for 1 hour did my anki": the time closes the homework, the cards come after.
        if (isTag(s, 'cards') && timeBetween && /^(did|fait|reviewed|revised|my|mes|then)$/.test(w[a.i - 1] ?? '') && !f.has('cards')) return false;
        // "Flashcards at 11pm 30 cards, did my anki 23:15-23:30 97 cards": twice.
        if (isTag(s, 'cards') && f.has('cards') && nextIsTime && a.i > g.i + 1 && inTime.slice(g.i, a.i).some(Boolean) && /^(did|fait|reviewed|revised|my|mes|then|cards|cartes)$/.test(w[a.i - 1] ?? '')) return false;
        if (isTag(s, 'homework', 'cards')) return (f.subject || f.has('homework', 'cards', 'work')) && far <= 2;
        // "Exos de maths, ds de physique": the exam has its own subject.
        if (isTag(s, 'exam') && f.subject && /^(de|d|of|in|en)$/.test(w[a.j] ?? '')) { const x = match(lexicon.index, w, a.j + 1)?.sense; if (x?.k === 'subject' && !g.senses.some((y) => y.k === 'subject' && y.s === x.s)) return false; }
        if (isTag(s, 'exam')) return (f.subject && far <= 2 && !f.has('class')) || f.has('homework');
        if (isTag(s, 'class') && /^(for|pour|in|dans)$/.test(prep) && !timeBetween && f.subject && f.has('work', 'homework')) return true;
        if (isTag(s, 'class')) return ((f.subject && !/^(school|college|uni|university|high school|lycee|fac|ecole|l ecole|en classe)$/.test(a.words)) || f.has('class') || f.act?.a === 'hobby' || f.act?.a === 'sport' || (f.act?.a === 'transport' && /^(to|a|au|en|for|pour|from|de|l|after|before)$/.test(prep))) && far <= 2;
        if (isTag(s, 'session')) return (f.act !== undefined || f.muscle || f.subject || f.has('cards')) && far <= 1;
        if (isTag(s, 'day')) return (f.act?.a === 'sport' || f.muscle) && far <= 1;
        if (isTag(s, 'people')) return f.act !== undefined && ['social', 'family', 'meal', 'sport', 'hobby', 'video-games'].includes(f.act.a);
        return false;
      }
      default: return false;
    }
  };

  const prepBefore = (i: number) => { let k = i - 1; while (/^(the|le|la|les|l|my|mon|ma|mes|un|une|a|an|some|des|du)$/.test(w[k] ?? '') && /^(on|in|of|de|en|sur|for|pour|with|avec|at|devant|watching|depuis|since)$/.test(w[k - 1] ?? '')) k--; /* "since the ride", not "since gym was great" */ return w[k] === 'since' && k < i - 1 ? 'depuis' : w[k] ?? ''; };
  const starts = (a: Atom) => !!a.fact || (!!a.sense && (a.sense.k !== 'tag' ? a.sense.k !== 'body' : isTag(a.sense, 'work', 'play', 'watch', 'exam', 'class', 'homework', 'cards', 'session', 'company', 'people', 'alcohol', 'drank', 'glass', 'soft', 'drunk', 'wake', 'bed', 'asleep', 'slept', 'again', 'sick', 'hurt', 'neutral')));
  const absorb = (g: Group, a: Atom) => {
    if (a.fact) g.facts.push(a.fact);
    // "bench 4x8 at 60 and squats 3x10 at 80": 80 kg is for the squats.
    const last = g.lifts.at(-1), f = a.fact;
    if (a.sense?.k === 'exercise') { if (last && !last.exercise) last.exercise = a.sense.name; else g.lifts.push({ exercise: a.sense.name, sets: null, reps: null, kg: null }); }
    else if (f?.f === 'sets') { const l: Lift = last && last.reps === null ? last : { exercise: '', sets: null, reps: null, kg: null }; if (l !== last) g.lifts.push(l); l.sets = f.sets; l.reps = f.reps; l.kg = f.kg ?? l.kg; }
    else if (f?.f === 'kg') { if (last) last.kg ??= f.kg; else g.lifts.push({ exercise: '', sets: null, reps: null, kg: f.kg }); }
    if (a.sense) { if (a.sense.k === 'tag') g.tags.add(a.sense.t); else g.senses.push(a.sense); }
    if (a.words) g.words.push(a.words);
    if (a.words && (!g.key || (a.sense && (a.sense.k !== 'tag' || isTag(a.sense, 'exam', 'class', 'homework', 'cards', 'alcohol'))))) g.key = a.words;
    g.from = Math.min(g.from, t[a.i]!.from); g.to = Math.max(g.to, t[a.j - 1]!.to);
    g.repaired ||= a.repaired; g.i = Math.min(g.i, a.i); g.j = Math.max(g.j, a.j);
  };

  let saidYesterday = false;
  /** "Yesterday I drank too much but today nothing": the two days are set against each other, so "today" is the day I tell, even the next morning. */
  const against = (at: number): boolean => {
    let a = at, b = at; while (a > 0 && !/^[.;!?]$/.test(w[a - 1]!)) a--; while (b < w.length && !/^[.;!?]$/.test(w[b]!)) b++;
    const said = w.slice(a, b).join(' '), days = /\b(yesterday|last night|hier)\b.{0,60}?\b(but|mais)\b(.{0,25}?\b(?:today|aujourd ?hui|auj)\b.{0,25})|\b(?:today|aujourd ?hui|auj)\b(.{0,60}?)\b(but|mais)\b.{0,25}?\b(yesterday|last night|hier)\b/.exec(said);
    return days !== null && /\b(nothing|none|not|no|never|zero|rien|pas|aucun|aucune|didn t|didnt|haven t|0)\b/.test(days[3] ?? days[4] ?? '');
  };
  for (let n = 0; n < atoms.length; n++) {
    const a = atoms[n]!, next = atoms[n + 1];
    // Signs between the last known word and this one.
    for (let k = lastAtomEnd; k < a.i; k++) {
      const sign = w[k]!;
      if (['.', ';', '!', '?'].includes(sign)) { link = 'stop'; dream = false; clear(); if (dayUsed || day !== 'tomorrow') { day = 'today'; dayUsed = false; } clauseHasGroup = false; } else if (sign === ',' || (sign === ':' && !inTime[k])) { link = stronger(link, 'comma'); if (listGoesOn(k)) clear(true, 'neg'); else clear(); scope.other.on = false; if (dayUsed && !stillTomorrow(k)) { day = 'today'; dayUsed = false; } clauseHasGroup = false; }
      else if (sign === '&' || sign === '+') link = stronger(link, 'and'); else if (sign === 'on' && languageAt(w, k) === 'fr') { link = stronger(link, 'me'); clear(true); scope.other.on = false; }
    }
    lastAtomEnd = Math.max(lastAtomEnd, a.j);
    if (a.time) { if (last) cut = Math.max(cut, a.j); continue; }
    const s = a.sense;
    // "I should call grandma, spent an hour on physics": a past verb ends what was only planned.
    if (a.words && tellsPast(a.i) && !/^(have|ve|has|had|be|been|get|avoir|etre|ai|avais|aurais|to)$/.test(w[a.i - 1] ?? '') && !isTag(s, 'intent', 'neg', 'almost', 'skip', 'future', 'instead', 'resist')) { scope.future = off(); if (scope.skip.used) scope.skip = off(); if (scope.neg.used && /^(and|then|et|puis|apres|i|j|je|ai)$/.test(w[a.i - 1] ?? '')) scope.neg = off(); if (!(isTag(s, 'verb') && /^(had)$/.test(w[a.i]!))) scope.intent = off(); }
    // "I stopped at 1 beer": I had one.
    if (isTag(s, 'resist') && /^(at|a)$/.test(w[a.j] ?? '') && number(t, a.j + 1) && isTag(atoms.find((x) => x.i >= a.j + 2)?.sense, 'alcohol', 'glass')) continue;
    if (s?.k === 'tag') {
      const word = w[a.i]!, nextWord = w[a.j] ?? '';
      const actSoon = (reach: number) => { for (let m = n + 1; m < atoms.length && atoms[m]!.i <= a.j + reach; m++) { if (isTag(atoms[m]!.sense, 'then', 'but', 'fix')) return false; if (isAct(atoms[m])) return true; } return false; };
      let done = true;
      switch (s.t) {
        case 'then': link = 'then'; clear(); if (dayUsed) { day = 'today'; dayUsed = false; } clauseHasGroup = false; break;
        case 'but': link = stronger(link, 'but'); clear(); clauseHasGroup = false; break;
        case 'and': link = stronger(link, 'and'); break;
        case 'or': link = stronger(link, 'or'); break;
        case 'me': if (SUBJECT_PRONOUNS.has(word)) { link = stronger(link, 'me'); if (/^(ai|etais|suis|m|me|was|went|did|had|got)$/.test(nextWord) && !isTag(next?.sense, 'intent', 'neg')) clear(); else clear(true); scope.other = off(); /* "tomorrow I get up at 6 because I have an exam at 8": still tomorrow */ const why = / (because|since|cause|car|que|as) (i|j) $/.test(` ${w.slice(Math.max(0, a.i - 1), a.j).join(' ')} `) && (/^(have|ve|need|must|am|m|dois)$/.test(nextWord) || (nextWord === 'ai' && /^(un|une|mon|ma|mes|le|la|cours|exam|ds|deux|trois)$/.test(w[a.j + 1] ?? ''))); if (why && day === 'tomorrow') stay = true; if (dayUsed && !why) { day = 'today'; dayUsed = false; } } break;
        case 'verb': link = stronger(link, 'verb'); break;
        case 'neg': {
          if (/^(couldn|didn|pas|n)$/.test(word) && isTag(next?.sense, 'resist') && next!.i <= a.j + 1) { atoms.splice(n + 1, 1); break; }
          // "Gym no, too tired", "maths yes, gym no".
          if (/^(no|nope|nah|non)$/.test(a.words) && last && last.j >= a.i - 1 && !last.times.length && /^[:?]$|^$/.test(last.j === a.i ? '' : w[last.j]!) && (last.tags.has('alcohol') || last.tags.has('cards') || last.senses.some((x) => x.k === 'act' || x.k === 'subject' || x.k === 'muscle')) && (t[a.j] === undefined || t[a.j]!.kind === 'sign' || /^(too|trop|because|cause|car|parce|but|mais|and|et|then|sorry|lol|today|auj)$/.test(nextWord))) { last.neg = true; last.closed = true; break; }
          const small = w.slice(a.j, a.j + 3).findIndex((x) => /^(much|enough|beaucoup|assez|long|longtemps|lots)$/.test(x));
          if (small >= 0 && !isAct(next && next.i < a.j + small ? next : undefined)) break;
          if (isTag(next?.sense, 'skip') && next!.i <= a.j + 1) { atoms.splice(n + 1, 1); break; }
          set('neg'); break;
        }
        case 'intent': set('intent'); break;
        case 'did': if (/ (me|us|nous) |^m a /.test(` ${a.words} `.replace(/^ m a/, 'm a')) && !/^(me|forced)/.test(a.words)) clear(); else clear(false, 'other'); break;
        case 'almost': if (!(next?.time && next.i <= a.j + 1)) set('almost'); break;
        case 'skip': if (word === 'rate' && actSoon(3) && atoms.slice(n + 1, n + 4).some((x) => isTag(x.sense, 'exam'))) break; set('skip'); break;
        case 'instead': set('avoid'); break;
        case 'resist': {
          const about = a.words.includes('myself') || /^(me|held|tenu|stayed)$/.test(word);
          if (about || (!actSoon(3) && !next?.time)) { if (last && (SLIP_ACTS.has(fieldsOf(last).act?.a ?? 'other') || fieldsOf(last).has('alcohol', 'drank'))) last.avoided = true; else if (about) set('avoid'); } else if (!next?.time || next.i > a.j + 1) set('avoid');
          break;
        }
        case 'refuse': {
          if (next && !next.time && next.i <= a.j + 2 && t[a.j]?.kind !== 'sign' && (isAct(next) || isTag(next.sense, 'glass', 'soft'))) { set('avoid'); break; }
          const g = [...groups].reverse().find((x) => x.i > a.i - 14 && (fieldsOf(x).has('alcohol', 'glass', 'drank') || x.doubt)); if (g) g.avoided = true; else if (last && clauseOf(last.i, a.i) && !/^(to|a|au|aux)$/.test(nextWord)) last.avoided = true; else if (/^(to|a|au|aux)$/.test(nextWord)) set('avoid'); break; }
        case 'offer': set('offer'); break;
        case 'cancel': if (last && clauseHasGroup && ['none', 'verb'].includes(link)) { last.neg = true; last.closed = true; } else set('skip'); break;
        case 'didnot': if (actSoon(3)) set('neg'); else if (last && !groups.some((x) => x !== last && (x.intent || x.other) && x.i > a.i - 25 && clauseOf(x.i, a.i))) last.neg = true; break;
        case 'didit': {
          if (/^(to|out|home|a|au|faire|for|some|my|the|chez)$/.test(nextWord) || (next?.time && next.i <= a.j + 1 && (next.time.leansRight || (next.time.minutes !== undefined && /did$/.test(a.words)))) || (!next?.time && number(t, a.j)) || (isAct(next) && next!.i <= a.j + 1)) { link = stronger(link, 'me'); clear(); break; }
          const g = [...groups].reverse().find((x) => x.intent || x.skip || x.neg || x.almost); if (g) { g.intent = g.skip = g.neg = g.almost = g.future = false; }
          clear(); break;
        }
        case 'yesterday': case 'tomorrow': case 'today': {
          // The next morning, "yesterday" is the day I tell, and "today" the one after.
          // "Bag ready for tomorrow. In bed at 10": what I prepared tonight, not a plan.
          if (s.t === 'tomorrow' && /^(for|pour)$/.test(w[a.i - 1] ?? '') && w.slice(Math.max(0, a.i - 6), a.i - 1).some((x) => /^(ready|packed|prepared|prepped|pret|prete|prets|pretes|prepare|preparee|prepares)$/.test(x))) break;
          // "J'ai révisé pour l'exam de demain, 3h", "revised for the test tomorrow": the exam is tomorrow, the work is done.
          if (s.t === 'tomorrow') {
            let from = a.i; while (from > 0 && !/^[.,;:!?]$|^(and|et|but|mais|then|puis)$/.test(w[from - 1]!)) from--;
            const clause = w.slice(from, a.i), did = clause.findIndex((x, k) => /^(revised?|studied|worked|prepared|prepped|practi[cs]ed|finished|reviewed|revisee?|bosse|travaille|prepare|avance|fini|termine|relu|fait|did|done)$/.test(x) && (tellsPast(from + k) || /^(ai|a|have|ve)$/.test(clause[k - 1] ?? '')));
            if (did >= 0 && !clause.some((x) => /^(vais|will|ll|going|gonna|dois|faut|must|need|should|devrais|plan|want|veux)$/.test(x)) && (/^(for|pour|de|d|du|my|the|mon|ma)$/.test(clause.at(-1) ?? '') || clause.slice(did).some((_, k) => isTag(match(lexicon.index, w, from + did + k)?.sense, 'exam')))) break;
          }
          const near = late && /^(yesterday|hier|hier soir|last night)$/.test(a.words) && !against(a.i), when = near ? 'today' : late && s.t === 'today' && saidYesterday ? 'tomorrow' : s.t; if (near) saidYesterday = true;
          if (last && last.day !== when && (when !== 'today' || last.day !== 'today')) { if (when === 'today') { link = 'then'; clear(); } }
          const leads = isAct(next) && next!.i <= a.j + 1 && t[a.j]?.kind !== 'sign' || isTag(next?.sense, 'me', 'future', 'neg', 'verb', 'drank', 'work', 'person') && next!.i <= a.j;
          if (clauseHasGroup && last && !leads && when !== 'today') last.day = when; else { day = when; dayUsed = false; }
          break;
        }
        case 'future': if (story && /vais$/.test(a.words)) break; if (word === 'going' && /^(the|my|a|bed|school|class|work)$/.test(nextWord)) break; set('future'); break;
        case 'media': set('about'); if (/^(dream|reve|had a dream|fait un reve)/.test(a.words)) dream = true; break;
        case 'about': if (/^about/.test(a.words) && !next?.time) { set('about'); scope.about.at -= 4; } else if (last && last.j >= a.i - 2 && (fieldsOf(last).has('watch') || ['watching', 'podcasts', 'reading'].includes(fieldsOf(last).act?.title ?? ''))) set('about'); break;
        case 'fix': fixAt = a.j; fixSoft = false; link = stronger(link, 'verb'); break;
        case 'softfix': fixAt = a.j; fixSoft = true; break;
        case 'person':
          // "had a coffee with Zoe"
          if (/^(with|avec)$/.test(w[a.i - 1] ?? '') && last?.tags.has('soft') && a.i - last.j <= 2) { last.tags.add('company'); break; }
          if (acts(t, a.i, a.j, next)) {
            set('other'); brief = false;
            { const m = [...Array(9).keys()].map((x) => a.j + x).find((x) => /^(was|were|is|kept|etait|jouait|scrollait|buvait|had|drank|played)$/.test(w[x] ?? '')); if (m !== undefined && m > a.j && !w.slice(a.j, m).some((x, y) => /^([.,;!?]|i|j|je|we|nous)$/.test(x) || (x === 'on' && languageAt(w, a.j + y) === 'fr'))) { scope.other.at = m; for (let x = atoms.length - 1; x > n; x--) if (atoms[x]!.j <= m && !atoms[x]!.time) atoms.splice(x, 1); } }
            // "my teacher was funny": the sentence about them ends there, unless something happens in it.
            if (/^(was|were|is|are|est|etait|sont|etaient)$/.test(nextWord) && !atoms.slice(n + 1, n + 4).some((x) => x.i <= a.j + 3 && !x.time && !isTag(x.sense, 'verb', 'and', 'with', 'then', 'me'))) { scope.other.at -= REACH.other - 2; brief = true; }
          }
          break;
        case 'notme': if (last) last.other = true; break;
        case 'twice': if (last && clauseHasGroup) last.count = 2; break;
        case 'only': {
          // "planned 2h of maths but only did 45 min": it was done after all, for 45 min.
          let m = n + 1; while (isTag(atoms[m]?.sense, 'verb', 'me', 'neg') || (isTag(atoms[m]?.sense, 'work') && /^(it|that|this|dessus|ca)$/.test(w[atoms[m]!.j] ?? ''))) m++;
          if (atoms[m]?.time?.minutes !== undefined && !isAct(atoms[m + 1]?.i !== undefined && atoms[m + 1]!.i <= atoms[m]!.j + 1 ? atoms[m + 1] : undefined) && !atoms[m]!.time!.leansRight && last && (last.intent || last.neg)) { last.intent = last.neg = last.future = false; last.only = a.j; atoms.splice(n + 1, m - n - 1); link = 'none'; }
          else if (atoms[m]?.time?.leansRight && last && (last.intent || last.neg)) link = stronger(link, 'then');
          clear(false, 'other', 'about'); if (scope.neg.used) scope.neg = off(); break;
        }
        case 'consume': consume = a.j; loose = [...loose, 'consume']; break;
        case 'earn': case 'spend': case 'invest': case 'got': case 'post': case 'weigh':
          if (last && ['none', 'verb'].includes(link) && last.facts.some((x) => x.f === 'money') && last.j >= a.i - 3 && !['earn', 'spend', 'invest', 'got'].some((x) => last!.tags.has(x as Tag)) && next?.fact?.f !== 'money') last.tags.add(s.t); else loose = [...loose, s.t];
          break;
        case 'little': case 'other-use': break;
        default: done = false;
      }
      if (done) { if (['media', 'other-use', 'person', 'little'].includes(s.t)) consume = -9; continue; }
    }
    if (s?.k === 'body' || (s?.k === 'muscle' && last?.tags.has('hurt') && a.i - last.j <= 2 && link === 'none')) { if (last?.tags.has('hurt') && a.i - last.j <= 4) absorb(last, a); else if (atoms.some((x) => isTag(x.sense, 'hurt') && x.i >= a.j && (x.i <= a.j + 1 || feels(w.slice(a.j, x.i))))) { absorb(last = newGroup(a), a); } continue; }
    if (!starts(a)) continue;

    // Between this word and the group before: is a time in the way?
    const timeBetween = last !== null && atoms.some((x) => x.time && x.i >= last!.j && x.j <= a.i);
    // "No sport, no work, just series": what comes after "just" was done.
    const butThis = last !== null && last.neg && w.slice(last.j, a.i).some((x) => /^(just|only|juste|seulement|sauf|except)$/.test(x)) && !w.slice(last.j, a.i).some((x) => /^(not|pas|no)$/.test(x)); if (butThis) clear();
    // "2 beers, Hugo had 5", "maths, no physics": something changed since the last words.
    const changed = last !== null && (['neg', 'other', 'intent', 'skip', 'avoid', 'almost'] as const).some((x) => scope[x].on && !scope[x].used && scope[x].at > last!.j && a.i - scope[x].at <= REACH[x]);
    // "30 minutes of anki, two hours of cs": the second length belongs to what follows.
    const lean = last !== null && (last.senses.length > 0 || last.tags.has('cards')) && atoms.some((x) => x.time?.leansRight && x.i >= last!.j && x.j <= a.i && a.i - x.j <= 2);
    // "scrolled in bed until 1": where, not a bedtime.
    if (last && isTag(s, 'bed') && /^(au lit|in bed)$/.test(a.words) && link === 'none' && a.i - last.j <= 1 && last.senses.some((x) => x.k === 'act' || x.k === 'subject') && !(next?.time?.from && !next.time.to)) { last.j = Math.max(last.j, a.j); continue; }
    if (last && !last.dropped && !changed && !butThis && !lean && fixAt < last.j && joins(last, a, link, timeBetween, prepBefore(a.i), !!next?.time && next.i <= a.j + 1)) { absorb(last, a); if (a.fact?.f === 'money' || a.fact?.f === 'grade') { loose.forEach((x) => last!.tags.add(x)); loose = []; } if (isTag(s, 'alcohol', 'glass', 'drank')) countDrinks(last, a.i); link = 'none'; continue; }
    // "hung out at the mall": the place, not another activity.
    if (last && s?.k === 'act' && ['chores', 'hobby', 'transport'].includes(s.a) && link === 'none' && a.i - last.j <= 3 && /^(at|in|au|dans|a)$/.test(prepBefore(a.i)) && ['social', 'family'].includes(fieldsOf(last).act?.a ?? '')) { last.j = Math.max(last.j, a.j); continue; }
    if (last && s?.k === 'act' && s.a === 'transport' && link === 'none' && !/^(took|take|prendre|pris|walked|drove)/.test(a.words) && /^(on|in|dans|en|sur)$/.test(/^(on|in|dans|en) /.test(a.words) ? w[a.i]! : prepBefore(a.i)) && a.i - Math.max(last.j, times.filter((x) => x.i >= last!.j && x.j <= a.i).at(-1)?.j ?? 0) <= 2 && (fieldsOf(last).act || fieldsOf(last).subject || fieldsOf(last).has('work', 'homework', 'cards'))) { last.j = Math.max(last.j, a.j); continue; }
    if (last && s?.k === 'act' && s.id === 'hobby:watching' && link === 'none' && a.i - last.j <= 4 && /^(devant|watching|of)$/.test(prepBefore(a.i)) && fieldsOf(last).act?.a === 'sport') { last.j = Math.max(last.j, a.j); continue; }
    // A teacher of maths is not maths.
    if (s?.k === 'subject' && (/^(teacher|prof|professor|tutor|book|livre)$/.test(w[a.j] ?? '') || (w[a.i - 1] === 'de' && /^(prof|professeur|livre)$/.test(w[a.i - 2] ?? '')))) continue;
    // "14-16 on redox. Actually it was acids": the same hours, another chapter.
    if (last && fixAt >= last.j && !scope.neg.on && (s?.k === 'concept' || s?.k === 'subject') && last.senses.some((x) => x.k === 'concept' || x.k === 'subject') && /^(, )?(it|that|this|c|ca) (was|etait)$/.test(w.slice(fixAt, a.i).join(' ')) && (fixSoft || !clauseOf(last.j, a.i))) { last.senses = last.senses.filter((x) => x.k !== 'concept' && x.k !== 'subject'); last.senses.push(s); continue; }
    const g = newGroup(a);
    absorb(g, a);
    if (last && fixAt >= last.j && a.i - fixAt <= 3 && !fixSoft && !scope.neg.on && /* "1h no wait 45 min then chemistry": only the time was wrong */ (!inTime.slice(fixAt, a.i).some(Boolean) || /^(of|de|d|du|in|en|on|sur)$/.test(prepBefore(a.i))) && sameKind(last, g)) { last.dropped = true; g.times.push(...last.times); if (last.day !== 'today') g.day = last.day; if (last.intent) g.intent = true; }
    if (isTag(s, 'alcohol', 'glass', 'drank')) countDrinks(g, a.i);
    last = g; link = 'none';
  }

  function clauseOf(from: number, to: number): boolean { return !w.slice(from, to).some((x) => /^[.;!?]$/.test(x)); }
  function sameKind(a: Group, b: Group): boolean {
    const x = fieldsOf(a), y = fieldsOf(b), study = (f: typeof x) => f.subject || f.has('homework', 'exam', 'cards', 'work');
    return (study(x) && study(y)) || (x.act !== undefined && y.act !== undefined) || (x.has('wake') && y.has('wake')) || (x.has('bed') && y.has('bed'));
  }
  function countDrinks(g: Group, i: number): void {
    const spoken = w.slice(i, g.j).join(' ');
    // "j'en ai bu 3", "I drank 3 of them": the total.
    const total = /^(bu|drank|had|pris)$/.test(w[g.j - 1] ?? '') ? number(t, g.j) : null;
    if (total && !g.other && Number.isInteger(total.n) && total.n > 0 && total.n <= 30 && (w.slice(Math.max(0, i - 3), i).includes('en') || (w[total.j] === 'of' && w[total.j + 1] === 'them')) && !times.some((x) => x.i <= g.j && x.j > g.j)) { for (const x of groups) if (x !== g && !x.other && !x.neg && x.tags.has('alcohol')) x.count = 0; g.count = total.n; g.tags.add('consume'); g.tags.add('alcohol'); return; }
    if (/^(drank|drink|drinking|bu|boire|bois|buvais|sipped)$/.test(spoken) && !/^(a|one|two|three)$/.test(w[i - 1] ?? '')) return;
    if (/(un verre|a drink|un coup)$/.test(spoken)) { g.count += 1; return; }
    let k = i - 1;
    while (/^(small|big|petites?|petits?|grosses?|good|bonnes?|cold|of|de|d|more|autres?|other)$/.test(w[k] ?? '')) k--;
    if (w[k] === 'couple' || (w[k] === 'deux' && w[k - 1] === 'ou')) { g.count += 2; g.tags.add('consume'); return; }
    const at = number(t, k), before = number(t, k - 1);
    const n = before && before.j === k + 1 ? before.n : at && at.j === k + 1 ? at.n : /^(a|an|un|une|one|another|autre)$/.test(w[k] ?? '') || (/^(petite?|little|quick|small)$/.test(w[i - 1] ?? '') && (i - 1 === 0 || t[i - 2]!.kind === 'sign')) || (/^(verre|glass|pint|pinte)$/.test(w[i] ?? '') && /^(de|of|d)$/.test(w[i + 1] ?? '') && (k < 0 || t[k]!.kind === 'sign')) ? 1 : 0;
    if (n > 0 && n <= 30 && Number.isInteger(n)) /* "a beer and 2 shots" are three */ g.count = Math.max(g.count === 1 && !(g.tags.has('consume') && /^(and|et|plus|then|puis)$/.test(w[(before && before.j === k + 1 ? k - 1 : k) - 1] ?? '')) ? 0 : g.count, 0) + n;
    if (n > 0) g.tags.add('consume');
  }
  function newGroup(a: Atom): Group {
    const unlinked = ['none', 'verb', 'me'].includes(link);
    if (unlinked && clauseHasGroup) { clear(true); if (dayUsed && !stay) { day = 'today'; dayUsed = false; } }
    stay = false;
    const use = (k: keyof typeof scope) => { const on = scope[k].on && a.i - scope[k].at <= REACH[k]; if (on) scope[k].used = true; return on; };
    const farPerson = scope.other.on && !brief && a.i - scope.other.at > REACH.other && a.i - scope.other.at <= 16;
    const g: Group = {
      i: a.i, j: a.j, senses: [], facts: [], times: [], words: [], lifts: [], link, tags: new Set(loose), neg: use('neg'), intent: use('intent'), almost: use('almost'), skip: use('skip'), other: use('other'), avoided: use('avoid'), about: use('about') || dream, future: use('future'),
      day, doubt: use('offer'), repaired: false, count: 0, dropped: false, unknown: false, prep: /* "a bit of maths" is maths; "the end of maths" is not a session */ /^of$/.test(prepBefore(a.i)) && /^(bit|bits|lot|lots|loads|tons|plenty|little|some|hours?|session|sessions)$/.test(w.slice(0, a.i).lastIndexOf('of') > 0 ? w[w.slice(0, a.i).lastIndexOf('of') - 1]! : '') ? '' : prepBefore(a.i), key: '', from: t[a.i]!.from, to: t[a.j - 1]!.to,
    };
    if (day !== 'today') dayUsed = true;
    if (a.sense?.k === 'act' && a.sense.id === 'social:visit') g.other = false;
    // Somebody else was the subject a moment ago: maybe it is still about them.
    if (farPerson) g.doubt = true;
    // "bought beers for dad": a word nobody explained, just before, makes a slip uncertain.
    if (consume < a.i - 4) { const k = a.i - 1; if (k >= 0 && t[k]!.kind === 'word' && !taken[k] && !NUMBERS.has(w[k]!) && !ORDINARY_WORDS.has(w[k]!)) g.doubt = true; }
    const near = w.slice(Math.max(0, a.i - 3), a.i), after = w[a.j] ?? '';
    if (near.some((x) => /^(served|serve|poured|brought|hate|love|loved|smelled|bought|sold|achete|vendu|servi|deteste|adore|deleted|charged|cleaned|found|trouve)$/.test(x)) || /^(ad|ads|account|festival|song|trend|stand|bottle|bottles|shop|store|company|brand|compte|marque|magasin|bouteille|bouteilles|tournament)$/.test(after)) g.doubt = true;
    loose = []; clauseHasGroup = true; groups.push(g);
    return g;
  }

  // 3. Words nobody understood. With a time next to them, they are an activity to ask about.
  const known = (k: number) => taken[k] || NUMBERS.has(w[k]!) || t[k]!.kind !== 'word' || ORDINARY_WORDS.has(w[k]!) || w[k]!.length < 3;
  for (let i = 0; i < t.length; i++) if (!known(i)) {
    let j = i + 1;
    for (let k = j; k < Math.min(t.length, j + 2) && t[k]!.kind === 'word' && !taken[k]; k++) if (!known(k)) j = k + 1;
    groups.push({ i, j, senses: [], facts: [], times: [], words: w.slice(i, j), lifts: [], link: 'none', tags: new Set(), neg: false, intent: false, almost: false, skip: false, other: false, avoided: false, about: false, future: false, day: 'today', doubt: true, repaired: false, count: 0, dropped: false, unknown: true, prep: '', key: w.slice(i, j).join(' '), from: t[i]!.from, to: t[j - 1]!.to });
    i = j - 1;
  }
  // "my <word> was completely drunk": somebody, even when the word is misspelt.
  for (const g of groups) if (g.tags.has('drunk') && !g.other) { let k = g.i - 1; while (k > 0 && /^(completely|complete|\w+ly|so|very|really|super|completement|totalement|tres|trop|vraiment|a|bit|un|peu)$/.test(w[k]!)) k--; if (/^(was|is|got|were|etait|est|a|ete)$/.test(w[k] ?? '') && /^(my|mon|ma|his|her|son|sa|the|le|la)$/.test(w[k - 2] ?? '')) g.other = true; }
  // "Got hammered at the party", not "hammered a nail" or "got hammered by the exam".
  for (const g of groups) if (g.words.includes('hammered')) { let k = g.i - 1; while (k > 0 && /^(\w+ly|so|very|a|bit|too)$/.test(w[k]!)) k--; if (!/^(was|were|am|got|get|been)$/.test(w[k] ?? '') || /^(by|with|out|in|on|a|the|my|an)$/.test(w[g.j] ?? '')) g.dropped = true; }
  // "I was wasted" is about drinking. "The whole day was wasted" and "was wasted time" are not.
  for (const g of groups) if (g.words.some((x) => /wasted/.test(x))) {
    let k = g.i - 1; while (k > 0 && /^(\w+ly|so|very|a|bit|too|was|were|am|got|get|been)$/.test(w[k]!)) k--;
    if (/^(time|hours?|an|my|the|half|\d+|minutes?|mins?)$/.test(w[g.j] ?? '') || (!w.slice(Math.max(0, k), g.j).includes('got') ? !/^(i|we)$/.test(w[k] ?? '') : /^(time|hours?|day|morning|afternoon|evening|night|week|minutes?|mins?|it|lot)$/.test(w[k] ?? ''))) g.dropped = true;
  }
  groups.sort((a, b) => a.i - b.i);
  // "with Zorglub", "at the zorg": it only completes what I was doing.
  for (const g of groups) if (g.unknown) {
    const beside = groups.filter((x) => !x.unknown && takesTime(x) && x.senses.length + x.tags.size > 0 && ['none', 'verb', 'me', 'and'].includes(x.i < g.i ? linkBetween(x.j, g.i, atoms, w) : linkBetween(g.j, x.i, atoms, w)));
    if (beside.length && (/^(with|avec|chez|at|to|in|dans|a|au|aux|de|du|of|on|sur|for|pour|from|by|par|near|and|et)$/.test(prepBefore(g.i)) || beside.some((x) => (x.i < g.i ? g.i - x.j : x.i - g.j) <= 1))) g.minor = true;
    if (/^(was|were|is|are|est|etait|sont|etaient|so|very|too|trop|tres|super)$/.test(w[g.i - 1] ?? '')) g.minor = true;
  }
  // An unknown word lives in the clause around it.
  groups.forEach((g, k) => { if (!g.unknown) return; const p = groups[k - 1]; if (p && !p.unknown && linkBetween(p.j, g.i, atoms, w) === 'none' && (p.day !== 'today' || p.other)) { g.day = p.day; g.other = p.other; } const before = atoms.filter((a) => a.j <= g.i && a.i >= g.i - 5); if (before.some((a) => isTag(a.sense, 'neg', 'person', 'yesterday', 'tomorrow', 'future', 'intent')) && linkBetween(before.find((a) => isTag(a.sense, 'neg', 'person', 'yesterday', 'tomorrow', 'future', 'intent'))!.j, g.i, atoms, w) !== 'stop') g.other = true; });

  // "finished at 6, started at 4": which end of the activity?
  for (const time of times) if (time.from && !time.to && time.minutes === undefined) {
    const verb = [...atoms].reverse().find((a) => a.j <= time.i && !a.time && (isTag(a.sense, 'verb') || /^(ended|over|stopped|arrete)/.test(a.words)));
    if (verb && /^(finish|finished|fini|termine|ended|stopped|arrete)$/.test(verb.words) && ['none', 'verb'].includes(linkBetween(verb.j, time.i, atoms, w)) && !times.some((x) => x !== time && x.i >= verb.j && x.i < time.i)) { time.to = time.from; delete time.from; }
  }
  // "au lieu de 7h", "before sleeping around 11"
  for (let k = times.length - 1; k >= 0; k--) {
    const time = times[k]!, next = times[k + 1];
    if (atoms.some((a) => isTag(a.sense, 'instead') && a.j >= time.i && a.j <= time.i + 1)) times.splice(k, 1);
    else if (time.before === 'bed' && next?.from && !next.to && next.i <= time.j + 1) { time.to = next.from; time.vague = true; delete time.before; times.splice(k + 1, 1); }
  }
  fixTimes(t, w, times, atoms);
  // "20 min of flashcards on my phone": the phone is only the tool.
  // "j'ai rien bu", "drank nothing", "the drink I like most", "an app on my phone".
  for (const g of groups) {
    if (g.tags.has('drank') && !g.tags.has('alcohol') && (w[g.i - 1] === 'rien' || /^(nothing|rien)$/.test(w[g.j] ?? ''))) g.neg = true;
    if (g.words.length === 1 && g.words[0] === 'drink' && /^(the|my|a|favou?rite|energy|best|sports?)$/.test(w[g.i - 1] ?? '') && !g.tags.has('consume')) g.dropped = true;
    if (/^(app|appli|application)$/.test(w[g.i - 1] ?? '') && /^(on|sur)$/.test(w[g.i]!)) g.about = g.minor = true;
  }
  // "Revised nothing", "studied almost nothing today", "rien révisé", "ate nothing": it was not done.
  for (const g of groups) if (!g.neg && !g.times.length && ((/^( (almost|absolutely|basically|literally|quasiment|presque))? (nothing|rien)( (at all|today|tonight|du tout|aujourd|ce soir|useful|d utile|this|all)| [.,;!?]|$)/.test(` ${w.slice(g.j, g.j + 4).join(' ')}`) && g.senses.every((s) => s.k === 'act') && /^(revised|studied|worked|trained|ate|eaten|did|revise|bosse|travaille|mange|etudie|entraine|train|practiced|practised)$/.test(w[g.j - 1] ?? '')) || (w[g.i - 1] === 'rien' && /^(revise|bosse|travaille|etudie|mange)$/.test(w[g.i] ?? '') && (g.j - g.i > 1 || /^([.,;!?]|aujourd|today|ce|de|du|en)?$/.test(w[g.j] ?? ''))) || /(^| )(revised|studied|revise|etudie|bosse|travaille) (nothing|rien) (for|in|on|en|pour)( |$)/.test(w.slice(g.i, g.j + 1).join(' ')))) g.neg = true;
  // "nothing for my business", "rien en physique".
  for (const g of groups) if (/(^| )(nothing|rien|zero) (at all |done |fait |du tout |foutu |de fait )?(for|on|in|about|pour|en|sur|cote)( (my|the|mon|ma|mes|le|la|les))?$/.test(w.slice(Math.max(0, g.i - 5), g.i).join(' ')) && !g.tags.has('alcohol')) g.neg = true;
  // "On m'a proposé une bière, j'ai dit non": the answer counts, even when the verb is misspelt.
  for (const g of groups) if (g.tags.has('alcohol') || g.tags.has('drank')) {
    const after = ` ${w.slice(g.j, g.j + 6).join(' ')} `;
    // "had two beers then said no to a third": the two were drunk.
    if (g.count > 0 && / (had|drank|bu|took|pris|got|downed|finished|fini) /.test(` ${w.slice(Math.max(0, g.i - 5), g.j).join(' ')} `) && !/ (m|nous|me|us) /.test(` ${w.slice(Math.max(0, g.i - 6), g.j).join(' ')} `) && / (said no|dit non|refused?|declined) /.test(after)) { g.avoided = false; continue; }
    if (/^ ([.,;?!] )?(but |mais |and |et )?(j ai |i |je |on a |we )?(dit non|said no|refused?|declined|passed on (it|that)|non merci|no thanks|no thank you) /.test(after)) g.neg = true;
    else if (/ (on|il|elle|ils|elles|tom|lea) (m|nous) (a|ont) \w+ ((une?|des|du|de|la|deux|trois) )*$/.test(` ${w.slice(Math.max(0, g.i - 8), g.i).join(' ')} `) && !g.tags.has('drank')) g.doubt = true;
  }
  const samePhrase = (a: number, b: number) => b - a <= 4 && w.slice(a, b).every((x, k) => !inTime[a + k] && t[a + k]!.kind === 'word' && !/^(and|then|but|so|puis|et|mais|donc|ensuite|apres|after|before|avant|while|pendant|or|ou)$/.test(x));
  groups.forEach((g, k) => { const b = groups[k - 1]; if (b && !b.unknown && samePhrase(b.j, g.i) && /^(on|sur)$/.test(w[g.i]!) && /(phone|tel|telephone|portable|ecran)$/.test(g.words.join(' ')) && (b.tags.has('cards') || b.tags.has('homework') || b.tags.has('work') || b.senses.some((s) => s.k === 'subject' || s.k === 'business' || (s.k === 'act' && ['hobby', 'family', 'business', 'study', 'sport'].includes(s.a)))|| b.words.some((x) => /^medit/.test(x))) && !b.tags.has('play') && !b.tags.has('consume')) g.about = g.minor = true; });
  // "Headache all day so I just did flash cards": the pain lasted all day, not the cards.
  for (let k = times.length - 1; k >= 0; k--) { const x = times[k]!; if (x.part && x.full && x.minutes === undefined && atoms.some((a) => a.j === x.i && a.sense && (a.sense.k === 'body' || a.sense.k === 'mood' || isTag(a.sense, 'sick', 'hurt')))) times.splice(k, 1); else if (x.part && x.full && /^(tired|exhausted|sleepy|ko|creve|crevee|fatigue|fatiguee|epuise|epuisee|bored|busy|grumpy|raining|rain)$/.test(w[x.i - 1] ?? '')) times.splice(k, 1); }
  // "The teacher gave us homework", "on a eu des devoirs en physique": given, not done.
  for (const g of groups) if (g.tags.has('homework') && !g.tags.has('work') && !g.neg && !g.dropped && !g.times.length && !g.tags.has('exam') && /(^| )(gave|gives|given|assigned|got|have|had|donne|file|a eu|recu|avons eu) (us |me )?(some |more |lots of |a lot of |another |new |a |des |un |une |du |de la |encore |plein de |beaucoup de |d )*$/.test(`${w.slice(Math.max(0, g.i - 6), g.i).join(' ')} `) && /(^| )(gave us|gives us|gave me|assigned us|assigned|we got|we have|we had|nous a donne|nous a file|m a donne|on a eu|on a recu|nous avons eu)( |$)/.test(w.slice(Math.max(0, g.i - 7), g.i).join(' '))) g.dropped = true;
  // "Physics homework due friday", "DM de maths à rendre lundi": nobody says it was done.
  for (const g of groups) if (g.tags.has('homework') && !g.neg && !g.times.length && /^ (is |was |est |c est )?(due|a rendre|for next|pour (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain)) /.test(` ${w.slice(g.j, g.j + 4).join(' ')} `) && !w.slice(Math.max(0, g.i - 5), g.i).some((x) => /^(did|finished|finish|done|worked|wrote|started|fait|fini|termine|commence|avance|bosse|travaille|on|sur)$/.test(x)) && !times.some((x) => x.i >= g.j && x.i <= g.j + 8 && x.minutes !== undefined)) g.dropped = true;
  for (const g of groups) if (/^(clients?|customers?)$/.test(g.words[0] ?? '') && /(^| )(met|meeting|call|called|rencontre|rdv|vous|vu|appel|appele)( \w+){0,2}$/.test(w.slice(Math.max(0, g.i - 4), g.i).join(' '))) g.met = true;
  // "I planned 3h of maths, did 1h30": the second length is the true one.
  for (const g of groups) if (g.intent && !g.neg && !g.skip && g.day === 'today') { const x = times.find((y) => y.i > g.j && y.i - g.j <= 7 && y.minutes !== undefined && !y.from && /^(did|fait|done|managed)$/.test(w[y.i - 1] === 'only' || w[y.i - 1] === 'que' ? w[y.i - 2] ?? '' : w[y.i - 1] ?? '') && /^([.,;!?]|instead|only|finally|finalement|seulement)?$/.test(w[y.j] ?? '')); if (x && !groups.some((b) => b.i >= g.j && b.i < x.i)) { g.intent = false; g.only = x.i; for (let k = times.length - 1; k >= 0; k--) if (times[k] !== x && times[k]!.i >= g.i - 5 && times[k]!.i < x.i && times[k]!.minutes !== undefined) times.splice(k, 1); } }
  /** A subject or a chapter, told as it is. */ const real1 = (b: Group): boolean => b.senses.length > 0 && b.senses.every((s) => s.k === 'subject' || s.k === 'concept') && !b.neg && !b.skip && !b.other && b.day === 'today' && !b.future && !b.intent;
  // "Grandma gave me 20€": hers before, mine now.
  for (const g of groups) if (g.other && g.senses.length === 0 && g.facts.some((f) => f.f === 'money') && /(^| )(gave (me|us)|m a donne|m a (file|offert)|m ont (donne|file|offert)|sent me|slipped me)( \w+)?$/.test(w.slice(Math.max(0, g.i - 5), g.i).join(' '))) g.other = g.doubt = false;
  // "Thinking of scrolling", "wanted tiktok", "a scrolling free day": it did not happen.
  // "Vaped 5x", "porn 3 times", "clope 4 fois": how often.
  for (const g of groups) { const n = Number(w[g.j]); if ((isSlip(g) || g.senses.some((x) => x.k === 'habit')) && !g.tags.has('alcohol') && Number.isInteger(n) && n > 1 && n <= 30 && /^(x|times|fois)$/.test(w[g.j + 1] ?? '') && !groups.some((x) => x !== g && !x.unknown && x.i >= g.j && x.i < g.j + 2)) { for (const x of groups) if (x !== g && x.unknown && x.i >= g.j && x.i < g.j + 2) x.dropped = true; g.count = n; g.j += 2; } }
  for (const g of groups) if (isSlip(g) && (!g.times.length || /(^| )craved( an?)?$/.test(w.slice(Math.max(0, g.i - 2), g.i).join(' '))) && g.count <= 1 && ((/(^| )(wanted|craved|fancied|tempted by|thinking (of|about)|thought (of|about)|dreaming of|envie (de|d)|pensais (a|au)|pense (a|au))( (a|an|some|my|the|une?))?( (cold|quick|little|petite?))?$/.test(w.slice(Math.max(0, g.i - 5), g.i).join(' ')) && !/^(so i|and|and i|,|, so i|, and)( had| took| drank| got)( one| two| three| a few| some| it| \d|$)/.test(w.slice(g.j, g.j + 5).join(' '))) || /^free( (day|week|evening|morning|today)|$)/.test(w.slice(g.j, g.j + 2).join(' ')))) g.avoided = true;
  // "The teacher gave me back my paper, 16": he gives, but the grade is mine.
  for (const g of groups) if (g.other && g.facts.some((f) => f.f === 'grade') && / (m a rendu|nous a rendu|gave me|gave us|handed back|m a donne) /.test(` ${w.slice(Math.max(0, g.i - 9), g.j).join(' ')} `)) g.other = false;
  // "Two exams today: maths at 9, physics at 2".
  groups.forEach((g, k) => { if (!g.tags.has('exam') || g.neg || g.senses.length || !/s$/.test(g.words[0] ?? '') || !w.slice(g.j, g.j + 4).includes(':')) return; let any = false; for (const b of groups.slice(k + 1)) { if (b.link === 'stop' || !b.senses.some((s) => s.k === 'subject') || b.tags.has('work') || b.tags.has('homework')) break; b.tags.add('exam'); b.day = g.day; any = true; } if (any) g.dropped = true; });
  // "Révisé 2h, surtout les intégrales": what the two hours were about.
  // "Studied 9-12, chem mostly".
  groups.forEach((g, k) => { if (g.dropped || g.senses.length || !(g.tags.has('work') || g.tags.has('homework')) || g.neg || g.skip || g.other) return; const b = groups.slice(k + 1).find((x) => !(x.tags.has('work') && !x.senses.length)); if (b && !b.dropped && !b.unknown && real1(b) && !b.times.length && !b.facts.length && b.senses.every((s) => s.k === 'subject' || s.k === 'concept') && /^(mostly|mainly|surtout|principalement)$/.test(w[b.j] ?? '') && !/^[.;!?]$/.test(w.slice(g.j, b.i).find((x) => /^[.;!?]$/.test(x)) ?? '')) { g.senses.push(...b.senses); b.dropped = true; } });
  groups.forEach((g, k) => { const b = groups[k + 1]; if (b && !g.dropped && !b.dropped && (g.tags.has('work') || g.tags.has('homework')) && !g.senses.length && !g.neg && !g.skip && !g.other && real1(b) && !b.times.length && !b.facts.length && w.slice(g.j, b.i).some((x) => /^(surtout|mostly|mainly|especially|principalement|notamment)$/.test(x)) && b.i - g.j <= 8) { g.senses.push(...b.senses); b.dropped = true; } });
  // "Révision générale pour le bac blanc: 2h maths, 1h physique": the title of a list.
  groups.forEach((g, k) => { const b = groups[k + 1]; if (b && !g.dropped && g.tags.has('homework') && !g.senses.length && !g.times.length && !g.facts.length && !g.neg && !g.skip && !g.other && real1(b) && times.some((x) => x.minutes !== undefined && x.i >= g.j && x.i <= b.j) && w.slice(g.j, g.j + 3).includes(':') && b.i - g.j <= 5) g.dropped = true; });
  // "Insta: 3 posts for the stickers business": work, not scrolling.
  for (const g of groups) if (g.senses.length === 1 && g.senses[0]!.k === 'act' && g.senses[0]!.a === 'scrolling' && / (posts?|story|stories|reels?|videos?|publications?) (for|pour|about|sur) (\S+ ){0,4}(business|shop|boutique|clients?|customers?|marque|brand) /.test(` ${w.slice(g.j, g.j + 10).join(' ')} `)) g.dropped = true;
  // "Chimie orga: 3 fiches en 1h30": one thing.
  groups.forEach((g, k) => { const b = groups[k - 1]; if (b && !b.dropped && g.tags.has('homework') && !g.senses.length && !b.times.length && !b.facts.length && b.senses.length > 0 && b.senses.every((s) => s.k === 'subject' || s.k === 'concept') && b.tags.size === 0 && !b.neg && !b.skip && !b.other && w.slice(b.j, g.i).includes(':') && g.i - b.j <= 3) { g.senses.push(...b.senses); b.dropped = true; } });
  // "No screen after 9pm": the hour of a rule, not of what I said before.
  for (let k = times.length - 1; k >= 0; k--) if (/ (no|pas|sans|zero|aucun) (d |de )?(phone|screens?|ecrans?|tel|telephone|insta|social media) $/.test(` ${w.slice(Math.max(0, times[k]!.i - 5), times[k]!.i).join(' ')} `) && /^(after|apres|before|avant|from|a|des)$/.test(w[times[k]!.i] ?? '')) times.splice(k, 1);
  // "Delivered to the client, he paid 60€": the money comes to me.
  for (const g of groups) if (g.tags.has('spend') && g.other && g.facts.some((f) => f.f === 'money') && w.slice(Math.max(0, g.i - 8), g.i).some((x) => /^(clients?|customers?|eleves?|students?)$/.test(x)) && /(^| )(il|elle|ils|elles|he|she|they)( m| me)?( a| ont)?( paye| paid)?$/.test(w.slice(Math.max(0, g.i - 4), g.i).join(' '))) { g.tags.delete('spend'); g.tags.add('earn'); g.other = false; }
  // "Back from the gym at 8", "rentré du foot à 20h": the hour it ended.
  for (const [k, x] of times.entries()) if (x.from && !x.to && x.minutes === undefined && / (back from|home from|rentre du|rentree du|rentre de|rentree de|sorti de|sorti du|sortie de|sortie du) (the |my |la |l |mon |ma )?\S+( \S+)?$/.test(` ${w.slice(Math.max(0, x.i - 6), x.i).join(' ')}`)) { const { from, ...rest } = x; times[k] = { ...rest, to: from }; }
  // "Grandma's for lunch, back at 4": the hour I came home, not the hour of the lunch.
  for (let k = times.length - 1; k >= 0; k--) { const x = times[k]!; if (x.from && !x.to && x.minutes === undefined && /^(back|retour)$/.test(w[x.i - 1] ?? '') && /^([.,;]|and|et|then|puis)?$/.test(w[x.i - 2] ?? '') && !atoms.some((a) => a.i <= x.i - 1 && a.j > x.i - 1 && a.sense?.k !== 'muscle' && a.sense?.k !== 'body')) times.splice(k, 1); }
  // "Watched a lecture on derivatives on youtube", "regardé une vidéo sur le redox": a lesson, wherever it was.
  groups.forEach((g, k) => {
    if (!g.tags.has('watch') || g.neg || g.skip || g.other || g.dropped) return;
    const end = w.findIndex((x, m) => m >= g.j && /^[.;!?,]$/.test(x)), stop = end < 0 ? w.length : end, near = groups.slice(k + 1, k + 4).filter((x) => x.i < stop && x.i - g.j <= 9), topic = near.find((x) => x.senses.length > 0 && x.senses.every((s) => s.k === 'subject' || (s.k === 'concept' && s.s !== null)) && /(^| )(on|about|of|sur|de|du|d) ?(the |my |les? |la |l )?$/.test(w.slice(Math.max(g.j, x.i - 3), x.i).join(' ') + ' '));
    if (!topic || !w.slice(g.i, topic.i).some((x) => /^(video|videos|lecture|lectures|lesson|lessons|course|cours|tutorial|tuto|tutos|explanation|playlist)$/.test(x))) return;
    g.tags.delete('watch'); g.tags.add('work'); g.senses = [...topic.senses]; g.key = topic.key; for (const x of near) if (x === topic || x.tags.has('class') || /(^| )youtube$/.test(x.words.join(' '))) x.dropped = true;
  });
  // "Didn't understand anything about induction": about the hour already told, not another study.
  for (const g of groups) if (!g.times.length && g.senses.length > 0 && g.senses.every((s) => s.k === 'concept' || s.k === 'subject') && /(^| )(understand|get|understood|compris) (anything |a thing |much |nothing |rien )?(about|of|in|a|au|aux|sur|en) (the |la |le |les |l )?$/.test(`${w.slice(Math.max(0, g.i - 6), g.i).join(' ')} `) && groups.some((x) => x !== g && !x.dropped && x.i < g.i && x.senses.some((s) => s.k === 'subject'))) g.dropped = true;
  // "Commencé un DM, reste 2 exos", "2 exercises left": to do, not done.
  for (const g of groups) if (g.tags.has('homework') && !g.times.length && (/(^| )(reste|restent|still|remains?|remaining|manque)( \d+| encore| deux| trois| un| une| two| three| a| one| des| les| to do| a faire| a finir)*$/.test(w.slice(Math.max(0, g.i - 4), g.i + 1).join(' ').replace(/ \S*$/, '')) || /^(left|remaining|restants?|restantes?)( |$)|^to (go|do|finish)( |$)|^a (faire|finir)( |$)/.test(w.slice(g.j, g.j + 3).join(' ')))) g.dropped = true;
  // "Préparé la colle de demain 2h", "prepared the oral": work, not the exam itself.
  for (const g of groups) if (g.tags.has('exam') && !g.neg && w.slice(Math.max(0, g.i - 4), g.i).some((x, k, l) => /^(prepared?|prepped|preparee)$/.test(x) && !l.slice(k).some((y) => /^[.,;!?]$|^(and|et|then|puis)$/.test(y)))) { g.tags.delete('exam'); g.tags.add('work'); }
  // "Revised 3h the chemistry exam": what I studied, not an exam I had.
  groups.forEach((g, k) => { const b = groups[k - 1]; if (b && !b.dropped && g.tags.has('exam') && !g.neg && !g.times.length && !g.facts.length && b.tags.has('work') && !b.neg && !b.skip && !b.intent && times.some((x) => x.minutes !== undefined && x.i >= b.j && x.j <= g.i) && w.slice(b.j, g.i).every((x) => /^(\d+|h|min|mins|minutes?|hours?|heures?|for|the|my|pour|le|la|l|les|mon|ma|de|du|d|a|an|un|une)$/.test(x))) { b.senses.push(...g.senses); if (!b.key || b.words.join(' ').length) b.key = g.key; g.dropped = true; } });
  // "Interro de chimie vendredi", "maths test on monday": an exam with the name of a day and no past word is still to come.
  for (const g of groups) if (g.tags.has('exam') && !g.neg && !g.skip && g.day === 'today' && !g.facts.length) {
    const next = w.slice(g.j, g.j + 6).join(' '), said = /^(is |est |c est |it s |will be )?(on |le |this |ce |pour |for )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)( (?!dernier|passe)|$)/.test(next), before = /(^| )(monday|tuesday|wednesday|thursday|friday|saturday|sunday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)( i have| j ai| on a| we have)?( a| an| un| une| my| mon| ma)?$/.test(w.slice(Math.max(0, g.i - 5), g.i).join(' '));
    if ((said || before) && !w.slice(Math.max(0, g.i - 6), g.i).some((x) => /^(had|eu|passe|did|fait|was|last|went|got)$/.test(x)) && g.senses.some((s) => s.k === 'subject' || s.k === 'concept')) g.day = 'tomorrow';
    // "Exam on friday so tomorrow I must do 3h": no subject, and not today: those three hours are not an exam.
    else if (said && !g.senses.length && !g.times.length && !/ (was|went|etait) /.test(` ${w.slice(g.j, g.j + 5).join(' ')} `) && !w.slice(Math.max(0, g.i - 6), g.i).some((x) => /^(had|eu|passe|did|fait|was|last|went|got)$/.test(x))) g.dropped = true;
  }
  const lonelyTimes = attach(times, groups, atoms, w);
  // "Scrolling 0h", "0 min of sport": I did not do it.
  for (const g of groups) if (g.times.some((x) => x.minutes === 0)) { g.times = g.times.filter((x) => x.minutes !== 0); if (!g.times.length) g.neg = true; }
  // "planned to study from 2 to 5 but I started at 3 and finished at 5:30": done, at another hour.
  for (const g of groups) if (g.intent && !g.neg && !g.skip && g.day === 'today') { const begun = g.times.find((x) => x.i > g.i + 3 && (x.from || x.to) && w.slice(Math.max(0, x.i - 3), x.i).some((y) => /^(started|began|commence|debute|finished|fini|termine)$/.test(y))); if (begun) { g.intent = false; g.only = begun.i; } }
  for (const g of groups) if (g.only !== undefined && g.times.some((x) => x.i >= g.only!)) g.times = g.times.filter((x) => x.i >= g.only!);
  // "Slept 8h": eight hours of sleep, not "in bed at 8".
  for (const g of groups) if (g.tags.has('slept')) g.times = g.times.map((x) => { const n = Number(w[x.i]); if (!x.from || x.to || x.minutes !== undefined || !(n >= 3 && n <= 13) || w[x.i + 1] !== 'h' || !/^(slept|sleep|dormi|only|just|like|about|around|environ|genre|had|got)$/.test(w[x.i - 1] ?? '')) return x; const { from, ...rest } = x; void from; const more = Number(w[x.i + 2]); return { ...rest, minutes: n * 60 + (x.j > x.i + 2 && more < 60 ? more : 0) }; });
  // "Watched a lecture on thermodynamics": one thing.
  groups.forEach((g, k) => { const b = groups[k + 1]; if (b && g.tags.has('watch') && g.tags.has('class') && !g.times.length && !g.neg && !g.senses.some((s) => s.k === 'subject' || s.k === 'concept') && b.senses.some((s) => s.k === 'subject' || s.k === 'concept') && linkBetween(g.j, b.i, atoms, w) === 'none' && b.i - g.j <= 3) g.dropped = true; });
  // "Read chapter 7 of the physics book in 35 min": physics, not a novel.
  groups.forEach((g, k) => { if (g.senses.length !== 1 || g.senses[0]!.k !== 'act' || (g.senses[0] as { title: string }).title !== 'reading' || g.neg || g.unknown) return; const b = [groups[k + 1], groups[k - 1]].find((x) => x && !x.dropped && x.tags.has('homework') && x.senses.some((s) => s.k === 'subject') && linkBetween(Math.min(g.j, x.j), Math.max(g.i, x.i), atoms, w) === 'none' && Math.max(g.i, x.i) - Math.min(g.j, x.j) <= 3); if (b) { b.times.push(...g.times); g.dropped = true; } });
  weigh(t, w, groups, atoms, inTime);
  // "stopped gaming after 30 minutes": so I did play for 30 minutes.
  for (const g of groups) if (g.avoided && g.times.some((x) => x.minutes !== undefined && x.i >= g.j && x.i <= g.j + 3 && /^(after|apres|bout)$/.test(w[x.i - 1] === 'de' || w[x.i - 1] === 'd' ? w[x.i - 2] ?? '' : w[x.i - 1] ?? '')) && /^(quit|stopped|stop|gave|arrete|lache|abandonne|up|de)$/.test(w[g.i - 1] ?? '')) { g.avoided = false; if (!g.other) g.doubt = false; }
  // "Stopped gaming at 11": I played until 11. Zeus asks, he does not accuse.
  for (const g of groups) if (g.avoided && !g.neg && !g.other && g.times.some((x) => (x.to || x.from) && x.i >= g.j && x.i <= g.j + 2 && !/^(ans|years?|yo)$/.test(w[x.j] ?? '')) && /^(stopped|arrete|quit)$/.test(w[g.i - 1] === 'de' ? w[g.i - 2] ?? '' : w[g.i - 1] ?? '')) { g.avoided = false; g.doubt = true; g.times = g.times.map((x) => { if (x.to || !x.from) return x; const { from, ...rest } = x; return { ...rest, to: from }; }); }
  // "A maths test next friday and a physics one the week after": another test, not an hour of physics.
  groups.forEach((g, k) => {
    if (!g.senses.some((s) => s.k === 'subject') || g.times.length || g.tags.size || !(w[g.j] === 'one' || (/^(un|une|autre)$/.test(w[g.i - 2] ?? '') && /^(de|en|d)$/.test(w[g.i - 1] ?? '')))) return;
    const like = groups.slice(0, k).findLast((x) => x.tags.has('exam') || x.tags.has('homework') || x.tags.has('class')); if (!like || g.i - like.j > 10 || w.slice(like.j, g.i).some((x) => /^[.;!?]$/.test(x))) return;
    for (const x of ['exam', 'homework', 'class'] as const) if (like.tags.has(x)) g.tags.add(x); if (g.day === 'today') g.day = like.day; g.future = like.future; if (w[g.j] === 'one') taken[g.j] = true;
  });
  // "Muscu non, trop fatigué", "maths : non".
  for (const g of groups) { const k = /^[:?]$/.test(w[g.j] ?? '') ? g.j + 1 : g.j; if (/^(non|nope|nah)$/.test(w[k] ?? '') && !g.times.length && g.senses.some((x) => x.k === 'act' || x.k === 'subject' || x.k === 'muscle') && (t[k + 1] === undefined || t[k + 1]!.kind === 'sign' || /^(trop|parce|car|mais|et|puis|desole|desolee|too|because|but|and)$/.test(w[k + 1]!))) g.neg = true; }
  // "Yesterday chemistry 2h, saturday just family": saturday is not today either.
  for (const g of groups) if (g.day === 'today') { let k = g.i - 1; while (k >= 0 && t[k]!.kind !== 'sign' && k > g.i - 6 && !/^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)$/.test(w[k]!)) k--; if (k > 0 && /day$|di$|dimanche/.test(w[k]!) && /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)$/.test(w[k]!) && w.slice(0, k).some((x) => x === 'yesterday' || x === 'hier') && !w.slice(k, g.i).some((x) => /^(today|now|maintenant|auj)$/.test(x))) g.day = 'yesterday'; }
  const leftovers = findLeftovers(t, w, taken, groups);
  // As I wrote it and as it was repaired: a repair must never hide these words.
  const written = ` ${tokenize(text).map((x) => x.w).join(' ')} `, plain = ` ${w.join(' ')} `, says = (p: string) => plain.includes(` ${p} `) || written.includes(` ${p} `);
  // Whole sentences, both spellings. A joke about homework or the story of a film is not mine.
  const dark = [written, plain].map(darkness);
  const distress = dark.some((x) => x.clear) || (SERIOUS_PHRASES.some((p) => says(p.join(' '))) && !SERIOUS_EXCEPT.some(says) && !dark.every((x) => x.told));
  // "I can't take it anymore" ends there. "I can't take it anymore, these maths" may be about maths: it then needs another sign.
  const ends = (list: readonly string[]) => list.filter((p) => new RegExp(` ${p} ([.,;!?]|and|et|mais|but|i|je|j|so|donc|lol|$)`).test(plain) || new RegExp(` ${p} ([.,;!?]|and|et|mais|but|i|je|j|so|donc|lol|$)`).test(written)), longest = (l: string[]) => l.filter((p) => !l.some((q) => q !== p && q.includes(p)));
  const listed = 2 * longest(ends(HEAVY)).length + longest(ends(WEARY)).length, heavy = SERIOUS_EXCEPT.some(says) ? 0 : Math.max(listed, ...dark.map((x) => 2 * x.heavy)); // the same words never count twice
  void lonely;
  // "Lost 2h, maths 1h", "no phone for 3h, maths 1h": the length just after a name is its own; the one before the comma belongs to something else.
  for (const g of groups) if (g.times.length > 1) { const own = g.times.find((x) => x.i === g.j && ((x.minutes !== undefined && !x.from && !x.to) || (x.from && x.to))); if (own) g.times = g.times.filter((x) => x === own || (x.from && (own.from ? x.to || !/^(depuis|since)$/.test(w[x.i] ?? '') : true)) || x.to || x.part || (x.minutes === undefined && !x.from) || x.j > g.i || !w.slice(x.j, g.i).some((y) => /^[.,;!?]$/.test(y))); }
  return { tokens: t, groups, leftovers, distress, heavy, lonelyTimes };
}

function linkBetween(from: number, to: number, atoms: readonly Atom[], w: readonly string[]): Link {
  let l: Link = 'none';
  for (let k = from; k < to; k++) { if (/^[.;!?]$/.test(w[k]!)) l = 'stop'; else if (w[k] === ',' || (w[k] === ':' && !(/^\d+$/.test(w[k - 1] ?? '') && /^\d/.test(w[k + 1] ?? '')))) l = stronger(l, 'comma'); /* not the ':' of 3:30 */ else if (w[k] === '&' || w[k] === '+') l = stronger(l, 'and'); }
  for (const a of atoms) if (a.i >= from && a.i < to && a.sense?.k === 'tag') {
    const m: Partial<Record<Tag, Link>> = { then: 'then', but: 'but', and: 'and', or: 'or', me: 'me', verb: 'verb', fix: 'verb' };
    const x = m[a.sense.t]; if (x && !(x === 'me' && !SUBJECT_PRONOUNS.has(w[a.i]!))) l = stronger(l, x);
  }
  return l;
}

/** "at 9 no wait 9 30", "1h not 2h": keeps only the good one. */
function fixTimes(t: readonly Token[], w: readonly string[], times: Time[], atoms: readonly Atom[]): void {
  for (const a of atoms) {
    const fix = isTag(a.sense, 'fix', 'softfix'), not = isTag(a.sense, 'neg') && /^(not|pas)$/.test(w[a.i]!);
    if (!fix && !not) continue;
    const before = times.find((x) => x.j <= a.i && x.j >= a.i - 1), after = times.find((x) => x.i >= a.j && x.i <= a.j + 3 && Array.from({ length: x.i - a.j }, (_, k) => w[a.j + k]!).every((x2) => /^(it|was|c|etait|est|in|fact|en|fait|plutot|rather|more|like|at|a|i|mean|no|non|,)$/.test(x2)));
    // "2h of physics in the library, no wait 1h30": the only length of this sentence, with nothing else told in between.
    if (!before && isTag(a.sense, 'fix') && after?.minutes !== undefined && !after.from) {
      const far = times.findLast((x) => x.j <= a.i); if (far && far.minutes !== undefined && !far.from && a.i - far.j <= 9 && !t.slice(far.j, a.i).some((x) => /^[.;!?]$/.test(x.w)) && !/^[a-z]/.test(w[after.j] ?? '') && atoms.filter((x) => x.i >= far.j && x.j <= a.i && x.sense && (x.sense.k === 'act' || x.sense.k === 'subject' || x.sense.k === 'business')).every((x) => x.i - far.j <= 2 && !w.slice(far.j, x.i).some((y) => /^(,|and|et|then|puis)$/.test(y)))) { far.minutes = after.minutes; times.splice(times.indexOf(after), 1); }
      continue;
    }
    if (!before) continue;
    if (not) { if (after && a.j === after.i) times.splice(times.indexOf(after), 1); continue; }
    const bare = after ? null : bareAt(t, a.j + (/^(it|c)$/.test(w[a.j] ?? '') ? 2 : 0));
    const got: Partial<Time> | null = after ?? (bare ? (before.minutes !== undefined && !before.from ? (bare.length !== null ? { minutes: bare.length } : bare.n > 0 && bare.n <= 12 && before.minutes % 60 === 0 ? { minutes: bare.n * 60 } : null) : bare.clock.length ? { from: bare.clock } : null) : null);
    if (!got) continue;
    const j = after?.j ?? bare!.j;
    if (got.from && got.to) { if (!before.from && !before.to) continue; before.from = got.from; before.to = got.to; delete before.minutes; }
    else if (got.from && (before.to || before.from)) { if (before.to) before.to = got.from; else before.from = got.from; } else if (got.to && before.to) before.to = got.to; else if (got.minutes !== undefined && before.minutes !== undefined) before.minutes = got.minutes; else continue;
    if (after) times.splice(times.indexOf(after), 1);
    before.j = j; delete before.vague;
  }
}

/** Where a name of mine (project, concept, habit, learned word) that starts here ends. 0 = none starts here. */
function ownEndsAt(index: Index, w: readonly string[], i: number): number {
  let end = 0;
  for (let n = 0, e = match(index, w, i); e; e = match(index, w, i, ++n)) if (['business', 'concept', 'habit'].includes(e.sense.k) && ('id' in e.sense || 'key' in e.sense) || (e.sense.k === 'act' && e.sense.learned)) end = Math.max(end, i + e.words.length);
  return end;
}
const takesTime = (g: Group) => !g.dropped && !g.facts.some((f) => (f.f === 'grade' && !g.tags.has('exam')) || (f.f === 'money' && !g.met)) && (g.senses.length === 0 || !g.senses.every((s) => s.k === 'mood' || s.k === 'body')) || g.tags.has('wake') || g.tags.has('bed') || g.tags.has('asleep') || g.tags.has('slept') || g.tags.has('again') || g.unknown;
// "on my phone 4-5, then <something> 6-7": the second range is more phone only if nothing else was said.
const LINK_WORDS = /^([.,;]|and|et|then|puis|again|encore|also|aussi|ensuite|after|apres|later|from|de|that|ca|more|plus|like|genre|so|re)$/;
const WEATHER = /^(rain(ed|ing|y)?|snow(ed|ing|y)?|pour(ed|ing)|sunny|cloudy|windy|foggy|stormy|freezing|plu|pleut|pleuvait|neige|neigeait|gris|soleil|vent|beau|moche|froid|chaud|cold|hot|warm)$/;
const isSlip = (g: Group) => g.tags.has('alcohol') || g.senses.some((s) => s.k === 'act' && SLIP_ACTS.has(s.a));
/** Gives each time to the right activity: usually the one just before, unless the sentence starts with the time. */
function attach(times: Time[], groups: Group[], atoms: readonly Atom[], w: readonly string[]): Time[] {
  const able = groups.filter((g) => g.tags.size + g.senses.length > 0 || g.unknown ? takesTime(g) : false).filter((g) => !g.minor && (g.unknown || !(g.senses.length === 0 && [...g.tags].every((x) => ['sick', 'hurt', 'soft', 'people'].includes(x)) && !g.tags.has('people'))));
  const COST: Record<Link, number> = { none: 0, verb: 0.3, me: 0.9, or: 0.8, and: 1, comma: 1.8, but: 2.6, then: 2.8, stop: 4 };
  // "Finished at 10:30", "it took me 2h", "j'y suis allé de 21h à 1h": about what was said just before.
  const backward = (x: Time): boolean => {
    let k = x.i - 1;
    while (/^(me|us|nous|m|there|only|just|about|around|a|environ|presque|almost|nearly|at|en|tout|total|in|on)$/.test(w[k] ?? '')) k--;
    if (able.some((g) => (g.i <= k && g.j > k) || (g.i === x.j && x.minutes !== undefined))) return false;
    if (/^(took|pris|lasted|dure|stayed|reste|restee)$/.test(w[k] ?? '')) return true;
    // "stopped gaming after 30 minutes"
    if (/^(after|apres|au|bout)$/.test(w[x.i - 1] ?? '') && x.minutes !== undefined && w.slice(Math.max(0, x.i - 6), x.i).some((y) => /^(quit|stopped|gave|arrete|lache|abandonne)$/.test(y))) return true;
    if (/^(finished|started|began|ended|fini|commence|termine|stopped|arrete|debute)$/.test(w[k] ?? '')) return /^([.,;!?]|and|et|then|puis|i|j|je|ai|had)$/.test(w[k - 1] ?? '.') || times.some((y) => y.j === k);
    return /^(alle|allee|went|gone)$/.test(w[k] ?? '') && /^(y|suis|i)$/.test(w[k - 1] ?? '') && x.from !== undefined;
  };
  interface State { cost: number; chosen: (Group | null)[]; slots: Map<Group, string[]> }
  let beam: State[] = [{ cost: 0, chosen: [], slots: new Map() }];
  // "Evening: football 7-8:30 and pizza after": the evening and the hours go together.
  const slotOf = (x: Time) => [...(x.from && x.to ? ['start'] : x.from || x.after || x.during ? ['start', 'when'] : x.part ? ['when'] : []), ...(x.to || x.until || x.before ? ['end'] : []), ...(x.minutes !== undefined ? ['length'] : [])];
  for (const time of times) {
    const left = able.filter((g) => g.i < time.i).slice(-3), right = able.filter((g) => g.i >= time.j).slice(0, 2);
    const options: [Group | null, number][] = [[null, 5.5]];
    const others = (from: number, to: number) => able.filter((g) => g.i >= from && g.j <= to && !g.unknown).length * 2 + able.filter((g) => g.i >= from && g.j <= to && g.unknown).length * 0.8;
    const otherTimes = (from: number, to: number) => times.filter((x) => x !== time && x.i >= from && x.j <= to).length;
    const alone = (g: Group) => (g.tags.has('wake') || g.tags.has('bed') ? (time.minutes !== undefined && !time.from ? 6 : time.from && time.to ? 3 : 0) : 0) + (g.unknown ? 0.9 : 0) + (g.tags.has('neutral') && time.from && time.to ? 3.5 : 0) + (g.tags.has('alcohol') || g.tags.has('drank') ? 0.8 : 0) + (g.senses.length === 0 && g.tags.has('people') && g.tags.size === 1 ? 0.3 : 0) + (g.neg || g.other || g.intent ? 0.7 : 0);
    for (const g of left) { const from = Math.min(g.j, time.i); options.push([g, 0.12 * Math.max(0, time.i - from) + COST[linkBetween(from, time.i, atoms, w)] + others(from, time.i) + alone(g) + (time.leansRight && g.j <= time.i ? 3 : 0) + 0.15 * otherTimes(from, time.i)]); }
    // "2h15 of work, tomorrow I start the next one": those two hours are not tomorrow's.
    // "9 to 12 on physics and 2 to 5 on maths": "on" points to the right.
    const points = /^(on|sur)$/.test(w[time.j] ?? '') && right[0] && right[0].i === time.j + 1 && time.from && time.to ? right[0] : null; if (points) { options.length = 0; options.push([points, 0.1]); }
    for (const g of points ? [] : right) if (!['then', 'stop'].includes(linkBetween(time.j, g.i, atoms, w)) && !(g.day === 'tomorrow' && w.slice(time.j, g.i).some((x) => /^(tomorrow|demain|tmrw|tmr)$/.test(x)))) options.push([g, 0.8 + 0.12 * (g.i - time.j) + COST[linkBetween(time.j, g.i, atoms, w)] * (linkBetween(time.j, g.i, atoms, w) === 'me' ? 0.6 : 1) + others(time.j, g.i) + alone(g) - (time.leansRight ? 1 : 0) + 0.15 * otherTimes(time.j, g.i)]);
    // "It rained all day": the length of the rain, not of my dinner.
    if (time.part && WEATHER.test(w[time.i - 1] ?? '')) { options.length = 0; options.push([null, 0]); }
    const only = left.find((g) => g.only !== undefined && time.i >= g.only && time.i - g.only <= 8);
    if (options.length === 1) { /* Nothing to choose. */ } else if (only) { options.length = 0; options.push([only, 0.2]); } else if (backward(time) && left.length) { const g = left.at(-1)!; options.length = 0; options.push([g, 0.2], [null, 5.5]); for (const r of right) options.push([r, 4]); }
    // "Maths 2h this morning, 1h this afternoon": the second pair belongs to the same thing, whatever sign is between.
    const at = times.indexOf(time), only2 = (k: number) => { const [a, b, c, d] = [times[k - 2], times[k - 1], times[k], times[k + 1]]; return !!(a && b && c && d) && a.minutes !== undefined && !a.from && !!b.part && c.minutes !== undefined && !c.from && !!d.part && b.i - a.j <= 1 && d.i - c.j <= 1 && c.i - b.j <= 2 && w.slice(b.j, c.i).every((x) => /^(,|puis|then|et|and|plus)$/.test(x)); };
    // "À 20h ce soir", "at 6 for an hour": two pieces that touch are one phrase about one thing.
    const piece = times[at - 1], bare = (x: Time) => x.part !== undefined && !x.from && !x.to && x.minutes === undefined, glued = piece !== undefined && piece.j === time.i && !time.leansRight && !/^(after|apres)$/.test(w[time.i] ?? '') && (bare(time) ? !!piece.from : piece.from !== undefined && !piece.to && time.minutes !== undefined && !time.from);
    const nextBeam: State[] = [];
    for (const s of beam) for (const [g, c] of only2(at) || only2(at - 1) ? [[s.chosen[at - 1] ?? null, 0.2] as [Group | null, number]] : options) {
      if (only2(at) || only2(at - 1)) { nextBeam.push({ cost: s.cost + c, chosen: [...s.chosen, g], slots: s.slots }); continue; }
      let cost = s.cost + c; if (glued && s.chosen[at - 1] !== g) cost += 1.5;
      const slots = new Map(s.slots);
      if (g) {
        /* "This morning I got up at 7": the morning and the hour go together. */ const had = slots.get(g) ?? [], mine = (g.tags.has('wake') || g.tags.has('bed')) && time.part && !time.from && !time.to && time.minutes === undefined ? ['part'] : glued && bare(time) && s.chosen[at - 1] === g ? ['part'] : slotOf(time);
        const clash = Math.min(mine.includes('start') && mine.includes('when') ? mine.length - 1 : mine.length, mine.filter((x) => had.includes(x)).length);
        // Two full ranges joined by "and" = the same activity twice.
        const said = clash ? times[s.chosen.lastIndexOf(g)]! : null;
        const parted = said && time.minutes !== undefined && said.minutes !== undefined && linkBetween(said.j, time.i, atoms, w) === 'and' && times.some((x) => x.part && x.i >= said.j && x.i <= time.i) && times.some((x) => x.part && x.i >= time.j && x.i <= time.j + 1);
if (parted) cost += 0.2; else if (said) cost += mine.length === 2 && had.length === 2 && ['and', 'then', 'comma'].includes(linkBetween(said.j, time.i, atoms, w)) && !groups.some((x) => x.i >= said.j && x.i < time.i) && (!isSlip(g) || w.slice(said.j, time.i).every((x) => LINK_WORDS.test(x))) ? 0.2 - COST[linkBetween(Math.min(g.j, time.i), time.i, atoms, w)] : 2.5 * clash;
        slots.set(g, [...had, ...mine]);
      }
      nextBeam.push({ cost, chosen: [...s.chosen, g], slots });
    }
    beam = nextBeam.sort((a, b) => a.cost - b.cost).slice(0, 24);
  }
  const lonely: Time[] = [];
  beam[0]!.chosen.forEach((g, i) => { if (g) g.times.push(times[i]!); else lonely.push(times[i]!); });
  return lonely;
}

/** Words that may stand next to a bad habit without making it uncertain. Any other word there = Zeus asks. */
const HARMLESS = new Set(`sous under kept keep mindless mindlessly shower douche class instead sleeping sleep bottle bouteille finished fini way collegues binged opened quick pc phone mindless terrasse terrace garden jardin balcon balcony cours resto restaurant rooftop beach plage park parc kitchen cuisine once twice reste restee stayed staying stuck glued scotche scotchee colle collee regret regretted regrette regrets i j je we on nous me m myself my mes mon ma the a an un une le la les l des du de d of in at to et and with avec for pour from during pendant about around like genre environ max maximum minimum again encore still toujours just juste only seulement also aussi even meme well bah bref anyway honestly franchement so du coup then puis apres after before avant until jusqu while then later plus tard too trop much beaucoup many lots lot of some few quelques petit petite little bit peu big gros grosse long longtemps whole entire all tout toute day night evening morning afternoon matin soir aprem journee soiree nuit bed lit bedroom chambre room home maison house place chez sofa couch canape bus train metro outside dehors alone seul seule tired fatigue bored ennui stupid bad mal really vraiment very tres kinda sort kind probably finally enfin instead ended up fini par time temps hours hour heures heure minutes min evening straight non stop today aujourd hui hui now maintenant this ce cette that ca it c is was were been be am ai a etais suis had did do have went got spent wasted passe perdu fait faire eu y en est sur online ligne friends friend potes pote amis ami boys guys mates people party soiree bar pub dinner lunch diner dejeuner late tard early not sleeping because parce que car cause when quand as than total each session games game partie parties match rounds rank ranked two three four five six deux trois quatre cinq six dix ten one first last dernier derniere sadly malheureusement unfortunately sorry oops shame honte craqué craque cracked colleagues collegues colleague collegue slipped weak faible couldn t stop help could pas arreter non euh um uh ok okay oh yeah ouais yes oui bon ben voila quoi though quand meme lol mdr haha honnetement clairement litteralement literally basically actually`.split(/\s+/));
/** Words that change what "beer" or "tiktok" means. */
/** "I was drunk", "got hammered", "fini bourré", "drunk by 11": me, not "a drunk guy". */
function wasDrunk(g: Group, w: readonly string[]): boolean {
  if (g.words.some((x) => /^(got|was|hangover|hungover|cuite|gueule)/.test(x))) return true;
  let k = g.i - 1; while (k >= 0 && /^(\w+ly|completement|totalement|so|very|a|bit|un|peu|too|trop|tres|really|vraiment|pretty|still|encore|kinda|genre|legerement|assez)$/.test(w[k]!)) k--;
  if (k < 0 || /^([.,;:!?]|and|et|then|puis|but|mais|was|were|am|got|get|been|be|felt|feeling|etais|etait|suis|fini|finis|rentre|came|ended|up|ete|home|me|j|i|we|on)$/.test(w[k]!)) return k < 0 || k === g.i - 1 || !/^(a|un)$/.test(w[g.i - 1]!);
  return false;
}
/** "watched tiktoks", "stuck on my phone", "caught up in a video game", "fell down a tiktok hole": verbs that mean I used it. */
function usedIt(g: Group, w: readonly string[]): boolean {
  let k = g.i - 1; const from = k;
  while (k >= 0 && from - k < 4 && /^(a|an|some|my|the|des|un|une|du|de|mon|ma|on|sur|in|into|up|down|to|at|la|le|les|few|couple|of|dans)$/.test(w[k]!)) k--;
  if (/^(kept|keep|opened|ouvert|watched|watching|regarde|regardais|mate|matais|checked|checking|binged|binging|caught|sucked|stuck|glued|hooked|addicted|scotche|scotchee|colle|collee|accro|enchaine)$/.test(w[k] ?? '')) return true;
  if (/^(partie|parties|games?|session|sessions|rounds?|match|matches|matchs)$/.test(w[k] ?? '') && /^(de|of|d|on)$/.test(w[k + 1] ?? '')) return true;
  return /^(fell|went|going|tombe|tombee)$/.test(w[k] ?? '') && /^(down|into|dans)$/.test(w[k + 1] ?? '');
}
// A word is not a proof. Making, selling, studying, cooking or cleaning something is not using it.
const MAKES = /^(put|mis|mettre|add(ed|ing)?|ajoute|pour(ed|ing)|verse|packed|coded?|coding|programme[drs]?|programming|design(ed|ing)?|develop(ed|ing)|built|build|create[dr]?|cree|creer|wrote|writing|ecrit|film(ed|ing|e)|post(ed|ing|e|er)|publish(ed|ing)|publie|edited|editing|answer(ed|ing)|repl(ied|ying)|repond(u|re|ais)|sold|selling|vendu|clean(ed|ing)|range|ranger|nettoye|spilled|renverse|cook(ed|ing)|cuisine|studied|studying|etudie|revised|revising|revise|reviser|learn(ed|t|ing)|appris|repair(ed|ing)|fix(ed|ing)|repare|delet(ed|ing)|uninstall(ed|ing)|supprime|desinstalle|marinated|left|leaving|laisse|laisser|carr(y|ied|ying)|porte|block(ed|er|ing)?|bloque|promot(ed|ing)|market(ed|ing))$/;
const TOPIC = /^(notifications?|followers|recipe|recette|stats|statistics|clients?|customers?|orders|commandes|chapter|chapitre|tp|essay|expose|presentation|dissertation|sauce|fermentation|cave|coq|vinaigre|vinegar|marketing|campaign|campagne|ad|ads|pub|page|history|histoire|exercise|exercice|exercices)$/;
const THING = /^(list|menu|cellar|recipe|dance|followers|notifications?|movies?|films?|songs?|series|episode|album|crates?|batter|controller|cable|stats|ad|ads|post|posts|page|account|marketing|campaign|strategy|profile|store|shop|sauce|vinegar|glasses|cellar|industry|clone|design)$/;
const SMALL = /^(a|an|the|my|some|un|une|des|du|le|la|les|mon|ma|mes|on|sur|in|dans|with|avec|au|aux|de|d|of|for|pour|how|comment|why|pourquoi|white|red|blanc|rouge)$/;
function onlyAbout(g: Group, before: Group | undefined, w: readonly string[], t: readonly Token[], inTime: readonly boolean[]): boolean {
  const next = w[g.j] ?? '';
  // "The hangover movie", "scrolled down to the exercises", "scrolled through my notes", "a shot of ginger".
  if (/^(movies?|films?|songs?|series|episode)$/.test(next)) return true;
  if (g.words.some((x) => /^scroll/.test(x)) && /^(through|down|up|back|to|past|dans|jusqu)$/.test(next) && w.slice(g.j, g.j + 6).some((x) => /^(notes?|exercises?|exercices?|slides?|pdf|lessons?|cours|docs?|documents?|book|livre|code|chapters?|chapitres?|pages?|answers?|corrections?|emails?|mails?|homework|sheets?|fiches?|article|essay|maths?|physics|chemistry|physique|chimie|cs)$/.test(x))) return true;
  if (g.words.some((x) => /^shots?$/.test(x)) && /^(throw|jump|free|three|pointer|pointers|basketball|penalty|practice|corner)$/.test(w[g.i - 1] ?? '')) return true;
  if (g.words.some((x) => /^(shots?|pints?|pintes?|shooters?)$/.test(x)) && /^(of|de|d)$/.test(next) && !RISKY_WORDS.has(w[g.j + 1] ?? '')) return true;
  if (g.tags.has('drank') || g.tags.has('drunk') || g.tags.has('play') || g.words.some((x) => /^(scroll|doom|gam|wast|perdu|tra[iî]n|jerk|fap|wank|masturb|glued|stuck|scotch|colle)/.test(x))) return false;
  if (THING.test(w[g.j] ?? '')) return true;
  // "listened to a podcast on my phone": the phone is only the tool.
  if (before && g.link === 'none' && !before.times.length && g.i - before.j <= 1 && /^(on|sur)$/.test(w[g.i]!) && before.senses.some((s) => (s.k === 'act' && ['hobby', 'family', 'business'].includes(s.a)) || s.k === 'business')) return true;
  if (!SMALL.test(w[g.i - 1] ?? '') && !SMALL.test(w[g.i]!)) return TOPIC.test(w[g.i - 1] ?? '') || (!g.times.length && MAKES.test(w[g.i - 1] ?? ''));
  for (let k = g.i - 1; k >= 0 && k >= g.i - 6; k--) {
    if (t[k]!.kind !== 'word' || inTime[k] || /^(and|then|but|so|puis|et|mais|donc|ensuite|apres|after|before|avant|while|pendant)$/.test(w[k]!)) return false;
    if (MAKES.test(w[k]!) || (TOPIC.test(w[k]!) && g.i - k <= 3)) return true;
  }
  return false;
}
const SUSPECT = new Set('desinfecte disinfected disinfect sterilise interviewed interview essay article addiction effect effects effets danger dangers project projet expose exam alarm ring rang texted message messaged messages sent bought buy buying sold sell selling achete acheter vendu vendre coded programmed code developed bottle bouteille bottles gift cadeau present advert advertising ad ads pub blocked banned ban deleted uninstalled account compte tournament tournoi movie film song chanson book livre video called appele dreamt dreamed reve if si would less moins trying essaie quit limit limite instead without sans hate hates smell smelled served sales shop store brand company class lesson homework'.split(' '));
/** A bad habit counts only if the words really say that I did it. Otherwise it becomes a question. */
function weigh(t: readonly Token[], w: readonly string[], groups: readonly Group[], atoms: readonly Atom[], inTime: readonly boolean[]): void {
  groups.forEach((g, k) => {
    const act = g.senses.find((s) => s.k === 'act'), slip = act?.k === 'act' && SLIP_ACTS.has(act.a), drink = g.tags.has('alcohol') || g.tags.has('drank') || g.tags.has('drunk');
    if ((!slip && !drink) || g.dropped) return;
    const before = groups[k - 1], next = groups[k + 1];
    let a = g.i, b = g.j;
    while (a > 0 && a > g.i - 7 && !(a < g.i && /^(and|then|but|so|puis|et|mais|donc|ensuite|apres)$/.test(w[a]!)) && a > (before && !before.unknown ? before.j : 0) && !/^[.,;:!?]$/.test(w[a - 1]!)) a--;
    while (b < w.length && b < g.j + 5 && b < (next && !next.unknown ? next.i : w.length) && !(b > g.j && /^(and|then|but|so|puis|et|mais|donc|ensuite|apres|before|avant|while|pendant|instead|plutot|lieu)$/.test(w[b]!)) && !/^[.,;:!?]$/.test(w[b]!)) b++;
    const covered = (i: number) => atoms.some((x) => x.i <= i && i < x.j && ((isTag(x.sense, 'person') && /^(with|avec|and|et|chez)$/.test(w[x.i - 1] ?? '')) || x.time || x.fact || isTag(x.sense, 'verb', 'me', 'then', 'and', 'or', 'but', 'with', 'fix', 'softfix', 'play', 'drank', 'glass', 'consume', 'company', 'people', 'did', 'didit', 'today', 'twice', 'little', 'future', 'neutral')));
    const odd = (i: number) => !inTime[i] && t[i]!.kind === 'word' && !(i >= g.i && i < g.j && atoms.some((x) => x.i <= i && i < x.j && x.sense)) && !HARMLESS.has(w[i]!) && !covered(i) && !/ (with|avec)( (my|mes|mon|ma|some|the|a|un|une|two|deux|les|la|le))? $/.test(` ${w.slice(Math.max(0, i - 2), i).join(' ')} `);
    // A clear "I did it" ("scrolled", "2 beers", "fifa 30 min"): only a telling word nearby, or a name just before, makes it uncertain.
    // The verb must be mine: "2 beers", a time or a drunk uncle prove nothing by themselves.
    const strong = (g.count > 0 && !drink) || g.words.some((x) => /^(scroll|doom|gamed|quelques|played|joue|drank|bu|me suis|masturbated|wasted|perdu|traine|passe|jerked|fapped)/.test(x)) || (['play', 'drank', 'consume'] as const).some((x) => g.tags.has(x)) || (g.tags.has('drunk') && wasDrunk(g, w)) || (slip && usedIt(g, w)) || (g.tags.has('watch') && act?.k === 'act' && act.a === 'scrolling') || /^(was|been|stayed|got|lost|stuck|glued|hooked|addicted|scotche|scotchee|colle|collee|accro)$/.test(w[g.i - 1] ?? '');
    if (strong) b = Math.min(b, g.j + 2);
    const finished = drink && w.slice(a, g.i).some((x) => /^(finished|drank|had|shared|split|downed|bu|fini|partage|descendu|vide)$/.test(x));
    const near = Array.from({ length: b - a }, (_, x) => a + x).filter((x) => !(finished && /^(bottles?|bouteilles?)$/.test(w[x]!))).filter((x) => x < g.i || x >= g.j || !atoms.some((y) => y.i <= x && x < y.j));
    const strange = strong ? near.some((x) => SUSPECT.has(w[x]!) && !(w[x] === 'moins' && w[x - 1] === 'au')) || (g.i > a && t[g.i - 1]!.kind === 'word' && odd(g.i - 1) && !ORDINARY_WORDS.has(w[g.i - 1]!)) : near.some(odd);
    const tool = /^(on|sur)$/.test(w[g.i]!) && !!before && before.j === g.i && !before.times.length;
    // "twitter is down", "the beer was warm": something is said about it, not that I used it.
    if (!strong && /^(is|are|was|were|has|had|est|etait|sont|etaient|a|ont)$/.test(w[g.j] ?? '') && !inTime[g.j]) g.doubt = true;
    // "cleaned it with... à l'alcool", "a dress in champagne": a preposition makes it a detail of something else.
    if (!strong && drink && /^(a|au|aux|in|of|for|about|on|to|from|d|contre)$/.test(w[/^(l|la|le|les|the|my|mon|ma)$/.test(w[g.i - 1] ?? '') ? g.i - 2 : g.i - 1] ?? '')) g.doubt = true;
    // "others had beers", "they were on tiktok": somebody else is the subject.
    for (let x = g.j - 1; x >= Math.max(0, g.i - 6); x--) {
      if (t[x]!.kind !== 'word' || inTime[x] || /^(i|j|je|we|on|nous|me|and|et|then|puis|but|mais)$/.test(w[x]!)) break;
      if (/^(others?|autres?|they|he|she|everyone|everybody|someone|somebody|people|guys|ils|elles?|il|gens)$/.test(w[x]!) && !/^(with|avec|the|les|des|aux|chez|some|like|for|pour)$/.test(w[x - 1] ?? '')) { g.other = true; break; }
      if (/^(others|autres|people|guys|gens)$/.test(w[x]!) && /^(the|les|des|some)$/.test(w[x - 1] ?? '') && !/^(with|avec|chez|and|et|of|for|pour)$/.test(w[x - 2] ?? '')) { g.other = true; break; }
    }
    // "scrolled through old family albums": only a feed is a proof.
    if (g.words.some((x) => /^scroll/.test(x)) && g.words.length === 1 && /^(through|thru|down|up|back|past|dans)$/.test(w[g.j] ?? '')) {
      const rest = w.slice(g.j + 1, g.j + 7), stop = rest.findIndex((x) => /^([.,;:!?]|and|et|then|puis|but|mais|for|pendant|until|jusqu)$/.test(x)), said = stop < 0 ? rest : rest.slice(0, stop);
      if (said.some((x) => x.length > 3) && !said.some((x) => /^(feeds?|posts?|videos?|memes?|stories|story|comments?|timeline|phone|tel|telephone|news|fyp|apps?|socials?|media|profiles?|threads?|reels?|shorts|hours?|time)$/.test(x))) g.doubt = true;
    }
    // "stuck it on my phone"
    if (/^(on|sur)$/.test(w[g.i]!) && /^(it|them|this|that|something|one|ca)$/.test(w[g.i - 1] ?? '')) g.doubt = true;
    // One "shot" can be a ball, a photo or a vaccine. A hangover can come from anything, and tells about yesterday.
    if ((w[g.j - 1] === 'shot' && !/^(of|de|d)$/.test(w[g.j] ?? '') && g.words.every((x) => !RISKY_WORDS.has(x) || x === 'shot')) || (g.words.some((x) => /hangover|hungover/.test(x)) && /^(from|just|like|de|du)$/.test(w[g.j] ?? ''))) g.doubt = true;
    const alone = (g.times.length > 0 && !tool) || g.link !== 'none' && g.link !== 'verb' || k === 0 || (before!.j <= a && linkBetween(before!.j, g.i, atoms, w) !== 'none');
    // What follows on the same breath changes the meaning: "video game exam", "a video game in python".
    const swallowed = next && !next.unknown && next.link === 'none' && next.times.length === 0 && next.i - g.j <= 2 && !/^(before|after|avant|apres)$/.test(w[g.j] ?? '') && !g.times.length && (next.tags.has('exam') || next.tags.has('class') || next.senses.some((s) => s.k === 'subject')) && !next.tags.has('work');
    const compound = next && !next.unknown && next.i === g.j && next.link === 'none' && !g.times.length && !strong;
    const made = before && !before.unknown && g.link === 'none' && before.times.length === 0 && g.i - before.j <= 3 && !strong && before.senses.some((s) => s.k === 'subject' || s.k === 'business' || s.k === 'part');
    const traded = (g.tags.has('spend') || g.tags.has('earn')) && !g.times.length && !g.tags.has('drank') && !g.tags.has('play') && !/(^| )(met|saw|meeting|call|called|rencontre|rdv|vous|vu|appel|appele)( \w+){0,2}$/.test(w.slice(Math.max(0, g.i - 3), g.i).join(' '));
    if (g.link === 'and' && before && (before.about || before.doubt) && !strong && !g.times.length && before.senses.some((s) => s.k === 'act' && SLIP_ACTS.has(s.a))) { g.about = before.about; g.doubt = true; }
    if (g.tags.has('drunk') && !wasDrunk(g, w) && !g.tags.has('alcohol')) { if (/^(a|the|my|his|her|un|une|mon|ma|le|la|some|this|that|any|two|other|these|those|des|les)$/.test(w[g.i - 1] ?? '')) g.dropped = true; else g.doubt = true; }
    if (g.tags.has('drunk') && g.j < w.length && t[g.j]!.kind === 'word' && !inTime[g.j] && odd(g.j)) g.doubt = true;
    if (strange || swallowed || compound || made || traded || !(strong || alone)) g.doubt = true;
    if (onlyAbout(g, before, w, t, inTime)) g.about = true;
    // "scroll less"
    if (/^(less|moins)$/.test(w[g.j] ?? '')) g.avoided = true;
  });
}

/** Parts of the text that taught Zeus nothing: shown to me. */
function findLeftovers(t: readonly Token[], w: readonly string[], taken: readonly boolean[], groups: readonly Group[]): [number, number][] {
  const out: [number, number][] = [];
  const used = t.map((_, k) => taken[k]! || groups.some((g) => !g.unknown && k >= g.i && k < g.j));
  let i = 0;
  while (i < t.length) {
    if (used[i] || t[i]!.kind !== 'word') { i++; continue; }
    let j = i;
    // Small known words ("was", "the") may sit inside a sentence that means nothing to Zeus.
    while (j < t.length && t[j]!.kind === 'word' && !groups.some((g) => !g.unknown && j >= g.i && j < g.j)) j++;
    let a = i, b = j;
    while (a < b && used[a]) a++;
    while (b > a && used[b - 1]) b--;
    const heavy = w.slice(a, b).filter((x, k) => !used[a + k] && x.length >= 4 && !/^(trop|avec|with|pour|that|this|dans|then|about|have|just|very|some|tres|bien|plus|elle|were|been|when|ready|honestly|franchement|genre|bref|anyway|well|like|know|petit|bout|little|really|vraiment|quite|again|aussi|alors|encore|still|even|only|juste|meme|tout|toute|chez|cette|comme|quand|going|being|thing|stuff|truc|trucs|temps|time|bonne|good|nice|hard|dur)$/.test(x)).length;
    const odd = w.slice(a, b).some((x, k) => !used[a + k] && !ORDINARY_WORDS.has(x) && x.length >= 3);
    if (heavy >= 2 || odd) out.push([a, b]);
    i = Math.max(j, i + 1);
  }
  return out;
}
export { SLIP_ACTS };
