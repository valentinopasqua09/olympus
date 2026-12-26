// "Sold my old bike 80€!!", and my step was "Sell my old bike": it is done, nobody has to ask me.
import { table } from './text.ts';
/** The past of a verb of a step, in the words of its order. */
const PAST: Record<string, string> = table({ takes: 'cost', costs: 'cost', price: 'cost', prices: 'cost', sold: 'sell', found: 'find', bought: 'buy', wrote: 'write', written: 'write', sent: 'send', made: 'make', chose: 'choose', chosen: 'choose', told: 'tell', got: 'get', paid: 'pay', built: 'build', took: 'take', spoke: 'speak', met: 'meet', vendu: 'vendre', vendue: 'vendre', ecrit: 'ecrire', envoye: 'envoyer', achete: 'acheter', trouve: 'trouver', appele: 'appeler', demande: 'demander', choisi: 'choisir', fini: 'finir' });
const SMALL = new Set('the and for with out what that this some them her his him its our your you from les des une mon mes ses son sur pour avec dans que qui est'.split(' '));
const NOT_YET = /^(not|no|never|didn|didnt|don|dont|couldn|haven|havent|hasn|can|cant|pas|jamais|rien|try|tried|trying|want|wanted|need|needed|must|should|have|will|would|gonna|going|almost|nearly|plan|planned|tomorrow|half|started|demain|essaye|voulais|dois|devais|faut|vais|presque|failli|commence|if|si)$/;
const words = (text: string): string[] => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\bwrite[- ]?up/g, 'writeup').split(/[^a-z0-9]+/).filter(Boolean);
/** The start of a word is enough: "call", "called", "calls". */
const root = (word: string): string => (PAST[word] ?? word).replace(/(ed|ing|es|s|ee|e|er)$/, '').slice(0, 5);
/** Every word that matters in the step is said, in one sentence, as a thing done. */
export function didStep(title: string, texts: readonly string[]): boolean {
  const need = [...new Set(words(title.includes(': ') ? title.slice(title.indexOf(': ') + 2) : title).filter((x) => x.length > 2 && !SMALL.has(x)))]; if (need.length < 2) return false;
  const verb = need[0]!, past = (x: string) => (PAST[x] ?? '') === verb || (/(ed|e|i|u)$/.test(x) && x !== verb && root(x) === root(verb));
  return texts.some((text) => text.split(/[.;!?\n]+|,/).some((part) => { const said = words(part), roots = new Set(said.map(root)); return !said.some((x) => NOT_YET.test(x)) && said.some(past) && need.every((x) => roots.has(root(x))); }));
}

interface Homework { key: string; subject: string; title: string }
const FINISHED = /^(finished|completed|submitted|fini|finie|finis|finies|termine|terminee|termines|terminees|rendu|rendue|boucle|bouclee)$/, WORK = /^(homework|hw|dm|dms|devoir|devoirs|exo|exos|exercices?|exercises?|sheet|worksheet|report|writeup|essay|assignment|project|projet|dissertation|rapport|expose|presentation|lab|fiche|tp|td|cr)$/;
const OPEN = /^(not|no|never|didn|didnt|don|dont|couldn|haven|havent|hasn|hasnt|isn|can|cant|pas|jamais|almost|nearly|presque|half|moitie|tomorrow|demain|will|vais|must|should|dois|need|if|si|try|tried|want|start|started|starting|commence|part|partie|page|pages|until|unless|before|avant|when|quand|rest|reste|except|sauf|first|premier|premiere)$/;
const SUBJECT: Record<string, string> = table({ maths: 'maths', math: 'maths', physics: 'physics', physic: 'physics', physique: 'physics', phys: 'physics', chemistry: 'chemistry', chem: 'chemistry', chimie: 'chemistry', cs: 'cs', info: 'cs', informatique: 'cs', nsi: 'cs', python: 'cs' });
/** "Fini le compte rendu de chimie": which homework is done? Only when there is no doubt: its own words, or the one open homework of that subject. */
export function finishedTasks(open: readonly Homework[], texts: readonly string[]): string[] {
  const out = new Set<string>();
  for (const text of texts) for (const part of text.split(/[.;!?\n]+|,| then | puis | but | mais /i)) {
    const said = words(part); if (said.some((x) => OPEN.test(x)) || !(said.some((x) => FINISHED.test(x)) || (said.includes('done') && said.length <= 9 && (said.at(-1) === 'done' || /^(took|in|pris|en|after|\d.*)$/.test(said[said.indexOf('done') + 1]!))) || (said.includes('done') && said.includes('with')) || (/handed|turned/.test(part) && said.includes('in')))) continue;
    const named = new Set(said.map((x) => SUBJECT[x]).filter((x) => x !== undefined)), roots = new Set(said.map(root)), work = said.some((x) => WORK.test(x)) || (said.includes('compte') && said.includes('rendu'));
    const able = open.filter((t) => !named.size || named.has(t.subject)), own = able.filter((t) => { const need = words(t.title).filter((x) => !SMALL.has(x) && !SUBJECT[x]); return need.length > 0 && need.some((x) => /[a-z]{2}/.test(x)) && need.every((x) => roots.has(root(x)) || said.includes(x)); });
    /* "handed in the worksheet": the only open one */ const same = open.filter((t) => words(t.title).some((x) => WORK.test(x) && said.includes(x)));
    if (!own.length && !named.size && same.length === 1) out.add(same[0]!.key); else if (own.length === 1) out.add(own[0]!.key); else if (!own.length && work && named.size === 1 && able.length === 1) out.add(able[0]!.key);
  }
  return [...out];
}
