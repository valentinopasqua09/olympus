// The day of an exam, as people write it: "on 24 november", "the 24th", "24/11", "in 5 days", "next week".
import { table } from './text.ts';
const MONTHS: readonly RegExp[] = [/^jan(v|uary|vier)?$/, /^(feb(ruary)?|fev(rier)?)$/, /^(mar(ch|s)?)$/, /^(apr(il)?|avr(il)?)$/, /^(may|mai)$/, /^(june?|juin)$/, /^(jul(y)?|juil(let)?)$/, /^(aug(ust)?|aout)$/, /^sept?(ember|embre)?$/, /^oct(ober|obre)?$/, /^nov(ember|embre)?$/, /^dec(ember|embre)?$/];
const COUNT: Record<string, number> = table({ a: 1, an: 1, one: 1, un: 1, une: 1, two: 2, deux: 2, three: 3, trois: 3, four: 4, quatre: 4, five: 5, cinq: 5, six: 6, seven: 7, sept: 7, eight: 8, huit: 8, nine: 9, neuf: 9, ten: 10, dix: 10, couple: 2, few: 3 });
export const month = (word: string): number => MONTHS.findIndex((r) => r.test(word)) + 1;
/** `days`: from today. `date`: day of the month, with its month or not. `far`: later, no exact day. */
export type When = { days: number } | { date: number; month: number | null } | 'far';
/** Reads one sentence. null: it says no date. */
export function whenSaid(sentence: string): When | null {
  const s = ` ${sentence.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9/]+/g, ' ')} `;
  const later = s.match(/ (?:in|dans) (?:about |environ |a |les )?(\w+) (?:of )?(days?|jours?|weeks?|semaines?|months?|mois) /); if (later) { const n = COUNT[later[1]!] ?? Number(later[1]); if (/^mon|^mois/.test(later[2]!)) return 'far'; if (n >= 1 && n <= 60) return { days: /^[ws]/.test(later[2]!) ? n * 7 : n }; }
  for (const m of s.matchAll(/ (\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?(?= )/g)) { const d = Number(m[1]), n = Number(m[2]); if (d >= 1 && d <= 31 && n >= 1 && n <= 12 && n !== 10 /* 8/10 is a grade */ && !/ (got|had|eu|note|grade|score|result|results)( \w+)? $/.test(s.slice(0, m.index + 1))) return { date: d, month: n }; }
  for (const m of s.matchAll(/ (\d{1,2})(?:st|nd|rd|th|er)? (?:of )?([a-z]+)(?= )/g)) if (month(m[2]!) && Number(m[1]) >= 1 && Number(m[1]) <= 31) return { date: Number(m[1]), month: month(m[2]!) };
  for (const m of s.matchAll(/ ([a-z]+) (?:the )?(\d{1,2})(?:st|nd|rd|th|er)?(?= )/g)) if (month(m[1]!) && Number(m[2]) >= 1 && Number(m[2]) <= 31 && (!/^(may|mar|sept)$/.test(m[1]!) || / (on|is) $/.test(s.slice(0, m.index + 1)))) return { date: Number(m[2]), month: month(m[1]!) };
  const alone = s.match(/ (?:the|on|on the|for the) (\d{1,2})(?:st|nd|rd|th) (?!of |time |year |floor |chapter |grade |hour )/) ?? s.match(/ (?:est|c est|sera|au|pour|decale au|reporte au) (?:le )?(\d{1,2}) $/); if (alone && Number(alone[1]) >= 1 && Number(alone[1]) <= 31) return { date: Number(alone[1]), month: null };
  if (/ (next (week|month)|(la )?semaine prochaine|(le )?mois prochain) /.test(s)) return 'far';
  for (const m of s.matchAll(/ (?:in|en|for) (early |mid |late |debut |mi |fin )?([a-z]+)(?= )/g)) if (month(m[2]!)) return 'far';
  return null;
}
