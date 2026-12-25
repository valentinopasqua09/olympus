// Reads every way of saying a time: "from 2 to 4", "vers 15h", "an hour and a half", "9 30", "until dinner".
import type { Token } from './text.ts';
import { table } from './text.ts';

/** Possible minutes of the day with their cost: "at 5" can be 5:00 or 17:00. */
export type Clock = readonly (readonly [minutes: number, cost: number])[];
export type Moment = 'lunch' | 'dinner' | 'breakfast' | 'class' | 'bed' | 'wake';
export interface Time {
  i: number; j: number;
  from?: Clock; to?: Clock; minutes?: number; vague?: boolean;
  /** Relative to something else in the day. */
  after?: Moment; before?: Moment; until?: Moment; during?: Moment;
  /** "this morning": a window, not a time. `full` = the whole of it. */
  part?: 'morning' | 'afternoon' | 'evening' | 'day'; full?: boolean;
  /** "2h of maths": belongs to what comes next. */
  leansRight?: boolean;
  /** Bare number, only useful to correct a time said just before. */
  bare?: number;
}

const ONES: Record<string, number> = table({
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16,
});
const TENS: Record<string, number> = table({ twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60 });
export const NUMBER_WORDS = [...Object.keys(ONES), ...Object.keys(TENS)];
const set = (s: string) => new Set(s.split(' '));
const MIN = set('min mins minute minutes mn mns minuts minuites minnutes minites mintes'), HOUR = set('hour hours hr hrs heure heures');
const ABOUT = set('about around like roughly approximately approx almost nearly maybe vers environ genre presque quasi circa probably peut');
const NOT_CLOCK = set('min mins minute minutes km kms k m kg kilo kilos lbs cards cartes card carte beers beer bieres biere shots shot pintes pinte drinks drink verres verre glasses glass times fois sets set series serie reps rep euros euro eur pages page chapters chapter chapitres chapitre exercises exercise exercices exercice exos exo people personnes days jours weeks semaines months mois years ans games game parties matchs matches episodes episode films hours hour heures heure hr hrs h goals buts laps tours rounds x percent friends potes amis steps pas problems questions tasks things clients customers prospects messages videos concepts points');

/** Digits or words, 0-59. */
export function number(t: readonly Token[], i: number): { n: number; j: number } | null {
  const a = t[i];
  if (!a) return null;
  if (a.kind === 'number') return { n: Number(a.w.replace(',', '.')), j: i + 1 };
  const tens = TENS[a.w];
  if (tens !== undefined) {
    const skip = (t[i + 1]?.w === 'et' || t[i + 1]?.w === 'and') && /^(une?|onze)$/.test(t[i + 2]?.w ?? '') ? 2 : 1;
    const one = ONES[t[i + skip]?.w ?? ''];
    return one !== undefined && one < 20 && !(tens === 20 && skip === 1 && one === 1 && t[i + 1]?.w === 'une') ? { n: tens + one, j: i + skip + 1 } : { n: tens, j: i + 1 };
  }
  if (a.w === 'dix' && /^(sept|huit|neuf)$/.test(t[i + 1]?.w ?? '')) return { n: 10 + ONES[t[i + 1]!.w]!, j: i + 2 };
  const one = ONES[a.w];
  return one === undefined ? null : { n: one, j: i + 1 };
}

const DAY = 1440, DAY_END = 240;
/** Before 4:00 it is still my yesterday evening. */
const mine = (m: number): number => (m < DAY_END ? m + DAY : m);
function clockOf(h: number, m: number, style: 'am' | 'pm' | '24' | 'fr' | 'free'): Clock | null {
  if (h > 24 || m > 59 || (h === 24 && m > 0)) return null;
  if (style === 'am') return h > 12 ? null : h >= 4 && h <= 6 ? [[h * 60 + m, 0], [DAY + h * 60 + m, 0.9]] : [[mine((h % 12) * 60 + m), 0]];
  if (style === 'pm') return h > 12 ? [[mine((h % 24) * 60 + m), 0]] : [[(h % 12) * 60 + 720 + m, 0]];
  if (h >= 13 || h === 0) return [[mine((h % 24) * 60 + m), 0]];
  if (style === '24') return [[mine(h * 60 + m), 0], ...(h < 12 ? [[h * 60 + 720 + m, 3] as const] : [])];
  if (h === 12) return [[720 + m, 0], [DAY + m, 1.2]];
  const early = mine(h * 60 + m), late = h * 60 + 720 + m;
  return [[early, 0], [late, style === 'fr' ? 1.6 : 0]];
}
const eq = (t: Token | undefined, ...w: string[]) => t !== undefined && w.includes(t.w);
const seq = (t: readonly Token[], i: number, ...words: string[]) => words.every((w, k) => t[i + k]?.w === w);

interface Read { clock: Clock; j: number; /** Could also be a length ("2h"). */ amb?: number; unmarked?: boolean }

