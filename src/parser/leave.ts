// "On holiday until thursday", "en vacances pour une semaine": days that are not like the others. The words arrive without accents and apostrophes.
import { DICTIONARY, DICTIONARY_WORDS, match } from './lexicon.ts';
import type { Away, Edge, Stop } from './types.ts';
import { EVERYDAY, PLAIN } from './words.ts';
import { month } from './when.ts';
import { table } from './text.ts';

const DAYS: Record<string, number> = table({ monday: 1, mon: 1, lundi: 1, tuesday: 2, tue: 2, tues: 2, mardi: 2, wednesday: 3, wed: 3, mercredi: 3, thursday: 4, thu: 4, thurs: 4, jeudi: 4, friday: 5, fri: 5, vendredi: 5, saturday: 6, sat: 6, samedi: 6, sunday: 7, sun: 7, dimanche: 7 });
const COUNT: Record<string, number> = table({ a: 1, an: 1, one: 1, un: 1, une: 1, two: 2, deux: 2, three: 3, trois: 3, four: 4, quatre: 4, five: 5, cinq: 5, six: 6, seven: 7, sept: 7, ten: 10, dix: 10, quinze: 15 });
const OFF = '(?:on (?:my |our |a )?(?:holidays?|vacations?|break)|holidays?|vacations?|(?:winter|summer|spring|christmas|easter|half term|school) break|half term|away(?! from)|abroad|travell?ing|on a trip|off to \\w+|off school|en (?:vacances|voyage|deplacement|week end)|vacances|a l etranger|partie? (?:en|a|au|aux|chez) \\w+|pars (?:en|a|au|aux|chez) \\w+)', DAY = Object.keys(DAYS).join('|');
const UNTIL = `(?:until|till|til|to|jusqu a|jusqu au|jusqu|jusque) (?:(?:next|the|this|le|a|au|ce) )?(${DAY}|tomorrow|demain|\\d{1,2})(?:st|nd|rd|th|er)?(?! (?:am|pm|h|min|minutes|heures|euros))`, LASTING = '(?:for|pour|pendant) (?:the |a |les )?(?:next |full |whole |prochaine?s? )?(\\w+) (days?|weeks?|jours?|semaines?)', ONE = '(?:one|une|a) (week|semaine) (?:in|en|au|a|aux) ';
/** Going somewhere else, or only no classes? */
const GONE = /\b(?:away|abroad|travell?ing|trip|train to|flight|flew|plane|airport|hotel|airbnb|camping|beach|road trip|drove to|drive to|avion|aeroport|voyage|deplacement|partie? (?:en|a|au|aux|chez)|pars (?:en|a|au|aux|chez)|etranger|plage|train pour|train vers|arrived in|arrive en|arrivee? a|in (?:spain|italy|france|greece|portugal|germany|london|paris|rome|madrid|barcelona)|en (?:espagne|italie|grece|allemagne|suisse|bretagne|corse|angleterre)|au (?:portugal|maroc|ski)|skiing|ski)\b/;
/** Somebody else's holiday, one that has not started, or one that is over. */
const NOT_NOW = /\b(?:is|s|are|was|were|est|sont|etait|he|she|they|il|elle|ils|elles)(?: \w+)? $/, MINE = /\b(?:i|we|je|on|nous)(?: \w+){0,2} (?:am|are|m|re|is|suis|sommes|est) $/, BUT_NO = /\b(?:no|not|pas|before|avant|after|apres|booked|book|reserve|reservee?|planned?|planning|prevu|countdown|days until|jours avant|want|wish|need|dream\w*|reve|envie|besoin)(?: \w+){0,3} $/;

