// "My wrist is fine now", "j'ai plus mal au poignet": the pain is over, and Hercules may use that muscle again. "Better" is not over.
import { DICTIONARY, match } from './lexicon.ts';

const OVER = /^(?:(?:is|are|feels?|felt|s|est|sont|va|vont|seems?|now|finally|enfin|maintenant|all|totally|completely|fully|tout a fait|a nouveau|presque|again) )*(?:healed|recovered|guerie?s?|(?:is |are |feels? |s |est |sont |va |vont )(?:(?:now|finally|enfin|all|totally|completely|fully|tout|tres|really|a nouveau|maintenant) )*(?:fine|ok|okay|good|great|normal|perfect|nickel|(?:beaucoup )?bien(?! mieux)|back to normal|pain free)|(?:fine|ok|okay|back to normal|pain free) (?:now|again)|ca va(?: (?:maintenant|now|nickel|bien|tres bien))?$|(?:doesn t|don t|didn t|no longer|does not|do not) (?:hurts?|aches?)(?: (?:anymore|any more|at all|now|today))?|stopped hurting|(?:ne )?(?:me )?(?:fait|font) plus (?:du tout )?mal)(?= |$)/;
const NO_MORE = /(?:^| )(?:no more pain|no pain|pain is gone|pain gone|pain went away|plus (?:du tout )?mal|plus de douleurs?|plus aucune douleur)(?: (?:in|at|from|a|au|aux|dans))?(?: (?:my|the|mon|ma|mes|le|la|les|l))?$/;
/** "Encore mal à la cuisse ça va": the pain is there, and "ça va" is about me. In doubt, it still hurts: a rest too many costs less than an injury. */
const HURTS = /(?:^| )(?:mal|douleurs?|pain|sore|aching|painful|hurts?|hurting)(?: (?:in|at|on|a|au|aux|dans|de|du|my|the|mon|ma|mes|le|la|les|l))*$/;
const STILL = /(?:^| )(?:encore|still|toujours)(?: [a-z]+){0,5}$/, NOW = /(?:^| )(?:now|maintenant|finally|enfin|anymore|any more|healed|recovered|guerie?s?|no longer|stopped|plus)(?= |$)/;
/** The names of what does not hurt any more. The words arrive without accents and apostrophes. */
export function healedIn(words: readonly string[]): { name: string; at: number }[] {
  const out: { name: string; at: number }[] = [];
  for (let i = 0; i < words.length; i++) {
    const e = match(DICTIONARY, words, i), s = e?.sense; if (!e || (s?.k !== 'body' && s?.k !== 'muscle')) continue;
    const end = i + e.words.length, stop = words.findIndex((w, k) => k >= end && /^[.,;:!?]$/.test(w)), after = words.slice(end, Math.min(stop === -1 ? words.length : stop, end + 8)).join(' '), before = words.slice(Math.max(0, i - 7), i).join(' ');
    // "Plus mal au poignet qu'hier" is worse, not over. "Not fine" is not fine.
    const over = OVER.exec(after)?.[0], there = HURTS.test(before) && !NO_MORE.test(before);
    if ((over !== undefined && !(there && (STILL.test(before) || !NOW.test(over)))) || (NO_MORE.test(before) && !/^(?:que|qu|than)(?: |$)/.test(after))) out.push({ name: s.name, at: i });
  }
  return out;
}