/** `wide`: "in the morning", "le matin": "gym 1h in the morning" is an hour of gym, not one o'clock at night. */
function dayHalf(t: readonly Token[], j: number): { half: 'am' | 'pm'; j: number; wide?: true } | null {
  if (eq(t[j], 'am', 'pm')) return { half: t[j]!.w as 'am' | 'pm', j: j + 1 };
  if (eq(t[j], 'a', 'p') && seq(t, j + 1, '.', 'm')) return { half: t[j]!.w === 'a' ? 'am' : 'pm', j: j + 3 + (eq(t[j + 3], '.') && t[j + 3]!.glued ? 1 : 0) };
  if (eq(t[j], 'du', 'le') && eq(t[j + 1], 'mat', 'matin')) return { half: 'am', j: j + 2, ...(eq(t[j], 'le') ? { wide: true as const } : {}) };
  if ((eq(t[j], 'du') || (eq(t[j], 'le') && Number(t[j - 2]?.w ?? 0) >= 5)) && eq(t[j + 1], 'soir')) return { half: 'pm', j: j + 2 };
  if (eq(t[j], 'de') && eq(t[j + 1], 'l') && eq(t[j + 2], 'aprem', 'apres')) return { half: 'pm', j: j + (eq(t[j + 3], 'midi') ? 4 : 3) };
  if (seq(t, j, 'in', 'the') && eq(t[j + 2], 'morning')) return { half: 'am', j: j + 3, wide: true };
  if (seq(t, j, 'in', 'the') && eq(t[j + 2], 'afternoon', 'evening')) return { half: 'pm', j: j + 3, wide: true };
  return null;
}

