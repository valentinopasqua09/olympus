// A day told as a story: "got to school for 10, stayed until 1", "from 2 to 6: first 2 hours physics then maths". Said again in the plain order the reader knows.
import { DICTIONARY, match } from './lexicon.ts';
import { fuse } from './fuse.ts';
import type { Token } from './text.ts';

const SIGN = /^[.,;!?]$/, HOURS = /^(h|hr|hrs|hours?|heures?)$/, UNTIL = /^(until|till|til|to)$/;
/** Small words between two things told. */
const FILLER = /^(honestly|anyway|well|you|know|like|later|then|after|that|afterwards|and|et|euh|genre|franchement|bref|du|coup|puis|ensuite|apres)$/;
/** Words that open the next thing told. */
const NEXT = /^(then|later|afterwards|after|anyway|honestly|well|you|like|puis|ensuite|apres|bref|genre|franchement|euh)$/;
export function story(t: Token[]): void {
  const w = (k: number) => t[k]?.w ?? '', num = (k: number) => (t[k]?.kind === 'number' ? Number(w(k).replace(',', '.')) : NaN);
  /** "2", "two" and "deux" things. */ const some = (k: number) => num(k) || { two: 2, deux: 2, three: 3, trois: 3, four: 4, quatre: 4, five: 5, cinq: 5, six: 6, seven: 7, sept: 7, eight: 8, huit: 8, nine: 9, neuf: 9, ten: 10, dix: 10 }[w(k)] || NaN;
  const say = (k: number, said: string): Token => ({ w: said, kind: SIGN.test(said) ? 'sign' : /^\d/.test(said) ? 'number' : 'word', from: t[k]!.from, to: t[k]!.to, glued: false }), put = (i: number, n: number, ...said: string[]) => t.splice(i, n, ...said.map((x) => say(i, x)));
  /** Is the word at `k` the beginning of something I did, told in the past? */
  const did = (k: number): boolean => { const a = w(k), b = w(k + 1), c = w(k + 2); return (a === 'was' && /^(at|out|on|with|in)$/.test(b)) || (a === 'had' && /^(class|classes|school|lectures?|lunch|dinner|breakfast|to)$/.test(b)) || (a === 'got' && b === 'lost') || (a === 'lay' && b === 'on') || (a === 'sat' && b === 'down') || (a === 'it' && b === 'rained') || (a === 'just' && /^(rested|scrolled|chilled)$/.test(b)) || (a === 'took' && b === 'a') || /^(hung|chilled|saw|went|did|wasted|scrolled|doomscrolled|ate|gamed|played|watched|studied|revised|grinded|worked|pushed|tried|reviewed|enjoyed|rested|napped|cleaned|cooked)$/.test(a) || (a === 'spent' && b === 'time')
    || (a === 'j' && /^(etais|ai)$/.test(b)) || (a === 'je' && b === 'me' && c === 'suis') || (a === 'un' && b === 'peu' && c === 'de') || (a === 'perdu' && b === 'du') || (a === 'sur' && b === 'mon' && /^tel/.test(c)) || (/^(traine|sorti)$/.test(a) && b === 'avec') || (a === 'vu' && b === 'des') || (a === 'joue' && b === 'a') || (/^(some|sum)$/.test(a) && match(DICTIONARY, t.map((p) => p.w), k + 1)?.sense.k === 'act'); };
  /** What has just ended at `i`: a thing still to do, a question to others, a pile of cards, a plan for tomorrow, a no. */
  const ends = (i: number): 'call' | 'told' | 'future' | null => {
    const a = w(i - 1), near = (from: number, re: RegExp) => { for (let k = i - 1; k >= Math.max(0, i - from) && !SIGN.test(w(k)); k--) if (re.test(w(k))) return true; return false; };
    if (/^(grandma|gradma|gradnma|granny|grandpa|mamie|papi|mum|mom|dad|maman|papa)$/.test(a) && near(4, /^(call|ring|text|rappelle|rappeler|appelle|appeler)$/) && !near(12, /^(tomorrow|tmrw|tmr|demain)$/)) return 'call';
    if ((a === 'someone' && near(3, /^(knew|know)$/)) || (a === 'un' && w(i - 2) === 'quelqu' && near(5, /^connaiss/))) return 'told';
    if (/^(cards|cartes)$/.test(a) && num(i - 2) > 0 && near(14, /^(anki|flashcards|reviewed)$/)) return 'told';
    if (a === 'insta' && near(6, /^(post|poste|posted|dessus)$/)) return 'told';
    if ((a === 'non' && w(i - 2) === 'dit') || (a === 'no' && w(i - 2) === 'said' && did(i)) || (/^(jeux|addiction)$/.test(a) && near(5, /^addiction$/)) || (/^(games|video)$/.test(a) && near(4, /^(no|pas)$/))) return 'told';
    if (near(9, /^(tomorrow|tmrw|tmr|demain)$/) && !/^(i|j|je|he|she|they|we|it|what|that|as|if|when|because|since|exam|test|same|who|que|ce|car|quand)$/.test(a)) return 'future';
    return null;
  };
  /** The end of a clock hour, 0 when there is none. */
  const clock = (i: number) => (!(num(i) >= 0 && num(i) <= 24) ? 0 : w(i + 1) === ':' && t[i + 1]!.glued && num(i + 2) < 60 ? i + 3 : /^(h|am|pm)$/.test(w(i + 1)) ? (t[i + 2]?.glued && num(i + 2) < 60 ? i + 3 : i + 2) : /^(min|mins|minutes?|hours?|heures?|euros?|km|k|%|€)$/.test(w(i + 1)) ? 0 : i + 1);
  const minutes = (i: number, j: number) => { const n = t.slice(i, j).filter((x) => x.kind === 'number').map((x) => Number(x.w)); return n[0]! * 60 + (n[1] ?? 0); };
  const text = (m: number) => { const h = Math.floor(m / 60) % 24, x = m % 60; return x ? [String(h), 'h', String(x).padStart(2, '0')] : [String(h), 'h']; };
  const hour = (i: number, m: number): Token[] => text(m).map((x, k) => ({ ...say(i, x), glued: k > 0 }));
  for (let i = 0, turns = 0, most = 40 * t.length + 400; i < t.length; i++) { if (++turns > most) { fuse.blown++; break; }
    // "Told myself I'd do maths but ended up on tiktok": it was only an idea.
    if (/^(told|promised)$/.test(w(i)) && w(i + 1) === 'myself' && t.slice(i + 2, i + 16).some((x) => /^(but|instead)$/.test(x.w))) { let k = i + 2; while (/^(that|i|d|would|ll|will|to|had|have|was|gonna|going)$/.test(w(k))) k++; put(i, k - i, 'was', 'going', 'to'); continue; }
    if (/^(je|j)$/.test(w(i)) && w(i + 1) === 'm' && /^(etais|etait)$/.test(w(i + 2)) && /^(dit|promis)$/.test(w(i + 3)) && t.slice(i + 4, i + 18).some((x) => x.w === 'mais')) { let k = i + 4; while (/^(que|qu|je|j|allais|ferais|devais|d|de|bosserais)$/.test(w(k))) k++; put(i, k - i, 'je', 'devais', 'faire'); continue; }
    // "Got to school for 10, stayed until 1": from ten to one.
    if (/^(got|arrived|arrive|arrivee)$/.test(w(i)) && /^(to|at|a|au|en)$/.test(w(i + 1))) {
      let k = i + 2; while (k < i + 5 && t[k]?.kind === 'word' && !/^(for|at|by|around|vers|a|pour)$/.test(w(k))) k++;
      const a = k > i + 2 && /^(for|at|by|around|vers|a|pour)$/.test(w(k)) ? clock(k + 1) : 0;
      if (a) { let b = a; while (/^(,|\.|and|et|i|je|j|suis)$/.test(w(b))) b++; if (/^(stayed|left|reste|restee|parti|partie)$/.test(w(b)) && /^(until|till|til|at|jusqu|a)$/.test(w(b + 1))) { const c = b + (w(b + 1) === 'jusqu' ? 3 : 2); if (clock(c)) { t.splice(a, c - a, say(b, 'to')); t[k] = say(k, 'from'); put(i, 2, 'went', 'to'); } } }
    }
    // "2 cours donnés à des élèves (1h chacun, 25€ chacun)": I gave them.
    if (/^(cours|lecons?)$/.test(w(i)) && /^(donnes?|donnees?)$/.test(w(i + 1)) && /^(a|aux?)$/.test(w(i + 2))) { const n = some(i - 1) > 0 ? i - 1 : i; t.splice(i + 1, 1); t.splice(n, 0, say(n, 'donne')); i = n - 1; continue; }
    if (/^(donne|donner|gave)$/.test(w(i)) && some(i + 1) >= 2 && some(i + 1) <= 8 && /^(cours|lecons|lessons)$/.test(w(i + 2))) {
      const n = some(i + 1); for (let k = i + 3; k < t.length && !/^[.;!?]$/.test(w(k)); k++) if (/^(chacun|chacune|each|chaque)$/.test(w(k))) {
        if (/^(euros?|€|eur|bucks|quid)$/.test(w(k - 1)) && num(k - 2) > 0) { t[k - 2] = say(k - 2, String(num(k - 2) * n)); t.splice(k, 1); }
        else { const from = [k - 3, k - 2].find((x) => num(x) > 0 && (HOURS.test(w(x + 1)) || /^(min|mins|minutes?)$/.test(w(x + 1)))); if (from !== undefined) { const m = (HOURS.test(w(from + 1)) ? num(from) * 60 + (from === k - 3 ? num(k - 1) || 0 : 0) : num(from)) * n; put(from, k + 1 - from, String(m), 'min'); } }
      }
      let k = i + 3; if (/^(a|aux?|to)$/.test(w(k))) { k++; while (/^(des|mes|my|two|deux|trois|les|un|une|eleves?|enfants?|collegiens?|lyceens?|etudiants?|students?|kids?|pupils?|children)$/.test(w(k)) || (num(k) > 0 && /^(eleves?|enfants?|students?|kids?|pupils?|children)$/.test(w(k + 1)))) k++; }
      t.splice(i, k - i, say(i, 'gave'), say(i + 2, 'lessons'), ...(k >= t.length || SIGN.test(w(k)) ? [] : [say(i, ',')])); i++; continue;
    }
    // "Two lessons, 25€ each": both are paid.
    if (/^(chacun|chacune|each|chaque)$/.test(w(i)) && /^(euros?|€|eur|bucks|quid)$/.test(w(i - 1)) && num(i - 2) > 0) {
      let k = i - 3; while (k >= 0 && i - k < 18 && !/^[.;!?]$/.test(w(k)) && !(some(k) >= 2 && some(k) <= 10 && /^(cours|lecons?|lessons?|clients?|students?|eleves?|logos?|orders?|commandes?|sales?|ventes?|bracelets?|stickers?|tshirts?|t|hoodies|classes|kids|pairs?|paires?|shirts?|posters?|prints?)$/.test(w(k + 1)))) k--;
      if (k >= 0 && some(k) >= 2) { t[i - 2] = { ...t[i - 2]!, w: String(num(i - 2) * some(k)) }; t.splice(i, 1); i--; } continue;
    }
    // "Chimie 1h, pause 30 min, puis encore 1h": of chemistry.
    if (/^(encore|another|again)$/.test(w(i)) && num(i + 1) > 0 && (HOURS.test(w(i + 2)) || /^(min|mins|minutes?)$/.test(w(i + 2)))) {
      const end = i + (HOURS.test(w(i + 2)) && t[i + 3]?.glued && num(i + 3) < 60 ? 4 : 3); if (end < t.length && !SIGN.test(w(end)) && !/^(et|and|puis|then|apres|after)$/.test(w(end))) continue;
      const words = t.map((p) => p.w); for (let k = i - 1, rest = false; k >= 0 && i - k < 16 && !/^[.;!?]$/.test(w(k)); k--) { if (/^(pause|break|rest|repos)$/.test(w(k))) rest = true; const s = match(DICTIONARY, words, k); if (rest && s?.sense.k === 'subject' && s.words.length === 1) { t.splice(end, 0, say(i, 'of'), { ...t[k]!, glued: false }); t.splice(i, 1); break; } }
      continue;
    }
    // "Worked from 9 to 5 at my internship".
    if (/^(worked|working|bosse|travaille|taffe|was)$/.test(w(i))) {
      let k = i + 1; while (k < i + 12 && k < t.length && !/^[.,;!?]$/.test(w(k)) && !/^(internship|stage|office|bureau|company|entreprise)$/.test(w(k))) k++;
      if (/^(internship|stage|office|bureau|company|entreprise)$/.test(w(k)) && t.slice(i, k).some((x) => x.kind === 'number') && !t.slice(i, k).some((_, n) => match(DICTIONARY, t.slice(i, k).map((y) => y.w), n)?.sense.k === 'subject')) { let b = k; while (b > i + 1 && /^(at|in|my|the|an|a|en|mon|au|le|d|l|dans|l|son)$/.test(w(b - 1))) b--; if (b < k) { t.splice(b, k + 1 - b); put(i, 1, 'internship'); } }
    }
    // "5 hours of chem and 1 of physics": one hour.
    if (num(i) > 0 && num(i) <= 12 && HOURS.test(w(i + 1)) && /^(of|de|d)$/.test(w(i + 2))) {
      const words = t.map((p) => p.w), first = match(DICTIONARY, words, i + 3); let k = i + 3 + (first?.sense.k === 'subject' ? first.words.length : 99); if (/^(and|et|plus|,)$/.test(w(k))) { k++; if (/^(and|et)$/.test(w(k))) k++; if (num(k) > 0 && num(k) <= 12 && /^(of|de|d)$/.test(w(k + 1)) && match(DICTIONARY, words, k + 2)?.sense.k === 'subject') t.splice(k + 1, 0, say(k, 'hours')); }
    }
    // "Scrolled for an hour before getting up at 10": from nine to ten.
    if (/^(before|avant)$/.test(w(i)) && /^(getting|de|d)$/.test(w(i + 1)) && /^(up|me)$/.test(w(i + 2))) {
      const at = [i + 3, i + 4].find((k) => /^(at|a)$/.test(w(k))) ?? 0, b = at ? clock(at + 1) : 0, long = num(i - 1) < 60 && t[i - 1]!.glued && HOURS.test(w(i - 2)) && num(i - 3) > 0, half = /^(half|demi)$/.test(w(i - 3)) || /^(half|demi)$/.test(w(i - 2)), n = long || (half && /^(half|demi)$/.test(w(i - 3))) ? i - 3 : i - 2, m = long ? num(n) * 60 + num(i - 1) : HOURS.test(w(i - 1)) ? (half ? 30 : /^(an|one|une)$/.test(w(n)) ? 60 : num(n) * 60) : /^(min|mins|minutes?)$/.test(w(i - 1)) ? num(n) : 0;
      if (b && m > 0 && !/^pm$/.test(w(b - 1))) { const up = minutes(at + 1, b), from = /^(for|pendant|une)$/.test(w(n - 1)) ? n - 1 : n; if (up - m >= 0) { const said = [say(i, 'from'), ...hour(i, up - m), say(i, 'to'), ...hour(i, up), say(i, '.'), say(i, 'got'), say(i, 'up'), say(i, 'at'), ...hour(i, up)]; t.splice(from, b - from, ...said); i = from + said.length - 1; continue; } }
    }
    // "Internship 9-5", "stage de 9h à 18h".
    if (w(i) === 'stage' && (i === 0 || SIGN.test(w(i - 1)) || /^(en|au|puis|then|et)$/.test(w(i - 1)))) { const k = /^(de|from)$/.test(w(i + 1)) ? i + 2 : i + 1, a = clock(k); if (a && /^(a|to|-|jusqu|until)$/.test(w(a))) { t[i] = say(i, 'internship'); continue; } }
    // "Took the train at 6pm, home at 8:30": two hours and a half of train.
    if (/^(train|bus|flight|plane|avion|tgv|coach|car|ferry)$/.test(w(i)) && /^(at|a)$/.test(w(i + 1)) && clock(i + 2)) {
      const a = clock(i + 2); let k = a; while (/^(,|and|et|got|arrived|arrive|arrivee|was|i|je|suis|rentre|rentree)$/.test(w(k))) k++; const word = k; if (/^(home|there|back|maison|chez)$/.test(w(k))) { k++; if (w(k) === 'moi') k++; }
      if ((k > word || /^(arrived|arrive|arrivee|rentre|rentree)$/.test(w(k - 1))) && /^(at|a)$/.test(w(k)) && clock(k + 1) && (minutes(k + 1, clock(k + 1)) - minutes(i + 2, a) + 1440) % 720 <= 300) { t.splice(a, k + 1 - a, say(a, 'to')); t[i + 1] = say(i + 1, 'from'); continue; }
    }
    // "Back at 4", said alone: home. A back that hurts has no hour.
    if (w(i) === 'back' && (i === 0 || SIGN.test(w(i - 1)) || /^(got|came|get|then|and|was)$/.test(w(i - 1))) && /^(at|by|around)$/.test(w(i + 1)) && clock(i + 2)) { t[i] = say(i, 'home'); continue; }
    // "A cold beer" is not an illness.
    if (w(i) === 'cold' && /^(beers?|drinks?|water|coke|coffee|tea|pizza|lunch|dinner|bath|ones?|pints?|juice|soda|milk|room|house|morning|day|night)$/.test(w(i + 1))) { t.splice(i, 1); i--; continue; }
    // "Went back to bed until 10:30": asleep again, I got up then.
    if (w(i) === 'back' && w(i + 1) === 'to' && w(i + 2) === 'bed' && /^(until|till|til)$/.test(w(i + 3))) { t[i + 2] = say(i + 2, 'sleep'); if (/^(went|got|gone|go)$/.test(w(i - 1))) { t.splice(i - 1, 1); i--; } continue; }
    // "Sold two stickers at 4€": four each. "For 8€" is the total.
    if (/^(sold|vendu|vendue?s)$/.test(w(i)) && some(i + 1) >= 2 && some(i + 1) <= 50) { let k = i + 2; while (k < i + 6 && t[k]?.kind === 'word' && !/^(a|at|for|pour)$/.test(w(k))) k++; if (k > i + 2 && /^(a|at)$/.test(w(k)) && num(k + 1) > 0 && /^(euros?|€|eur|bucks|quid)$/.test(w(k + 2)) && !/^(chacun|chacune|each|chaque|piece|pce|l|in|total|au|tout)$/.test(w(k + 3))) { t[k + 1] = say(k + 1, String(Math.round(num(k + 1) * some(i + 1) * 100) / 100)); t[k] = say(k, 'for'); continue; } }
    // "Made 55 plus 12 in tips": 67 euros.
    if (/^(tips?|pourboires?)$/.test(w(i)) && /^(in|of|de|en)$/.test(w(i - 1))) {
      const euro = (k: number) => /^(euros?|€|eur|bucks|quid)$/.test(w(k)); let k = i - 2; const sign2 = euro(k); if (sign2) k--; const second = num(k);
      if (second > 0 && /^(plus|and|et|\+)$/.test(w(k - 1))) { let a = k - 2; const sign1 = euro(a); if (sign1) a--; const first = num(a); if (first > 0 && (sign1 || sign2 || /^(made|earned|got|gagne|fait|touche)$/.test(w(a - 1)))) { put(a, i + 1 - a, String(first + second), '€'); i = a + 1; continue; } }
      if (second > 0 && !sign2 && /^(made|earned|got|gagne|fait|touche)$/.test(w(k - 1))) { put(k, i + 1 - k, String(second), '€'); i = k + 1; continue; }
    }
    // "1h english reading": one hour of English, not one of English and one of reading.
    if (w(i) === 'reading' && /^(english|french|spanish|german|italian|history|philosophy|philo|literature)$/.test(w(i - 1)) && w(i + 1) !== 'a') { t.splice(i, 1); i--; continue; }
    // "Prepared tomorrow's exam from 8 to 9:45": the work is today's.
    if (w(i) === 'tomorrow' && w(i + 1) === 's' && /^(prepared|preparing|prepped|revised|revising|studied|studying|reviewed|reviewing)$/.test(w(i - 1) === 'for' ? w(i - 2) : w(i - 1))) { t.splice(i, 2, say(i, 'the')); continue; }
    // "Did my first 10k today! 58 minutes.": the length of what I just told.
    if (/^[.!]$/.test(w(i)) && num(i + 1) > 0 && (/^(min|mins|minutes?)$/.test(w(i + 2)) || HOURS.test(w(i + 2)))) {
      const e = i + (HOURS.test(w(i + 2)) && t[i + 3]?.glued && num(i + 3) < 60 ? 4 : 3); if (e >= t.length || /^[.!;]$/.test(w(e))) { let k = i - 1; while (k >= 0 && !/^[.;!?]$/.test(w(k)) && !(t[k]!.kind === 'number' && !/^(k|km|x|kg|pages?)$/.test(w(k + 1)))) k--; if (k < 0 || t[k]!.kind !== 'number') { t[i] = say(i, ','); continue; } }
    }
    // "Did my first ever 10k": a run.
    if (num(i) >= 3 && num(i) <= 42.5 && w(i + 1) === 'k' && /^(a|my|first|ever|the|un|mon|premier)$/.test(w(i - 1)) && !/^(€|euros?|run|race|bike|ride|steps?|followers?|swim|row|views?|subscribers?|abonnes?|pas)$/.test(w(i + 2)) && !t.slice(Math.max(0, i - 6), i).some((x) => /^(ran|run|running|jogged|couru|biked|walked|rode|swam|earned|made|won|gagne)$/.test(x.w))) { t.splice(i + 2, 0, say(i, 'run')); i += 2; continue; }
    // "2h de tel" is said like "tel 2h": Zeus asks whether it was a call. "Tel jusqu'à 13h" is on my phone. "2h de tel avec ma mère" is a call.
    if (w(i) === 'tel' && !t.slice(i + 1, i + 7).some((x) => /^(avec|with)$/.test(x.w))) {
      let k = /^(de|d)$/.test(w(i - 1)) ? i - 2 : -1; if (k >= 0) { if (t[k]?.glued && HOURS.test(w(k - 1))) k--; k = HOURS.test(w(k)) || /^(min|mins|minutes?)$/.test(w(k)) ? k - 1 : -1; if (k >= 0 && num(k) > 0) { const long = t.slice(k, i - 1), comma = k > 0 && !SIGN.test(w(k - 1)) ? [say(k, ',')] : []; t.splice(k, i + 1 - k, ...comma, say(i, 'tel'), ...long); i = k + comma.length + long.length; continue; } }
      if ((i === 0 || SIGN.test(w(i - 1)) || /^(puis|et|apres|ensuite)$/.test(w(i - 1))) && w(i + 1) === 'jusqu') { t.splice(i, 0, say(i, 'sur'), say(i, 'mon')); i += 2; continue; }
    }
    // "From 10 to 6 with an hour for lunch".
    if (/^(with|avec|minus)$/.test(w(i)) && (/^(an|one|half|une|a)$/.test(w(i + 1)) || num(i + 1) > 0)) { let k = i + 1; while (k < i + 7 && /^(an|one|half|une|a|hour|hours|h|min|mins|minutes?|heure|break|off|for|of|pour|de|\d+)$/.test(w(k))) k++; if (k > i + 2 && t.slice(i, k).some((x) => HOURS.test(x.w) || /^(min|mins|minutes?)$/.test(x.w)) && /^(lunch|dejeuner|manger)$/.test(w(k))) { put(i, k + 1 - i, 'with', 'a', 'lunch', 'break'); if (/^break$/.test(w(i + 4))) t.splice(i + 4, 1); i += 3; continue; } }
    // "All day, from 10 to 6": the hours say it better.
    { const n = w(i) === 'all' && w(i + 1) === 'day' ? 2 : w(i) === 'toute' && w(i + 1) === 'la' && w(i + 2) === 'journee' ? 3 : 0, k = n ? i + n + (w(i + n) === ',' ? 1 : 0) : 0, f = /^(from|de)$/.test(w(k)) ? k + 1 : k, a = n ? clock(f) : 0; if (a && /^(to|a|-|until|till|jusqu)$/.test(w(a)) && clock(a + (w(a) === 'jusqu' ? 2 : 1))) { t.splice(i, k - i); i--; continue; } }
    // "Learned about matrices with a YouTube course": the maths, not YouTube and not a class.
    if (/^(with|avec|via)$/.test(w(i))) { let k = i + 1; while (/^(a|an|some|une?|des|the|my|video|videos|tuto|tutos|cours)$/.test(w(k)) && k < i + 5) k++; if (w(k) === 'youtube') { k++; const kind = t.slice(i + 1, k).some((x) => /^(videos?|tutos?|cours)$/.test(x.w)); if (/^(courses?|videos?|tutorials?|lessons?|channel|lectures?)$/.test(w(k))) { t.splice(i, k + 1 - i); i--; continue; } if (kind) { t.splice(i, k - i); i--; continue; } } }
    // "Maths puis physique, une heure chacun".
    if (/^(une|an|one)$/.test(w(i)) && HOURS.test(w(i + 1)) && /^(chacun|chacune|each)$/.test(w(i + 2))) { t[i] = say(i, '1'); continue; }
    // "Lu un chapitre de mon livre": a book, not a lesson.
    if (/^(lu|read|lire|reading|relu)$/.test(w(i)) && (/^(un|une|a|an|one|the|le)$/.test(w(i + 1)) || some(i + 1) > 0) && /^(chapitres?|chapters?)$/.test(w(i + 2)) && /^(de|d|of|from|in)$/.test(w(i + 3)) && /^(mon|un|my|a|the|le|ce)$/.test(w(i + 4)) && /^(livre|roman|bouquin|book|novel)$/.test(w(i + 5))) { t.splice(i + 1, 4); i++; continue; }
    if (/^(lu|read|lire|reading|relu)$/.test(w(i)) && (/^(un|une|a|an|one|the|le)$/.test(w(i + 1)) || some(i + 1) > 0) && /^(chapitres?|chapters?)$/.test(w(i + 2)) && /^(de|d|of|on|sur)$/.test(w(i + 3)) && match(DICTIONARY, t.map((p) => p.w), i + 4)?.sense.k === 'subject') { put(i, 4, 'studied'); continue; }
    // "Three clients asked for logos, I worked on them 2h": on the logos.
    if (/^(on|sur)$/.test(w(i)) && /^(them|it|eux)$/.test(w(i + 1)) && /^(worked|working|bosse|travaille|spent)$/.test(w(i - 1))) { let k = i - 2; while (k >= 0 && i - k < 14 && !/^(logos?|orders?|commandes?|designs?|stickers?|website|bracelets?|invoices?)$/.test(w(k))) k--; if (k >= 0 && i - k < 14) { t[i + 1] = { ...t[k]!, glued: false }; t.splice(i + 1, 0, say(i, 'client')); i += 2; continue; }
      let c = i - 1; while (c > 0 && /^(i|j|je|ai|worked|working|bosse|travaille|spent|then|and|et|puis)$/.test(w(c))) c--; const words = t.map((p) => p.w); if (w(c) === ',' && t.slice(Math.max(0, c - 4), c).some((_, n) => match(DICTIONARY, words, Math.max(0, c - 4) + n)?.sense.k === 'subject')) { t.splice(c, i + 2 - c); i = c - 1; continue; } }
    // "4h of work: 2 maths, 1 physics, 1 english": hours, because they make four.
    if (num(i) > 0 && HOURS.test(w(i + 1)) && /^(of|de)$/.test(w(i + 2)) && /^(work|study|studying|travail|taf|boulot|revisions?|revision)$/.test(w(i + 3)) && w(i + 4) === ':') {
      const words = t.map((p) => p.w), said: Token[] = []; let x = i + 5, sum = 0; for (;;) { const n = num(x), s = match(DICTIONARY, words, x + 1); if (!(n > 0) || !s || !(s.sense.k === 'subject' || (s.sense.k === 'act' && s.sense.a === 'study') || /^(english|anglais|french|francais|history|histoire|philo|spanish|espagnol|german|allemand|biology|biologie|bio)$/.test(w(x + 1)))) break; sum += n; said.push(...t.slice(x + 1, x + 1 + s.words.length).map((p) => ({ ...p, glued: false })), say(x, String(n)), say(x, 'h'), say(x, ',')); x += 1 + s.words.length; if (/^(,|and|et)$/.test(w(x))) x++; else break; }
      if (said.length && sum === num(i) && (x >= t.length || SIGN.test(w(x)))) { said.pop(); t.splice(i, x - i, ...said); i += said.length - 1; continue; }
    }
    // "Website de 13h à 13h30, mon projet coding homework 1h": a project for school, not my business again.
    if (/^(mon|my)$/.test(w(i)) && /^(projet|project)$/.test(w(i + 1))) { const k = /^(de|d|in|en)$/.test(w(i + 2)) ? i + 3 : i + 2; if (match(DICTIONARY, t.map((p) => p.w), k)?.sense.k === 'subject') { t.splice(i, 1); continue; } }
    // "My teacher was funny and lectures for 6h": the lectures are mine.
    if (/^(teachers?|profs?|professor|lecturer)$/.test(w(i)) && /^(was|is|were|etait|est)$/.test(w(i + 1))) {
      let k = i + 2; while (/^(so|very|really|too|super|tres|trop|vraiment|pretty|quite|hyper)$/.test(w(k))) k++;
      const and = /^(and|et)$/.test(w(k + 1)) ? k + 2 : k + 1;
      if (/^(funny|drole|nice|cool|sympa|boring|chiant|annoying|strict|kind|gentil|gentille|angry|enerve|enervee|weird|bizarre|great|amazing|genial|geniale)$/.test(w(k)) && t[and]?.kind === 'word' && !/^(he|she|they|il|elle|ils|elles|who|qui|because|car|but|mais|with|avec|gave|said|told|let|made|talked|spoke|a|nous|m|today|aujourd|about|when|quand|in|en|at|to|as|that|cause|bc|parce|during|pendant|dans)$/.test(w(and))) { if (and === k + 2) t[k + 1] = say(k + 1, ','); else t.splice(k + 1, 0, say(k, ',')); i = k + 1; continue; }
    }
    // "Mum made pasta and a run 1:30-2:30": she cooked, I ran.
    if (/^(made|cooked|fait|fais|prepare|cuisine)$/.test(w(i)) && /^(mum|mom|dad|mother|father|mere|pere|maman|papa|sister|soeur|grandma|mamie)$/.test(w(i - 1) === 'a' ? w(i - 2) : w(i - 1))) {
      let k = i + 1; while (/^(some|des|du|de|la|a|the|une|un|les)$/.test(w(k))) k++; const n = /^(a|an|the|une|un|le|la)$/.test(w(k + 2)) ? k + 3 : k + 2, s = match(DICTIONARY, t.map((p) => p.w), n)?.sense;
      // "Mum made pasta later was out with the guys": she cooked, and what comes next is mine, unless the words say her.
      // The first owner word decides: "with her friends" is hers, "with my brother and his friends" is mine.
      const hers = (from: number): boolean => { for (let e = from; e < from + 9 && t[e] && !SIGN.test(w(e)) && !(e > from && NEXT.test(w(e))); e++) { if (/^(i|j|je|we|on|my|mon|ma|mes|me|our|nos|notre)$/.test(w(e)) && !(w(e) === 'on' && /^(her|his|my)$/.test(w(e + 1)))) return false; if (/^(she|he|they|her|his|their|elle|il|elles|ils|sa|son|ses)$/.test(w(e))) return true; } return false; };
      // "Mum made pasta and was out with the guys", "maman a fait des pâtes et flashcards pendant 15 min": still a list of my day.
      let and = i + 1; while (and < i + 5 && t[and]?.kind === 'word' && !/^(et|and)$/.test(w(and))) and++;
      if (and > i + 1 && /^(et|and)$/.test(w(and))) { let m = and + 1; while (FILLER.test(w(m)) && m < and + 5) m++; if (!hers(m) && ((/^(was|j|hung|saw|sorti|traine|had|played|gamed)$/.test(w(m)) && did(m) && !(w(m) === 'had' && w(m + 1) === 'to')) || (/^(anki|flashcards|cartes)$/.test(w(m)) && t.slice(m, m + 7).some((y) => y.kind === 'number' || w(m + 1) === 'for')))) { t[and] = say(and, '.'); i = and; continue; } }
      let link = i + 1; while (link < i + 6 && t[link]?.kind === 'word' && !NEXT.test(w(link))) link++;
      if (link > i && NEXT.test(w(link)) && !(w(link) === 'after' && w(link + 1) !== 'that') && !(w(link) === 'you' && w(link + 1) !== 'know')) {
        let m = link; while (/^(then|later|afterwards|after|that|puis|ensuite|apres|ca|and|et|like|well|honestly|anyway|you|know|genre|bref|euh)$/.test(w(m)) && m < link + 7) m++;
        if ((/^(was|had|did|went|studied|worked|revised|grinded|sat|saw|hung|chilled|played|gamed|watched|took|napped|scrolled|doomscrolled|wasted|trained|ran|read|got|tried|spent|pushed|reviewed|ate|lay|enjoyed|etais|vu|traine|joue|sorti|perdu|mange)$/.test(w(m)) || match(DICTIONARY, t.map((p) => p.w), m)?.sense.k === 'subject') && !hers(m)) { const at = /^(and|et)$/.test(w(link - 1)) ? link - 1 : link; t.splice(at, 0, say(at - 1, ',')); i = at; continue; }
        if (/^(was|went|watched|played|had|did|read|ran|took|scrolled|trained|worked|studied|a|est|etait|regarde|joue)$/.test(w(m)) && hers(m)) { t.splice(m, 0, say(m, 'she')); i = m; continue; }
      }
      // "Mum made pasta had dinner around 8": what I did next.
      if (t[k]?.kind === 'word' && /^(had|was|did|went|studied|worked|revised|grinded|sat|saw|hung|chilled|played|took|napped|scrolled|ate|gamed|reviewed|bosse|taffe|revise|travaille|vu|traine|joue|perdu|sorti|mange|j)$/.test(w(k + 1)) && !/^(for|good|great|delicious|nice|bon|super|very|so|the)$/.test(w(k + 2))) { t.splice(k + 1, 0, say(k, ',')); i = k + 1; continue; }
      if (t[k]?.kind === 'word' && /^(the|l|le|un|ds)$/.test(w(k + 1)) && t.slice(k + 1, k + 6).some((x) => /^(exam|examen|test|ds|partiel|controle)$/.test(x.w))) { t.splice(k + 1, 0, say(k, ',')); i = k + 1; continue; }
      if (t[k]?.kind === 'word' && /^(and|et)$/.test(w(k + 1)) && s && (s.k === 'subject' || (s.k === 'act' && ['sport', 'study', 'business'].includes(s.a)))) { t[k + 1] = say(k + 1, ','); i = k + 1; continue; }
    }
    // "Went back and biceps": to the gym, not home.
    if (w(i) === 'went' && w(i + 1) === 'back' && /^(and|n|day)$/.test(w(i + 2)) && (w(i + 2) === 'day' || /^(biceps|bis|triceps)$/.test(w(i + 3)))) { t[i] = say(i, 'did'); continue; }
    // "Saw a few friends", "met 2 mates", "vu quelques potes": how many does not change what I did.
    if (/^(saw|seen|met|vu|vus|vue|retrouve|croise)$/.test(w(i))) {
      let k = i + 1; if (/^(a|an|une|un)$/.test(w(k)) && /^(few|couple|lot|bunch|dizaine)$/.test(w(k + 1))) k++;
      if (/^(sum|some|few|couple|lots|lot|loads|bunch|plenty|many|several|two|three|four|five|six|deux|trois|quatre|cinq|six|quelques|plein|plusieurs|beaucoup)$/.test(w(k)) || (num(k) >= 2 && num(k) <= 20)) {
        k++; if (/^(of|de|d)$/.test(w(k))) k++; while (/^(my|mes|good|old|close|bons|vieux)$/.test(w(k))) k++;
        const fr = /^(vu|vus|vue|retrouve|croise)$/.test(w(i));
        if (/^(friends?|mates?|buddies|pals|homies|potes?|amis?|amies|copains?|copines?)$/.test(w(k))) { t.splice(i + 1, k - i, ...(fr ? [say(k, 'des'), say(k, 'potes')] : [say(k, 'friends')])); continue; }
      }
    }
    // "Woke up ta 7": two letters swapped, before an hour.
    if (w(i) === 'ta' && /^(up|bed|asleep|gym|class|maths|math|physics|chem|cs|lunch|dinner|run|home|work)$/.test(w(i - 1)) && clock(i + 1)) { t[i] = say(i, 'at'); continue; }
    // "Asleep 22:45".
    if (w(i) === 'asleep' && (i === 0 || SIGN.test(w(i - 1)) || /^(then|puis|and)$/.test(w(i - 1))) && clock(i + 1) && (w(i + 2) === ':' || w(i + 2) === 'h' || num(i + 1) >= 8 || num(i + 1) <= 3)) { t.splice(i + 1, 0, say(i, 'at')); i++; continue; }
    // "Biblio, 1h30 de physique", "entre les deux : biblio": a place.
    if (/^(biblio|bibli|bu|library|bibliotheque)$/.test(w(i)) && (i === 0 || SIGN.test(w(i - 1))) && SIGN.test(w(i + 1)) && w(i + 1) !== '' && i + 2 < t.length) { t.splice(i, 2); i--; continue; }
    // "Emails for the shop": work, nobody writes emails to buy bread.
    if (/^(emails?|mails?|orders|posts?|ads?|website|logo|invoices?)$/.test(w(i)) && w(i + 1) === 'for' && w(i + 2) === 'the' && /^(shop|store)$/.test(w(i + 3))) { t[i + 2] = say(i + 2, 'my'); }
    // "Woke 9ish".
    if (w(i) === 'ish' && t[i - 1]?.kind === 'number') { t.splice(i, 1); i--; continue; }
    // "Maths exam this week", "j'ai un DS de maths cette semaine": still to come.
    if (((/^(this|later)$/.test(w(i)) && w(i + 1) === 'week') || (w(i) === 'cette' && w(i + 1) === 'semaine')) && t.slice(Math.max(0, i - 4), i).some((x) => /^(exams?|tests?|ds|partiels?|controles?|examens?|interros?|midterms?|finals?)$/.test(x.w)) && !t.slice(Math.max(0, i - 8), i).some((x) => /^(had|sat|passed|went|did|failed|eu|passe|rate|reussi|fini|over|done|revised|studied|worked|bosse|revise)$/.test(x.w))) { if (w(i) === 'cette') { t[i] = say(i, 'la'); t.splice(i + 2, 0, say(i + 1, 'prochaine')); } else t[i] = say(i, 'next'); i++; continue; }
    // "J'ai dû réparer mon vélo", "a broken bike": a repair, not a ride.
    if (/^(reparer|repare|fixing|repairing|fix|repair|broken|casse|cassee)$/.test(w(i))) { const k = /^(mon|my|le|the|ton|un|a|son)$/.test(w(i + 1)) ? i + 2 : i + 1; if (/^(velo|bike|bicycle|scooter|trottinette|skateboard|skate)$/.test(w(k))) { t.splice(i, k + 1 - i, say(i, 'fixed'), say(i, 'my'), say(k, 'bike')); i += 2; continue; } }
    // "Et après lecture", "après piano 30 min": then. After a meal it may be the hour: "après déjeuner, maths".
    if (w(i) === 'apres' && (i === 0 || !/^(juste|d|un|peu|heures?|jours?)$/.test(w(i - 1)))) {
      const words = t.map((p) => p.w), x = match(DICTIONARY, words, i + 1), n = x ? i + 1 + x.words.length : 0, meal = x?.sense.k === 'act' && x.sense.a === 'meal';
      if (x && (x.sense.k === 'subject' || (x.sense.k === 'act' && (!meal || w(i - 1) === 'et'))) && (n >= t.length || (meal ? /^[.;!?]$/.test(w(n)) || /^(puis|ensuite|apres)$/.test(w(n)) : SIGN.test(w(n)) || num(n) > 0 || /^(puis|ensuite|apres|pendant|de|jusqu|environ|vers|a)$/.test(w(n))))) { t[i] = say(i, 'puis'); continue; }
    }
    // "Tried to understand physics had class 9-3", "did my anki was on my phone at 8": a second verb, a second thing.
    if (i > 0 && t[i - 1]!.kind === 'word' && ((w(i) === 'had' && /^(class|classes|school|lectures?)$/.test(w(i + 1))) || (w(i) === 'was' && ((w(i + 1) === 'on' && w(i + 2) === 'my' && w(i + 3) === 'phone') || (w(i + 1) === 'at' && w(i + 2) === 'school'))) || (w(i) === 'traine' && w(i + 1) === 'sur' && /^(mon|le)$/.test(w(i + 2)) && /^(tel|telephone|portable)$/.test(w(i + 3))))) {
      const at = w(i) === 'traine' && w(i - 1) === 'ai' && w(i - 2) === 'j' ? i - 2 : w(i) === 'traine' && w(i - 1) === 'jai' ? i - 1 : i, words = t.map((p) => p.w), x = [1, 2, 3].map((n) => (at >= n ? match(DICTIONARY, words, at - n) : null)).find((m, n) => m && m.words.length === n + 1);
      if (x && ['subject', 'concept', 'act', 'business'].includes(x.sense.k) || (x?.sense.k === 'tag' && /^(cards|homework)$/.test(x.sense.t))) { t.splice(at, 0, say(at, '.')); i++; continue; }
    }
    // "For half an hour was at school 9-4", "row 5x5 40 kg hung out with friends", "school did some math": the same, after a length or a lesson.
    if (i > 0 && ((w(i) === 'had' && /^(class|classes|school|lectures?)$/.test(w(i + 1))) || (w(i) === 'was' && ((w(i + 1) === 'on' && w(i + 2) === 'my' && w(i + 3) === 'phone') || (w(i + 1) === 'at' && w(i + 2) === 'school') || (w(i + 1) === 'out' && w(i + 2) === 'with'))) || (w(i) === 'hung' && w(i + 1) === 'out')) && /^(min|mins|minutes?|hours?|hrs?|h|kg|kgs|kilos|km|am|pm|noon|cards?)$/.test(w(i - 1)) && (/^(kg|kgs|kilos|km|cards?)$/.test(w(i - 1)) || t.slice(Math.max(0, i - 7), i).some((x) => /^(for|-|to|until|till|and)$/.test(x.w)))) { t.splice(i, 0, say(i, '.')); i++; continue; }
    if (i > 0 && /^(school|lectures|class|classes|cours|lycee|fac|uni)$/.test(w(i - 1) === ',' ? w(i - 2) : w(i - 1)) && ((/^(did|grinded|studied|revised)$/.test(w(i)) && match(DICTIONARY, t.map((p) => p.w), i + (/^(some|sum|my|a)$/.test(w(i + 1)) ? 2 : 1))?.sense.k === 'subject') || (w(i) === 'tried' && w(i + 1) === 'to') || (w(i) === 'worked' && w(i + 1) === 'on') || (w(i) === 'sat' && w(i + 1) === 'down'))) { t.splice(i, 0, say(i, '.')); i++; continue; }
    // "Un peu de lecture cours 8h-16h": hours of a whole school day are not the reading's.
    if (w(i) === 'cours' && i > 0 && clock(i + 1) && w(clock(i + 1)) === '-' && clock(clock(i + 1) + 1) && match(DICTIONARY, t.map((p) => p.w), i - 1)?.sense.k === 'act') { t.splice(i, 0, say(i, '.')); i++; continue; }
    // "I should call grandma shopping at 6:15 for half an hour": the call is still to do, the shopping is done.
    if (/^(grandma|gradma|granny|grandpa|mamie|papi|mum|mom|dad|maman|papa)$/.test(w(i)) && t.slice(Math.max(0, i - 3), i).some((x) => /^(call|ring|text|rappelle|rappeler|appelle|appeler)$/.test(x.w)) && !t.slice(Math.max(0, i - 10), i + 8).some((x) => /^(tomorrow|tmrw|tmr|demain|tonight|later)$/.test(x.w))) {
      const k = /^(and|et)$/.test(w(i + 1)) ? i + 2 : i + 1, x = t[k]?.kind === 'word' ? match(DICTIONARY, t.map((p) => p.w), k) : null, n = x ? k + x.words.length : 0;
      const told = /^(pushed|worked|did|was|had|went|studied|revised|reviewed|grinded|sat|played|watched|scrolled|wasted|hung|saw|got|cooked|cleaned|finished)$/.test(w(k)) || (w(k) === 'seance' && w(k + 1) === 'de') || (x && ['act', 'subject', 'business'].includes(x.sense.k) || (x?.sense.k === 'tag' && /^(class|cards|exam)$/.test(x.sense.t))) && t.slice(n, n + 4).some((y) => y.kind === 'number' || /^(half|an|une|noon|midi)$/.test(y.w));
      if (told) { t.splice(i + 1, k - i - 1, say(i, '.')); i++; continue; }
    }
    // What I did next is not still to do, not somebody else's, and not for tomorrow: "I should call grandma was out with the guys", "asked friends if they knew someone just rested at 5", "tomorrow I will do CS honestly was on my phone", "83 cards anki for coding".
    const over = i > 0 && t[i]?.kind === 'word' ? ends(i) : null;
    if (over) {
      let k = i; while (FILLER.test(w(k)) && k < i + 5) k++;
      const soon = t.slice(k, k + 6).some((y) => y.kind === 'number' || /^(half|noon|midi|une|minuit|midnight|trois)$/.test(y.w)), x = match(DICTIONARY, t.map((p) => p.w), k) ?? match(DICTIONARY, t.map((p) => p.w), k + 1), noun = !!x && (['act', 'subject', 'fork', 'muscle'].includes(x.sense.k) || (x.sense.k === 'tag' && /^(class|cards|exam)$/.test(x.sense.t)));
      if (t[k]?.kind === 'word' && !(/^(et|and)$/.test(w(i)) && w(i + 1) === 'que') && (did(k) || (over !== 'future' && noun && soon && !(/^(and|et)$/.test(w(k - 1)) && over === 'call')))) { t.splice(i, 0, say(i - 1, '.')); i++; continue; }
    }
    // "Cleaning anyway was on my phone 15 min", "chimie j'ai traîné sur mon téléphone": the phone is another thing.
    if (i > 0 && t[i - 1]!.kind === 'word' && !FILLER.test(w(i - 1))) {
      let k = i; while (FILLER.test(w(k)) && k < i + 4) k++;
      const lost = (w(k) === 'was' && w(k + 1) === 'on' && w(k + 2) === 'my' && w(k + 3) === 'phone') || (w(k) === 'got' && w(k + 1) === 'lost' && w(k + 2) === 'in') || (w(k) === 'wasted' && w(k + 1) === 'time' && w(k + 2) === 'on') || (w(k) === 'perdu' && w(k + 1) === 'du' && w(k + 2) === 'temps' && w(k + 3) === 'sur') || (w(k) === 'j' && w(k + 1) === 'ai' && w(k + 2) === 'traine' && w(k + 3) === 'sur')
        || (w(k) === 'sur' && w(k + 1) === 'mon' && /^tel/.test(w(k + 2)) && /^(cleaning|menage|cooking|cuisine|lessive|laundry|courses|shopping|orders|commandes|ville|projet|kg)$/.test(w(i - 1)) && t.slice(k + 3, k + 8).some((y) => y.kind === 'number'));
      if (lost && !/^(i|he|she|they|we|it|who|that|which|what|while|when|and|or|had|have|just|almost|nearly|not|never|ai|as|a|j|ont|presque|qui|que|quand|car|parce|si|et|mum|mom|dad|brother|sister|friend|teacher|prof|mate|roommate|everyone)$/.test(w(i - 1))) { t.splice(i, 0, say(i - 1, '.')); i++; continue; }
    }
    // "Je me suis endormi pendant 30 min": a nap. "Endormi à 23h" is my night.
    if (/^(endormi|endormie)$/.test(w(i)) || (w(i) === 'fell' && w(i + 1) === 'asleep')) {
      let k = w(i) === 'fell' ? i + 2 : i + 1, long = false; while (/^(pendant|environ|a|peu|pres|for|like|about|genre|encore|just)$/.test(w(k)) && k < i + 7) { if (/^(pendant|for)$/.test(w(k))) long = true; k++; }
      const min = num(k) >= 5 && num(k) <= 180 && /^(min|mins|minutes?|mn)$/.test(w(k + 1)), hour = long && num(k) >= 1 && num(k) <= 3 && /^(h|heures?|hours?)$/.test(w(k + 1)), said = (/^(une?|an?|half|trois)$/.test(w(k)) && /^(demi|quarts?|heure|hour|half|an)$/.test(w(k + 1))) || (w(k - 1) === 'a' && /^(half|quarter)$/.test(w(k)));
      if (min || hour || said) { const from = w(i) !== 'fell' && w(i - 1) === 'suis' ? (w(i - 3) === 'je' ? i - 3 : i - 2) : i, n = (w(i) === 'fell' ? i + 2 : i + 1) - from; t.splice(from, n, ...(from > 0 && !SIGN.test(w(from - 1)) ? [say(from - 1, '.')] : []), say(i, w(i) === 'fell' ? 'nap' : 'sieste')); i = from + 1; continue; }
    }
    // "Après cours pendant 4h", "après dîner pendant 30 min": then class, then dinner. "Après cours" alone can be both.
    if (w(i) === 'apres' && (i === 0 || !/^(d|l|juste|jusqu)$/.test(w(i - 1))) && /^(cours|ecole|school|lectures|class|lecture|diner|dejeuner|sieste)$/.test(w(i + 1)) && (/^(pendant|for)$/.test(w(i + 2)) || (w(i + 2) === 'jusqu' && w(i + 3) === 'a'))) { t[i] = say(i, '.'); continue; }
    // "Physics had class for 8h", "grinded chemistry lectures at 8am for 8 hours": the hours are the school's.
    if (i > 1 && ((/^(had|was)$/.test(w(i)) && /^(class|school|lectures|at)$/.test(w(i + 1)) && (w(i + 1) !== 'at' || w(i + 2) === 'school')) || w(i) === 'lectures' || w(i) === 'school') && /^(studied|grinded|revised|worked|understand|test|exam|homework|stuff)$/.test(match(DICTIONARY, t.map((p) => p.w), i - 1)?.sense.k === 'subject' ? w(i - 2) : w(i - 1)) && t.slice(i + 1, i + 8).some((y, q) => y.kind === 'number' && /^(h|hours?|heures?|am|to|-)$/.test(t[i + 2 + q]?.w ?? ''))) { t.splice(i, 0, say(i - 1, '.')); i++; continue; }
    // "Guitar school at 9 for 8 hours", "dancing was at school from 9 to 5": nobody plays the guitar for eight hours at school.
    if (i > 0 && (w(i) === 'school' || w(i) === 'lectures' || (w(i) === 'was' && w(i + 1) === 'at' && w(i + 2) === 'school') || (w(i) === 'had' && /^(class|school|lectures)$/.test(w(i + 1)))) && !/^(music|dance|dancing|driving|art|cooking|language)$/.test(w(i) === 'school' ? w(i - 1) : '')) {
      const x = match(DICTIONARY, t.map((p) => p.w), i - 1)?.sense; let long = w(i) !== 'school' && w(i) !== 'lectures'; for (let k = i + 1; k < i + 8 && t[k] && !SIGN.test(w(k)); k++) if (num(k) >= 4 && num(k) <= 10 && /^(h|hours?)$/.test(w(k + 1)) && /^(for|about|around|like)$/.test(w(k - 1))) long = true;
      if (long && x?.k === 'act' && ['hobby', 'sport', 'chores', 'video-games', 'meal'].includes(x.a)) { t.splice(i, 0, say(i - 1, '.')); i++; continue; }
    }
    // "J'avais cours, et un peu de maths de 13h30 à 14h", "had class and some maths": I studied after class.
    if (/^(et|and)$/.test(w(i)) && ((w(i + 1) === 'un' && w(i + 2) === 'peu' && w(i + 3) === 'de') || (w(i + 1) === 'a' && w(i + 2) === 'bit' && w(i + 3) === 'of') || /^(some|sum)$/.test(w(i + 1))) && /^(cours|cour|class|classes|school|lectures|lycee|fac)$/.test(SIGN.test(w(i - 1)) ? w(i - 2) : w(i - 1)) && match(DICTIONARY, t.map((p) => p.w), /^(some|sum)$/.test(w(i + 1)) ? i + 2 : i + 4)?.sense.k === 'subject') { t[i] = say(i, '.'); continue; }
    // "Dancing about 8:30 was at school from 9 to 5".
    if (i > 2 && t[i - 1]!.kind === 'number' && w(i - 2) === ':' && ((w(i) === 'was' && w(i + 1) === 'at' && w(i + 2) === 'school') || (w(i) === 'had' && /^(class|school|lectures)$/.test(w(i + 1))))) { t.splice(i, 0, say(i - 1, '.')); i++; continue; }
    // "Cours sept heures", "lycée à peu près 7h, "school 7h": how long, not when. "Cours à 8h" and "cours 8h" are when.
    if (/^(cours|cour|lycee|ecole|fac|school|class|lectures)$/.test(w(i))) {
      let k = i + 1, about = false; if (w(k) === 'a' && w(k + 1) === 'peu' && w(k + 2) === 'pres') { k += 3; about = true; } else if (/^(environ|about|around)$/.test(w(k))) { k++; about = w(k - 1) === 'environ'; }
      const n = num(k), unit = w(k + 1), end = t[k + 2]?.glued && num(k + 2) < 60 ? k + 3 : k + 2;
      if (k > i && n >= 4 && n <= 10 && /^(h|heures|hours)$/.test(unit) && !/^(-|a|to|until|till|jusqu|du|pile|pendant|for)$/.test(w(end)) && ((n <= 7 && end === k + 2) || unit !== 'h' || about)) { t.splice(i + 1, k - i - 1, say(i, /^(school|class|lectures)$/.test(w(i)) ? 'for' : 'pendant')); i++; continue; }
    }
    // "De 12h05 à 12h30 cartes de maths": half past twelve, then my cards. Not thirty cards.
    if (/^(cards|cartes|flashcards)$/.test(w(i)) && t[i - 1]?.kind === 'number' && num(i - 1) < 60 && num(i - 3) <= 24 && ((t[i - 1]!.glued && /^(h|:)$/.test(w(i - 2))) || (/^(h|heures?)$/.test(w(i - 2)) && num(i - 1) % 5 === 0 && /^(-|a|to)$/.test(w(i - 4)) && /^(de|d)$/.test(w(i + 1))))) { t.splice(i, 0, say(i - 1, '.')); i++; continue; }
    // "Maths anki for CS", "physique anki maths 9h": the cards are another thing.
    if (i > 0 && w(i) === 'anki' && (match(DICTIONARY, t.map((p) => p.w), i - 1)?.sense.k === 'subject' || w(i - 1) === 'stuff')) { const x = match(DICTIONARY, t.map((p) => p.w), i + (/^(for|de|d)$/.test(w(i + 1)) ? 2 : 1)); if (x?.sense.k === 'subject') { t.splice(i, 0, say(i - 1, '.')); i++; continue; } }
    // "Cours de 8h à 15h un peu de physique de 17h à 18h", "anki un peu de maths": a little of something is a new thing.
    if (i > 0 && w(i) === 'un' && w(i + 1) === 'peu' && w(i + 2) === 'de' && (t[i - 1]!.kind === 'number' || /^(h|anki|flashcards|cartes|cours|lycee)$/.test(w(i - 1))) && match(DICTIONARY, t.map((p) => p.w), i + 3)?.sense.k === 'subject') { t.splice(i, 0, say(i - 1, '.')); i++; continue; }
    // "Photo et j'étais avec des amis de 17h à 18h": with its own hours, it is another moment.
    if (/^(et|and)$/.test(w(i)) && ((w(i + 1) === 'j' && w(i + 2) === 'etais' && w(i + 3) === 'avec') || (w(i + 1) === 'was' && w(i + 2) === 'out' && w(i + 3) === 'with')) && t.slice(i + 5, i + 11).some((y) => y.kind === 'number')) { t[i] = say(i, '.'); continue; }
    // "A run session school from 8 to 3": the hours are the school's.
    if (/^(school|lectures)$/.test(w(i)) && i > 0 && /^(session|running|run|gym|workout|lifting)$/.test(w(i - 1)) && t.slice(i + 1, i + 4).some((y) => y.kind === 'number')) { t.splice(i, 0, say(i - 1, '.')); i++; continue; }
    // "10 heures-midi".
    if (/^(heures?|hours?)$/.test(w(i)) && num(i - 1) >= 0 && w(i + 1) === '-') { t[i] = { ...say(i, 'h'), glued: true }; continue; }
    // "Faut que je rappelle mamie et que je fasse les courses": both are still to do.
    if (/^(et|and)$/.test(w(i)) && w(i + 1) === 'que' && /^(je|j)$/.test(w(i + 2)) && t.slice(Math.max(0, i - 10), i).some((x) => /^(faut|faudrait|faudra)$/.test(x.w))) { t.splice(i, 1, say(i, '.'), say(i, 'faut')); i += 3; continue; }
    // "Jusqu'à midi un peu de photo": the noon was the lesson's.
    if (w(i) === 'un' && w(i + 1) === 'peu' && w(i + 2) === 'de' && i > 2 && /^(midi|minuit|h|\d+)$/.test(w(i - 1)) && /^(jusqu|a)$/.test(w(i - 1 - (/^(midi|minuit)$/.test(w(i - 1)) ? 1 : 2))) && t.slice(Math.max(0, i - 6), i).some((x) => x.w === 'jusqu')) { t.splice(i, 0, say(i, ',')); i++; continue; }
    // "On m'a proposé une bière j'ai dit non jeux vidéo à 20h": the no was for the beer.
    if (/^(non|no)$/.test(w(i)) && /^(dit|said)$/.test(w(i - 1)) && t[i + 1]?.kind === 'word' && t.slice(Math.max(0, i - 12), i).some((x) => /^(biere|bieres|beer|beers|verre|drink|drinks|vin|wine|shots?|alcool|alcohol|joint|clope|cigarette)$/.test(x.w))) {
      const k = /^(euh|um|uh|bref|well|honestly|franchement|genre|like)$/.test(w(i + 1)) ? i + 2 : i + 1, x = match(DICTIONARY, t.map((p) => p.w), k);
      if (x && ['subject', 'act', 'business'].includes(x.sense.k)) { t.splice(i + 1, k - i - 1, say(i, '.')); i++; continue; }
    }
    // "Exam tomorrow in physics so I went over my cards": the exam of physics is tomorrow.
    if (/^(tomorrow|tmrw|tmr|demain)$/.test(w(i)) && /^(exam|test|quiz|midterm|final|ds|examen|controle|partiel|interro|colle|oral)$/.test(w(i - 1)) && /^(in|on|en|de|d)$/.test(w(i + 1))) { const x = match(DICTIONARY, t.map((p) => p.w), i + 2), n = x?.words.length ?? 0; if (x?.sense.k === 'subject') { const day = t[i]!, name = t.slice(i + 2, i + 2 + n); t.splice(i - 1, n + 3, ...(day.w === 'demain' ? [t[i - 1]!, t[i + 1]!, ...name] : [...name, t[i - 1]!]), day); i += n; continue; } }
    // "Got a 92% on my chem quiz": a mark, not two hours of exam.
    if (w(i) === '%' && num(i - 1) >= 0 && num(i - 1) <= 100 && /^(on|in|at|for|a|au|en)$/.test(w(i + 1)) && t.slice(i + 2, i + 7).some((x) => /^(exam|test|quiz|midterm|final|controle|interro|ds|examen|essay|paper)$/.test(x.w)) && t.slice(Math.max(0, i - 4), i - 1).some((x) => /^(got|scored|had|eu|made|have)$/.test(x.w))) { t.splice(i - 1, 2, say(i - 1, String(Math.round(num(i - 1) * 2) / 10)), say(i, '/'), say(i, '20')); i++; continue; }
    // "Prépa de l'oral d'anglais": getting ready. "Révision du code", after a driving lesson: the rules of the road.
    if (w(i) === 'prepa' && (/^(du|pour)$/.test(w(i + 1)) || (w(i + 1) === 'de' && /^(l|la|mon|ma)$/.test(w(i + 2))) || w(i + 1) === 'd')) { t[i] = say(i, 'prepare'); continue; }
    if (w(i) === 'code' && ((w(i - 1) === 'du' && /^(revision|revisions)$/.test(w(i - 2))) || (w(i - 1) === 'le' && /^(revise|bosse|revu)$/.test(w(i - 2)))) && !/^(python|java|html|informatique|de)$/.test(w(i + 1)) && t.some((x) => /^(conduite|permis|ecole|moniteur)$/.test(x.w))) { t.splice(i - 2, 3, say(i, 'lecon'), say(i, 'de'), say(i, 'conduite')); continue; }
    // "On m'a volé mon vélo", "my bike got stolen": no ride.
    if (/^(vole|volee|stole|perdu|lost)$/.test(w(i)) && /^(mon|ma|my)$/.test(w(i + 1)) && /^(velo|bike|scooter|trottinette)$/.test(w(i + 2))) { t.splice(i + 1, 2); continue; }
    if (/^(velo|bike|scooter|trottinette)$/.test(w(i)) && ((/^(got|was|is|been)$/.test(w(i + 1)) && w(i + 2) === 'stolen') || (/^(s|a|est)$/.test(w(i + 1)) && /^(vole|fait)$/.test(w(i + 2)) && t.slice(i, i + 6).some((x) => x.w === 'voler' || x.w === 'vole')))) { t.splice(i, 1); i--; continue; }
    // "2h de colle de physique, note 12": two hours, and a mark.
    if (/^(colles?|kholles?)$/.test(w(i)) && w(i - 1) === 'de' && HOURS.test(w(i - 2)) && num(i - 3) > 0) { const len = t.slice(i - 3, i - 1); let k = i + 1; if (/^(de|d|en)$/.test(w(k))) { const x = match(DICTIONARY, t.map((p) => p.w), k + 1); if (x?.sense.k === 'subject') k += 1 + x.words.length; } t.splice(k, 0, ...len, say(i, ',')); t.splice(i - 3, 3); i = k; continue; }
    // "Boulot chez McDo de 18h à 23h", "stage d'observation 9h-17h": work, not a meal and not papers.
    if (/^(boulot|taf|taff|job|service|shift)$/.test(w(i)) && /^(at|au|a)$/.test(w(i + 1)) && (/^(cafe|bar|resto|restaurant|magasin|supermarche|cinema|shop|store|supermarket|bakery|pool)$/.test(w(i + 2)) || (/^(the|la|a|l)$/.test(w(i + 2)) && /^(cafe|bar|restaurant|boulangerie|bakery|shop|store|supermarket|piscine|pool|cinema)$/.test(w(i + 3))))) { t.splice(i, /^(the|la|a|l)$/.test(w(i + 2)) ? 4 : 3, say(i, 'my'), say(i, 'shift')); i++; continue; }
    if (/^(boulot|taf|taff|job|bosse|service|shift|work|worked|travaille)$/.test(w(i)) && /^(chez|at|au)$/.test(w(i + 1)) && /^(mcdo|mcdonalds?|kfc|quick|subway|starbucks|domino|dominos|burger)$/.test(w(i + 2))) { t.splice(i, w(i + 3) === 'king' ? 4 : 3, say(i, 'my'), say(i, 'shift')); i++; continue; }
    if (w(i) === 'stage' && !/^(de|on|the|back)$/.test(w(i - 1)) && (clock(i + 1) || (w(i + 1) === 'de' && clock(i + 2)))) { t.splice(i, 1, say(i, 'my'), say(i, 'shift')); i++; continue; }
    if (w(i) === 'stage' && /^(observation|3eme|seconde|3e|entreprise|ete)$/.test(w(i + 2)) && clock(i + 3)) { t.splice(i, 3, say(i, 'my'), say(i, 'shift')); i++; continue; }
    if (w(i) === 'stage' && (w(i + 1) === 'd' || w(i + 1) === 'de') && /^(observation|3eme|seconde|3e|entreprise|ete)$/.test(w(i + 2))) { t.splice(i + 1, 2); continue; }
    // "Maths exam on friday so I did 3h": three hours of maths, not of exam.
    if (/^(did|fait|bosse|worked|studied|revise|revised)$/.test(w(i)) && some(i + 1) > 0 && (HOURS.test(w(i + 2)) || /^(min|mins|minutes?)$/.test(w(i + 2)))) {
      const e = i + (HOURS.test(w(i + 2)) && t[i + 3]?.glued && num(i + 3) < 60 ? 4 : 3); let x = i - 1; while (x > i - 14 && x >= 0 && !/^[.;!?]$/.test(w(x)) && !/^(exam|exams|test|quiz|midterm|final|ds|examen|controle|partiel|interro|colle|oral)$/.test(w(x))) x--;
      if ((e >= t.length || SIGN.test(w(e)) || /^(and|then|et|puis|today|tonight|ce|aujourd)$/.test(w(e))) && x >= 0 && x > i - 14 && !/^[.;!?]$/.test(w(x)) && t.slice(x, i).some((y) => /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|tomorrow|demain|tmrw|tmr)$/.test(y.w))) {
        let about: Token[] = []; for (const n of [x - 1, x + 2, x + 1]) { const y = match(DICTIONARY, t.map((p) => p.w), n); if (!about.length && y?.sense.k === 'subject') about = t.slice(n, n + y.words.length); }
        const en = /^(did|worked|studied|revised)$/.test(w(i)); t.splice(e, 0, say(e - 1, en ? 'of' : 'de'), ...(about.length ? about.map((y) => ({ ...y, glued: false })) : [say(e - 1, en ? 'studying' : 'revisions')])); i = e + 1; continue;
      }
    }
    // "Gym 1h et demain j'ai maths à 8h": the gym is done, the maths are for tomorrow.
    if (/^(et|and|mais|but)$/.test(w(i)) && i > 0 && /^(demain|tomorrow|tmrw|tmr)$/.test(w(i + 1)) && !/^(today|tonight|now|hui|soir|hier|yesterday|weekend|tomorrow|demain)$/.test(w(i - 1)) && !SIGN.test(w(i - 1)) && i + 2 < t.length && !SIGN.test(w(i + 2))) { t[i] = say(i, '.'); continue; }
    // "Salle fermée donc 20 min de gainage", "contrôle vendredi donc demain je bosse".
    if (/^(donc|so)$/.test(w(i)) && i > 0 && !SIGN.test(w(i - 1)) && ((num(i + 1) > 0 && /^(h|heures?|hours?|min|mins|minutes?|pompes|pushups|x)$/.test(w(i + 2)) && !/^(not|pas|was|is|est|etait|felt|feel|and|et)$/.test(w(i - 1))) || /^(demain|tomorrow|tmrw)$/.test(w(i + 1)))) { t[i] = say(i, /^(demain|tomorrow|tmrw)$/.test(w(i + 1)) ? '.' : ','); continue; }
    // "Maths exercises 4 to 9, 1h20": the numbers of the exercises, because the length comes after.
    if (/^(exercises?|exos?|exercices?|questions?|problems?|problemes?|pages?|chapters?|chapitres?)$/.test(w(i)) && num(i + 1) > 0 && /^(to|a|-)$/.test(w(i + 2)) && num(i + 3) > num(i + 1) && !/^(h|:|am|pm|heures?|min|mins)$/.test(w(i + 4)) && t.slice(i + 4, i + 9).some((_, k) => num(i + 4 + k) > 0 && (HOURS.test(w(i + 5 + k)) || /^(min|mins|minutes?)$/.test(w(i + 5 + k))))) { t.splice(i + 1, 3); continue; }
    // "Révisé l'histoire... non la chimie de 20h à 21h30": the chemistry, not both.
    if ((/^(non|nan|nn)$/.test(w(i)) || (w(i) === 'no' && t.slice(i + 1, i + 6).some((x) => /^(from|at|between|for)$/.test(x.w)))) && i > 0) {
      let b = i - 1; while (b > 0 && SIGN.test(w(b))) b--; const x = [b, b - 1].map((k) => [k, match(DICTIONARY, t.map((p) => p.w), k)] as const).find(([k, m]) => m?.sense.k === 'subject' && k + m.words.length - 1 === b), k = i + 1 + (/^(la|l|les|le|du|de)$/.test(w(i + 1)) ? 1 : 0), y = match(DICTIONARY, t.map((p) => p.w), k);
      if (x && y?.sense.k === 'subject' && !/^(yesterday|days?|weeks?|jours?|semaines?)$/.test(w(k + y.words.length + 2))) { const said = t.slice(k, k + y.words.length); t.splice(x[0], k + y.words.length - x[0], ...said); i = x[0] + said.length - 1; continue; }
    }
    // "Pris un verre avec des potes à 19h, 2 bières", "had a drink with friends at 7, 2 beers": two, not three.
    if (((w(i) === 'un' && w(i + 1) === 'verre' && !/^(de|d|puis|et|chez)$/.test(w(i + 2))) || (w(i) === 'a' && w(i + 1) === 'drink' && !/^(of|then|and)$/.test(w(i + 2))))) {
      let k = i + 2; while (k < i + 14 && k < t.length && !/^([.;!?]|then|puis|et|and|ensuite|apres|after|plus)$/.test(w(k)) && !(SIGN.test(w(k)) && some(k + 1) >= 1 && /^(beers?|bieres?|pintes?|pints?|shots?|verres?|cocktails?|glass|glasses|demis?)$/.test(w(k + 2)))) k++;
      if (SIGN.test(w(k)) && !/^[.;!?]$/.test(w(k)) && k < i + 14) { t.splice(i, 2, say(i, w(i) === 'a' ? 'drinks' : 'apero')); continue; }
    }
    // "J'avais prévu la physique mais j'ai joué. Ensuite 45 min de chimie quand même": the chemistry was done, the physics was not.
    if (w(i) === 'quand' && w(i + 1) === 'meme') { let b = i; while (b > 0 && !SIGN.test(w(b - 1)) && !/^(mais|but|puis|then|ensuite)$/.test(w(b - 1))) b--; if (t.slice(b, i).some((_, n) => some(b + n) > 0 && (HOURS.test(w(b + n + 1)) || /^(min|mins|minutes?)$/.test(w(b + n + 1))))) { t.splice(i, 2); i--; continue; } }
    // "Dinner, phone until 10": the phone is another thing, and the hour is its own.
    if (/^(phone|tel|telephone)$/.test(w(i)) && i > 0 && (/^(,|then|puis|and|et|ensuite)$/.test(w(i - 1))) && /^(until|till|til|from|jusqu|de|between|entre)$/.test(w(i + 1)) && (num(i + 2) > 0 || (w(i + 1) === 'jusqu' && w(i + 2) === 'a') || /^(noon|midnight|midi|minuit)$/.test(w(i + 2)))) { t[i] = say(i, 'scrolling'); continue; }
    // "L'aprem bibliothèque 14h-17h : 1h30 de maths": like "library 2 to 5: 1h30 maths".
    if (/^(bibliotheque|biblio|bibli|cdi)$/.test(w(i)) && !/^(a|la|au|the|de|du)$/.test(w(i - 1)) && (clock(i + 1) > 0 || (w(i + 1) === 'de' && clock(i + 2) > 0))) { let b = i; while (b > 0 && /^(l|aprem|cet|cette|apres|midi|soir|ce|matin)$/.test(w(b - 1))) b--; const when = t.splice(b, i - b); t[b] = say(b, 'library'); if (w(b + 1) === 'de') t.splice(b + 1, 1); if (b > 0 && w(b - 1) === ',') t[b - 1] = say(b - 1, '.'); i = b; void when; continue; }
    // "Bahut 8h-17h avec un trou de 10 à 11 où j'ai fait mes anki".
    if (/^(un|une|a)$/.test(w(i)) && /^(trou|pause|gap|break)$/.test(w(i + 1)) && /^(de|from)$/.test(w(i + 2)) && num(i + 3) > 0) { let k = i + 4; while (k < i + 12 && !/^(ou|where|pendant|when)$/.test(w(k)) && !SIGN.test(w(k)) || (w(k) === '-' || w(k) === ':')) k++; if (/^(ou|where|pendant|when)$/.test(w(k))) { t.splice(k, 1, say(k, ',')); const from = /^(avec|with)$/.test(w(i - 1)) ? i - 1 : i, hours = t.slice(i + 2, k); let e = k + 1; while (e < t.length && !SIGN.test(w(e)) && !/^(puis|then|et|and)$/.test(w(e))) e++; const did = t.slice(k + 1, e); /* ten and eleven of the school day */ for (let n = hours.length - 1; n > 0; n--) if (hours[n]!.kind === 'number' && !/^(h|:|min)$/.test(hours[n + 1]?.w ?? '') && !/^(h|:)$/.test(hours[n - 1]!.w)) if (!/^(am|pm)$/.test(hours[n + 1]?.w ?? '')) hours.splice(n + 1, 0, say(i, /^(un|une)$/.test(w(i)) ? 'h' : Number(hours[n]!.w) >= 7 && Number(hours[n]!.w) < 12 ? 'am' : 'pm')); t.splice(from, e - from, say(from, '.'), ...did, ...hours); i = from + did.length + hours.length; continue; } }
    // "Maths oral at 5 went badly, 6/20".
    if (w(i) === 'oral' && i > 0 && match(DICTIONARY, t.map((p) => p.w), i - 1)?.sense.k === 'subject' && /^(at|this|today|went|was|,)$/.test(w(i + 1))) { t[i] = say(i, 'exam'); continue; }
    // "Etsy shop: 3 orders, 20 min packing", "20 min d'emballage": the parcels, not my room.
    if (/^(packing|emballage|emballages)$/.test(w(i)) && t.slice(Math.max(0, i - 14), i).some((x) => /^(orders?|commandes?|etsy|vinted|shop|boutique|colis|parcels?|clients?|customers?|sales|ventes)$/.test(x.w)) && !/^(order|orders|parcels?|my|mes)$/.test(w(i + 1))) { const d = /^(d|de)$/.test(w(i - 1)) ? 1 : 0; t.splice(i - d, 1 + d, say(i, 'packed'), say(i, 'orders')); i++; continue; }
    // "Bloqué sur un exo de physique pendant 1h": I worked on it. "Bloqué TikTok" is something else.
    if (/^(bloque|bloquee|coince|coincee)$/.test(w(i)) && w(i + 1) === 'sur' && t.slice(i + 2, i + 5).some((x) => /^(exos?|exercices?|problemes?|questions?|dm|devoirs?|chapitre|cours|demonstration|preuve|calcul)$/.test(x.w))) { t[i] = say(i, 'travaille'); continue; }
    // "J'ai 2h de maths à faire", "1h of maths left", "2h of maths to do": still to do.
    if (((w(i) === 'a' && w(i + 1) === 'faire') || (w(i) === 'to' && w(i + 1) === 'do') || w(i) === 'left') && i > 2) {
      const e = w(i) === 'left' ? i + 1 : i + 2; let b = i; while (b > 0 && !SIGN.test(w(b - 1)) && !/^(then|puis|ensuite|et|and|but|mais)$/.test(w(b - 1))) b--; const l = t.slice(b, i);
      if ((e >= t.length || SIGN.test(w(e)) || /^(pour|for|avant|before|demain|tomorrow|et|and|but|mais|ce|tonight|encore)$/.test(w(e))) && l.some((_, n) => some(b + n) > 0 && (HOURS.test(w(b + n + 1)) || /^(min|mins|minutes?)$/.test(w(b + n + 1)))) && l.some((_, n) => match(DICTIONARY, t.map((p) => p.w), b + n)?.sense.k === 'subject') && !l.some((x) => /^(reste|did|done|fait|fini|finished|avais|had|mis|took|passe|spent|worked|bosse|revise|revised|studied|:)$/.test(x.w))) { const left = t.slice(b, i).filter((x, n) => !(n < 3 && /^(j|ai|i|have|got|still|encore)$/.test(x.w))); t.splice(b, e - b, say(b, 'il'), say(b, 'me'), say(b, 'reste'), ...left); i = b + 2 + left.length; continue; }
    }
    // "Maths 18h-19h30 pour le contrôle de demain", "physics 6 to 7:30 for the test tomorrow": the hour is my work of today, and the exam is tomorrow.
    if (/^(pour|for)$/.test(w(i)) && i > 1) {
      const EX = /^(exam|exams|test|quiz|midterm|final|ds|examen|controle|partiel|interro|colle|oral|bac)$/, TOM = /^(demain|tomorrow|tmrw|tmr)$/, sub = (k: number) => { const x = match(DICTIONARY, t.map((p) => p.w), k); return x?.sense.k === 'subject' ? x.words.length : 0; };
      const DAY = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)$/; let k = i + 1, exam = '', about: Token[] = [], late = false, day = ['tomorrow']; if ((TOM.test(w(k)) || DAY.test(w(k))) && w(k + 1) === 's') { if (DAY.test(w(k))) day = [w(k)]; k += 2; late = true; } else if (/^(le|la|l|the|my|mon|ma|un|une|a|an)$/.test(w(k))) k++;
      const n1 = sub(k); if (n1) { about = t.slice(k, k + n1); k += n1; } if (EX.test(w(k))) exam = w(k++); if (exam && /^(de|d|in|en|of|on)$/.test(w(k)) && sub(k + 1)) { about = t.slice(k + 1, k + 1 + sub(k + 1)); k += 1 + sub(k + 1); } else if (exam && sub(k)) { about = t.slice(k, k + sub(k)); k += sub(k); }
      if (!late) { if (/^(de|d|on)$/.test(w(k)) && TOM.test(w(k + 1))) k++; if (TOM.test(w(k))) { k++; late = true; } else if (exam) { const f = /^(de|d|on|next)$/.test(w(k)) && DAY.test(w(k + 1)) ? k + 1 : k; if (DAY.test(w(f)) && !/^(dernier|passe|last)$/.test(w(f + 1))) { day = [w(f)]; k = f + 1; if (w(k) === 'prochain') k++; late = true; } else if (w(k) === 'next' && w(k + 1) === 'week') { day = ['next', 'week']; k += 2; late = true; } else if (w(k) === 'de' && w(k + 1) === 'la' && w(k + 2) === 'semaine' && w(k + 3) === 'prochaine') { day = ['la', 'semaine', 'prochaine']; k += 4; late = true; } } }
      if (late && (exam || k === i + 2)) {
        let b = i; while (b > 0 && !SIGN.test(w(b - 1)) && !/^(then|puis|ensuite)$/.test(w(b - 1))) b--; const l = t.slice(b, i), work = l.some((_, n) => sub(b + n) > 0 || /^(study|studied|studying|revisions?|revise|revised|bosse|taffe|travaille|worked|anki|cartes|cards|flashcards|exos?|exercices|exercises|homework|devoirs)$/.test(w(b + n)));
        const timed = l.some((x, n) => x.kind === 'number' && (clock(b + n) > 0 || HOURS.test(w(b + n + 1)) || /^(min|mins|minutes?|-|to|a|until|till)$/.test(w(b + n + 1)) || /^(at|a|to|-|until|till|vers|jusqu)$/.test(w(b + n - 1))));
        const bit = l.some((_, n) => (w(b + n) === 'un' && w(b + n + 1) === 'peu') || (w(b + n) === 'a' && w(b + n + 1) === 'bit') || w(b + n) === 'some');
        if (work && (timed || bit) && !l.some((x) => TOM.test(x.w) || EX.test(x.w)) && (exam || !l.some((x) => /^(prevu|prevois|vais|dois|faut|devrais|planned|plan|will|ll|need|want|veux|gonna|going|have|must|should|programme|reste|faire|do|left)$/.test(x.w)))) {
          if (exam && !about.length) for (let n = i - 1; n >= b && !about.length; n--) if (sub(n)) about = t.slice(n, n + sub(n));
          const rest = exam ? [say(i, '.'), ...day.map((x) => say(i, x)), ...about.map((x) => ({ ...x, glued: false })), say(i, 'exam')] : []; if (k < t.length && !/^[.;!?]$/.test(w(k))) rest.push(say(i, '.')); t.splice(i, k - i, ...rest); i += rest.length - 1; continue;
        }
      }
    }
    // "Cours 8h-midi, cantine, cours sept heures en tout": the total of what I told, not seven hours more.
    if (((w(i) === 'en' && w(i + 1) === 'tout') || (w(i) === 'in' && /^(total|all)$/.test(w(i + 1)))) && i > 3) {
      let b = i; while (b > 0 && !SIGN.test(w(b - 1)) && !/^(then|puis|ensuite)$/.test(w(b - 1))) b--; const of = (from: number, to: number) => { const out = new Set<string>(); for (let n = from; n < to; n++) { const x = match(DICTIONARY, t.map((p) => p.w), n)?.sense; if (x?.k === 'act') out.add(x.a); else if (x?.k === 'subject') out.add(x.s); else if (x?.k === 'tag' && x.t === 'class') out.add('class'); } return out; };
      const mine = of(b, i), before = of(0, b), n = t.slice(b, i).filter((_, k) => some(b + k) > 1).length; let e = i + 2; while (/^(la|toute|journee|today|aujourd|hui|the|whole|day)$/.test(w(e))) e++;
      if (b > 0 && mine.size === 1 && before.has([...mine][0]!) && n >= 1 && n <= 2 && i - b <= 7) { t.splice(b, e - b); i = b - 1; continue; }
    }
    // "Soirée 1h de révisions chimie pour demain: this evening, and the hour is done.
    if (w(i) === 'soiree' && (i === 0 || SIGN.test(w(i - 1)) || w(i - 1) === 'puis') && num(i + 1) > 0 && (HOURS.test(w(i + 2)) || /^(min|mins|minutes?)$/.test(w(i + 2))) && /^(de|d)$/.test(w(num(i + 3) > 0 && t[i + 3]!.glued ? i + 4 : i + 3))) { const k = match(DICTIONARY, t.map((p) => p.w), (num(i + 3) > 0 && t[i + 3]!.glued ? i + 5 : i + 4)); if (k && (k.sense.k === 'subject' || k.sense.k === 'act' || k.sense.k === 'tag')) { t.splice(i, 1, say(i, 'ce'), say(i, 'soir')); i++; continue; } }
    // "Soirée chez Tom 3h", "soirée film": in the evening.
    if (w(i) === 'soiree' && (i === 0 || SIGN.test(w(i - 1)) || w(i - 1) === 'puis') && (/^(chez|avec|entre|film|films|serie|series|jeux|netflix|match|foot|pizza|cine|cinema|tele)$/.test(w(i + 1)) || (num(i + 1) > 0 && HOURS.test(w(i + 2)) && /^(avec|chez)$/.test(w(i + 3))))) { const alone = /^(film|films|serie|series|jeux|netflix|match|foot|pizza|cine|cinema|tele)$/.test(w(i + 1)) && w(i + 2) !== 'de'; t.splice(i, alone ? 1 : 0, say(i, 'ce'), say(i, 'soir')); i += alone ? 1 : 2; continue; }
    if (/^(pour|for)$/.test(w(i)) && /^(demain|tomorrow|tmrw)$/.test(w(i + 1)) && (i + 2 >= t.length || SIGN.test(w(i + 2)))) { let a = i; while (a > 0 && !SIGN.test(w(a - 1))) a--; const l = t.slice(a, i); if (l.some((_, n) => num(a + n) > 0 && (HOURS.test(w(a + n + 1)) || /^(min|mins|minutes?)$/.test(w(a + n + 1)))) && l.some((x) => /^(revisions?|revise|bosse|prepare|travaille|did|studied|revised|worked|prepped|prepared|fait|relu|crammed)$/.test(x.w)) && !l.some((x) => /^(prevu|prevois|vais|dois|faut|devrais|planned|plan|will|need|want|veux|gonna|going|to|have|must|should|programme)$/.test(x.w))) { t.splice(i, 2); i--; continue; } }
    // "Had class 6h", "cours à peu près six heures": how long, because no school starts at six.
    if (/^(class|classes|cours|school|lycee|fac|uni)$/.test(w(i)) && !/^(la|a|au|de|d|des|les|apres|after|avant|before)$/.test(w(i - 1))) { let k = i + 1; while (k < i + 5 && /^(about|around|like|environ|genre|a|peu|pres|vers)$/.test(w(k)) && !(w(k) === 'a' && w(k + 1) !== 'peu')) k++; if (!(k > i + 1 && w(k - 1) === 'vers') && (some(k) === 6 || some(k) === 7) && HOURS.test(w(k + 1)) && !(num(k + 2) > 0 && t[k + 2]?.glued) && !/^(-|a|to|jusqu|until|till|du|of|pile)$/.test(w(k + 2))) { t.splice(i + 1, k - i - 1, say(i, /^(cours|lycee|fac)$/.test(w(i)) ? 'pendant' : 'for')); i += 3; continue; } }
    // "Bossé au resto de 18h à 23h, payé 55€": what the work gave me.
    if (/^(paye|payee|paid)$/.test(w(i)) && (SIGN.test(w(i - 1)) || (/^(got|ete|was)$/.test(w(i - 1)))) && num(i + 1) > 0 && [i + 2, i + 3].some((k) => k >= t.length || SIGN.test(w(k)) || /^(cash|today|et|and|then|puis|en)$/.test(w(k)))) { let a = i - 1; while (a > 0 && !/^[.;!?]$/.test(w(a - 1)) && a > i - 16) a--; if (t.slice(a, i).some((x, n) => /^(shift|boulot|taf|taff|job|babysat|babysitting|service|extra)$/.test(x.w) || (/^(bosse|travaille|worked|work|bossait)$/.test(x.w) && /^(au|at|chez|a|in)$/.test(w(a + n + 1))))) { const at = /^(got|ete|was)$/.test(w(i - 1)) ? i - 1 : i; t.splice(at, i + 1 - at, say(i, 'earned')); i = at; continue; } }
    // "Pas d'écran aujourd'hui", "no screens today": no phone.
    if (/^(ecrans?|screens?)$/.test(w(i)) && (w(i - 1) === 'no' || (/^(d|de)$/.test(w(i - 1)) && /^(pas|aucun|zero)$/.test(w(i - 2)))) && (i + 1 >= t.length || SIGN.test(w(i + 1)) || /^(today|aujourd|tonight|ce|du|all|at|apres|after)$/.test(w(i + 1)))) { t[i] = say(i, w(i - 1) === 'no' ? 'scrolling' : 'scroll'); continue; }
    // "Boulot de 18h à 23h, avant ça 1h de chimie": the chemistry came first.
    if (((w(i) === 'avant' && /^(ca|:)$/.test(w(i + 1))) || (w(i) === 'before' && w(i + 1) === 'that')) && i > 1) {
      const comma = SIGN.test(w(i - 1)) ? i - 1 : i, back = (from: number) => { let x = from; while (x > 0 && !SIGN.test(w(x - 1)) && !/^(then|puis|ensuite|apres)$/.test(w(x - 1))) x--; return x; }, timed = (x: number) => t.slice(x, comma).some((_, n) => clock(x + n) > 0); let a = back(comma); for (let n = 0; n < 2 && !timed(a) && a > 1 && w(a - 1) === ','; n++) { const more = back(a - 1); if (timed(more)) a = more; else break; } let b = i + 2; while (b < t.length && !SIGN.test(w(b)) && !/^(then|puis|ensuite|apres|after)$/.test(w(b))) b++;
      if (a < comma && b > i + 2 && (t.slice(a, comma).some((x) => x.kind === 'number') || (num(i + 2) > 0 && t.slice(a, comma).some((_, n) => match(DICTIONARY, t.map((p) => p.w), a + n)?.sense.k === 'act'))) && w(i + 2) !== 'i') { const first = t.slice(i + 2, b), next = t.slice(a, comma); t.splice(a, b - a, ...first, say(i, ','), ...next); i = b - 3; continue; }
    }
    // "Revised for the bio test on Thursday, 1h15": the test is to come, the hour is done.
    if (/^(on|for|de|du|pour|jeudi|lundi|mardi|mercredi|vendredi|samedi|dimanche|next|this)$/.test(w(i))) {
      const k = /^(on|for|de|du|pour|next|this)$/.test(w(i)) ? i + 1 : i;
      if (/^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)$/.test(w(k)) && /^(exam|exams|test|tests|quiz|midterm|final|ds|examen|controle|partiel|interro|oral)$/.test(w(i - 1)) && t.slice(Math.max(0, i - 8), i - 1).some((x) => /^(revised|studied|worked|prepared|prepped|reviewed|crammed|practiced|practised|revise|bosse|prepare|travaille|taffe)$/.test(x.w))) { t.splice(i, k + 1 - i); i--; continue; }
    }
    // "3h de taf efficace: 2h maths 1h physique": the total, then its parts.
    if (w(i) === ':' && i > 3) { let k = i - 1; while (k > i - 4 && !/^(taf|taff|travail|boulot|work|working|study|studying|revisions?|bosse)$/.test(w(k))) k--; let a = k - 1; if (/^(de|of|d)$/.test(w(a))) a--; const more = num(a) > 0 && HOURS.test(w(a - 1)) ? 1 : 0; a -= more; if (/^(taf|taff|travail|boulot|work|working|study|studying|revisions?|bosse)$/.test(w(k)) && HOURS.test(w(a)) && num(a - 1) > 0) { let e = i + 1, parts = 0; while (e < t.length && !/^[.;!?]$/.test(w(e))) { if ((HOURS.test(w(e)) || /^(min|mins|minutes?)$/.test(w(e))) && num(e - 1) > 0) parts++; e++; } if (parts > 1) { t.splice(a - 1, i + 1 - (a - 1), say(i, ',')); i = a - 1; continue; } } }
    // "Exam demain, donc grosse journée: 9h-12h maths": the big day is today.
    if (/^(donc|so)$/.test(w(i)) && t.slice(Math.max(0, i - 7), i).some((x) => /^(demain|tomorrow|tmrw)$/.test(x.w)) && t.slice(i + 1, i + 5).some((x) => /^(grosse|longue|big|long|huge)$/.test(x.w)) && t.slice(i + 1, i + 6).some((x) => /^(journee|day|matinee|aprem)$/.test(x.w))) { let e = i + 1; while (!/^(journee|day|matinee|aprem)$/.test(w(e))) e++; if (/^[:,]$/.test(w(e + 1))) e++; const a = w(i - 1) === ',' ? i - 1 : i; t.splice(a, e + 1 - a, say(i, '.')); i = a; continue; }
    // "Commencé à bosser à 20h, fini à 22h45, maths et physique": from eight to a quarter to eleven.
    if (/^(commence|started)$/.test(w(i))) { let k = i + 1; if (/^(a|to)$/.test(w(k))) k++; if (/^(bosser|travailler|reviser|taffer|work|working|studying|study|revising)$/.test(w(k)) && /^(a|at|vers|around)$/.test(w(k + 1))) { const b = clock(k + 2) || (num(k + 2) > 0 ? k + 3 : 0); let c = b; while (b && /^(,|\.|et|and|j|ai|i|puis|then)$/.test(w(c))) c++; if (b && /^(fini|finished|stopped|arrete|ended|done)$/.test(w(c)) && /^(a|at|vers|around)$/.test(w(c + 1))) { const d = clock(c + 2) || (num(c + 2) > 0 ? c + 3 : 0); if (d) { const en = w(i) === 'started', from = t.slice(k + 2, b), to = t.slice(c + 2, d); t.splice(i, d - i, say(i, en ? 'worked' : 'bosse'), say(i, en ? 'from' : 'de'), ...from, say(i, en ? 'to' : 'a'), ...to); i += 2 + from.length + to.length; continue; } } } }
    // "Ordi en panne tout l'aprem": what broke is not what I did.
    if (w(i) === 'en' && w(i + 1) === 'panne' && i > 0) { let e = i + 2; if (/^(tout|toute|pendant|depuis)$/.test(w(e))) while (e < t.length && !SIGN.test(w(e)) && !/^(donc|du|et|alors|j|je|puis|mais)$/.test(w(e))) e++; t.splice(i, e - i); i--; continue; }
    // "Marché de Noël", "au marché": not a walk.
    if (w(i) === 'marche' && /^courses?$/.test(w(i - 2)) && w(i - 1) === 'au') { t.splice(i - 2, 3, say(i, 'les'), say(i, 'courses')); i--; continue; }
    if (w(i) === 'marche' && (/^(au|le|du)$/.test(w(i - 1)) || (/^(de|aux|bio)$/.test(w(i + 1)) && /^(noel|puces|producteurs|village|fleurs)$/.test(w(i + 2))))) { t.splice(i, /^(de|aux)$/.test(w(i + 1)) ? 3 : 1, say(i, 'sortie')); continue; }
    // "Corrigé mon contrôle de maths 20 min", "then corrected it for 45 min": learning from it.
    if (/^(corrige|corrected|correcting)$/.test(w(i))) {
      const k = /^(mon|ma|mes|my|le|the|un|a|l)$/.test(w(i + 1)) ? i + 2 : i + 1, en = w(i) !== 'corrige';
      if (/^(controle|ds|exam|examen|test|interro|partiel|quiz|mock|copie|colle)$/.test(w(k))) { t.splice(i, k + 1 - i, say(i, en ? 'revised' : 'revise')); continue; }
      if (w(i + 1) === 'it' || (w(i - 1) === 'ai' && w(i - 2) === 'l')) { const words = t.map((p) => p.w); let said: ReturnType<typeof match> = null; for (let n = Math.max(0, i - 26); n < i; n++) { const x = match(DICTIONARY, words, n); if (x?.sense.k === 'subject') said = x; } if (said) { t.splice(i, w(i + 1) === 'it' ? 2 : 1, say(i, en ? 'revised' : 'revise'), ...said.words.map((x) => say(i, x))); i += said.words.length; continue; } }
    }
    // "Piscine 18h, lecture, dodo 22h30": in a French line, I read a book.
    if (w(i) === 'lecture' && (i === 0 || SIGN.test(w(i - 1))) && (i + 1 >= t.length || SIGN.test(w(i + 1))) && t.filter((x) => /^(debout|dodo|cours|sieste|puis|piscine|repas|dejeuner|diner|dej|j|ai|du|le|les|et|manger|douche|gouter|leve|couche|lycee|pendant|soir|matin|h)$/.test(x.w)).length >= 3 && !t.some((x) => /^(the|and|then|woke|went|did|had|my)$/.test(x.w))) { t[i] = say(i, 'bouquin'); continue; }
    // "1h tel", "30 min de téléphone": on my phone.
    if (/^(tel|telephone|phone|portable)$/.test(w(i)) && (i + 1 >= t.length || SIGN.test(w(i + 1)) || /^(puis|et|then|and)$/.test(w(i + 1)))) { const k = /^(de|d|on|of)$/.test(w(i - 1)) ? i - 2 : i - 1; if ((HOURS.test(w(k)) || /^(min|mins|minutes?)$/.test(w(k))) && num(k - 1) > 0) { t.splice(k + 1, i - k, say(i, 'de'), say(i, 'scroll')); i = k + 2; continue; } }
    // "3-5 nothing, 5-7 work": empty hours, not more of the maths before them.
    if (/^(nothing|rien)$/.test(w(i)) && (i + 1 >= t.length || SIGN.test(w(i + 1))) && num(i - 1) > 0 && /^(-|to|a)$/.test(w(i - 2)) && num(i - 3) > 0) { t[i] = say(i, 'rest'); continue; }
    // "No work until 9, then maths".
    if (/^(no|pas|aucun)$/.test(w(i)) && /^(work|studying|homework|de)$/.test(w(i + 1)) && t.slice(i + 2, i + 5).some((x) => /^(until|till|before|avant|jusqu)$/.test(x.w))) { let k = i + 1; while (!/^(until|till|before|avant|jusqu)$/.test(w(k))) k++; const n = w(k) === 'jusqu' ? k + 2 : k + 1; if ((w(i + 1) !== 'de' || /^(boulot|travail|taf)$/.test(w(i + 2))) && num(n) > 0) { t.splice(i, n - i, ...(w(i) === 'no' ? [say(i, 'rest'), say(i, 'until')] : [say(i, 'j'), say(i, 'ai'), say(i, 'rien'), say(i, 'fait'), say(i, 'jusqu'), say(i, 'a')])); i++; continue; } }
    // "J'ai bossé 6h aujourd'hui: 3 maths 2 physique 1 chimie": how long, then the hours of each.
    if (/^(bosse|travaille|taffe|worked|studied|revise)$/.test(w(i)) && num(i + 1) > 0 && num(i + 1) <= 14 && HOURS.test(w(i + 2)) && (/^(aujourd|today|total)$/.test(w(i + 3)) || (w(i + 3) === 'en' && /^(tout|total)$/.test(w(i + 4))) || (w(i + 3) === 'in' && w(i + 4) === 'total'))) {
      const total = num(i + 1), words = t.map((p) => p.w), parts: { at: number; n: number; name: string[] }[] = []; let k = i + 4;
      while (k < t.length && k < i + 40) { const x = num(k) > 0 ? match(DICTIONARY, words, k + 1) : null; if (x?.sense.k === 'subject') { parts.push({ at: k, n: num(k), name: x.words }); k += 1 + x.words.length; } else k++; }
      if (parts.length > 1 && parts.reduce((a, x) => a + x.n, 0) === total) { const first = parts[0]!, end = parts.at(-1)!, last = end.at + 1 + end.name.length, out = parts.flatMap((x) => [say(x.at, String(x.n)), say(x.at, 'h'), ...x.name.map((y) => say(x.at, y)), say(x.at, ',')]); t.splice(first.at, last - first.at, ...out); t.splice(i, first.at - i, say(i, '.')); i += out.length; continue; }
      t.splice(i + 1, 0, say(i, w(i + 2) === 'h' && !/^(worked|studied)$/.test(w(i)) ? 'pendant' : 'for')); i += 3; continue;
    }
    // "Cours de 8h30 à 12h, mangé, repris à 13h30 jusqu'à 15h30": school again.
    if (/^(repris|resumed)$/.test(w(i)) && /^(a|de|at)$/.test(w(i + 1)) && t.slice(Math.max(0, i - 45), i).some((x) => /^(cours|lycee|fac|ecole|college|classes|class|school|lectures)$/.test(x.w))) { const a = clock(i + 2), k = a && w(a) === 'jusqu' && w(a + 1) === 'a' ? a + 2 : a && /^(a|until|till|to)$/.test(w(a)) ? a + 1 : 0, b = k ? clock(k) : 0; if (b) { const from = t.slice(i + 2, a), to = t.slice(k, b); t.splice(i, b - i, say(i, 'cours'), say(i, 'de'), ...from, say(i, 'a'), ...to); i += 2 + from.length + to.length; continue; } }
    // "Three classes today: maths 9-10:30, chem 10:45-12:15, english 2-3:30": a class each time.
    if (/^(classes|lessons|lectures|cours)$/.test(w(i)) && some(i - 1) >= 2 && some(i - 1) <= 9 && !/^(gave|donne|give|teach|taught)$/.test(w(i - 2))) { let k = i + 1; while (k < i + 6 && /^(today|aujourd|hui|this|morning|ce|matin|cet|aprem)$/.test(w(k))) k++; if (w(k) === ':') { t[k] = say(k, ','); let n = 0; for (let e = k + 1; e < t.length && !/^[.;!?]$/.test(w(e)); e++) { if (!/^,$/.test(w(e - 1))) continue; const x = match(DICTIONARY, t.map((p) => p.w), e); if (!x || !['subject', 'concept'].includes(x.sense.k) || !(num(e + x.words.length) > 0)) continue; t.splice(e + x.words.length, 0, say(e, 'class')); n++; } if (n) { t.splice(i - 1, k + 1 - (i - 1)); i = Math.max(-1, i - 2); continue; } } }
    // "Applied for a summer job 1h": papers.
    if (w(i) === 'applied' && /^(to|for)$/.test(w(i + 1))) { let k = i + 2; while (k < i + 6 && !/^(jobs?|internships?|unis?|universities|colleges?)$/.test(w(k)) && !SIGN.test(w(k))) k++; if (/^(jobs?|internships?|unis?|universities|colleges?)$/.test(w(k))) { t.splice(i, k + 1 - i, say(i, 'paperwork')); continue; } }
    // "A 10h shift from 8am": from eight, for ten hours.
    if (w(i) === 'shift' && HOURS.test(w(i - 1)) && num(i - 2) > 0 && num(i - 2) <= 14 && /^(from|at|starting)$/.test(w(i + 1))) { const a = clock(i + 2) || (num(i + 2) > 0 ? i + 3 : 0); if (a) { const n = t[i - 2]!, hours = say(i - 1, 'hours'); t.splice(a, 0, say(i, 'for'), n, hours); t.splice(i - 2, 2, say(i, 'my')); i = a + 1; continue; } }
    // "My campus job 1 to 5".
    if (w(i) === 'job' && /^(campus|student|part|time|summer|weekend|saturday|sunday|holiday)$/.test(w(i - 1)) && i + 1 < t.length && (num(i + 1) > 0 || (/^(from|for|at)$/.test(w(i + 1)) && num(i + 2) > 0))) { let a = i - 1; while (/^(campus|student|part|time|summer|weekend|saturday|sunday|holiday|my|the|a|worked|did|at)$/.test(w(a - 1))) a--; t.splice(a, i + 1 - a, say(i, 'my'), say(i, 'shift')); i = a + 1; continue; }
    // "J'ai eu mon oral de français à 9h, 30 min de prépa et 20 min de passage": an exam, and how long it was.
    if (w(i) === 'oral' && /^(mon|un|my|an)$/.test(w(i - 1)) && /^(eu|passe|had)$/.test(w(i - 2))) t[i] = say(i, /^(mon|un)$/.test(w(i - 1)) ? 'examen' : 'exam');
    if (/^(min|mins|minutes?)$/.test(w(i)) && num(i - 1) > 0 && w(i + 1) === 'de' && w(i + 2) === 'prepa') { let e = i + 3, sum = num(i - 1); if (/^(et|,|puis)$/.test(w(e)) && num(e + 1) > 0 && /^(min|mins|minutes?)$/.test(w(e + 2)) && w(e + 3) === 'de' && /^(passage|oral)$/.test(w(e + 4))) { sum += num(e + 1); e += 5; } const a = w(i - 2) === ',' ? i - 2 : i - 1; t.splice(a, e - a, say(i, 'pendant'), say(i, String(sum)), say(i, 'min')); i = a + 2; continue; }
    // "J'avais dit que je ferais 3h de maths mais j'ai fait 1h15": three hours only in my head.
    if (/^(ferais|bosserais|reviserais|travaillerais|irais)$/.test(w(i)) && t.slice(Math.max(0, i - 6), i).some((x) => /^(dit|promis|pensais|imaginais)$/.test(x.w))) { let a = i; while (a > i - 8 && a > 0 && !SIGN.test(w(a - 1)) && !/^(j|je|jm)$/.test(w(a))) a--; while (a > 0 && !SIGN.test(w(a - 1))) a--; t.splice(a, i + 1 - a, say(i, 'je'), say(i, 'devais'), say(i, 'faire')); i = a + 2; continue; }
    // "Checked my shop stats": numbers, not maths.
    if (/^stats?$/.test(w(i)) && t.slice(Math.max(0, i - 4), i).some((x) => /^(shop|shopify|store|boutique|insta|instagram|tiktok|youtube|site|website|app|channel|chaine|ads?|sales|ventes|checked|check|looked|regarde|verifie)$/.test(x.w))) { t[i] = say(i, 'numbers'); continue; }
    // "Rewrote the intro 30 min": of my essay.
    if (/^(intro|introduction|conclusion|paragraph|paragraphs|draft|outline|brouillon|plan)$/.test(w(i)) && t.slice(Math.max(0, i - 3), i).some((x) => /^(wrote|writing|ecrit|redige)$/.test(x.w))) { t[i] = say(i, 'essay'); continue; }
    // "Called my girlfriend 40 min".
    if (/^(called|appele)$/.test(w(i)) && /^(my|ma|mon)$/.test(w(i + 1)) && /^(girlfriend|gf|boyfriend|bf|copine|copain|mec|meuf|pote|friend)$/.test(w(i + 2))) { t.splice(i, 3, say(i, 'talked'), say(i, 'to'), say(i, 'my'), say(i, 'girlfriend')); i += 3; continue; }
    // "Dos et biceps, 8 séries": sets of exercises, not a series on a screen.
    if (/^(series?|sets?)$/.test(w(i)) && some(i - 1) > 0 && (some(i - 1) >= 4 || t.slice(Math.max(0, i - 14), i + 8).some((x) => /^(muscu|musculation|salle|gym|dos|biceps|triceps|pecs|epaules|jambes|pompes|tractions|squats?|bench|developpe|tirage|abdos|reps?|repetitions|kg|kilos)$/.test(x.w))) && !/^(de|d|of)$/.test(w(i + 1))) { t.splice(i - 1, 2, ...(SIGN.test(w(i - 2)) || i < 2 ? [] : [say(i, ',')])); i = Math.max(-1, i - 3); continue; }
    // "Exam de maths à 8h, 4h d'épreuve": how long it was.
    if (/^(epreuve|examen|composition)$/.test(w(i)) && w(i - 1) === 'd' && HOURS.test(w(i - 2)) && num(i - 3) > 0 && num(i - 3) <= 8 && t.slice(Math.max(0, i - 16), i - 3).some((x) => /^(exam|examen|ds|partiel|concours|bac|controle)$/.test(x.w))) { const from = SIGN.test(w(i - 4)) ? i - 4 : i - 3; t.splice(from, i + 1 - from, say(i, 'pendant'), t[i - 3]!, t[i - 2]!); i = from + 2; continue; }
    // "2 poms de maths": pomodoros. "En groupe à 4": four people, not four o'clock.
    if (/^poms?$/.test(w(i)) && some(i - 1) > 0) { t[i] = say(i, 'pomodoros'); continue; }
    if (/^(groupe|group|equipe|team)$/.test(w(i)) && /^(a|of)$/.test(w(i + 1)) && some(i + 2) >= 2 && some(i + 2) <= 8 && !/^(h|:|heures?|am|pm)$/.test(w(i + 3))) { t.splice(i + 1, 2); continue; }
    // "Prof absent donc perm de 14 à 16, j'ai fait 30 min d'anki": the free hours are not the length of the cards.
    if ((w(i) === 'perm' || (w(i) === 'free' && w(i + 1) === 'period')) && !/^h$/.test(w(i - 1))) { let k = w(i) === 'perm' ? i + 1 : i + 2; if (/^(de|from)$/.test(w(k))) k++; const a = num(k) >= 0 ? clock(k) || k + 1 : 0, b = a && /^(a|-|to)$/.test(w(a)) && num(a + 1) > 0 ? clock(a + 1) || a + 2 : 0; if (b) { t.splice(i, b - i, say(i, '.')); continue; } }
    // "J'ai aidé mon frère, puis j'ai fait les miens": my own homework.
    if ((w(i) === 'les' && w(i + 1) === 'miens' && w(i - 1) === 'fait') || (w(i) === 'mine' && /^(did|do)$/.test(w(i - 1)))) { t.splice(i, w(i) === 'mine' ? 1 : 2, ...(w(i) === 'mine' ? [say(i, 'my'), say(i, 'homework')] : [say(i, 'mes'), say(i, 'devoirs')])); i++; continue; }
    // "Rien d'utile avant 20h", "nothing useful until 8": nothing to write down.
    if ((w(i) === 'rien' && /^(d|de)$/.test(w(i + 1))) || (w(i) === 'nothing' && /^(useful|productive|special|much|interesting)$/.test(w(i + 1)))) { const k = w(i) === 'rien' ? i + 3 : i + 2, n = w(k) === 'jusqu' ? k + 2 : k + 1; if (/^(avant|jusqu|before|until|till)$/.test(w(k))) { const e = clock(n) || (num(n) > 0 ? n + 1 : /^(midi|minuit|noon|midnight)$/.test(w(n)) ? n + 1 : 0); if (e) { t.splice(i, n - i, ...(w(i) === 'rien' ? [...(/^(ai|j)$/.test(w(i - 1)) ? [] : [say(i, 'j'), say(i, 'ai')]), say(i, 'rien'), say(i, 'fait'), say(i, 'jusqu'), say(i, 'a')] : [say(i, 'rest'), say(i, 'until')])); continue; } } }
    // "An online course on python, 2 modules, 1h15": studied.
    if (w(i) === 'online' && /^(course|class)$/.test(w(i + 1)) && /^(on|about|in|for)$/.test(w(i + 2))) { let a = i; while (/^(a|an|my|the|started|did|followed|took|watched|doing|new)$/.test(w(a - 1))) a--; t.splice(a, i + 3 - a, say(i, 'studied')); i = a; continue; }
    if (/^(modules?|chapitres?|chapters?|videos?|lessons?|lecons?|units?)$/.test(w(i)) && some(i - 1) > 0 && SIGN.test(w(i - 2)) && SIGN.test(w(i + 1)) && num(i + 2) > 0) { t.splice(i - 1, 3); i -= 2; continue; }
    // "Bu de fac": the library. "Crashed until 6:30": asleep.
    if (w(i) === 'bu' && !/^(ai|a|avons|ont|pas|trop|rien|j)$/.test(w(i - 1)) && w(i + 1) === 'de' && /^(fac|la|l|uni)$/.test(w(i + 2))) { t.splice(i, w(i + 2) === 'la' || w(i + 2) === 'l' ? 4 : 3, say(i, 'bibliotheque')); continue; }
    if (w(i) === 'crashed' && /^(until|till|for|from)$/.test(w(i + 1))) { t[i] = say(i, 'napped'); continue; }
    // "Homework for 2h, half maths half physics": one hour each.
    if (/^(half|moitie)$/.test(w(i))) {
      const words = t.map((p) => p.w), a = match(DICTIONARY, words, i + 1), school = (x: ReturnType<typeof match>) => x?.sense.k === 'subject' || x?.sense.k === 'concept', k = a && school(a) ? i + 1 + a.words.length + (/^(,|and|et)$/.test(w(i + 1 + a.words.length)) ? 1 : 0) : 0, b = k && w(k) === w(i) ? match(DICTIONARY, words, k + 1) : null;
      if (a && b && school(b)) { let h = i - 1; while (h > i - 6 && !HOURS.test(w(h))) h--; const more = num(h + 1) > 0 && num(h + 1) < 60 && h + 1 < i ? 1 : 0;
        if (HOURS.test(w(h)) && num(h - 1) > 0 && num(h - 1) <= 8 && !/^(a|at|vers|to|until)$/.test(w(h - 2))) { const m = (num(h - 1) * 60 + (more ? num(h + 1) : 0)) / 2; let from = /^(for|pendant)$/.test(w(h - 2)) ? h - 2 : h - 1; for (const z of [from - 1, from - 2]) if (/^(homework|devoirs|work|revisions?)$/.test(w(z)) && (z === from - 1 || /^(after|apres|then|puis)$/.test(w(from - 1)))) { from = z; break; }
          const end = k + 1 + b.words.length, both = [a.words, b.words].flatMap((x, y) => [...x.map((z) => say(i, z)), say(i, String(m)), say(i, 'min'), ...(y ? [] : [say(i, ',')])]); t.splice(from, end - from, ...both); i = from + both.length - 1; continue; } }
    }
    // "I planned maths at 4 but watched youtube. Did 30 min at 9pm": of maths.
    if (/^(did|fait)$/.test(w(i)) && num(i + 1) > 0 && /^(min|mins|minutes?|h|hours?)$/.test(w(i + 2)) && (i === 0 || SIGN.test(w(i - 1)) || (/^(ai|jai|only|just|i)$/.test(w(i - 1)))) && (i + 3 >= t.length || SIGN.test(w(i + 3)) || (w(i + 2) === 'h' && num(i + 3) < 60 && t[i + 3]!.glued && (i + 4 >= t.length || SIGN.test(w(i + 4)))) || (/^(at|a|vers|around)$/.test(w(i + 3)) && clock(i + 4) > 0 && (clock(i + 4) >= t.length || SIGN.test(w(clock(i + 4))))))) {
      const words = t.map((p) => p.w); let said: ReturnType<typeof match> = null, plan = false; for (let k = Math.max(0, i - 26); k < i; k++) { if (/^(planned|supposed|going|wanted|devais|voulais|prevu|allais)$/.test(w(k))) plan = true; const x = match(DICTIONARY, words, k); if (x?.sense.k === 'subject') said = x; }
      if (said && plan) { t.splice(i + 1, 0, ...said.words.map((x) => say(i, x))); i += said.words.length + 2; continue; }
    }
    // "Vélo impossible": not done.
    if (w(i) === 'impossible' && i > 0 && (i + 1 >= t.length || SIGN.test(w(i + 1))) && match(DICTIONARY, t.map((p) => p.w), i - 1)?.sense.k === 'act') { t.splice(i - 1, 2, say(i - 1, 'no'), { ...t[i - 1]!, glued: false }); continue; }
    // "Avec une pause midi": lunch.
    if (w(i) === 'pause' && /^(midi|du|de|le)$/.test(w(i + 1)) && (w(i + 1) === 'midi' || w(i + 2) === 'midi')) { put(i, w(i + 1) === 'midi' ? 2 : 3, 'pause', 'dejeuner'); i++; continue; }
    // "Film en famille": one evening, not two.
    if (w(i) === 'en' && w(i + 1) === 'famille' && /^(film|serie|match|jeu|jeux|tele|cartes|balade|promenade|episode)$/.test(w(i - 1))) { t.splice(i, 2); i--; continue; }
    // "4-6 shop: made new designs, replied to emails": my shop, not the shops.
    if (w(i) === 'shop' && !/^(my|the|coffee|barber|a|to|our|tattoo|gift)$/.test(w(i - 1))) { let k = i + 1; while (k < t.length && k < i + 14 && !/^[.;!?]$/.test(w(k)) && !/^(designs?|orders?|emails?|sales?|sold|customers?|clients?|listings?|etsy|vinted|shipped|website|site|photos|products?|stock|ads?|posts?|commandes?|ventes?)$/.test(w(k))) k++; if (/^[a-z]/.test(w(k)) && k < i + 14) { t.splice(i, 0, say(i, 'my')); i++; continue; } }
    // "3 blocks of 50 min: maths, chem, maths".
    if (some(i) >= 2 && some(i) <= 8 && /^(blocks?|sessions?|sprints?|blocs?|seances?|rounds?|slots?|creneaux|tranches?|times|fois)$/.test(w(i + 1))) {
      const k = i + (/^(of|de|d)$/.test(w(i + 2)) ? 3 : 2), hour = HOURS.test(w(k + 1)), long = hour && t[k + 2]?.glued && num(k + 2) < 60 ? num(k + 2) : 0, m = hour ? num(k) * 60 + long : /^(min|mins|minutes?)$/.test(w(k + 1)) ? num(k) : 0, c = k + (long ? 3 : 2);
      if (m > 0 && w(c) === ':') { const words = t.map((p) => p.w), all: Token[][] = []; let x = c + 1; for (;;) { const s = match(DICTIONARY, words, x); if (s?.sense.k !== 'subject') break; all.push(t.slice(x, x + s.words.length)); x += s.words.length; if (/^(,|and|et|then|puis)$/.test(w(x))) x++; else break; }
        if (all.length === some(i)) { const said = all.flatMap((a) => [...a.map((p) => ({ ...p, glued: false })), say(i, String(m)), say(i, 'min'), say(i, ',')]); if (SIGN.test(w(x)) || x >= t.length) said.pop(); t.splice(i, x - i, ...said); i += said.length - 1; continue; } }
    }
    // "In bed 11:45", "au lit 23h".
    if (/^(bed|lit)$/.test(w(i)) && /^(in|to|au)$/.test(w(i - 1)) && (i < 2 || SIGN.test(w(i - 2)) || /^(then|puis|and|et)$/.test(w(i - 2)))) { const e = clock(i + 1); if (e && (e >= t.length || SIGN.test(w(e))) && (w(i + 2) !== '' || num(i + 1) >= 8)) { t.splice(i + 1, 0, say(i, w(i) === 'lit' ? 'a' : 'at')); i++; continue; } }
    // "Two hours of chem, stopping at 4".
    if (w(i) === ',' && /^(stopping|finishing|ending)$/.test(w(i + 1)) && w(i + 2) === 'at' && clock(i + 3)) { put(i, 3, 'until'); continue; }
    // "From 2 to 6: first 2 hours physics then maths": each one has its place.
    const a = clock(i), to = a && (UNTIL.test(w(a)) || w(a) === '-' || w(a) === 'a') ? clock(a + 1) : 0;
    if (to && w(to) === ':') {
      let k = to + 1; while (/^(first|the|d|abord|premieres|les|pour|for)$/.test(w(k))) k++; const n = num(k), unit = HOURS.test(w(k + 1)) ? 60 : /^(min|mins|minutes?)$/.test(w(k + 1)) ? 1 : 0; if (!(n > 0) || !unit) continue;
      const more = unit === 60 && t[k + 2]?.glued && num(k + 2) < 60 ? num(k + 2) : 0; let x = more ? k + 3 : k + 2; while (/^(of|de|d|on|was|were)$/.test(w(x))) x++; let y = x; while (y < t.length && !/^(then|puis|and|et|,)$/.test(w(y)) && !/^[.;!?]$/.test(w(y))) y++;
      let z = y; while (/^(then|puis|and|et|,|ensuite|the|rest|le|reste)$/.test(w(z))) z++; let e = z; while (e < t.length && !SIGN.test(w(e))) e++;
      const words = t.map((p) => p.w); if (y === x || z === y || match(DICTIONARY, words, x)?.sense.k !== 'subject' || match(DICTIONARY, words, z)?.sense.k !== 'subject' || t.slice(z, e).some((p) => p.kind === 'number')) continue;
      const start = minutes(i, a), end = minutes(a + 1, to), cut = start + n * unit + more; if (cut % 720 === end % 720) continue; const last = end <= start ? end + 720 : end; if (cut >= last) continue;
      const pm = start < 480 && last <= 720 ? 720 : 0, first = t.slice(x, y), second = t.slice(z, e), from = /^(from|de)$/.test(w(i - 1)) ? i - 1 : i;
      t.splice(from, e - from, say(i, ','), ...first, say(i, 'from'), ...hour(i, start + pm), say(i, 'to'), ...hour(i, cut + pm), say(i, ','), ...second, say(i, 'from'), ...hour(i, cut + pm), say(i, 'to'), ...hour(i, last + pm)); i = from + first.length + second.length + 6;
    }
  }
}
