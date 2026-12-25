// "On holiday until thursday", "en vacances pour une semaine": days that are not like the others. The words arrive without accents and apostrophes.
import { DICTIONARY, match } from './lexicon.ts';
import type { Away, Stop } from './types.ts';
import { table } from './text.ts';

const DAYS: Record<string, number> = table({ monday: 1, mon: 1, lundi: 1, tuesday: 2, tue: 2, tues: 2, mardi: 2, wednesday: 3, wed: 3, mercredi: 3, thursday: 4, thu: 4, thurs: 4, jeudi: 4, friday: 5, fri: 5, vendredi: 5, saturday: 6, sat: 6, samedi: 6, sunday: 7, sun: 7, dimanche: 7 });
const COUNT: Record<string, number> = table({ a: 1, an: 1, one: 1, un: 1, une: 1, two: 2, deux: 2, three: 3, trois: 3, four: 4, quatre: 4, five: 5, cinq: 5, six: 6, seven: 7, sept: 7, ten: 10, dix: 10, quinze: 15 });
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

/** Only with a reason of health near it: "no gym for 2 weeks" alone is what I did, or did not do. */
const HEALTH = /\b(?:doctors?|doc|gp|physio|physiotherapist|surgeons?|surgery|operation|operated|hospital|medical|medecins?|docteur|toubib|kine|osteo|chirurgien|hopital|orders|interdit|interdite|interdiction|forbidden|forbade|forbids|banned|not allowed|arret|platre|cast|crutches|bequilles|injured|injury|blesse|blessee|blessure|fracture|fractured|broken|broke my|casse|sprained|sprain|entorse|torn|tendinite|tendinitis|dechirure|concussion|commotion)\b/;
const STOPPED = '(?:no|not|don t|can t|cannot|shouldn t|stop|stopped|pas(?: de| le droit de faire(?: de| du| d)?)?|plus de|plus le droit de|aucun|zero|arret(?: de| du| le)?|arrete[rz]?(?: le| la| de)?|interdit(?: e)?(?: le| la| de| du| d)?|interdiction(?: de)?|forbidden|forbade me|banned|allowed) (?:from |to |any |all |more |do |doing |play |playing |faire |le |la |les |l |du |de |d |jouer |au |a )*';
const FOR = '(?:for|pour|pendant|durant) (?:the |a |les |at least |au moins )?(?:next |full |whole |prochaine?s? )?(\\w+) (days?|weeks?|months?|jours?|semaines?|mois)';
const ALL = /^(?:sports?|exercis(?:e|es|ing)|exercices?|training|train|work(?:ing)? ?outs?|physical activity|activite physique|efforts?)\b/;

export function stopOf(words: string): Stop | null {
  if (!HEALTH.test(words)) return null;
  for (const part of words.split(/ ?[.;!?\n] ?/)) for (const said of part.matchAll(new RegExp(`\\b${STOPPED}`, 'g'))) {
    const rest = part.slice(said.index + said[0].length), named = rest.split(' '), sense = match(DICTIONARY, named, 0)?.sense, sport = ALL.test(rest) ? null : sense?.k === 'act' && sense.a === 'sport' ? sense.sport ?? null : sense?.k === 'fork' ? [sense.fr, sense.en].flatMap((x) => (x?.k === 'act' && x.sport ? [x.sport] : []))[0] : undefined; if (sport === undefined) continue;
    const near = rest.split(' ').slice(0, 14).join(' '), until = new RegExp(`\\b${UNTIL}`).exec(near), lasting = new RegExp(`\\b${FOR}`).exec(near) ?? (/\barret\b/.test(said[0]) ? /\b(\w+) (days?|weeks?|months?|jours?|semaines?|mois)\b/.exec(near) : null);
    if (until) { const w = until[1]!; if (DAYS[w]) return { sport, days: null, weekday: DAYS[w]!, date: null }; const n = Number(w); if (n >= 1 && n <= 31) return { sport, days: null, weekday: null, date: n }; }
    if (lasting) { const n = COUNT[lasting[1]!] ?? Number(lasting[1]), unit = lasting[2]!; if (n >= 1 && n <= 90) return { sport, days: Math.min(180, /week|semaine/.test(unit) ? n * 7 : /month|mois/.test(unit) ? n * 30 : n), weekday: null, date: null }; }
  }
  return null;
}
/** "I can train again", "je peux reprendre le sport": the stop is over. */
const AGAIN = /\b(?:(?:can|allowed to|cleared to|ok to|okay to) (?:do |play |go )?(?:sports?|train|exercise|run|running|climb|swim|play|work out|back to (?:sports?|training|the gym)|start)(?: \w+){0,2} again|(?:can|allowed to|cleared to|ok to) (?:restart|resume|get back to|go back to|return to) (?:sports?|training|the gym|running|exercise)|back to (?:sport|sports|training) (?:at last|finally)|(?:peux|droit de|autorisee? a|feu vert pour|pouvoir) (?:enfin |de nouveau |a nouveau )?(?:reprendre|refaire)|reprise du sport)\b/;
export const sportAgain = (words: string): boolean => AGAIN.test(words) && !/\b(?:can t|cannot|not|pas|when|quand|until|jusqu) (?:\w+ ){0,4}(?:again|reprendre|refaire|restart|resume)\b/.test(words);
