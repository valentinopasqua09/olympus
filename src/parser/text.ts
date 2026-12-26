// From raw text to clean words that still know where they come from.

export interface Token {
  w: string; kind: 'word' | 'number' | 'sign';
  /** Place in the original text. */
  from: number; to: number;
  /** Nothing between this token and the one before ("5pm"). */
  glued: boolean;
  /** The word was repaired. */
  fixed?: boolean;
  /** Written with an accent: French. */
  accent?: boolean;
}
/** A list of words to look my words up in. It knows only what is written: "constructor", a word every programmer types, is hidden in every ordinary object. */
export const table = <T>(list: Record<string, T>): Record<string, T> => Object.assign(Object.create(null) as Record<string, T>, list);
const GLUE_SPLIT: Record<string, string[]> = table({
  didnt: ['didn', 't'], doesnt: ['doesn', 't'], wasnt: ['wasn', 't'], werent: ['weren', 't'], havent: ['haven', 't'], hasnt: ['hasn', 't'], hadnt: ['hadn', 't'], couldnt: ['couldn', 't'], wouldnt: ['wouldn', 't'], shouldnt: ['shouldn', 't'], isnt: ['isn', 't'], cant: ['can', 't'],
  im: ['i', 'm'], ive: ['i', 've'], jai: ['j', 'ai'], jetais: ['j', 'etais'], javais: ['j', 'avais'], cetait: ['c', 'etait'], cest: ['c', 'est'], jusqua: ['jusqu', 'a'], jusquau: ['jusqu', 'au'], aujourdhui: ['aujourd', 'hui'], daccord: ['d', 'accord'], oclock: ['o', 'clock'],
  // text messages
  dont: ['don', 't'], wont: ['won', 't'], jsuis: ['je', 'suis'], chui: ['je', 'suis'], chuis: ['je', 'suis'], jme: ['je', 'me'], jfais: ['je', 'fais'], jdois: ['je', 'dois'], jvais: ['je', 'vais'], jpeux: ['je', 'peux'], jveux: ['je', 'veux'], ct: ['c', 'etait'], cetais: ['c', 'etait'], yavait: ['il', 'y', 'avait'], yest: ['j', 'y', 'suis'], ajd: ['aujourd', 'hui'], auj: ['aujourd', 'hui'], aujourd: ['aujourd'],
  bcp: ['beaucoup'], pdt: ['pendant'], pcq: ['parce', 'que'], psq: ['parce', 'que'], pck: ['parce', 'que'], qd: ['quand'], mtn: ['maintenant'], tjrs: ['toujours'], tjr: ['toujours'], jms: ['jamais'], qqn: ['quelqu', 'un'], tt: ['tout'], ts: ['tous'], ds: ['ds'], dc: ['donc'], ptit: ['petit'], ptite: ['petite'], pis: ['puis'], apm: ['aprem'], prr: ['pour'], msg: ['message'], tlm: ['tout', 'le', 'monde'],
  bc: ['because'], cuz: ['because'], cos: ['because'], hw: ['homework'], hrs: ['hours'], tmr: ['tomorrow'], tmrw: ['tomorrow'], tmw: ['tomorrow'], yday: ['yesterday'], bf: ['boyfriend'], gf: ['girlfriend'], bday: ['birthday'], thru: ['through'], gonna: ['gonna'], abt: ['about'], calss: ['class'], rewrote: ['wrote'], reecrit: ['ecrit'], psychologue: ['medecin'], psy: ['medecin'], psychologist: ['doctor'], psychiatre: ['medecin'], psychiatrist: ['doctor'], therapist: ['doctor'], orthophoniste: ['medecin'], srolled: ['scrolled'], srolling: ['scrolling'], xeamen: ['examen'], exaemn: ['examen'], exmaen: ['examen'], eaxmen: ['examen'], examne: ['examen'], eaxm: ['exam'], exma: ['exam'], xeam: ['exam'], gmy: ['gym'], wokeup: ['woke', 'up'], wakeup: ['wake', 'up'], gotup: ['got', 'up'], w: ['with'], ish: ['ish'],
});

