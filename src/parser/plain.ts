// What people really type, said again in the plain words the reader knows. Written from 120 evenings read by hand (D269).
import { DICTIONARY, match } from './lexicon.ts';
import type { Token } from './text.ts';

const SIGN = /^[.,;!?]$/, HOURS = /^(h|hr|hrs|hours?|heures?)$/, MIN = /^(min|mins|minutes?)$/, STOP = /^([.,;!?]|then|puis|ensuite|et|and|but|mais)$/;
const DAY = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain|tomorrow)$/;
export function plain(t: Token[]): void {
  const w = (k: number) => t[k]?.w ?? '', num = (k: number) => (t[k]?.kind === 'number' ? Number(w(k).replace(',', '.')) : NaN), end = (k: number) => k >= t.length || STOP.test(w(k));
  const said = (k: number, ...words: string[]): Token[] => words.map((x) => ({ w: x, kind: SIGN.test(x) ? 'sign' : /^\d/.test(x) ? 'number' : 'word', from: t[k]!.from, to: t[k]!.to, glued: false }));
  /** The end of "14h30", "2:15", "5pm" or of a bare hour at `k`; 0 when it is none. */
  const clock = (k: number, bare = false): number => !(num(k) >= 0 && num(k) <= 24) ? 0 : w(k + 1) === ':' && num(k + 2) < 60 ? (/^(am|pm)$/.test(w(k + 3)) ? k + 4 : k + 3) : /^(h|am|pm)$/.test(w(k + 1)) ? (t[k + 2]?.glued && num(k + 2) < 60 ? k + 3 : k + 2) : bare && !HOURS.test(w(k + 1)) && !MIN.test(w(k + 1)) ? k + 1 : 0;
  /** The end of "2h", "1h30" or "20 min" at `k`. */
  const long = (k: number): number => !(num(k) > 0) ? 0 : HOURS.test(w(k + 1)) ? (t[k + 2]?.glued && num(k + 2) < 60 ? k + 3 : k + 2) : MIN.test(w(k + 1)) ? k + 2 : 0;
  const before = (k: number, n: number, re: RegExp) => t.slice(Math.max(0, k - n), k).some((x) => re.test(x.w)), subject = (k: number) => { const x = match(DICTIONARY, t.map((p) => p.w), k); return x?.sense.k === 'subject' ? x.words.length : 0; };
  /** "2h de" just before `i`, and nothing before it still waits for its length. */
  const ownHour = (i: number): boolean => { const a = long(i - 3) === i - 1 ? i - 3 : long(i - 4) === i - 1 ? i - 4 : -1; if (a < 0) return false; if (w(a - 1) !== ',') return true; let b = a - 1; while (b > 0 && !SIGN.test(w(b - 1))) b--; return t.slice(b, a - 1).some((x) => x.kind === 'number'); };
  for (let i = 0; i < t.length; i++) {
    // "Library until it closed at 7", "bibliothèque jusqu'à la fermeture 19h".
    if (/^(until|till|til)$/.test(w(i)) && ((w(i + 1) === 'it' && w(i + 2) === 'closed') || /^(closing|closure)$/.test(w(i + 1)))) { let k = i + (w(i + 1) === 'it' ? 3 : 2); while (/^(time|at|around|,)$/.test(w(k))) k++; if (clock(k, true)) { t.splice(i + 1, k - i - 1); } }
    if (w(i) === 'fermeture' && w(i - 1) === 'la' && w(i - 2) === 'a' && w(i - 3) === 'jusqu') { let k = i + 1; while (/^(a|vers|,)$/.test(w(k))) k++; if (clock(k)) { t.splice(i - 1, k - i + 1); i--; } }
  }
  for (let i = 0; i < t.length; i++) {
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
