// "Sold my old bike 80€!!", and my step was "Sell my old bike": it is done, nobody has to ask me.
import { table } from './text.ts';
/** The past of a verb of a step, in the words of its order. */
const PAST: Record<string, string> = table({ sold: 'sell', found: 'find', bought: 'buy', wrote: 'write', written: 'write', sent: 'send', made: 'make', chose: 'choose', chosen: 'choose', told: 'tell', got: 'get', paid: 'pay', built: 'build', took: 'take', spoke: 'speak', met: 'meet', vendu: 'vendre', vendue: 'vendre', ecrit: 'ecrire', envoye: 'envoyer', achete: 'acheter', trouve: 'trouver', appele: 'appeler', demande: 'demander', choisi: 'choisir', fini: 'finir' });
const SMALL = new Set('the and for with out what that this some them her his him its our your you from les des une mon mes ses son sur pour avec dans que qui est'.split(' '));
const NOT_YET = /^(not|no|never|didn|didnt|don|dont|couldn|haven|havent|hasn|can|cant|pas|jamais|rien|try|tried|trying|want|wanted|need|needed|must|should|have|will|would|gonna|going|almost|nearly|plan|planned|tomorrow|half|started|demain|essaye|voulais|dois|devais|faut|vais|presque|failli|commence|if|si)$/;
const words = (text: string): string[] => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/** The start of a word is enough: "call", "called", "calls". */
const root = (word: string): string => (PAST[word] ?? word).replace(/(ed|ing|es|s|ee|e|er)$/, '').slice(0, 5);
/** Every word that matters in the step is said, in one sentence, as a thing done. */
export function didStep(title: string, texts: readonly string[]): boolean {
  const need = [...new Set(words(title.includes(': ') ? title.slice(title.indexOf(': ') + 2) : title).filter((x) => x.length > 2 && !SMALL.has(x)))]; if (need.length < 2) return false;
  const verb = need[0]!, past = (x: string) => (PAST[x] ?? '') === verb || (/(ed|e|i|u)$/.test(x) && x !== verb && root(x) === root(verb));
  return texts.some((text) => text.split(/[.;!?\n]+|,/).some((part) => { const said = words(part), roots = new Set(said.map(root)); return !said.some((x) => NOT_YET.test(x)) && said.some(past) && need.every((x) => roots.has(root(x))); }));
}