/** `strong`: the word before announces a time, so "at 9" or "9 30" are times too. */
function clock(t: readonly Token[], i: number, strong: boolean): Read | null {
  if (eq(t[i], 'noon', 'midday', 'midi')) {
    const half = eq(t[i + 1], 'et') && eq(t[i + 2], 'demi', 'demie') ? 30 : eq(t[i + 1], 'et') && eq(t[i + 2], 'quart') ? 15 : 0;
    return { clock: [[720 + half, 0]], j: i + (half ? 3 : 1) };
  }
  if (eq(t[i], 'midnight', 'minuit')) {
    const half = eq(t[i + 1], 'et') && eq(t[i + 2], 'demi', 'demie') ? 30 : eq(t[i + 1], 'et') && eq(t[i + 2], 'quart') ? 15 : 0;
    if (seq(t, i + 1, 'and', 'a', 'half')) return { clock: [[DAY + 30, 0]], j: i + 4 };
    const past = half ? null : number(t, i + 1);
    if (past && past.n >= 5 && past.n < 60 && Number.isInteger(past.n) && !NOT_CLOCK.has(t[past.j]?.w ?? '')) return { clock: [[DAY + past.n, 0]], j: past.j };
    return { clock: [[DAY + half, 0]], j: i + (half ? 3 : 1) };
  }
  // half past nine, quarter to five, ten past six
  const lead = eq(t[i], 'half') ? 30 : eq(t[i], 'quarter') ? 15 : number(t, i)?.n;
  const k = eq(t[i], 'half', 'quarter') ? i + 1 : number(t, i)?.j ?? i + 1;
  if (lead !== undefined && lead < 60 && eq(t[k], 'past', 'to', 'after') && (eq(t[i], 'half', 'quarter') || (eq(t[k], 'past') && lead % 5 === 0))) {
    const h = number(t, k + 1);
    if (h && h.n >= 1 && h.n <= 12) {
      const half = dayHalf(t, h.j), minutes = eq(t[k], 'to') ? h.n * 60 - lead : h.n * 60 + lead;
      const c = clockOf(Math.floor(minutes / 60) || 12, minutes % 60, half?.half ?? 'free');
      if (c) return { clock: c, j: half?.j ?? h.j };
    }
  }
  // "At half 4": half past four, as the English say it.
  if (eq(t[i], 'half') && eq(t[i - 1], 'at', 'around', 'about', 'by', 'til', 'till', 'until', 'from', 'to', 'since', 'before', 'after')) {
    const h = number(t, i + 1), half = h && dayHalf(t, h.j);
    if (h && Number.isInteger(h.n) && h.n >= 1 && h.n <= 12 && !NOT_CLOCK.has(t[h.j]?.w ?? '') && !HOUR.has(t[h.j]?.w ?? '')) { const c = clockOf(h.n, 30, half?.half ?? 'free'); if (c) return { clock: c, j: half?.j ?? h.j }; }
  }
  const h = number(t, i);
  if (!h || h.n > 24) return null;
  const raw = t[i]!.kind === 'number' ? t[i]!.w : null;
  // "8.30" and "8,30"
  if (raw && /[.,]/.test(raw)) {
    const [a, b] = raw.split(/[.,]/) as [string, string];
    const half = dayHalf(t, h.j);
    if (b.length !== 2 || Number(b) > 59 || (!strong && !half)) return null;
    const c = clockOf(Number(a), Number(b), half?.half ?? 'free');
    return c && { clock: c, j: half?.j ?? h.j };
  }
  if (!Number.isInteger(h.n)) return null;
  const finish = (minutes: number, j: number, style: 'fr' | 'free' | '24', amb?: number): Read | null => {
    const half = dayHalf(t, j), c = clockOf(h.n, minutes, half?.half ?? style);
    return c && { clock: c, j: half?.j ?? j, ...(amb !== undefined && (!half || (half.wide && h.n <= 4)) ? { amb } : {}) };
  };
  if (raw && eq(t[h.j], ':') && t[h.j]!.glued && t[h.j + 1]?.kind === 'number' && t[h.j + 1]!.w.length === 2) return finish(Number(t[h.j + 1]!.w), h.j + 2, raw.length === 2 && raw.startsWith('0') ? '24' : 'free');
  if (eq(t[h.j], 'h') && (raw !== null)) {
    const m = t[h.j + 1];
    const minutes = m?.kind === 'number' && (m.glued || /^[0-5]\d$/.test(m.w)) && Number.isInteger(Number(m.w)) && !NOT_CLOCK.has(t[h.j + 2]?.w ?? '') ? Number(m.w) : null;
    if (minutes !== null && minutes > 59) return null;
    return finish(minutes ?? 0, h.j + (minutes === null ? 1 : 2), 'fr', h.n * 60 + (minutes ?? 0));
  }
  if (eq(t[h.j], 'heure', 'heures')) {
    let j = h.j + 1, m = 0;
    if (eq(t[j], 'et') && eq(t[j + 1], 'demi', 'demie')) { m = 30; j += 2; } else if (eq(t[j], 'et') && eq(t[j + 1], 'quart')) { m = 15; j += 2; }
    else if (eq(t[j], 'moins')) { const less = eq(t[j + 1], 'le') ? 15 : number(t, j + 1)?.n; if (less) { const c = clockOf(h.n - 1, 60 - less, 'fr'); return c && { clock: c, j: eq(t[j + 1], 'le') ? j + 3 : number(t, j + 1)!.j }; } }
    else if (eq(t[j], 'pile')) j++;
    else { const x = number(t, j); if (x && x.n >= 5 && x.n < 60 && Number.isInteger(x.n) && !NOT_CLOCK.has(t[x.j]?.w ?? '') && !eq(t[x.j], ':')) { m = x.n; j = x.j; } }
    return finish(m, j, 'fr', h.n * 60 + m);
  }
  if (eq(t[h.j], 'o') && eq(t[h.j + 1], 'clock')) return finish(0, h.j + 2, 'free');
  const direct = dayHalf(t, h.j);
  if (direct && h.n <= 12 && h.n > 0) return finish(0, h.j, 'free');
  // "9 30", "nine thirty"
  const m = number(t, h.j);
  if (m && h.n > 0 && Number.isInteger(m.n) && m.n >= 10 && m.n < 60 && (t[h.j]!.kind !== 'number' || /^\d\d$/.test(t[h.j]!.w)) && !NOT_CLOCK.has(t[m.j]?.w ?? '') && !eq(t[m.j], ':', 'h', '/', '€', '%')) {
    const half = dayHalf(t, m.j);
    if (strong || half) return finish(m.n, m.j, 'free');
  }
  const next = t[h.j];
  // "From ten until one", never "until one of them called".
  const one = raw === null && h.n === 1 && t[i]!.w === 'one' && eq(t[i - 1], 'until', 'till', 'til', 'to', 'at') && (next === undefined || next.kind === 'sign' || eq(next, 'and', 'then', 'in', 'i', 'we', 'but', 'so', 'with', 'after', 'because'));
  if (strong && (raw !== null || h.n > 1 || one) && !(next && (NOT_CLOCK.has(next.w) || ['/', '%', '€', '$', '+'].includes(next.w) || (next.w === ':' && next.glued && t[h.j + 1]?.kind === 'number' && t[h.j + 1]!.glued)))) { const r = finish(0, h.j, 'free'); return r && { ...r, unmarked: true }; }
  return null;
}

