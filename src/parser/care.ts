// Two things in a day that deserve one kind sentence, even when the person is not in danger themselves: a friend who is, and not eating.
import { tokenize } from './text.ts';

const WHO = '(?:friend|friends|best friend|roommate|flatmate|sister|brother|cousin|mum|mom|dad|mother|father|girlfriend|boyfriend|someone|he|she|they|ami|amie|pote|copain|copine|soeur|frere|cousine|mere|pere|coloc|il|elle|quelqu un)';
const FRIEND = [new RegExp(`\\b${WHO}\\b(?: \\w+){0,6} (?:kill (?:himself|herself|themselves|themself)|end (?:his|her|their) life|hurt(?:s|ing)? (?:himself|herself|themselves)|suicidal|commit suicide)\\b`), new RegExp(`\\b${WHO}\\b(?: \\w+){0,4} (?:wants?|wanted) to die\\b`), new RegExp(`\\b${WHO}\\b(?: \\w+){0,6} (?:se (?:tuer|suicider)|mettre fin a ses jours|idees noires|suicidaire)\\b`), new RegExp(`\\b${WHO} (?:\\w+ ){0,3}(?:veut|voulait|envie de) (?:mourir|en finir)\\b`)];
const STORY = /\b(?:movie|film|book|series|serie|show|episode|character|perso\w*|livre|roman|game|jeu|song|chanson|novel|documentary|play|piece)\b/;
const NONE = /\b(?:rien (?:mange|avale|bouffe)|pas mange|(?:haven t|have not|didn t|not) (?:eat|eaten)(?: \w+)?|eaten nothing|ate nothing|skipp(?:ed|ing) (?:all )?(?:my )?meals|starv(?:e|ed|ing) myself|saute (?:tous )?(?:mes|les) repas)\b/, WHY = /\b(?:maigrir|mincir|perdre du poids|lose weight|losing weight|skinny|thin|too fat|trop gros(?:se)?|since yesterday|depuis (?:hier|deux jours|2 jours)|for (?:two|2|three|3) days|all day|de la journee|du tout)\b/, VOMIT = /\b(?:made myself (?:throw up|sick|vomit)|me (?:suis fait|fais|faire) vomir)\b/;
export type Care = 'friend' | 'food';
export function careFor(texts: readonly string[]): Care | null {
  let food = false;
  for (const text of texts) {
    const words = tokenize(text).map((x) => x.w).join(' ');
    for (const part of words.split(/[.;!?]/)) if (!STORY.test(part) && FRIEND.some((r) => r.test(part))) return 'friend';
    if (VOMIT.test(words) || (NONE.test(words) && WHY.test(words))) food = true;
  }
  return food ? 'food' : null;
}
