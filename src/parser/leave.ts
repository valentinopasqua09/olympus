// "On holiday until thursday", "en vacances pour une semaine": days that are not like the others. The words arrive without accents and apostrophes.
import type { Away } from './types.ts';

const DAYS: Record<string, number> = { monday: 1, mon: 1, lundi: 1, tuesday: 2, tue: 2, tues: 2, mardi: 2, wednesday: 3, wed: 3, mercredi: 3, thursday: 4, thu: 4, thurs: 4, jeudi: 4, friday: 5, fri: 5, vendredi: 5, saturday: 6, sat: 6, samedi: 6, sunday: 7, sun: 7, dimanche: 7 };
const COUNT: Record<string, number> = { a: 1, an: 1, one: 1, un: 1, une: 1, two: 2, deux: 2, three: 3, trois: 3, four: 4, quatre: 4, five: 5, cinq: 5, six: 6, seven: 7, sept: 7, ten: 10, dix: 10, quinze: 15 };
const OFF = '(?:on (?:my |our |a )?(?:holidays?|vacations?|break)|holidays?|vacations?|(?:winter|summer|spring|christmas|easter|half term|school) break|half term|away(?! from)|abroad|travell?ing|on a trip|off to \\w+|off school|en (?:vacances|voyage|deplacement|week end)|vacances|a l etranger|partie? (?:en|a|au|aux|chez) \\w+|pars (?:en|a|au|aux|chez) \\w+)', DAY = Object.keys(DAYS).join('|');
const UNTIL = `(?:until|till|til|to|jusqu a|jusqu au|jusqu|jusque) (?:(?:next|the|this|le|a|au|ce) )?(${DAY}|tomorrow|demain|\\d{1,2})(?:st|nd|rd|th|er)?(?! (?:am|pm|h|min|minutes|heures|euros))`, LASTING = '(?:for|pour|pendant) (?:the |a |les )?(?:next |full |whole |prochaine?s? )?(\\w+) (days?|weeks?|jours?|semaines?)', ONE = '(?:one|une|a) (week|semaine) (?:in|en|au|a|aux) ';
/** Going somewhere else, or only no classes? */
const GONE = /\b(?:away|abroad|travell?ing|trip|train to|flight|flew|plane|airport|hotel|airbnb|camping|beach|road trip|drove to|drive to|avion|aeroport|voyage|deplacement|partie? (?:en|a|au|aux|chez)|pars (?:en|a|au|aux|chez)|etranger|plage|train pour|train vers|arrived in|arrive en|arrivee? a|in (?:spain|italy|france|greece|portugal|germany|london|paris|rome|madrid|barcelona)|en (?:espagne|italie|grece|allemagne|suisse|bretagne|corse|angleterre)|au (?:portugal|maroc|ski)|skiing|ski)\b/;
/** Somebody else's holiday, one that has not started, or one that is over. */
const NOT_NOW = /\b(?:is|s|are|was|were|est|sont|etait|he|she|they|il|elle|ils|elles)(?: \w+)? $/, MINE = /\b(?:i|we|je|on|nous)(?: \w+){0,2} (?:am|are|m|re|is|suis|sommes|est) $/, BUT_NO = /\b(?:no|not|pas|before|avant|after|apres|booked|book|reserve|reservee?|planned?|planning|prevu|countdown|days until|jours avant|want|wish|need|dream\w*|reve|envie|besoin)(?: \w+){0,3} $/;

export function leaveOf(words: string): Away | null {
  for (const part of words.split(/ ?[.;!?\n] ?/)) {
    const off = new RegExp(`\\b${OFF}\\b`).exec(part); if (!off) continue;
    const before = `${part.slice(0, off.index)}`; if ((NOT_NOW.test(before) && !MINE.test(before)) || BUT_NO.test(before)) continue;
    const rest = part.slice(off.index), until = new RegExp(`\\b${UNTIL}`).exec(rest), lasting = until ? null : new RegExp(`\\b${LASTING}`).exec(rest) ?? new RegExp(`\\b${ONE}`).exec(part), type = GONE.test(words) ? 'trip' : 'holiday';
    if (until) {
      const w = until[1]!; if (w === 'tomorrow' || w === 'demain') return { type, days: 1, weekday: null, date: null };
      if (DAYS[w]) return { type, days: null, weekday: DAYS[w]!, date: null };
      const n = Number(w); if (n >= 1 && n <= 31) return { type, days: null, weekday: null, date: n };
    }
    if (lasting) { const n = lasting[2] ? COUNT[lasting[1]!] ?? Number(lasting[1]) : 1, unit = lasting[2] ?? lasting[1]!; if (n >= 1 && n <= 60) return { type, days: /week|semaine/.test(unit) ? Math.min(60, n * 7) : n, weekday: null, date: null }; }
  }
  return null;
}