function length(t: readonly Token[], i: number): { minutes: number; j: number; vague?: boolean } | null {
  let k = i;
  if (eq(t[k], 'a', 'an', 'une', 'un')) {
    if (eq(t[k + 1], 'half') && HOUR.has(t[k + 2]?.w ?? '')) return { minutes: 30, j: k + 3 };
    if (eq(t[k + 1], 'demi', 'demie') && HOUR.has(t[k + 2]?.w ?? '')) return { minutes: 30, j: k + 3 };
    if (eq(t[k + 1], 'quart') && eq(t[k + 2], 'd') && HOUR.has(t[k + 3]?.w ?? '')) return { minutes: 15, j: k + 4 };
    if (eq(t[k + 1], 'quarter') && eq(t[k + 2], 'of') && HOUR.has(t[k + 4]?.w ?? '')) return { minutes: 15, j: k + 5 };
    if (eq(t[k + 1], 'couple') && HOUR.has(t[eq(t[k + 2], 'of') ? k + 3 : k + 2]?.w ?? '')) return { minutes: 120, j: k + (eq(t[k + 2], 'of') ? 4 : 3), vague: true };
    if (eq(t[k + 1], 'few') && HOUR.has(t[k + 2]?.w ?? '')) return { minutes: 180, j: k + 3, vague: true };
    if (eq(t[k + 1], 'good', 'full', 'whole', 'solid', 'bonne', 'petite', 'grosse') && HOUR.has(t[k + 2]?.w ?? '')) k += 1;
    if (HOUR.has(t[k + 1]?.w ?? '')) {
      let j = k + 2, m = 60;
      if (eq(t[j], 'and') && eq(t[j + 1], 'a') && eq(t[j + 2], 'half')) { m = 90; j += 3; } else if (eq(t[j], 'and') && eq(t[j + 1], 'a') && eq(t[j + 2], 'quarter')) { m = 75; j += 3; }
      else if (eq(t[j], 'et') && eq(t[j + 1], 'demi', 'demie')) { m = 90; j += 2; } else if (eq(t[j], 'et') && eq(t[j + 1], 'quart')) { m = 75; j += 2; }
      else { const x = number(t, eq(t[j], 'and', 'et') ? j + 1 : j); if (x && x.n >= 5 && x.n < 60 && (MIN.has(t[x.j]?.w ?? '') || !NOT_CLOCK.has(t[x.j]?.w ?? '')) && (MIN.has(t[x.j]?.w ?? '') || t[i]!.w === 'une')) { m = 60 + x.n; j = MIN.has(t[x.j]?.w ?? '') ? x.j + 1 : x.j; } }
      return { minutes: m, j };
    }
  }
  if (eq(t[i], 'half') && eq(t[i + 1], 'an', 'a') && HOUR.has(t[i + 2]?.w ?? '')) return { minutes: 30, j: i + 3 };
  if (eq(t[i], 'half', 'demi', 'demie') && HOUR.has(t[i + 1]?.w ?? '')) return { minutes: 30, j: i + 2 };
  if (eq(t[i], 'trois') && eq(t[i + 1], 'quart', 'quarts') && eq(t[i + 2], 'd') && HOUR.has(t[i + 3]?.w ?? '')) return { minutes: 45, j: i + 4 };
  if (eq(t[i], 'quelques') && HOUR.has(t[i + 1]?.w ?? '')) return { minutes: 180, j: i + 2, vague: true };
  const n = number(t, i);
  if (!n) return null;
  let j = n.j;
  // "4 x 25 min"
  if (n.n >= 2 && n.n <= 12 && eq(t[j], 'x', 'fois', 'times', '*')) { const each = number(t, j + 1); if (each && each.n >= 5 && each.n <= 120 && MIN.has(t[each.j]?.w ?? '')) return { minutes: n.n * each.n, j: each.j + 1 }; if (each && each.n >= 1 && each.n <= 3 && (HOUR.has(t[each.j]?.w ?? '') || eq(t[each.j], 'h'))) return { minutes: n.n * each.n * 60, j: each.j + 1 }; }
  if (eq(t[j], 'good', 'full', 'long', 'solid', 'bonnes', 'petites', 'grosses', 'longues', 'bonne', 'petite')) j++;
  if (eq(t[j], 'pomodoro', 'pomodoros', 'pomo', 'pomos') && Number.isInteger(n.n) && n.n >= 1 && n.n <= 16) return { minutes: 25 * n.n, j: j + 1, vague: true };
  if (MIN.has(t[j]?.w ?? '') && n.n <= 600) return { minutes: Math.round(n.n), j: j + 1 };
  if (eq(t[j], 'and') && eq(t[j + 1], 'a') && eq(t[j + 2], 'half') && HOUR.has(t[j + 3]?.w ?? '')) return { minutes: n.n * 60 + 30, j: j + 4 };
  if (HOUR.has(t[j]?.w ?? '') || (eq(t[j], 'h') && t[i]!.kind === 'number')) {
    if (n.n > 16) return null;
    j++;
    if (eq(t[j], 'and') && eq(t[j + 1], 'a') && eq(t[j + 2], 'half')) return { minutes: n.n * 60 + 30, j: j + 3 };
    if (eq(t[j], 'et') && eq(t[j + 1], 'demi', 'demie')) return { minutes: n.n * 60 + 30, j: j + 2 };
    if (eq(t[j], 'et') && eq(t[j + 1], 'quart')) return { minutes: n.n * 60 + 15, j: j + 2 };
    const m = number(t, eq(t[j], 'and', 'et') ? j + 1 : j);
    if (m && Number.isInteger(m.n) && m.n < 60 && (MIN.has(t[m.j]?.w ?? '') || (m.n >= 5 && !eq(t[j], 'and', 'et') && t[m.j - 1]!.kind === 'number' && !NOT_CLOCK.has(t[m.j]?.w ?? '') && !eq(t[m.j], 'h', '/', '-', '€') && !(eq(t[m.j], ':') && t[m.j + 1]?.kind === 'number' && t[m.j + 1]!.glued)))) return { minutes: Math.round(n.n * 60 + m.n), j: MIN.has(t[m.j]?.w ?? '') ? m.j + 1 : m.j };
    return { minutes: Math.round(n.n * 60), j };
  }
  return null;
}

