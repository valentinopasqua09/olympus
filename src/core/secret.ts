// The secret words that lock my days between two devices. Suggested by luck, judged kindly, never sent anywhere.
const WORDS = 'acid actor adult album angle ankle apple april arrow atlas autumn bacon badge banana basket beach bean bell bench berry bird blanket blue boat book bottle bread brick bridge brother brush bucket butter button cabin cable cactus camel camera canal candle canoe carbon carpet carrot castle cedar cement cereal chain chalk cheese cherry chess circus cliff clock cloud clover coast cobalt cocoa coffee comet copper coral corner cotton crab crane cream crystal curtain daisy dance delta desert diamond dinner doctor dolphin donkey door dragon drum eagle earth echo elbow empire engine fabric falcon farmer feather fence fiddle finger flame flute forest fossil fountain fox frame galaxy garage garden garlic ghost giant ginger glass globe glove goat gold grape gravel guitar hammer harbor hazel helmet honey horizon horse hotel ice igloo island ivory jacket jaguar jazz jelly jungle kettle key kitchen kite koala ladder lagoon lake lamp lantern laser lemon leopard letter lily lion lizard lobster lotus magnet mango maple marble market meadow melon metal mirror monkey moon mountain museum music nectar needle nest night north novel nylon oasis ocean olive onion opera orange orbit orchid oven owl oxygen paddle palace panda paper parrot peach peanut pearl pebble pencil pepper piano pilot pirate planet plum pocket pony potato prince puzzle pyramid quartz queen rabbit radio rain raven ribbon rice river robin robot rocket roof rose ruby saddle safari salad salmon salt sand satin school shadow shark shell silver ski skull sofa spider spoon spring stamp star stone storm sugar summer sunset swan table tiger tower train violin'.split(' ');
export const SECRET_WORDS: readonly string[] = WORDS;
/** Six words out of 256: too many combinations to try, and still possible to remember. One random byte per word. */
export const suggest = (luck: Uint8Array): string => [...luck.slice(0, 6)].map((b) => WORDS[b % WORDS.length]!).join(' ');
/** The same words on a phone and on a Mac: a capital letter or a double space added by the keyboard changes nothing. */
export const tidy = (text: string): string => text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
export type Judged = 'empty' | 'short' | 'easy' | 'ok';
const COMMON = /^(.)\1+$|password|motdepasse|azerty|qwerty|olympus|0123|1234|abcd/i;
/** Long beats complicated: 12 letters at least, and not something everybody tries first. */
export function judge(text: string): Judged {
  const s = tidy(text); if (!s) return 'empty'; if ([...s].length < 12) return 'short';
  const kinds = new Set([...s].filter((c) => c !== ' ')).size, rest = s.replace(COMMON, '');
  return kinds < 6 || [...rest].length < 10 ? 'easy' : 'ok';
}
