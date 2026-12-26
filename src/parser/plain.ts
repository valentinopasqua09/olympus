// What people really type, said again in the plain words the reader knows. Written from 120 evenings read by hand (D269).
import { DICTIONARY, match } from './lexicon.ts';
import { NAMES } from './words.ts';
import type { Token } from './text.ts';

const FIRST: ReadonlySet<string> = new Set(NAMES.trim().split(/\s+/)), SIGN = /^[.,;!?]$/, HOURS = /^(h|hr|hrs|hours?|heures?)$/, MIN = /^(min|mins|minutes?)$/, STOP = /^([.,;!?]|then|puis|ensuite|et|and|but|mais)$/;
const DAY = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain|tomorrow)$/;
export function plain(t: Token[]): void {
  const w = (k: number) => t[k]?.w ?? '', num = (k: number) => (t[k]?.kind === 'number' ? Number(w(k).replace(',', '.')) : NaN), end = (k: number) => k >= t.length || STOP.test(w(k));
  const said = (k: number, ...words: string[]): Token[] => words.map((x) => ({ w: x, kind: SIGN.test(x) ? 'sign' : /^\d/.test(x) ? 'number' : 'word', from: t[k]!.from, to: t[k]!.to, glued: false }));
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