export function tokenize(raw: string): Token[] {
  let clean = '';
  const place: number[] = [];
  // "✅ maths ❌ gym" or "maths ✓ gym ✗": the first mark says on which side they stand.
  const marksFirst = /^\s*[-*•]?\s*(\[[ xX]?\]|[✓✔✅☑✗✘❌✖])/u.test(raw), box = (i: number) => /^\[([ xX]?)\]/.exec(raw.slice(i, i + 3));
  for (let i = 0; i < raw.length; i++) {
    // Plain letters, digits and spaces need none of the rules below.
    const code = raw.charCodeAt(i); if (code === 32 || code === 44 || code === 46 || (code >= 48 && code <= 57) || (code >= 97 && code <= 122)) { clean += raw[i]!; place.push(i); continue; } if (code >= 65 && code <= 90) { clean += String.fromCharCode(code + 32); place.push(i); continue; }
    const c = raw[i]!, tick = box(i), no = /[✗✘❌✖]/u.test(c) || (tick !== null && tick[1]!.trim() === '');
    if (no || tick || /[✓✔✅☑]/u.test(c)) { for (const x of !no ? ' . ' : marksFirst ? ' . no ' : ' no . ') { clean += x; place.push(i); } if (tick) i += tick[0].length - 1; continue; }
    // "Maths (series) 50 min": a chapter, not television.
    const chapter = c === '(' && /(maths?|analysis|analyse|calculus|algebra|algebre|algèbre)\s*$/i.test(raw.slice(Math.max(0, i - 12), i)) ? /^\(\s*(\w+ )?s[eé]ries?\s*\)/i.exec(raw.slice(i, i + 30)) : null; if (chapter) { clean += ' '; place.push(i); i += chapter[0].length - 1; continue; }
    // ":(" and ";)" are a face, not a colon.
    const face = /^[:;=]['-]?[()DP](?=[\s.,;!?]|$)/.exec(raw.slice(i, i + 5)); if (face && !/\d/.test(raw[i - 1] ?? '')) { clean += ' '; place.push(i); i += face[0].length - 1; continue; }
    // "piano 45', chimie 50'": minutes. "1h15'" is read already, "5'10" is a height.
    if (/['’′]/.test(c) && /(^|[^\d.,h])\d{1,3}$/i.test(raw.slice(Math.max(0, i - 4), i)) && !/^['’′]?[\p{L}\d]/u.test(raw.slice(i + 1)) && raw[i + 1] !== c) { for (const x of ' min ') { clean += x; place.push(i); } continue; }
    // "up at 7 // gym // maths 2-4", "7h // 8h", bullets: the end of a line. "12/20" and "12 / 20" are grades, "https://" is an address.
    if (/[|•·]/.test(c) || (c === '/' && raw[i + 1] === '/' && raw[i - 1] !== ':') || (c === '/' && raw[i - 1] === ' ' && raw[i + 1] === ' ' && !(/\d\s*$/.test(raw.slice(0, i)) && /^\s*\d/.test(raw.slice(i + 1))))) { for (const x of ' . ') { clean += x; place.push(i); } if (raw[i + 1] === '/') i++; continue; }
    // "lunch w/ Sam"
    if (c === '/' && /(^|[^\p{L}\d])w$/iu.test(raw.slice(Math.max(0, i - 2), i))) { clean += ' '; place.push(i); continue; }
    const n = /['’‘`´]/.test(c) ? "'" : /[–—→]/.test(c) ? '-' : c === 'œ' || c === 'Œ' ? 'oe' : c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    for (const x of n) { clean += x; place.push(i); }
  }
  const out: Token[] = [];
  let end = -1;
  for (const m of clean.matchAll(/\d+(?:[.,]\d+)?|[a-z]+|[^\sa-z\d']/g)) {
    const w = m[0], at = m.index, from = place[at]!, to = place[at + w.length - 1]! + 1, glued = at === end;
    end = at + w.length;
    if (/^\d/.test(w)) out.push({ w, kind: 'number', from, to, glued });
    else if (/^[a-z]/.test(w)) { const accent = /[àâçéèêëîïôöùûü]/i.test(raw.slice(from, to).normalize('NFC')); for (const part of GLUE_SPLIT[w] ?? [w]) out.push({ w: part, kind: 'word', from, to, glued, ...(accent ? { accent } : {}) }); }
    // A dash inside a word ("demi-heure") is only a space, but "noon-half past one" and "10 heures-midi" go from an hour to another.
    else if (/[.,;:!?/€$%+&\n-]/.test(w) && !(w === '-' && !(/(^|[^a-z])(noon|midday|midi|midnight|minuit|heures?|hours?)$/.test(clean.slice(Math.max(0, at - 9), at)) && /^(half|quarter|noon|midday|midi|midnight|minuit)([^a-z]|$)/.test(clean.slice(at + 1, at + 10))) && !/\d/.test(clean[at + 1] ?? '') && !/\d|h|m/.test(clean[at - 1] ?? '') && /[a-z]/.test(clean[at + 1] ?? ''))) out.push({ w, kind: 'sign', from, to, glued });
  }
  // Line breaks separate sentences.
  for (const m of clean.matchAll(/\n+/g)) { const from = place[m.index]!; const i = out.findIndex((t) => t.from >= from); out.splice(i < 0 ? out.length : i, 0, { w: '.', kind: 'sign', from, to: from + 1, glued: false }); }
  return figures(out);
}

const SMALL: Record<string, number> = table({ one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16 });
const TEN: Record<string, number> = table({ twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60 });
/** "Eighty five", "a hundred and twenty", "soixante-dix-huit", "quatre-vingt-dix": a whole number said in words. */
function inWords(out: readonly Token[], i: number): { n: number; j: number } | null {
  const w = (k: number) => out[k]?.w ?? '', small = (k: number): { n: number; j: number } | null => {
    if (w(k) === 'quatre' && /^vingts?$/.test(w(k + 1))) { const more = small(k + 2); return more && more.n < 20 ? { n: 80 + more.n, j: more.j } : { n: 80, j: k + 2 }; }
    const ten = TEN[w(k)]; if (ten !== undefined) { const next = /^(et|and)$/.test(w(k + 1)) && /^(un|une|onze|one)$/.test(w(k + 2)) ? k + 2 : k + 1, one = w(next) === 'dix' && SMALL[w(next + 1)] !== undefined && SMALL[w(next + 1)]! > 6 && SMALL[w(next + 1)]! < 10 ? { n: 10 + SMALL[w(next + 1)]!, j: next + 2 } : SMALL[w(next)] !== undefined && SMALL[w(next)]! < (ten === 60 ? 17 : 10) ? { n: SMALL[w(next)]!, j: next + 1 } : null; return one ? { n: ten + one.n, j: one.j } : { n: ten, j: k + 1 }; }
    if (w(k) === 'dix' && /^(sept|huit|neuf)$/.test(w(k + 1))) return { n: 10 + SMALL[w(k + 1)]!, j: k + 2 };
    return SMALL[w(k)] === undefined ? null : { n: SMALL[w(k)]!, j: k + 1 };
  };
  if (out[i]?.kind !== 'word') return null;
  const first = small(i), a = /^(a|cent)$/.test(w(i)) && (w(i) === 'cent' || w(i + 1) === 'hundred') ? { n: 1, j: w(i) === 'cent' ? i : i + 1 } : first;
  if (a && a.n < 10 && /^(hundred|cents?)$/.test(w(a.j))) { const and = w(a.j + 1) === 'and' ? a.j + 2 : a.j + 1, rest = small(and); return rest ? { n: a.n * 100 + rest.n, j: rest.j } : { n: a.n * 100, j: a.j + 1 }; }
  return first;
}
const UNIT = /^(euros?|eur|balles|bucks|quid|kilos?|kg|kgs|kilometers?|kilometres?|km|kms|k|pounds|lbs)$/;
/** Dictated: "eighty five euros", "seventy one and a half kilos", "fifteen out of twenty". Only before a unit, so "one more" and "five to six" keep their words. */
function figures(out: Token[]): Token[] {
  const put = (i: number, j: number, n: number) => out.splice(i, j - i, { w: String(n), kind: 'number', from: out[i]!.from, to: out[j - 1]!.to, glued: false }), w = (k: number) => out[k]?.w ?? '';
  for (let i = 0; i < out.length; i++) {
    const x = out[i]!.kind === 'number' && /^\d+$/.test(out[i]!.w) ? { n: Number(out[i]!.w), j: i + 1 } : inWords(out, i); if (!x) continue;
    const half = /^(and|et)$/.test(w(x.j)) && ((w(x.j + 1) === 'a' && w(x.j + 2) === 'half') || /^demie?$/.test(w(x.j + 1))) ? (w(x.j + 1) === 'a' ? x.j + 3 : x.j + 2) : 0;
    if (half && UNIT.test(w(half))) { put(i, half, x.n + 0.5); continue; }
    if (/^kilos?$/.test(w(x.j)) && /^(and|et)$/.test(w(x.j + 1)) && (/^demie?$/.test(w(x.j + 2)) || (w(x.j + 2) === 'a' && w(x.j + 3) === 'half'))) { const unit = out[x.j]!, end = w(x.j + 2) === 'a' ? x.j + 4 : x.j + 3; put(i, end, x.n + 0.5); out.splice(i + 1, 0, { ...unit, glued: false }); continue; }
    if (out[i]!.kind === 'number') continue;
    if (UNIT.test(w(x.j)) && !(x.n === 1 && /^(un|une)$/.test(w(i)))) { put(i, x.j, x.n); continue; }
    // "Five by five at ninety kilos". "I got maybe eleven".
    const reps = w(x.j) === 'by' && x.n <= 12 ? inWords(out, x.j + 1) : null; if (reps && reps.n <= 30 && !/^(o|am|pm|half|past|to)$/.test(w(reps.j))) { put(x.j + 1, reps.j, reps.n); put(i, x.j, x.n); continue; }
    if (x.n > 2 && x.n <= 20 && /(^| )(got|scored|eu|obtenu)( (maybe|around|about|like|probably|roughly|just|only|peut etre|environ|genre))? $/.test(`${w(i - 3)} ${w(i - 2)} ${w(i - 1)} `) && (out[x.j] === undefined || out[x.j]!.kind === 'sign' || /^(in|en|and|et|but|mais|so|donc|at|a)$/.test(w(x.j)))) { put(i, x.j, x.n); continue; }
    const over = w(x.j) === 'sur' ? x.j + 1 : w(x.j) === 'out' && w(x.j + 1) === 'of' ? x.j + 2 : 0, most = over ? inWords(out, over) ?? (out[over]?.kind === 'number' ? { n: Number(out[over]!.w), j: over + 1 } : null) : null;
    if (most && (most.n === 20 || most.n === 10 || most.n === 100) && x.n <= most.n) { put(over, most.j, most.n); put(i, x.j, x.n); }
  }
  return out;
}

/** Number of typing mistakes between two words (missing, extra, wrong or swapped letters), stops at `max`. */
export function typos(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [], last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, before[j - 2]! + 1);
      row.push(v); best = Math.min(best, v);
    }
    if (best > max) return max + 1;
    before = last; last = row;
  }
  return last[b.length]!;
}

const double = (w: string) => w.replace(/(.)\1+/g, '$1');
/** Known words, able to repair a mistyped one. Ordinary words are known too, so they are never "repaired" into an activity. */
export class Vocabulary {
  readonly #known: Set<string>;
  readonly #targets = new Map<string, string[]>(); // first letter -> words worth repairing to
  readonly #risky: ReadonlySet<string>;
  constructor(ordinary: Iterable<string>, targets: Iterable<string>, risky: ReadonlySet<string> = new Set(), /** Well spelled, never a correction. */ plain: Iterable<string> = []) {
    this.#risky = risky;
    this.#known = new Set(ordinary);
    // Mistyped ordinary words come back too: "apres" must win over "apero".
    for (const w of this.#known) if (w.length >= 4) this.#target(w);
    for (const w of targets) { if (!this.#known.has(w) && w.length >= 4) { this.#target(w); } this.#known.add(w); }
    for (const w of plain) this.#known.add(w);
  }
  #target(w: string): void { const l = this.#targets.get(w[0]!); if (l) l.push(w); else this.#targets.set(w[0]!, [w]); }
  has(w: string): boolean { return this.#known.has(w); }
  /** People swap or forget letters more than they replace them. On a tie, a word that is no bad habit wins: "contole" is "controle", not "console". */
  #typing(w: string, t: string): number {
    if (double(w) === double(t)) return 0.7;
    const kind = t.length > w.length ? 0.9 : t.length === w.length && [...w].sort().join('') === [...t].sort().join('') ? 0.85 : 1;
    return kind + (this.#risky.has(t) ? 0.12 : 0);
  }
  repair(w: string): string | null {
    if (w.length < 4 || this.#known.has(w)) return null;
    const max = w.length >= 9 ? 2 : 1, short = w.length === 4;
    let best: string | null = null, cost = max + 1;
    for (const t of this.#targets.get(w[0]!) ?? []) { if (short && t.length !== 5 && !(t.length === 4 && [...t].sort().join() === [...w].sort().join())) continue; let c = typos(w, t, max); if (c === 1) c = this.#typing(w, t); if (c < cost) { best = t; cost = c; } }
    return best;
  }
}