const PLACES = /\b(?:london|londres|paris|rome|roma|madrid|barcelona|barcelone|lisbon|lisbonne|berlin|amsterdam|brussels|bruxelles|new york|dublin|edinburgh|manchester|geneva|geneve|milan|milano|venice|venise|florence|naples|athens|athenes|prague|vienna|vienne|budapest|lyon|marseille|bordeaux|nice|lille|nantes|toulouse|strasbourg|montpellier|rennes|grenoble|spain|italy|france|england|scotland|ireland|greece|portugal|germany|switzerland|belgium|morocco|croatia|turkey|canada|usa|states|espagne|italie|angleterre|ecosse|irlande|grece|allemagne|suisse|belgique|maroc|croatie|montagne|mountains?|mer|seaside|countryside|campagne|coast|cote|alpes|alps|pyrenees|bretagne|normandie|corse|sardinia|sicily|ski|grandparents|grands parents)\b/;
const COMMON = new Set(`${EVERYDAY} ${PLAIN}`.split(/\s+/).map((x) => x.replace(/[^a-z]/g, '')));
const PLACE = '(?:the |a |an |au |aux |a la |a l |en |chez |my |our |mes |mon |ma |un |une )*(\\w+)(?: \\w+){0,3}?', GO = [`leaving(?: for ${PLACE})?`, `visiting (?:my |the |some )?(?:family|grandparents|parents|cousins?|friends?|aunt|uncle)`, `(?:going|flying|travell?ing|driving|off|heading|trip|visit) to ${PLACE}`, `(?:i m |we re |i ll be |we ll be |i will be )?away`, 'abroad', '(?:on |my |our )?(?:holidays?|vacations?|break)', 'no (?:classes|class|school|lessons|uni|college|lectures)', `(?:pars|partons|part|partir)(?: ${PLACE})?`, '(?:en |mes |les )?vacances(?: (?:de |d |du |de la )(?:noel|paques|hiver|ete|toussaint|fevrier|printemps|ski))?', 'pas (?:de |d )?(?:cours|ecole|classes?|fac|lycee)', `(?:voyage|sejour|week ?end)(?: ${PLACE})?`].join('|');
const EDGE = `(?:(?:next |the |le |this |ce |on )?(${DAY})(?: prochain)?|(?:the |le )?(\\d{1,2})(?: ?(?:st|nd|rd|th|er))?(?: (?:of )?([a-z]{3,9}))?|([a-z]{3,9}) (?:the )?(\\d{1,2})(?: ?(?:st|nd|rd|th))?)`;
const SPAN = new RegExp(`(?:^| )(${GO})(?: (?:off|again|encore|and|,))* (?:from |du |de |on |the |entre |between |(?:avec|with) (?:my |mes |des |some |ma |mon |the )?\\w+ |, )*${EDGE} (?:to|till|til|until|through|and|et|au|a|jusqu au|jusqu a|-|jusque) (?:the )?${EDGE}(?= |$)(?! (?:am|pm|h|min|minutes|heures|euros|€|:))`), WEEK = new RegExp(`(?:^| )(${GO})(?: (?:off|again|all|for|the|toute|pendant|,))* (?:next week|la semaine prochaine|semaine prochaine)(?= |$)`);
const START = `(${DAY}|tomorrow|demain)(?: prochain)?(?: (?:morning|evening|afternoon|night|noon|matin|soir|midi|aprem))?`, HOW_LONG = '(\\w+) (days?|weeks?|nights?|jours?|semaines?|nuits?)', ON = '(?: (?:on|the|le|ce|this|next|from|starting|a partir de|des|,))*', OUT = `${GO}|going (?:skiing|camping|hiking|surfing|sailing)|(?:going|go) on (?:a )?(?:holidays?|vacation|trip)`;
/** "Je pars au ski samedi pour une semaine", "off to london on friday for 3 days", "vendredi soir jusqu'à dimanche". Then the other order: "a week in spain from saturday". */
const DEPART = new RegExp(`(?:^| )(${OUT})${ON} ${START}(?: \\w+){0,4}? (?:(?:for|pour|pendant) (?:about |environ |the |a (?=\\d))?${HOW_LONG}|(?:until|till|til|to|jusqu a|jusqu au) (?:the |next )?(${DAY}))(?= |$)`), WHOLE = new RegExp(`(?:^| )(${OUT})(?: (?:for|pour|pendant))? ${HOW_LONG}(?: (?:in|en|au|aux|a|to|chez) (?:the |la |le |l |my |mes )?\\w+)?${ON} ${START}(?= |$)`);
/** The same trip with its first day and its length. */
function depart(part: string): { m: RegExpExecArray; between: [Edge, Edge] } | null {
  const a = DEPART.exec(part), b = a ? null : WHOLE.exec(part), m = a ?? b; if (!m) return null;
  const k = m.length, [day, count, unit, last] = a ? [m[k - 4]!, m[k - 3], m[k - 2], m[k - 1]] : [m[k - 1]!, m[k - 3], m[k - 2], undefined], from: Edge = { weekday: DAYS[day] ?? null, plus: 0, date: null, month: null };
  if (last) return { m, between: [from, { weekday: DAYS[last]!, plus: 0, date: null, month: null }] };
  const n = COUNT[count!] ?? Number(count), days = /week|semaine/.test(unit!) ? n * 7 : /night|nuit/.test(unit!) ? n + 1 : n; return n >= 1 && days <= 60 ? { m, between: [from, { ...from, plus: days - 1 }] } : null;
}
const edge = (m: RegExpExecArray, k: number): Edge | null => { const d = m[k], n = Number(m[k + 1] ?? m[k + 4]), name = m[k + 2] ?? m[k + 3], at = name ? month(name) : 0; return d ? { weekday: DAYS[d]!, plus: 0, date: null, month: null } : n >= 1 && n <= 31 && (!m[k + 3] || at) ? { weekday: null, plus: 0, date: n, month: at || null } : null; };
/** "Leaving for London friday till sunday", "no classes next week", "je pars à la montagne du 14 au 21 février". */
export function later(words: string): { away: Away; from: number; to: number } | null {
  for (const part of words.split(/ ?[.;!?\n] ?/)) {
    const m = SPAN.exec(part), week = m ? null : WEEK.exec(part), go = m || week ? null : depart(part), hit = m ?? week ?? go?.m; if (!hit) continue;
    const said = hit[1]!, before = `${part.slice(0, hit.index)} `, to = /^(?:going|driving|heading|off|pars|partons|part|partir|leaving)/.test(said) ? /(?:to|for|a|au|aux|en|chez) (?:the |a |an |au |aux |la |l |my |our |mes |mon |ma )*(\w+)/.exec(said)?.[1] : null;
    if (to && !PLACES.test(said) && !/^(?:vacances|vacation|holidays?|voyage|week)$/.test(to) && (COMMON.has(to) || DICTIONARY_WORDS.has(to))) continue; // "going to study from monday to friday"
    if (/\b(?:he|she|they|il|elle|ils|elles|sister|brother|mum|mom|dad|parents|friend|friends|pote|copain|copine|soeur|frere|mere|pere|maman|papa|prof|teacher|if|si|want|wish|envie|dream\w*|back from|reviens|revenue?|was|were|etait|etais)(?: \w+){0,3} $/.test(before)) continue;
    const at = words.indexOf(hit[0].trim()), start = words.slice(0, at).trim().split(' ').filter(Boolean).length, place = { from: start, to: start + hit[0].trim().split(' ').length + (/^ (?:avec|with) (?:my |mes |des |some |ma |mon |the |les )?\w+/.exec(words.slice(at + hit[0].trim().length))?.[0].trim().split(' ').length ?? 0) };
    const type = GONE.test(` ${said} `) || /^(?:leaving|going|flying|travel|driving|off|heading|trip|visit|pars|partons|part|partir|voyage|sejour|week)/.test(said) ? 'trip' : 'holiday';
    if (week) return { away: { type, days: null, weekday: null, date: null, between: [{ weekday: 1, plus: 0, date: null, month: null }, { weekday: 1, plus: 6, date: null, month: null }] }, ...place };
    if (go) return { away: { type, days: null, weekday: null, date: null, between: go.between }, ...place };
    const a = edge(m!, m!.length - 10), b = edge(m!, m!.length - 5); if (!a || !b || (a.weekday === null) !== (b.weekday === null)) continue;
    if (a.date !== null) { a.month ??= b.month; if (!a.month && !/ du \d/.test(hit[0])) continue; } // "away 9 to 5" is hours
    return { away: { type, days: null, weekday: null, date: null, between: [a, b] }, ...place };
  }
  return null;
}