const MOMENTS: Record<string, Moment> = table({ manger: 'lunch', eating: 'lunch', lunch: 'lunch', lunchtime: 'lunch', dejeuner: 'lunch', dinner: 'dinner', diner: 'dinner', supper: 'dinner', souper: 'dinner', breakfast: 'breakfast', class: 'class', classes: 'class', school: 'class', cours: 'class', lycee: 'class', lectures: 'class', lesson: 'class', lecture: 'class', lessons: 'class', bed: 'bed', bedtime: 'bed', sleep: 'bed', sleeping: 'bed', dormir: 'bed', coucher: 'bed', waking: 'wake', reveil: 'wake' });
function moment(t: readonly Token[], i: number): { m: Moment; j: number } | null {
  let k = i;
  while (eq(t[k], 'the', 'le', 'la', 'les', 'my', 'mon', 'mes', 'going', 'to', 'me', 'l', 'de', 'd')) k++;
  if (eq(t[k], 'petit', 'ptit') && eq(t[k + 1], 'dej', 'dejeuner')) return { m: 'breakfast', j: k + 2 };
  const m = MOMENTS[t[k]?.w ?? ''];
  return m ? { m, j: k + 1 } : null;
}
const PARTS: Record<string, Time['part']> = table({ morning: 'morning', matin: 'morning', mat: 'morning', matinee: 'morning', afternoon: 'afternoon', aprem: 'afternoon', arvo: 'afternoon', evening: 'evening', night: 'evening', soir: 'evening', soiree: 'evening', day: 'day', journee: 'day' });

function part(t: readonly Token[], i: number): Time | null {
  const word = (k: number): { p: Time['part']; j: number } | null => {
    if (eq(t[k], 'apres') && eq(t[k + 1], 'midi')) return { p: 'afternoon', j: k + 2 };
    const p = PARTS[t[k]?.w ?? ''];
    return p ? { p, j: k + 1 } : null;
  };
  let full = false, k = i;
  if (eq(t[k], 'all', 'whole', 'entire')) { full = true; k++; } else if (eq(t[k], 'the') && eq(t[k + 1], 'whole', 'entire')) { full = true; k += 2; }
  else if (eq(t[k], 'toute', 'tout')) { full = true; k++; }
  else if (!(eq(t[k], 'this', 'ce', 'cet', 'cette', 'in', 'the', 'le', 'l', 'dans', 'la', 'at', 'during', 'pendant', 'en', 'du'))) {
    if (eq(t[k], 'tonight')) return { i, j: i + 1, part: 'evening' };
    // "matin : maths, après-midi : physique", "morning maths, evening gym"
    const bare = word(k), after = bare ? t[bare.j] : undefined;
    if (bare && bare.p !== 'day' && t[i]!.w !== 'night' && (i === 0 || (t[i - 1]!.kind !== 'word' && t[i - 1]!.kind !== 'number')) && (eq(after, ':', '-') || (after?.kind === 'word' && t[i]!.w !== 'soiree' && !eq(after, 'run', 'routine', 'session', 'walk', 'class', 'was', 'etait')))) return { i, j: eq(after, ':', '-') ? bare.j + 1 : bare.j, part: bare.p!, leansRight: true };
    return null;
  }
  while (eq(t[k], 'this', 'ce', 'cet', 'cette', 'in', 'dans', 'at', 'during', 'pendant', 'en', 'du', 'the', 'la', 'le', 'l', 'ma', 'my', 'fin', 'debut', 'milieu', 'late', 'early', 'd', 'de', 'long')) k++;
  const w = word(k);
  if (!w || (w.p === 'day' && !full)) return null;
  return { i, j: w.j, part: w.p!, ...(full ? { full } : {}) };
}

const PM_ALL = (c: Clock): Clock => (c.length > 1 ? [[c[1]![0], 0], [c[0]![0], 2]] : c);

/** Finds every time in the words. `free[i]` = the word is not already something else. */
export function findTimes(t: readonly Token[], free: readonly boolean[]): Time[] {
  const out: Time[] = [];
  let i = 0;
  while (i < t.length) {
    const found = free[i] ? timeAt(t, i) : null;
    if (found && Array.from({ length: found.j - i }, (_, k) => free[i + k]).every(Boolean)) { out.push(found); i = found.j; } else i++;
  }
  return out;
}

