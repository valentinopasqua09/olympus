// A day told as a story: "got to school for 10, stayed until 1", "from 2 to 6: first 2 hours physics then maths". Said again in the plain order the reader knows.
import { DICTIONARY, match } from './lexicon.ts';
import type { Token } from './text.ts';

const SIGN = /^[.,;!?]$/, HOURS = /^(h|hr|hrs|hours?|heures?)$/, UNTIL = /^(until|till|til|to)$/;
export function story(t: Token[]): void {
  const w = (k: number) => t[k]?.w ?? '', num = (k: number) => (t[k]?.kind === 'number' ? Number(w(k).replace(',', '.')) : NaN);
  /** "2", "two" and "deux" things. */ const some = (k: number) => num(k) || { two: 2, deux: 2, three: 3, trois: 3, four: 4, quatre: 4, five: 5, cinq: 5, six: 6, seven: 7, sept: 7, eight: 8, huit: 8, nine: 9, neuf: 9, ten: 10, dix: 10 }[w(k)] || NaN;
  const say = (k: number, said: string): Token => ({ w: said, kind: SIGN.test(said) ? 'sign' : /^\d/.test(said) ? 'number' : 'word', from: t[k]!.from, to: t[k]!.to, glued: false }), put = (i: number, n: number, ...said: string[]) => t.splice(i, n, ...said.map((x) => say(i, x)));
  /** The end of a clock hour, 0 when there is none. */
  const clock = (i: number) => (!(num(i) >= 0 && num(i) <= 24) ? 0 : w(i + 1) === ':' && t[i + 1]!.glued && num(i + 2) < 60 ? i + 3 : /^(h|am|pm)$/.test(w(i + 1)) ? (t[i + 2]?.glued && num(i + 2) < 60 ? i + 3 : i + 2) : /^(min|mins|minutes?|hours?|heures?|euros?|km|k|%|€)$/.test(w(i + 1)) ? 0 : i + 1);
  const minutes = (i: number, j: number) => { const n = t.slice(i, j).filter((x) => x.kind === 'number').map((x) => Number(x.w)); return n[0]! * 60 + (n[1] ?? 0); };
  const text = (m: number) => { const h = Math.floor(m / 60) % 24, x = m % 60; return x ? [String(h), 'h', String(x).padStart(2, '0')] : [String(h), 'h']; };
  const hour = (i: number, m: number): Token[] => text(m).map((x, k) => ({ ...say(i, x), glued: k > 0 }));
  for (let i = 0; i < t.length; i++) {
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
    if (/^(made|cooked|fait|prepare|cuisine)$/.test(w(i)) && /^(mum|mom|dad|mother|father|mere|pere|maman|papa|sister|soeur|grandma|mamie)$/.test(w(i - 1) === 'a' ? w(i - 2) : w(i - 1))) {
      let k = i + 1; while (/^(some|des|du|de|la|a|the|une|un|les)$/.test(w(k))) k++; const n = /^(a|an|the|une|un|le|la)$/.test(w(k + 2)) ? k + 3 : k + 2, s = match(DICTIONARY, t.map((p) => p.w), n)?.sense;
      // "Mum made pasta had dinner around 8": what I did next.
      if (t[k]?.kind === 'word' && /^(had|was|did|went|studied|worked|revised|grinded|sat|saw|hung|chilled|played|took|napped|scrolled|bosse|taffe|revise|travaille|j)$/.test(w(k + 1)) && !/^(for|good|great|delicious|nice|bon|super|very|so|the)$/.test(w(k + 2))) { t.splice(k + 1, 0, say(k, ',')); i = k + 1; continue; }
      if (t[k]?.kind === 'word' && /^(the|l|le|un|ds)$/.test(w(k + 1)) && t.slice(k + 1, k + 6).some((x) => /^(exam|examen|test|ds|partiel|controle)$/.test(x.w))) { t.splice(k + 1, 0, say(k, ',')); i = k + 1; continue; }
      if (t[k]?.kind === 'word' && /^(and|et)$/.test(w(k + 1)) && s && (s.k === 'subject' || (s.k === 'act' && ['sport', 'study', 'business'].includes(s.a)))) { t[k + 1] = say(k + 1, ','); i = k + 1; continue; }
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
    // "Faut que je rappelle mamie et que je fasse les courses": both are still to do.
    if (/^(et|and)$/.test(w(i)) && w(i + 1) === 'que' && /^(je|j)$/.test(w(i + 2)) && t.slice(Math.max(0, i - 10), i).some((x) => /^(faut|faudrait|faudra)$/.test(x.w))) { t.splice(i, 1, say(i, '.'), say(i, 'faut')); i += 3; continue; }
    // "Jusqu'à midi un peu de photo": the noon was the lesson's.
    if (w(i) === 'un' && w(i + 1) === 'peu' && w(i + 2) === 'de' && i > 2 && /^(midi|minuit|h|\d+)$/.test(w(i - 1)) && /^(jusqu|a)$/.test(w(i - 1 - (/^(midi|minuit)$/.test(w(i - 1)) ? 1 : 2))) && t.slice(Math.max(0, i - 6), i).some((x) => x.w === 'jusqu')) { t.splice(i, 0, say(i, ',')); i++; continue; }
    // "On m'a proposé une bière j'ai dit non jeux vidéo à 20h": the no was for the beer.
    if (/^(non|no)$/.test(w(i)) && /^(dit|said)$/.test(w(i - 1)) && t[i + 1]?.kind === 'word' && t.slice(Math.max(0, i - 12), i).some((x) => /^(biere|bieres|beer|beers|verre|drink|drinks|vin|wine|shots?|alcool|alcohol|joint|clope|cigarette)$/.test(x.w))) {
      const k = /^(euh|um|uh|bref|well|honestly|franchement|genre|like)$/.test(w(i + 1)) ? i + 2 : i + 1, x = match(DICTIONARY, t.map((p) => p.w), k);
      if (x && ['subject', 'act', 'business'].includes(x.sense.k)) { t.splice(i + 1, k - i - 1, say(i, '.')); i++; continue; }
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