export function leaveOf(words: string): Away | null {
  const next = later(words); if (next) return next.away;
  for (const part of words.split(/ ?[.;!?\n] ?/)) {
    const off = new RegExp(`\\b${OFF}\\b(?! (?:homework|work|sheets?|project|reading))`).exec(part); if (!off) continue;
    const before = `${part.slice(0, off.index)}`; if ((NOT_NOW.test(before) && !MINE.test(before)) || BUT_NO.test(before)) continue;
    const rest = part.slice(off.index), until = new RegExp(`\\b${UNTIL}`).exec(rest), lasting = until ? null : new RegExp(`\\b${LASTING}`).exec(rest) ?? new RegExp(`\\b${ONE}`).exec(part), type = GONE.test(words) ? 'trip' : 'holiday';
    if (until) {
      const w = until[1]!; if (w === 'tomorrow' || w === 'demain') return { type, days: 1, weekday: null, date: null };
      if (DAYS[w]) return { type, days: null, weekday: DAYS[w]!, date: null };
      const n = Number(w); if (n >= 1 && n <= 31 && !/\d (?:to|till|til|a|-) \d/.test(until[0] ? rest.slice(Math.max(0, until.index - 3), until.index + until[0].length) : '')) return { type, days: null, weekday: null, date: n };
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