function timeAt(t: readonly Token[], i: number): Time | null {
  let k = i, vague = false, prep = '';
  const about = (): void => {
    for (;;) {
      if (seq(t, k, 'au', 'moins') || seq(t, k, 'au', 'minimum') || seq(t, k, 'au', 'total')) k += 2; else if (seq(t, k, 'a', 'peu', 'pres')) { vague = true; k += 3; } else if (seq(t, k, 'more', 'or', 'less')) { vague = true; k += 3; } else if (seq(t, k, 'plus', 'ou', 'moins')) { vague = true; k += 3; }
      else if (ABOUT.has(t[k]?.w ?? '')) { vague = true; if (t[k]!.w === 'vers') prep ||= 'at'; k += t[k]!.w === 'peut' && eq(t[k + 1], 'etre') ? 2 : 1; } else return;
    }
  };
  // "after lunch", "until dinner", "pendant le cours"
  const rel = eq(t[k], 'after', 'apres') ? 'after' : eq(t[k], 'before', 'avant') ? 'before' : eq(t[k], 'until', 'till', 'til', 'jusqu', 'jusque') ? 'until' : eq(t[k], 'during', 'pendant') ? 'during' : null;
  if (rel) {
    const from = k + 1 + (rel === 'until' && eq(t[k + 1], 'a', 'au') ? 1 : 0);
    const m = moment(t, from);
    // "après déjeuner 12h30-13h30": here "après" only means "then".
    const then = m && rel === 'after' && (m.m !== 'class' || eq(t[k], 'apres')) && ['lunch', 'dinner', 'breakfast', 'class'].includes(m.m) ? timeAt(t, m.j) : null;
    if (m && !(then && !then.leansRight && ((then.from && then.to) || (eq(t[k], 'apres') && (then.from || (then.minutes !== undefined && /* "maths 1h, après cours 2h" says then; "maths après les cours 1h" says after */ (i === 0 || t[i - 1]!.kind !== 'word' || HOUR.has(t[i - 1]!.w) || MIN.has(t[i - 1]!.w) || eq(t[i - 1], 'h', 'et', 'puis')))))))) return { i, j: m.j, [rel]: m.m };
    if (m) return null;
    // "avant de dormir vers 23h"

  }
  // "in bed after an hour of reading"
  if (eq(t[i], 'after', 'apres')) { const l = length(t, i + 1); if (l && eq(t[l.j], 'of', 'de', 'd') && !clock(t, l.j + 1, true)) return { i, j: l.j, minutes: l.minutes, leansRight: true }; if (l && l.minutes <= 300 && eq(t[l.j], 'with', 'avec') && eq(t[l.j + 1], 'my', 'mon', 'ma', 'the', 'le', 'la', 'a', 'un', 'une') && /^(tutor|teacher|prof|professeur|coach)$/.test(t[l.j + 2]?.w ?? '')) return { i, j: l.j, minutes: l.minutes }; }
  // "the whole lesson", "pendant tout le cours"
  const whole0 = eq(t[i], 'pendant', 'during') ? i + 1 : eq(t[i], 'the') ? i + 1 : i;
  if (eq(t[whole0], 'whole', 'entire', 'tout', 'toute')) { const m = moment(t, whole0 + 1); if (m?.m === 'class') return { i, j: m.j, during: 'class' }; }
  // "nuit de 8h", "dormi 7h": a length, never an hour of the day
  if (/^(nuit|dormi|dors|dort)$/.test(t[i - 1]?.w ?? '')) { const l = length(t, eq(t[i], 'de', 'd') ? i + 1 : i); if (l && l.minutes >= 60 && l.minutes <= 900 && !(eq(t[l.j], 'a', '-', 'to', 'jusqu') && clock(t, l.j + 1, true))) return { i, j: l.j, minutes: l.minutes }; }
  const p = part(t, i);
  if (p) return p;
  // "après-midi en famille"
  if (eq(t[i], 'apres') && eq(t[i + 1], 'midi')) return { i, j: i + 2, part: 'afternoon' };

  about();
  const start = k;
  if (eq(t[k], 'from', 'de', 'des', 'between', 'entre', 'since', 'depuis', 'starting')) { prep = eq(t[k], 'since', 'depuis') ? 'since' : eq(t[k], 'between', 'entre') ? 'between' : 'from'; k++; if (eq(t[k - 1], 'starting') && eq(t[k], 'at', 'from', 'around')) k++; }
  else if (eq(t[k], 'at', 'a', 'au')) { prep = 'at'; k++; }
  else if (eq(t[k], 'by')) { prep = 'until'; k++; }
  else if (eq(t[k], 'until', 'till', 'til')) { prep = 'until'; k++; }
  else if (eq(t[k], 'jusqu', 'jusque')) { prep = 'until'; k += eq(t[k + 1], 'a', 'au', 'aux', 'vers') ? 2 : 1; }
  else if (eq(t[k], 'before', 'avant')) { prep = 'until'; vague = true; k++; }
  else if (eq(t[k], 'after', 'apres')) { prep = 'after'; vague = true; k++; }
  else if (eq(t[k], 'for', 'pendant', 'during', 'durant', 'pour')) { prep = 'for'; k++; }
  about();
  while (eq(t[k], 'the', 'les', 'last') && prep) k++;

  // "de" and "a" are everywhere in French: they need a real time after them.
  const weak = eq(t[start], 'de', 'des', 'a', 'au', 'for', 'pour', 'like') || prep === '';
  const lengthFirst = prep === 'for' ? length(t, k) : null;
  if (lengthFirst) return { i, j: lengthFirst.j, minutes: lengthFirst.minutes, ...(vague || lengthFirst.vague ? { vague: true } : {}), ...(eq(t[lengthFirst.j], 'of', 'de', 'd') && !clock(t, lengthFirst.j + 1, true) ? { leansRight: true } : {}) };
  // "the guitar for 20 min and the piano for 10"
  if (prep === 'for') { const n = number(t, k); return n && n.n >= 5 && n.n <= 90 && n.n % 5 === 0 && (t[n.j] === undefined || t[n.j]!.kind === 'sign') && t.slice(Math.max(0, i - 12), i).some((x) => MIN.has(x.w)) ? { i, j: n.j, minutes: n.n } : null; }

  // "gym around 8 for an hour", "maths 2-4", "lectures 9-3pm"
  const soon = number(t, k), after = soon ? t[soon.j] : undefined, whole = prep === '' && soon !== null && Number.isInteger(soon.n) && soon.n >= 1 && soon.n <= 24;
  const like = eq(t[start - 1], 'like', 'genre');
  const loose = whole && vague && (!like || after === undefined || /^([.,;!?]|for|then|and|i|we|until|to|later|after|but|with|pendant|pour|puis|et|j|je|did|was|had|went|ensuite|apres|jusqu)$/.test(after.w));
  const isRange = whole && eq(after, '-', 'to') && (() => { const b = clock(t, soon.j + 1, true), end = b ? (b.clock[0]![0] / 60) % 24 : 0; return b !== null && (!b.unmarked || end > soon.n % 12 || (soon.n >= 9 && soon.n <= 12 && end >= 1 && end <= 6 && !t.slice(Math.max(0, i - 4), i).some((x) => /^(won|win|lost|loss|beat|drew|score|final|gagne|perdu|battu|match|game|set)$/.test(x.w))) || (soon.n >= 6 && eq(after, 'to') && end !== soon.n) || /* "classes 8-4" */ (soon.n >= 6 && soon.n <= 8 && end >= 1 && end <= 6 && /^(class|classes|school|uni|college|lectures?|cours|ecole|lycee|fac|work|worked|working|shift|job|office|bosse|travaille|taf|boulot|bureau|stage|internship)$/.test(t[start - 1]?.w ?? ''))); })();
  // "bed 10 45", "up 7"
  const body = whole && /^(bed|couche|couchee|leve|levee|lever|reveil|reveille|reveillee|up|wake|woke|dodo|lit|coucher)$/.test(t[i - 1]?.w ?? '') && (after === undefined || after.kind !== 'word' || (clock(t, k, true)?.j ?? 0) > soon.j);
  // "wake up 6.45"
  const dotted = prep === '' && t[k]?.kind === 'number' && /^\d\d?[.,][0-5]\d$/.test(t[k]!.w) && /^(up|wake|woke|bed|leve|levee|reveil|reveille|reveillee|couche|couchee|dodo)$/.test(t[i - 1]?.w ?? '');
  // "dinner 7 30", "it's 6 now"
  const spaced = whole && soon.n >= 5 && after?.kind === 'number' && /^[1-5][05]$/.test(after.w) && !NOT_CLOCK.has(t[soon.j + 1]?.w ?? '') && t[i - 1]?.kind === 'word' && !eq(t[soon.j + 1], ':', '€', '%', '/');
  const ish = whole && (eq(after, 'ish') || spaced || (eq(t[i - 1], 's', 'est') && eq(after, 'now', 'maintenant')));
  const a = clock(t, k, prep !== '' || loose || isRange || body || ish || dotted);
  if (a && eq(t[a.j], 'ish')) { vague = true; a.j++; }
  if (a) {
    // A range?
    let j = a.j;
    const dash = eq(t[j], '-'), word = eq(t[j], 'to', 'till', 'til', 'until', 'a', 'jusqu') || (prep === 'between' && eq(t[j], 'and', 'et')) || (eq(t[j], 'and', 'et') && eq(t[j + 1], 'until', 'till', 'jusqu'));
    if (dash || word) {
      j++;
      if (eq(t[j - 1], 'jusqu') || (eq(t[j - 1], 'and', 'et') && !(prep === 'between'))) j += eq(t[j], 'a', 'au') ? 1 : eq(t[j], 'until', 'till') ? 1 : eq(t[j], 'jusqu') ? 2 : 0;
      while (ABOUT.has(t[j]?.w ?? '')) { vague = true; j++; }
      const b = clock(t, j, true);
      const certain = !a.unmarked || (b && !b.unmarked) || prep === 'from' || prep === 'between' || prep === 'at' || isRange || loose;
      if (b && certain) {
        // "muscu 1h15 à 18h": one hour and a quarter, at 18:00.
        if (prep === '' && a.amb !== undefined && a.amb <= 240 && word && t[j - 1]?.w === 'a' && b.clock[0]![0] - a.amb > 480) return { i, j: a.j, minutes: a.amb, ...(vague ? { vague: true } : {}) };
        // "2 to 4pm": the pm counts for both.
        const both = a.clock.length > 1 && b.clock.length === 1 && b.clock[0]![0] >= 720 && a.clock[1]![0] < b.clock[0]![0] ? PM_ALL(a.clock) : a.clock;
        return { i, j: b.j, from: both, to: b.clock, ...(vague ? { vague: true } : {}) };
      }
    }
    // "physique 10h 12h", "muscu 17h 18h30": two hours in a row are a start and an end.
    if (!a.unmarked && !/^(leve|levee|reveil|reveille|reveillee|debout|up|woke|couche|couchee|bed)$/.test(t[i - 1]?.w ?? '') && t[a.j]?.kind === 'number') {
      const b = clock(t, a.j, false), first = a.clock[0]![0], second = b?.clock.find(([m]) => m > first)?.[0];
      if (b && !b.unmarked && (eq(t[a.j + 1], 'h', ':', 'am', 'pm')) && second !== undefined && second - first <= 600 && second - first >= 10 && (first >= 360 || a.amb === undefined)) return { i, j: b.j, from: a.clock, to: b.clock, ...(vague ? { vague: true } : {}) };
    }
    // "2h" alone is a length, "at 2h" is a time.
    const say = length(t, k);
    const isLength = a.amb !== undefined && say !== null && (prep === '' ? a.amb <= 330 || eq(t[say.j], 'of', 'de', 'd') : eq(t[start], 'de') && a.amb <= 300 && !eq(t[a.j], 'a', '-'));
    // "couché 1h", "dodo 1h30": one in the morning, not one hour.
    const bedtime = isLength && prep === '' && say!.minutes >= 60 && /^(couche|couchee|coucher|dodo|lit|bed)$/.test(t[i - 1]?.w ?? '') && !/^(stayed|stay|in|reste|restee|traine)$/.test(t[i - 2]?.w ?? '') && (t[say!.j] === undefined || t[say!.j]!.kind === 'sign');
    // "Home 2h in the morning", "bed 1h le matin": nobody sleeps or comes home for one hour in the morning.
    const wide = isLength && prep === '' && dayHalf(t, say!.j), night = wide && wide.wide && /^(couche|couchee|coucher|dodo|lit|bed|asleep|home|back|rentre|rentree|endormi|endormie)$/.test(t[i - 1]?.w ?? '');
    if (isLength && !bedtime && !night) return { i: prep === '' ? i : k, j: say.j, minutes: say.minutes, ...(vague ? { vague: true } : {}), ...(eq(t[say.j], 'of', 'de', 'd') && !clock(t, say.j + 1, true) ? { leansRight: true } : {}) };
    const soft = vague ? { vague: true } : {};
    if (prep === 'until') return { i, j: a.j, to: a.clock, ...soft };
    if (prep === 'after') return { i, j: a.j, from: a.clock, vague: true };
    if (prep === 'from' && weak && a.unmarked) return null;
    // "from 5pm for 2 hours"
    return { i, j: a.j, from: a.clock, ...soft };
  }
  const l = length(t, k);
  if (l && (prep === '' || (prep === 'from' && weak) || prep === 'at')) return { i: prep === '' ? i : k, j: l.j, minutes: l.minutes, ...(vague || l.vague ? { vague: true } : {}), ...(eq(t[l.j], 'of', 'de', 'd') && !clock(t, l.j + 1, true) ? { leansRight: true } : {}) };
  return null;
}
/** After "no wait": a bare number can be the corrected time. */
export function bareAt(t: readonly Token[], i: number): { clock: Clock; n: number; j: number; length: number | null } | null {
  const c = clock(t, i, true), l = length(t, i), n = number(t, i);
  return c || l ? { clock: c?.clock ?? [], n: n?.n ?? 0, j: Math.max(c?.j ?? 0, l?.j ?? 0), length: l?.minutes ?? null } : null;
}
/** Every short form a time can take, so that "mins" is never "repaired" into another word. */
export const UNIT_WORDS = [...MIN, ...HOUR, ...NOT_CLOCK, ...ABOUT, ...Object.keys(MOMENTS), ...Object.keys(PARTS)];
