// A day written as a list: "Sleep: 7h", "Alcohol: 0", "Mood: 7/10", "Phone: 2h". Said again with the words of a sentence, before anything is read.
import { DICTIONARY, match } from './lexicon.ts';
import { plain } from './plain.ts';
import { story } from './story.ts';
import { fuse } from './fuse.ts';
import type { Token } from './text.ts';

const SIGN = /^[.,;!?+&-]$/, NIL = /^(0|none|zero|nil|nada|nothing|rien|aucune?|no|non|nope)$/;
/** A zero there is a result, not something I did not do. */
const RESULT = /^(got|get|scored?|eu|note|grade|mark|exams?|examen|tests?|quiz|colle|kholl?e|ds|dm|controle|partiel|interro|won|lost|lose|win|gagne|perdu|draw|match|game|bench|squat|weight|poids|mood|humeur|moral|temperature|degrees|at|a|vers|around|of|sur|by|to|minus|below)$/;
const HOURS = /^(h|hr|hrs|hour|hours|heures?)$/, FELT = ['felt terrible', 'felt bad', 'so so', 'felt good', 'felt great'];

const PLACE = /^(restaurant|resto|restau|bar|pub|cafe|mcdo|macdo|mcdonald|mcdonalds|kfc|quick|starbucks|subway|mac|supermarket|supermarche|carrefour|lidl|auchan|leclerc|aldi|tesco|magasin|shop|store|boulangerie|bakery|hotel|warehouse|entrepot|pharmacie|pharmacy|cinema|snack|fastfood)$/;
/** My paid job, said again as "worked at the restaurant" with its hours. 0: it is something else. */
function job(t: Token[], i: number): number {
  const w = (k: number) => t[k]?.w ?? '', make = (said: string): Token => ({ w: said, kind: 'word', from: t[i]!.from, to: t[i]!.to, glued: false });
  let b = i, e = i; while (b > 0 && !/^[.,;!?]$/.test(w(b - 1))) b--; while (e < t.length && !/^[.;!?]$/.test(w(e)) && !(w(e) === ',' && e > i)) e++;
  const mine = t.slice(b, e), shift = mine.findIndex((x) => /^shifts?$/.test(x.w)), place = mine.findIndex((x, k) => PLACE.test(x.w) && /^(at|in|au|a|the|la|le|l|un|une|chez|my|mon|ma)$/.test(mine[k - 1]?.w ?? '') && mine.slice(Math.max(0, k - 2), k).some((y) => /^(at|in|au|a|chez|dans)$/.test(y.w)));
  if ((shift < 0 && place < 0) || (w(i) === 'service' && place < 0) || !mine.some((x) => x.kind === 'number')) return 0;
  // "Worked on maths at the café 2h": studying there. "Worked out, then dinner at the restaurant": two things.
  if (mine.some((x, k) => match(DICTIONARY, mine.map((y) => y.w), k)?.sense.k === 'subject' || /^(then|puis|and|et|after|apres|before|avant|with|avec|out|essay|homework|thesis|project|projet|dm|exos?)$/.test(x.w))) return 0;
  const gone = new Set<number>(); if (place >= 0) { gone.add(place); for (let k = place - 1; k >= 0 && /^(at|in|au|a|the|la|le|l|un|une|chez|dans|my|mon|ma)$/.test(mine[k]!.w); k--) gone.add(k); }
  if (shift >= 0) { gone.add(shift); for (let k = shift - 1; k >= 0 && /^(my|a|an|the|double|long|short|late|early|worked|did|had|finished|un|mon)$/.test(mine[k]!.w); k--) gone.add(k); }
  gone.add(i - b); const rest = mine.filter((_, k) => !gone.has(k)), at = [...gone].sort((x, y) => x - y)[0]!, said = ['worked', 'at', 'the', 'restaurant'].map(make);
  t.splice(b, e - b, ...rest.slice(0, at), ...said, ...rest.slice(at)); return b + at + said.length - 1;
}
const colon = (t: Token[], i: number): number => { for (let k = i + 2; k < Math.min(t.length, i + 7); k++) if (t[k]!.w === ':') return k; else if (t[k]!.kind !== 'word') return -1; return -1; };
/** "3 de maths", "1 d'anglais". */
const part = (t: Token[], k: number): boolean => t[k]?.kind === 'number' && Number(t[k]!.w.replace(',', '.')) <= 8 && /^(de|d|of)$/.test(t[k + 1]?.w ?? '') && (/^(anglais|english|espagnol|allemand|philo|francais|histoire|svt|bio)$/.test(t[k + 2]?.w ?? '') || match(DICTIONARY, t.slice(k + 2, k + 6).map((x) => x.w), 0)?.sense.k === 'subject');
const parts = (t: Token[], i: number): number => { const c = colon(t, i); if (c < 0) return 0; let n = 0; for (let k = c + 1; k < t.length && !/^[.;!?]$/.test(t[k]!.w); k++) if (part(t, k)) n++; return part(t, c + 1) ? n : 0; };
export function sentences(t: Token[]): Token[] {
  const w = (k: number) => t[k]?.w ?? '', num = (k: number) => (t[k]?.kind === 'number' ? Number(w(k).replace(',', '.')) : NaN), like = (k: number, said: string): Token => ({ w: said, kind: 'word', from: t[k]!.from, to: t[k]!.to, glued: false });
  const put = (i: number, n: number, ...said: string[]) => t.splice(i, n, ...said.map((x) => like(i, x)));
  const clock = (i: number) => (!(num(i) >= 0 && num(i) <= 24) ? 0 : w(i + 1) === ':' && t[i + 1]!.glued && num(i + 2) < 60 ? i + 3 : /^(h|am|pm)$/.test(w(i + 1)) ? (t[i + 2]?.glued && num(i + 2) < 60 ? i + 3 : i + 2) : 0);
  // "Physics 9-11... wait no 2 to 4": three points are one stop.
  for (let i = t.length - 1; i > 0; i--) if (w(i) === '.' && w(i - 1) === '.') t.splice(i, 1);
  plain(t); story(t);
  // "Sleep: 23:45-7:15": both ends of my night.
  for (let i = 0; i < t.length - 4; i++) if (/^(sleep|slept|sommeil|dormi|nuit)$/.test(w(i)) && w(i + 1) === ':' && clock(i + 2) && /^(-|to|a)$/.test(w(clock(i + 2)))) { put(i, 2, 'slept', 'from'); }
  // "Tried to nap but couldn't": it did not happen.
  for (let i = 0; i < t.length - 5; i++) if (/^(tried|wanted)$/.test(w(i)) && w(i + 1) === 'to') for (let k = i + 3; k < i + 8 && k < t.length; k++) if (/^but$/.test(w(k)) && /^(couldn|didn)$/.test(w(k + 1)) && w(k + 2) === 't' && (k + 3 >= t.length || SIGN.test(w(k + 3)))) { t.splice(k, 3); put(i, 2, 'couldn', 't'); break; }
  // "Ran 10k in 52:30": minutes and seconds.
  for (let i = 0; i < t.length - 5; i++) if (/^(km|k|kms|m|kilometers?)$/.test(w(i)) && /^(in|en)$/.test(w(i + 1)) && num(i + 2) >= 10 && num(i + 2) <= 59 && w(i + 3) === ':' && num(i + 4) < 60 && w(i + 5) !== ':') put(i + 3, 2, 'min');
  // "3 classes (2h, 1h, 1h30)": the lengths of one line add up.
  const lasts = (k: number): { n: number; j: number } | null => (!(num(k) > 0) ? null : HOURS.test(w(k + 1)) ? (t[k + 2]?.glued && num(k + 2) < 60 ? { n: num(k) * 60 + num(k + 2), j: k + 3 } : { n: num(k) * 60, j: k + 2 }) : /^(min|mins|minutes?)$/.test(w(k + 1)) ? { n: num(k), j: k + 2 } : null);
  for (let i = 0; i < t.length; i++) if (/^(classes|cours|lessons|lectures|sessions|seances|parties|pieces)$/.test(w(i))) for (let k = i + 1; k < i + 4; k++) {
    let x = lasts(k), sum = 0, n = 0, j = k; while (x) { sum += x.n; n++; j = x.j; x = /^(,|and|et|\+|puis|then)$/.test(w(j)) ? lasts(j + 1) : null; }
    if (n >= 2 && (j >= t.length || SIGN.test(w(j)) || (/^(de|d|of)$/.test(w(j)) && num(i - 1) >= 2))) { const said = like(k, String(sum)); t.splice(k, j - k, { ...said, kind: 'number' }, like(k, 'min')); break; }
    if (n) break;
  }
  // "up 6 gym 7 class 9 lunch 12 lab 2 dinner 7 bed 11": what, then the hour, all along.
  for (let a = 0; a < t.length; a++) {
    if (a > 0 && !/^[.;!?]$/.test(w(a - 1))) continue;
    const at: number[] = []; let k = a, words = 0; while (k < t.length && !/^[.;!?]$/.test(w(k))) { if (t[k]!.kind === 'word') words++; else if (Number.isInteger(num(k)) && num(k) >= 1 && num(k) <= 23 && words >= 1 && words <= 2) { at.push(k); words = 0; } else break; k++; }
    if (at.length < 4 || words || t.slice(a, k).some((x) => /^(from|to|till|until|at|and|then|for|de|a|jusqu|et|puis|pour|like|around|vers|about|of|did|x)$/.test(x.w)) || !t.slice(a, k).some((x) => /^(up|wake|woke|bed|lunch|dinner|breakfast|home|class|reveil|leve|levee|dodo|couche|couchee|midi|repas)$/.test(x.w)) || (k < t.length && !/^[.;!?]$/.test(w(k)))) continue;
    for (const n of at.reverse()) { t.splice(n + 1, 0, { ...like(n, ','), kind: 'sign' }); t.splice(n, 0, like(n, 'at')); }
  }
  // "Cours 8h-12h resto u 13h-17h tp physique 18h muscu 22h30 lit": nobody eats for four hours, so the hours come first after the meal.
  for (let i = 1; i < t.length; i++) if (/^(resto|ru|u|dej|dejeuner|lunch|midi|repas|cantine|dinner|diner)$/.test(w(i)) && clock(i + 1) && w(clock(i + 1)) === '-' && clock(clock(i + 1) + 1) && t[i - 1]!.kind === 'word') {
    const a = i + 1, b = clock(a) + 1, e = clock(b); let z = e; while (z < t.length && !/^[.;!?,]$/.test(w(z))) z++;
    if (num(b) - num(a) >= 3 && t[e]?.kind === 'word' && t[z - 1]!.kind === 'word' && !/^(h|am|pm)$/.test(w(z - 1))) t.splice(a, 0, { ...like(a, '.'), kind: 'sign' });
  }
  // "10h réveil 12h brunch 14h maths", nothing between them: every hour opens a new line.
  for (let a = 0; a < t.length; a++) {
    if (a > 0 && !/^[.;!?]$/.test(w(a - 1))) continue;
    let b = a; while (b < t.length && !/^[.;!?]$/.test(w(b))) b++;
    if (!clock(a) || t[b - 1]?.kind !== 'word' || /^(h|am|pm)$/.test(w(b - 1)) || t.slice(a, b).some((x, n) => /^[,+&]$/.test(x.w) || (x.w === '-' && !clock(a + n + 1)))) continue;
    const at: number[] = []; for (let k = clock(a); k < b; k++) if (clock(k) && t[k - 1]!.kind === 'word' && w(k - 1) !== '-' && !t[k - 1]!.w.match(/^(at|from|to|until|till|by|around|about|before|after|a|vers|de|jusqu|jusque|pour|for|pendant|during|avant|apres|des|et|and|h|am|pm)$/)) at.push(k);
    if (at.length > 1) for (const k of at.reverse()) t.splice(k, 0, { ...like(k, ','), kind: 'sign' });
  }
  for (let i = 0, turns = 0, most = 40 * t.length + 400; i < t.length; i++) { if (++turns > most) { fuse.blown++; break; }
    // "a 1h30 lecture": a length, said like an adjective. "à 1h30" is an hour.
    if (w(i - 1) === 'a' && !t[i - 1]!.accent && num(i) >= 1 && num(i) <= 5 && w(i + 1) === 'h' && t[i + 2]?.glued && num(i + 2) < 60 && t[i + 3]?.kind === 'word' && !/^(j|je|on|nous|i|we|et|and|then|puis)$/.test(w(i + 3))) { t.splice(i - 1, 1); i--; }
    // "Did half of my physics sheet", "fait la moitié de mon dm": done, whatever is left.
    else if (/^(did|done|finished|fait|fini)$/.test(w(i - 1)) && /^(half|(la )?moitie)( of| de)? (my|the|mon|ma|le|la|du)$/.test([w(i), w(i + 1), w(i + 2), w(i + 3)].join(' ').replace(/^(half my|half the|moitie du).*$/, '$1').replace(/^(half of (?:my|the)|la moitie du).*$/, '$1'))) t.splice(i, /^(half (my|the)|moitie du)$/.test(`${w(i)} ${w(i + 1)}`) ? 1 : w(i + 1) === 'of' ? 2 : w(i + 2) === 'du' ? 2 : 3);
    // "30 more min of maths", "another hour of maths", "encore une heure de maths": a length on top of the first.
    else if (num(i - 1) > 0 && /^(more|extra)$/.test(w(i)) && /^(min|mins|mn|minutes?|h|hours?)$/.test(w(i + 1))) t.splice(i, 2, t[i + 1]!, t[i]!);
    else if (/^(another|encore une)$/.test(w(i) === 'encore' ? `${w(i)} ${w(i + 1)}` : w(i)) && /^(hour|heure)$/.test(w(i + (w(i) === 'encore' ? 2 : 1)))) t.splice(i, w(i) === 'encore' ? 3 : 2, { ...t[i]!, w: '1', kind: 'number' }, { ...t[i]!, w: 'h', glued: true }, { ...t[i]!, w: 'more', glued: false });
    // "C'était 1h30 pas 2h": not thirty steps.
    else if (w(i) === 'pas' && t[i - 1]?.glued && num(i - 1) < 60 && w(i - 2) === 'h' && num(i + 1) >= 0) t.splice(i, 1, { ...t[i]!, w: 'not' });
    // "3 pomodoros of maths and 4 of chem".
    else if (num(i) >= 1 && num(i) <= 12 && /^(of|de|d)$/.test(w(i + 1)) && t[i + 2]?.kind === 'word' && t.slice(Math.max(0, i - 14), i).some((x) => /^(pomodoros?|pomos?)$/.test(x.w)) && !t.slice(Math.max(0, i - 14), i).some((x) => /^[.;!?]$/.test(x.w)) && match(DICTIONARY, t.map((x) => x.w), i + 2)?.sense.k === 'subject') t.splice(i + 1, 0, { ...t[i + 1]!, w: 'pomodoros' });
    // "J'ai fait semblant de bosser 3h, en vrai 1h de physique": only the hour is true.
    else if (/^(fait|faisais|fais) semblant (de|d)$/.test(`${w(i)} ${w(i + 1)} ${w(i + 2)}`)) t.splice(i, 3, { ...t[i]!, w: 'pas' });
    else if (/^(pretended|pretending|pretend)$/.test(w(i)) && w(i + 1) === 'to') t.splice(i, 2, { ...t[i]!, w: 'didn' }, { ...t[i]!, w: 't' });
    else if (w(i) === 'en' && /^(vrai|realite)$/.test(w(i + 1)) && (i === 0 || SIGN.test(w(i - 1)) || w(i - 1) === 'mais')) t.splice(i, 2);
    // "Gym?? lol no".
    else if (w(i) === '?' && w(i + 1) === '?') { t.splice(i, 1); i--; }
    else if (/^(lol|haha|ha|mdr|ptdr|nah|euh|uh|um|well|ben)$/.test(w(i)) && w(i - 1) === '?' && /^(no|nope|non)$/.test(w(i + 1))) t.splice(i, 1);
    // "I couldn't focus so I cleaned my room": the room was cleaned.
    else if (/^(so|donc)$/.test(w(i)) && /^(i|j|je)$/.test(w(i + 1)) && !/^(tired|bad|fatigue|much|many)$/.test(w(i + 1)) && t.slice(Math.max(0, i - 7), i).some((x) => /^(couldn|couldnt|can|cant|didn|didnt|pas|impossible|unable)$/.test(x.w)) && !SIGN.test(w(i - 1))) { t.splice(i, 0, { ...t[i]!, w: '.', kind: 'sign' }); i++; }
    // "Group study with 4 friends 2-6": studying.
    else if ((w(i) === 'group' && /^(study|studying|revision|work)$/.test(w(i + 1))) || (w(i) === 'study' && /^(group|session)$/.test(w(i + 1)))) { t.splice(i, 2, { ...t[i]!, w: 'studied' }); if (w(i + 1) === 'with') { let k = i + 2; while (k < i + 6 && (num(k) >= 0 || /^(my|the|some|a|few|friends?|classmates?|people|mates|others|guys|couple|of|class)$/.test(w(k)))) { k++; if (/^(friends?|classmates?|people|mates|others|guys)$/.test(w(k - 1))) break; } if (/^(friends?|classmates?|people|mates|others|guys)$/.test(w(k - 1))) t.splice(i + 1, k - i - 1); } }
    // "Réveillé par les travaux à 7h", "woken up by the neighbours at 6".
    else if ((/^reveillee?$/.test(w(i)) && w(i + 1) === 'par') || (/^(woken|woke|waken)$/.test(w(i)) && (w(i + 1) === 'by' || (w(i + 1) === 'up' && w(i + 2) === 'by')))) { let k = i + 1; while (k < i + 9 && k < t.length && !SIGN.test(w(k)) && !(/^(a|at|vers|around)$/.test(w(k)) && num(k + 1) >= 3)) k++; if (/^(a|at|vers|around)$/.test(w(k))) { t.splice(i + 1, k - i - 1); if (w(i) === 'woken' || w(i) === 'woke' || w(i) === 'waken') t.splice(i, 1, { ...t[i]!, w: 'woke' }, { ...t[i]!, w: 'up' }); } }
    // "Exam results: maths 12, physics 8.5, chem still waiting": three marks to write, not three hours of work.
    else if (/^(results?|resultats?|grades|notes)$/.test(w(i)) && (w(i + 1) === ':' || /^(exams?|tests?|ds|partiels?|my|mes|des|the)$/.test(w(i - 1)))) {
      for (let k = i + 1; k < t.length && !/^[.;!?]$/.test(w(k)); k++) {
        const s = match(DICTIONARY, t.map((x) => x.w), k), n = s ? k + s.words.length : 0; if (s?.sense.k !== 'subject') continue;
        if (num(n) >= 0 && num(n) <= 20 && !/^(h|hr|hrs|hours?|heures?|min|mins|mn|minutes?|:|am|pm|%|x)$/.test(w(n + 1))) { const said = t.slice(k, n), mark = t[n]!; t.splice(k, n - k + 1, { ...said[0]!, w: 'got' }, { ...mark, glued: false }, { ...mark, w: 'in', kind: 'word' }, ...said); k += 2 + said.length; if (w(k + 1) && !SIGN.test(w(k + 1)) && w(k + 1) !== '/') t.splice(k + 1, 0, { ...mark, w: ',', kind: 'sign' }); }
        else if (/^(still|not|encore|pas|en|waiting|pending|attend|j)$/.test(w(n)) || w(n) === '?') { let e = n; while (e < t.length && !SIGN.test(w(e))) e++; t.splice(k, e - k); k--; }
      }
    }
    // "Boulot 9h-17h", "taf de 9h à 17h": a paid job.
    else if (/^(boulot|taf)$/.test(w(i)) && !/^(petit|du|de|mon|le|au)$/.test(w(i - 1)) && clock(/^(de|d)$/.test(w(i + 1)) ? i + 2 : i + 1) && /^(-|a|jusqu)$/.test(w(clock(/^(de|d)$/.test(w(i + 1)) ? i + 2 : i + 1)))) t.splice(i, 1, { ...t[i]!, w: 'petit' }, { ...t[i]!, w: 'boulot', glued: false });
    // "J'avais prévu 3h de maths, j'en ai fait 1", "planned 3h of maths, only did 1", "j'en ai fait la moitié": what I did, in the same unit.
    else if (/^(prevu|planned|voulais|wanted|devais|supposed|aimed)$/.test(w(i))) {
      let k = i + 1; while (k < i + 7 && k < t.length && !SIGN.test(w(k)) && !(num(k) > 0 && /^(h|hours?|heures?|min|mins|minutes?)$/.test(w(k + 1)))) k++; if (!(num(k) > 0 && /^(h|hours?|heures?|min|mins|minutes?)$/.test(w(k + 1))) || t[k + 2]?.kind === 'number') continue;
      let e = k + 2; while (e < t.length && e < k + 9 && !/^(fait|did|done|managed)$/.test(w(e)) && !/^[.;!?]$/.test(w(e))) e++; if (!/^(fait|did|done|managed)$/.test(w(e))) continue;
      let n = e + 1; while (/^(que|only|seulement|about|environ|just|juste|la|les|a|the|qu)$/.test(w(n))) n++; const half = /^(moitie|half)$/.test(w(n)), said = half ? num(k) / 2 : num(n); if (!(said > 0) || (!half && (said > num(k) || !(n + 1 >= t.length || SIGN.test(w(n + 1)) || /^(et|and|puis|then|mais|but)$/.test(w(n + 1)))))) continue;
      const what: Token[] = []; for (let q = k + 2; q < e && !SIGN.test(w(q)) && !/^(mais|but|and|et|j|i|only|je)$/.test(w(q)); q++) if (!/^(de|d|of|des)$/.test(w(q))) what.push(t[q]!); if (!what.length || what.length > 3) continue;
      const minutes = Math.round(said * (/^h/.test(w(k + 1)) ? 60 : 1)); t.splice(e, n - e + 1, { ...t[e]!, w: 'did' }, { ...t[e]!, w: String(minutes), kind: 'number', glued: false }, { ...t[e]!, w: 'min', kind: 'word', glued: false }, { ...t[e]!, w: 'of' }, ...what); i = e + 3 + what.length;
    }
    // "10h à 18h avec 1h de pause à midi", "with a 1h break at noon": the break has its length, and its hour is a detail.
    else if (/^(pause|break)$/.test(w(i)) && /^(a|at|vers|around)$/.test(w(i + 1)) && /^(midi|noon|lunch)$/.test(w(i + 2)) && [i - 2, i - 3].some((q) => num(q) > 0 && /^(h|hour|heure|min|mins|minutes?)$/.test(w(q + 1)))) { const q = num(i - 2) > 0 ? i - 2 : i - 3, m = Math.round(num(q) * (/^h/.test(w(q + 1)) ? 60 : 1)), end = 720 + m; if (m >= 15 && m <= 150) t.splice(i + 1, 2, { ...t[i]!, w: 'from' }, { ...t[i]!, w: '12', kind: 'number', glued: false }, { ...t[i]!, w: 'to', glued: false }, { ...t[i]!, w: String(Math.floor(end / 60)), kind: 'number', glued: false }, { ...t[i]!, w: ':', kind: 'sign', glued: true }, { ...t[i]!, w: String(end % 60).padStart(2, '0'), kind: 'number', glued: true }); }
    // "Pas de jeux": the bad habit I did not have.
    else if (/^(jeux|jeu|games|gaming)$/.test(w(i)) && ((w(i - 1) === 'de' && w(i - 2) === 'pas') || /^(no|zero|aucun)$/.test(w(i - 1))) && !/^(de|d|of|with|avec|at|today|night)$/.test(w(i + 1))) t.splice(i, 1, { ...t[i]!, w: 'video' }, { ...t[i]!, w: 'games', glued: false });
    // "Intervals this morning, felt strong. 45 min total": the length of what I just told.
    else if (/^[.;]$/.test(w(i)) && num(i + 1) > 0 && /^(min|mins|minutes?|h|hours?|heures?)$/.test(w(i + 2)) && (/^(total|altogether|overall)$/.test(w(i + 3)) || /^(in|en|au|all) (total|tout|all|in)$/.test(`${w(i + 3)} ${w(i + 4)}`)) && t.slice(Math.max(0, i - 14), i).some((x) => /^(intervals?|running|run|ran|footing|jog|jogged|swim|swam|nage|couru|fractionne|gym|muscu|salle|session|seance|workout|bench|squats?|deadlifts?)$/.test(x.w)) && !t.slice(Math.max(0, i - 14), i).some((x) => /^(h|min|mins|minutes?|hours?|heures?)$/.test(x.w))) {
      let k = i - 1; while (k > 0 && !/^[.;!?]$/.test(w(k - 1))) k--; let s = k; while (s < i && !/^(intervals?|running|run|ran|footing|jog|jogged|swim|swam|nage|couru|fractionne|gym|muscu|salle|session|seance|workout|bench|squats?|deadlifts?)$/.test(w(s))) s++;
      if (s < i) { const said = t.slice(i + 1, i + 3), cut = 2 + (/^(total|altogether|overall)$/.test(w(i + 3)) ? 1 : 2); t.splice(i + 1, cut); t.splice(s + 1, 0, ...said.map((x) => ({ ...x, glued: false }))); i += 2; }
    }
    // "Early night 9:30": in bed then.
    else if ((w(i) === 'early' || w(i) === 'late') && w(i + 1) === 'night' && (/^(at|around|by)$/.test(w(i + 2)) ? clock(i + 3) : clock(i + 2)) && !/^(h|hours?|min|mins)$/.test(w(i + 3))) t.splice(i, 2, { ...t[i]!, w: 'in' }, { ...t[i]!, w: 'bed', glued: false }, ...(/^(at|around|by)$/.test(w(i + 2)) ? [] : [{ ...t[i]!, w: 'at', glued: false }]));
    // "3:30-5 gym, 6 dinner, 7-9 phys": dinner at six.
    else if (/^[,.;]$/.test(w(i)) && Number.isInteger(num(i + 1)) && num(i + 1) >= 5 && num(i + 1) <= 11 && t[i + 2]?.kind === 'word' && /^(dinner|supper|diner)$/.test(w(i + 2))) t.splice(i + 1, 2, { ...t[i + 2]!, glued: false }, { ...t[i + 1]!, w: 'at', kind: 'word', glued: false }, { ...t[i + 1]!, glued: false }, { ...t[i + 1]!, w: 'pm', kind: 'word', glued: false }, ...(SIGN.test(w(i + 3)) ? [] : [{ ...t[i]!, w: ',' }]));
    // "Gym n", "gym y": no, yes.
    else if (/^(gym|sport|muscu|anki|run|maths|physics|chem|study)$/.test(w(i)) && w(i + 1) === 'n' && (i + 2 >= t.length || SIGN.test(w(i + 2)))) t[i + 1] = { ...t[i + 1]!, w: 'no' };
    // "M: 2h p: 1h30 c: 45m": the first letter of each subject, when there are two of them or more.
    else if (/^[mpc]$/.test(w(i)) && w(i + 1) === ':' && num(i + 2) > 0 && (i === 0 || /^([,.;/]|h|m|min|mins)$/.test(w(i - 1)) || t[i - 1]?.kind === 'number') && t.filter((x, k) => /^[mpc]$/.test(x.w) && w(k + 1) === ':' && num(k + 2) > 0).length >= 2) {
      const names: Record<string, string> = { m: 'maths', p: 'physics', c: 'chemistry' };
      for (let k = i; k < t.length; k++) if (/^[mpc]$/.test(w(k)) && w(k + 1) === ':' && num(k + 2) > 0) { t[k] = { ...t[k]!, w: names[w(k)]! }; t.splice(k + 1, 1); if (w(k + 2) === 'm') t[k + 2] = { ...t[k + 2]!, w: 'min' }; if (k > 0 && !SIGN.test(w(k - 1))) { t.splice(k, 0, { ...t[k]!, w: ',', kind: 'sign' }); k++; } }
    }
    // "Intervals 6x800m 45 min": running. "Confidence intervals" is maths.
    else if (/^intervals?$/.test(w(i)) && t.slice(Math.max(0, i - 8), i + 12).some((x, k, l) => x.w === 'x' && /^(m|meters?|metres?|km|k)$/.test(l[k + 2]?.w ?? ''))) t[i] = { ...t[i]!, w: 'running' };
    // "Chest+tri", "pecs tri": triceps.
    else if (w(i) === 'tri' && /^(chest|pecs?|shoulders?|epaules|arms|bras|biceps?|bis?|push|back|dos)$/.test(/^[+,&]$/.test(w(i - 1)) || /^(and|et)$/.test(w(i - 1)) ? w(i - 2) : w(i - 1))) t[i] = { ...t[i]!, w: 'triceps' };
    // "Physics from lunch until 5": from one o'clock.
    else if ((/^(from|after|depuis|apres|since)$/.test(w(i)) && w(i + 1) === 'lunch' || /^(after|apres)$/.test(w(i)) && /^(midi|noon)$/.test(w(i + 1))) && /^(until|till|til|to|jusqu)$/.test(w(i + 2)) && [num(i + 3), num(i + 4)].some((x) => x >= 1 && x <= 23)) t.splice(i, 2, { ...t[i]!, w: 'from' }, { ...t[i + 1]!, w: '13', kind: 'number', glued: false }, { ...t[i + 1]!, w: 'h', kind: 'word', glued: true });
    // "L'aprem BU jusqu'à 17h30 pour bosser l'info": at the library.
    else if (w(i) === 'bu' && /^(aprem|matin|soir|midi|,|a|la|the|at)$/.test(w(i - 1)) && /^(jusqu|de|pour|from|until|till|avec|,|[.;])$/.test(w(i + 1)) && t.slice(i, i + 9).some((x) => /^(bosser|bosse|reviser|revise|travailler|travaille|study|work)$/.test(x.w))) t.splice(i, 1);
    // "Maths 1h before dinner and 1h after": twice.
    else if (/^(before|avant)$/.test(w(i)) && /^(and|et|puis|then)$/.test(w(i + 2)) && num(i + 3) > 0 && /^(h|hours?|heures?|min|mins|minutes?)$/.test(w(i + 4)) && /^(after|apres)$/.test(w(i + 5)) && (i + 6 >= t.length || SIGN.test(w(i + 6)))) {
      let k = i - 1; while (k > 0 && !SIGN.test(w(k - 1))) k--; const s = match(DICTIONARY, t.map((x) => x.w), k); if (s?.sense.k === 'subject') { const said = t.slice(k, k + s.words.length), meal = t[i + 1]!; t.splice(i + 6, 0, { ...meal, glued: false }); t[i + 2] = { ...t[i + 2]!, w: ',', kind: 'sign' }; t.splice(i + 3, 0, ...said); }
    }
    // "15 dm envoyés", "sent 15 dms": messages, not a "devoir maison".
    else if (/^dms?$/.test(w(i)) && ((num(i - 1) >= 1 && /^(envoyes?|sent)$/.test(w(i + 1))) || (/^(sent|envoye|answered|repondu)$/.test(w(i - 1)) || (/^(sent|envoye|answered|repondu|a)$/.test(w(i - 2)) && num(i - 1) >= 2)))) t[i] = { ...t[i]!, w: 'messages' };
    // "The youtube channel": a project, not videos I watched.
    else if (/^(youtube|yt|tiktok|insta)$/.test(w(i)) && /^(channel|chaine|account|compte|page)$/.test(w(i + 1)) && /^(the|my|our|for|a|la|ma|le|mon|for|pour)$/.test(w(i - 1))) t.splice(i, 1);
    // "Paid 29€ for shopify, worked on the site 2h": the site of my business.
    else if (/^(the|le)$/.test(w(i)) && /^(on|sur)$/.test(w(i - 1)) && /^(worked|working|work|bosse|travaille|avance)$/.test(w(i - 2)) && /^(site|website)$/.test(w(i + 1)) && t.some((x) => /^(shopify|etsy|vinted|clients?|customers?|orders?|commandes?|ventes?|sales?|boutique|shop|store)$/.test(x.w))) t.splice(i, 1, { ...t[i]!, w: w(i) === 'the' ? 'my' : 'mon' });
    // "Maths exam tomorrow at 10, prepared 1h30": revision of today.
    else if (/^(prepared|prepare|prepped)$/.test(w(i)) && num(i + 1) > 0 && /^(h|hours?|heures?|min|mins|minutes?)$/.test(w(i + 2)) && t.slice(Math.max(0, i - 14), i).some((x) => /^(exam|examen|test|oral|quiz|ds|colle|partiel|interro|controle|midterm)$/.test(x.w))) t[i] = { ...t[i]!, w: t[i]!.w === 'prepare' ? 'revise' : 'revised' };
    // "Stayed the evening with her": an evening with somebody.
    else if (/^(spent|stayed|passe|reste)$/.test(w(i)) && /^(the|la|l|all|toute)$/.test(w(i + 1)) && t.slice(i + 2, i + 5).some((x) => /^(evening|afternoon|night|day|soiree|aprem|journee)$/.test(x.w))) { for (let k = i + 3; k < i + 7; k++) if (/^(with|avec)$/.test(w(k)) && /^(her|him|them|elle|lui|eux|elles)$/.test(w(k + 1)) && (k + 2 >= t.length || /^([.,;!?]|and|then|et|puis)$/.test(w(k + 2)))) { t[k + 1] = { ...t[k + 1]!, w: w(k) === 'with' ? 'friends' : 'amis' }; if (w(k) === 'avec') t.splice(k + 1, 0, { ...t[k + 1]!, w: 'des', glued: false }); if (w(i) === 'stayed') t[i] = { ...t[i]!, w: 'spent' }; break; } }
    // "Worked 5pm to 11pm at the restaurant", "bossé au mcdo", "shift 5pm-11pm": my paid job, not a dinner and not my studies.
    else if (/^(worked|working|work|bosse|bosser|travaille|travailler|taffe|taffer|service|shifts?)$/.test(w(i)) && !/^(home|team|group|house|course|school|homework|on|sur)$/.test(w(i + 1)) && job(t, i)) i = job(t, i);
    // "Tuteur de maths à un collégien": I give a lesson.
    else if (/^(tuteur|tutrice|tutorat)$/.test(w(i)) && /^(de|en|d)$/.test(w(i + 1)) && !/^(mon|ma|le|la|un|une|avec|du|au|my|son)$/.test(w(i - 1))) put(i, 1, 'donne', 'un', 'cours');
    // "Wake 8, gym 17, sleep 23": an hour after a bare word. Never after a subject: "maths 15" may be a grade.
    else if (Number.isInteger(num(i + 1)) && (i + 2 >= t.length || SIGN.test(w(i + 2)) || (t[i + 2]!.kind === 'word' && !HOURS.test(w(i + 2)) && !/^(min|mins|minutes?|pm|am|x|km|k|times?|fois|sur|out|reps?|laps?|to|a|till|until|and|et|or|ou)$/.test(w(i + 2)))) && !/^[:/x-]$/.test(w(i + 2)) && (i === 0 || SIGN.test(w(i - 1)) || t[i - 1]!.kind === 'number')
      && ((/^(sleep|slept|bed|dodo|coucher|couche|asleep)$/.test(w(i)) && num(i + 1) >= 20 && num(i + 1) <= 23) || (/^(woke|wake|up|reveil|leve|lever)$/.test(w(i)) && num(i + 1) >= 4 && num(i + 1) <= 12) || (/^(gym|sport|muscu|run|foot|tennis|basket|piscine|climbing|escalade|dinner|diner|class|cours)$/.test(w(i)) && num(i + 1) >= 13 && num(i + 1) <= 22))) { if (/^(sleep|slept|dodo)$/.test(w(i))) put(i, 1, 'in', 'bed'); const k = /^(in)$/.test(w(i)) && w(i + 1) === 'bed' ? i + 2 : i + 1; t.splice(k, 0, like(k, 'at')); t.splice(k + 2, 0, { ...like(k + 1, 'h'), glued: true }); if (k + 3 < t.length && !SIGN.test(w(k + 3))) t.splice(k + 3, 0, { ...like(k + 1, ','), kind: 'sign' }); i = k + 2; }
    // "6h: 3 de maths 2 de physique 1 d'anglais", "5h of work: 3 of maths, 2 of physics": the parts of a total are hours too.
    else if (num(i) > 1 && HOURS.test(w(i + 1)) && parts(t, i) >= 2) {
      const list: Token[] = []; let k = colon(t, i) + 1;
      while (part(t, k)) { if (list.length) list.push({ ...like(k, ','), kind: 'sign' }); let e = k + 2; while (e < t.length && !SIGN.test(w(e)) && t[e]!.kind === 'word' && !/^(and|et|puis|then)$/.test(w(e))) e++; list.push(t[k]!, { ...like(k, 'h'), glued: true }, ...t.slice(k + 1, e)); k = e; if (/^(,|and|et|&|\+)$/.test(w(k)) && part(t, k + 1)) k++; }
      t.splice(i, k - i, ...list); i += list.length - 1;
    }
    // "Pas tout compris": I did work, it was hard.
    else if (/^(pas|didn|not)$/.test(w(i)) && /^(tout|all|everything|t)$/.test(w(i + 1)) && /^(compris|understand|understood|capte|get)$/.test(w(i + 2)) && (i + 3 >= t.length || SIGN.test(w(i + 3)))) put(i, 3, 'difficult');
    // "Zombie all day": how I felt.
    else if (/^zombies?$/.test(w(i)) && /^(all day|toute la)$/.test(`${w(i + 1)} ${w(i + 2)}`)) t.splice(i, w(i + 1) === 'all' ? 3 : 4);
    // "Overslept until 10": I got up at 10.
    else if (w(i) === 'overslept' && /^(until|till|til|to)$/.test(w(i + 1)) && num(i + 2) >= 5 && num(i + 2) <= 15) t.splice(i, 2, { ...t[i]!, w: 'woke' }, { ...t[i]!, w: 'up' }, { ...t[i]!, w: 'at' });
    // "Worked on the store": mine.
    else if (/^(the|la|le)$/.test(w(i)) && /^(on|sur)$/.test(w(i - 1)) && /^(worked|working|work|bosse|travaille|avance|bossais)$/.test(w(i - 2)) && /^(store|shop|boutique|brand|marque|business)$/.test(w(i + 1))) t.splice(i, 1, { ...t[i]!, w: w(i) === 'the' ? 'my' : 'ma' });
    // "Tried to do maths at 5 but gave up after 20 min": those 20 minutes were done.
    else if (/^(gave up|stopped|abandonne|arrete|craque) (after|apres|au bout de)$/.test([w(i), w(i + 1), w(i + 2), w(i + 3)].join(' ').replace(/^(gave up after|(?:stopped|abandonne|arrete|craque) (?:after|apres|au bout de)).*$/, '$1'))) {
      const at = w(i) === 'gave' ? i + 3 : w(i + 1) === 'au' ? i + 4 : i + 2; if (num(at) >= 10 && /^(min|mins|mn|minutes?)$/.test(w(at + 1)) || (num(at) >= 1 && num(at) <= 6 && /^(h|hours?|heures?)$/.test(w(at + 1)))) {
        t.splice(i, at - i); let k = i; while (k > 0 && /^(but|and|mais|et|then|puis|i|j|ai|,)$/.test(w(k - 1))) { t.splice(k - 1, 1); k--; }
        for (let a = k - 1; a > 0 && !/^[.;!?]$/.test(w(a)); a--) if ((/^(tried|try)$/.test(w(a - 1)) && w(a) === 'to') || (/^(essaye|tente)$/.test(w(a - 1)) && /^(de|d)$/.test(w(a)))) { t.splice(a - 1, 2); break; }
        i = Math.max(0, k - 2);
      }
    }
    // "Signed the contract 300€": the money comes to me.
    else if (/^(signed|signe|closed|conclu)$/.test(w(i)) && t.slice(i + 1, i + 5).some((x) => /^(contracts?|contrats?|deals?|clients?|customers?)$/.test(x.w)) && t.slice(i + 1, i + 9).some((x) => x.w === '€')) t.splice(i, 1, { ...t[i]!, w: 'earned' });
    // "Anki (120 cards, 25 min) on the train": the train is where, not what.
    else if (/^(on|in|dans)$/.test(w(i)) && /^(the|le|la)$/.test(w(i + 1)) && /^(train|bus|metro|tram|subway|car)$/.test(w(i + 2)) && /^(min|mins|mn|minutes?)$/.test(w(i - 1)) && num(i - 2) > 0 && w(i - 3) === ',' && /^(cards?|cartes?|flashcards?)$/.test(w(i - 4))) { t.splice(i, 3); t.splice(i - 3, 1); i -= 2; }
    // "Weight 72", "poids: 71,5": kilos, when it is the whole line.
    else if (/^(weight|poids|weighed|weigh)$/.test(w(i - 1)) && (w(i) === ':' ? num(i + 1) : num(i)) >= 35 && (w(i) === ':' ? num(i + 1) : num(i)) <= 180) { if (w(i) === ':') t.splice(i, 1); if (i + 1 >= t.length || /^([.,;!?]|actually|today|now|this|ce|en|auj|aujourd)$/.test(w(i + 1))) t.splice(i + 1, 0, { ...t[i]!, w: 'kg', kind: 'word', glued: true }); }
    // "Got 15 in chem", then "sorry it was 14 in chem".
    else if (/^(was|is|etait)$/.test(w(i - 1)) && num(i) >= 0 && num(i) <= 20 && /^(in|en)$/.test(w(i + 1)) && /^(it|c|that)$/.test(w(i - 2)) && match(DICTIONARY, t.map((x) => x.w), i + 2)?.sense.k === 'subject') t.splice(i - 1, 1, { ...t[i - 1]!, w: 'got' });
    // "Client paid 120€": to me.
    else if (/^(paid|paye|payee?s?|pays)$/.test(w(i)) && !/^(me|m|us|nous|for|pour)$/.test(w(i + 1)) && /^(clients?|customers?|buyers?|eleves?|students?|acheteurs?)$/.test(/^(a|ont|has|have|just|already|deja|finally|enfin)$/.test(w(i - 1)) ? w(i - 2) : w(i - 1)) && t.slice(i + 1, i + 4).some((x) => /^(€|euros?|eur|balles|bucks)$/.test(x.w))) t.splice(i, 1, { ...t[i]!, w: 'paid' }, { ...t[i]!, w: 'me', glued: false });
    // "Got refunded 15€", "remboursé 15€ par la fac": it comes back to me.
    else if (/^(refund(s|ed)?|rembourse[es]?)$/.test(w(i)) && (/^(got|was|been|fait|ete|suis)$/.test(w(i - 1)) || t.slice(i + 1, i + 5).some((x) => /^(from|par|by)$/.test(x.w)))) t.splice(i, 1, { ...t[i]!, w: 'received' });
    // "Knee hurt after 6k": not another run.
    else if (/^(after|apres)$/.test(w(i - 1)) && num(i) > 0 && /^(k|km|kms|reps?|sets?|series?)$/.test(w(i + 1))) { t.splice(i - 1, 3); i--; }
    // "Tutored 2h, 20€/h": forty euros.
    else if (w(i) === '€' && w(i + 1) === '/' && /^(h|hour|heure)$/.test(w(i + 2)) && num(i - 1) > 0) {
      let k = i - 2, minutes = 0; for (; k >= 0 && !/^[.;!?]$/.test(w(k)); k--) if (num(k) > 0 && w(k + 1) === 'h') { minutes = num(k) * 60 + (t[k + 2]?.glued && num(k + 2) < 60 ? num(k + 2) : 0); break; } else if (num(k) > 0 && /^(hours?|heures?)$/.test(w(k + 1))) { minutes = num(k) * 60; break; } else if (num(k) > 0 && /^(min|mins|mn|minutes?)$/.test(w(k + 1))) { minutes = num(k); break; }
      const each = t.slice(k, i).some((x) => /^(each|chacune?)$/.test(x.w)) && num(k - 2) >= 2 && num(k - 2) <= 9 ? num(k - 2) : 1;
      if (minutes >= 15 && minutes <= 600) { t[i - 1] = { ...t[i - 1]!, w: String(Math.round((num(i - 1) * minutes * each) / 60 * 100) / 100) }; t.splice(i + 1, 2); }
    }
    // "Screen time 6h12": six hours, not twelve past six.
    else if (/^(time|ecran)$/.test(w(i - 1)) && /^(screen|d)$/.test(w(i - 2)) && num(i + (w(i) === ':' ? 1 : 0)) <= 16) { const k = w(i) === ':' ? i + 1 : i; if (w(k + 1) === 'h' && t[k + 2]?.glued && num(k + 2) < 60) t.splice(i, k + 3 - i, { ...t[k]!, w: String(num(k) * 60 + num(k + 2)), glued: false }, { ...t[k + 1]!, w: 'min' }); }
    // "Worked 45 min, break, 45 min, break, 45 min": the breaks are short, the lengths are the work.
    else if (w(i) === ',' && /^(break|pause)$/.test(w(i - 1)) && num(i + 1) >= 25 && /^(min|mins|mn|minutes?)$/.test(w(i + 2)) && (i + 3 >= t.length || SIGN.test(w(i + 3)))) {
      let k = i - 2; while (k > 0 && !(num(k) >= 20 && /^(min|mins|mn|minutes?)$/.test(w(k + 1)) && t[k - 1]!.kind === 'word' && !/^(break|pause)$/.test(w(k - 1)))) k--; if (k > 0 && !t.slice(k, i).some((x) => /^[.;!?]$/.test(x.w))) t.splice(i + 1, 0, { ...t[k - 1]!, glued: false });
    }
    // "Exos 12 à 15 page 80 en maths": numbers of a book, neither hours nor a grade.
    else if (/^(exos?|exercices?|exercises?|questions?|pages?|problems?|ex|q|p|n|num|numeros?)$/.test(w(i - 1)) && num(i) >= 0 && t[i - 1]!.kind === 'word') {
      let j = i + 1; /* "Exo 4, 2 beers": the second number counts something else. */ const other = (k: number): boolean => t[k]?.kind === 'word' && !/^(de|en|of|in|page|pages|p|and|et|then|puis)$/.test(w(k)) && !/^(subject|concept)$/.test(match(DICTIONARY, t.map((x) => x.w), k)?.sense.k ?? 'concept'); while (/^(a|to|et|and|,|-)$/.test(w(j)) && num(j + 1) >= 0 && !(/^(,|et|and)$/.test(w(j)) && other(j + 2))) j += 2; if (!/^(h|hr|hrs|hours?|heures?|min|mins|mn|minutes?|:|am|pm|km|kg|x|€|%|\/|sur|on|of)$/.test(w(j))) { t.splice(i, j - i); i--; }
    }
    // "DM d'info": homework. "DM'd 3 clients" is a message.
    else if (w(i) === 'd' && w(i - 1) === 'dm' && /^(subject|concept)$/.test(match(DICTIONARY, t.map((x) => x.w), i + 1)?.sense.k ?? '')) t.splice(i, 1);
    // "studied from after lunch to 6".
    else if (w(i - 1) === 'from' && w(i) === 'after' && w(i + 1) === 'lunch' && /^(to|until|till)$/.test(w(i + 2)) && num(i + 3) >= 0) t.splice(i, 2, { ...t[i]!, w: '13', kind: 'number' }, { ...t[i]!, w: 'h', glued: true }, { ...t[i]!, w: '30', kind: 'number', glued: true });
  }
  for (let i = 0, turns = 0, most = 40 * t.length + 400; i < t.length; i++) { if (++turns > most) { fuse.blown++; break; }
    const opens = i === 0 || SIGN.test(w(i - 1));
    // "+20€ tutoring, -8€ lunch".
    if (/^[+-]$/.test(w(i)) && (i === 0 || w(i - 1) === ':' || SIGN.test(w(i - 1))) && t[i + 1]?.glued && /^(€|euros?|eur|balles|bucks|quid)$/.test(w(i + 2)) && num(i + 1) > 0) { put(i, 1, w(i) === '+' ? 'earned' : 'spent'); continue; }
    // "7:00 up", "23 bed", "8h sleep".
    if (opens && num(i) >= 0 && num(i) <= 24) {
      const j = clock(i) || i + 1, last = j + 1 >= t.length || SIGN.test(w(j + 1)), what = w(j);
      if (last && /^(sleep|sommeil|dodo)$/.test(what) && w(i + 1) === 'h' && num(i) >= 3 && num(i) <= 12) { const gone = t.splice(j, 1)[0]!; t.splice(i, 0, { ...gone, w: 'slept', glued: false }); i = j; continue; }
      if (last && /^(up|bed|bedtime|reveil|lever|leve|debout|coucher|couche|dodo|sleep)$/.test(what)) { const said = /^(up|reveil|lever|leve|debout)$/.test(what) ? ['woke', 'up', 'at'] : ['bed', 'at']; t.splice(j, 1); t.splice(i, 0, ...said.map((x) => like(i, x))); i = j + said.length - 1; continue; }
    }
    if (t[i]!.kind !== 'word' || !opens) continue;
    let j = i + 1; while (j < i + 3 && t[j]?.kind === 'word' && !NIL.test(w(j))) j++;
    const colon = w(j) === ':', v = colon ? j + 1 : j, ends = v + 1 >= t.length || /^[.,;!?]$/.test(w(v + 1)), names = t.slice(i, j).map((x) => x.w);
    // "Alcohol: 0", "tiktok: none", "gym 0". Without the sign, only a figure or "none": "gym no" is read elsewhere.
    if (NIL.test(w(v)) && ends && (colon || /^(0|none|zero|aucune?)$/.test(w(v))) && !(w(v) === '0' && names.some((x) => RESULT.test(x)))) { t.splice(j, v + 1 - j); t.splice(i, 0, like(i, 'no')); i = j; continue; }
    // "Not done: anki, sport", "pas fait : anki": no to each of them.
    if (/^(not done|not finished|didn t do|didnt do|pas fait|non fait|pas fini|rate|missed|skipped|saute|oublie|forgot|failed)$/.test(names.join(' ')) && colon) { const no = /^(pas|non|rate|saute|oublie)/.test(names[0]!) ? ['pas', 'de'] : ['no']; put(i, j + 1 - i, ...no); let k = i + no.length; for (; k < t.length && !/^[.;!?]$/.test(w(k)); k++) if (/^(,|and|et)$/.test(w(k)) && t[k + 1]?.kind === 'word' && !/^(no|pas)$/.test(w(k + 1))) { t.splice(k + 1, 0, ...no.map((x) => like(k + 1, x))); k += no.length; } i = k; continue; }
    // "PM: gym 1h".
    if (/^(am|pm)$/.test(w(i)) && (w(i + 1) === ':' || (w(i) === 'pm' && t[i + 1]?.kind === 'word') || (w(i) === 'am' && t[i + 1]?.kind === 'word' && t.some((x, k) => x.w === 'pm' && (k === 0 || SIGN.test(w(k - 1))) && t[k + 1]?.kind !== 'number')))) { put(i, 1, w(i) === 'am' ? 'morning' : 'afternoon'); if (w(i + 1) !== ':') t.splice(i + 1, 0, { ...like(i, ':'), kind: 'sign' }); i++; continue; }
    // "Maths: integrals, 90 min": the subject, then its chapter.
    if (colon && t[v]?.kind === 'word') { const all = t.map((x) => x.w), subject = match(DICTIONARY, all, i), topic = match(DICTIONARY, all, v); if (subject?.sense.k === 'subject' && i + subject.words.length === j && topic?.sense.k === 'concept' && topic.sense.s === subject.sense.s) { t.splice(j, 1); i = j; continue; } }
    const one = w(i + 1) === ':' ? i + 2 : i + 1, sign = one === i + 2, n = num(one), long = HOURS.test(w(one + 1));
    if (/^(sleep|sommeil|dodo)$/.test(w(i)) && long && n >= (sign ? 2 : 4) && n <= (sign ? 14 : 10)) { put(i, one - i, 'slept'); continue; }
    if (sign && n >= 0 && /^(sleep|bed|bedtime|coucher|couche|lit)$/.test(w(i))) { put(i, 2, 'bed', 'at'); i++; continue; }
    if (sign && n >= 0 && /^(wake|up|woke|wakeup|lever|leve|reveil|debout)$/.test(w(i))) { put(i, 2, 'woke', 'up', 'at'); i += 2; continue; }
    if (/^(mood|humeur|moral)$/.test(w(i))) {
      const over = num(one + 2);
      if (sign && n >= 6 && n <= 10 && (one + 1 >= t.length || SIGN.test(w(one + 1)))) { put(i, one + 1 - i, ...FELT[Math.min(4, Math.round(n / 2) - 1)]!.split(' ')); i++; continue; }
      if (w(one + 1) === '/' && n >= 0 && n <= over && [5, 10, 20].includes(over)) { put(i, one + 3 - i, ...FELT[Math.max(0, Math.min(4, Math.round((n / over) * 5) - 1))]!.split(' ')); i++; continue; }
      if (t[one]?.kind === 'word' && (sign || one + 1 >= t.length || SIGN.test(w(one + 1)))) { put(i, one - i, 'felt'); continue; }
    }
    if (/^(phone|tel|telephone|ecrans?|screen)$/.test(w(i)) && n > 0 && n <= 16 && long && !/^(with|avec|to|a|call|calls)$/.test(w(one + (num(one + 2) >= 0 ? 3 : 2)))) /* a phone may be a call: Zeus asks, a screen is a screen */ put(i, one - i, /^(phone|tel|telephone)$/.test(w(i)) ? 'phone' : 'scrolling');
  }
  return t;
}
