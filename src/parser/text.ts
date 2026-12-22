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
const GLUE_SPLIT: Record<string, string[]> = {
  didnt: ['didn', 't'], doesnt: ['doesn', 't'], wasnt: ['wasn', 't'], werent: ['weren', 't'], havent: ['haven', 't'], hasnt: ['hasn', 't'], hadnt: ['hadn', 't'], couldnt: ['couldn', 't'], wouldnt: ['wouldn', 't'], shouldnt: ['shouldn', 't'], isnt: ['isn', 't'], cant: ['can', 't'],
  im: ['i', 'm'], ive: ['i', 've'], jai: ['j', 'ai'], jetais: ['j', 'etais'], javais: ['j', 'avais'], cetait: ['c', 'etait'], cest: ['c', 'est'], jusqua: ['jusqu', 'a'], jusquau: ['jusqu', 'au'], aujourdhui: ['aujourd', 'hui'], daccord: ['d', 'accord'], oclock: ['o', 'clock'],
  // text messages
  dont: ['don', 't'], wont: ['won', 't'], jsuis: ['je', 'suis'], chui: ['je', 'suis'], chuis: ['je', 'suis'], jme: ['je', 'me'], jfais: ['je', 'fais'], jdois: ['je', 'dois'], jvais: ['je', 'vais'], jpeux: ['je', 'peux'], jveux: ['je', 'veux'], ct: ['c', 'etait'], cetais: ['c', 'etait'], yavait: ['il', 'y', 'avait'], yest: ['j', 'y', 'suis'], ajd: ['aujourd', 'hui'], auj: ['aujourd', 'hui'], aujourd: ['aujourd'],
  bcp: ['beaucoup'], pdt: ['pendant'], pcq: ['parce', 'que'], psq: ['parce', 'que'], pck: ['parce', 'que'], qd: ['quand'], mtn: ['maintenant'], tjrs: ['toujours'], tjr: ['toujours'], jms: ['jamais'], qqn: ['quelqu', 'un'], tt: ['tout'], ts: ['tous'], ds: ['ds'], dc: ['donc'], ptit: ['petit'], ptite: ['petite'], pis: ['puis'], apm: ['aprem'], prr: ['pour'], msg: ['message'], tlm: ['tout', 'le', 'monde'],
  bc: ['because'], cuz: ['because'], cos: ['because'], hw: ['homework'], hrs: ['hours'], tmr: ['tomorrow'], tmrw: ['tomorrow'], tmw: ['tomorrow'], yday: ['yesterday'], bf: ['boyfriend'], gf: ['girlfriend'], bday: ['birthday'], thru: ['through'], gonna: ['gonna'], abt: ['about'], w: ['with'], ish: ['ish'],
};

export function tokenize(raw: string): Token[] {
  let clean = '';
  const place: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i]!;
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
    // A dash inside a word ("demi-heure") is only a space.
    else if (/[.,;:!?/€$%+&\n-]/.test(w) && !(w === '-' && !/\d/.test(clean[at + 1] ?? '') && !/\d|h|m/.test(clean[at - 1] ?? '') && /[a-z]/.test(clean[at + 1] ?? ''))) out.push({ w, kind: 'sign', from, to, glued });
  }
  // Line breaks separate sentences.
  for (const m of clean.matchAll(/\n+/g)) { const from = place[m.index]!; const i = out.findIndex((t) => t.from >= from); out.splice(i < 0 ? out.length : i, 0, { w: '.', kind: 'sign', from, to: from + 1, glued: false }); }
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
  constructor(ordinary: Iterable<string>, targets: Iterable<string>, risky: ReadonlySet<string> = new Set()) {
    this.#risky = risky;
    this.#known = new Set(ordinary);
    // Mistyped ordinary words come back too: "apres" must win over "apero".
    for (const w of this.#known) if (w.length >= 4) this.#target(w);
    for (const w of targets) { if (!this.#known.has(w) && w.length >= 4) { this.#target(w); } this.#known.add(w); }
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
