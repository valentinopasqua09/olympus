// An eleventh person played by hand: dictates everything, without punctuation, numbers in words.
import { describe, expect, it } from 'vitest';
import { bestHours } from '../../src/agents/zeus/habits.ts';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { tokenize } from '../../src/parser/text.ts';
import { understand } from '../../src/parser/understand.ts';
import { ago, Desk } from './world.ts';

const read = (text: string) => understand([{ text, writtenAt: 1300 }], EMPTY_CONTEXT), names = (text: string) => read(text).blocks.map((b) => [b.sport ?? b.subject ?? b.activity, b.end - b.start]);
const spoken = (text: string) => tokenize(text).map((t) => t.w).join(' ');
describe('numbers said in words, before a unit', () => {
  it.each([['eighty five euros', '85 euros'], ['a hundred and twenty euros', '120 euros'], ['soixante-dix-huit kilos', '78 kilos'], ['quatre-vingt-dix euros', '90 euros'], ['quatre vingt deux kilos', '82 kilos'], ['cent vingt euros', '120 euros'], ['deux cents euros', '200 euros'], ['71 and a half kilos', '71.5 kilos'], ['soixante et onze kilos et demi', '71.5 kilos'], ['fifteen out of twenty', '15 out of 20'], ['quinze sur vingt', '15 sur 20']])('%s', (text, wanted) => { expect(spoken(text)).toBe(wanted); });
  it.each(['one more hour', 'from five to six', 'quarter to twelve', 'two hours of maths', 'un euro', 'got up at six thirty', 'one of my friends'])('left as it is: %s', (text) => { expect(spoken(text)).toBe(text); });
  it('money, weight and marks', () => { expect(read('I made thirty euros by helping my neighbour').money).toMatchObject([{ type: 'revenue', cents: 3000 }]); expect(read('I weigh 71 and a half kilos now').weightKg).toBe(71.5); expect(read('got fifteen out of twenty in maths').grades).toMatchObject([{ subject: 'maths', value: 15 }]); });
});
describe('dictated without punctuation', () => {
  it('"I forgot I scrolled" is told, "I forgot I had class" is missed', () => { expect(names('I forgot I scrolled on tiktok for like 20 minutes')).toEqual([['scrolling', 20]]); expect(read('I forgot I had maths class').blocks).toEqual([]); });
  it('"a physics one the week after" is another test', () => { expect(read('I have a maths test next friday and a physics one the week after').blocks).toEqual([]); expect(read('I have a maths test next friday and a physics one the week after').tomorrow.map((x) => [x.activity, x.subject])).toEqual([['exam', 'maths'], ['exam', 'physics']]); });
  it('"tomorrow I get up at six because I have an exam at eight" is not today', () => { for (const t of ['tomorrow I need to wake up at six thirty because I have a chemistry exam at eight', "demain je me lève à 6h parce que j'ai un ds de maths à 8h"]) { const u = read(t); expect(u.blocks).toEqual([]); expect(u.tomorrow.map((x) => x.activity)).toContain('exam'); } expect(names('going to bed early tomorrow because I did 3h of maths')).toEqual([['maths', 180]]); });
  it('"no sport no work just series": the series count', () => { expect(names('no sport no work just series with my sister and a long walk about 2 hours')).toEqual([['hobby', 50], ['walking', 120]]); expect(names('no phone today, just maths 2h')).toEqual([['maths', 120]]); });
  it('a purchase is not a session', () => { expect(read('bought new climbing shoes').blocks).toEqual([]); expect(names('bought a coffee then climbing 1h')).toContainEqual(['climbing', 60]); for (const t of ['I bought new climbing shoes for eighty five euros', 'acheté une guitare 120€']) { expect(read(t).blocks).toEqual([]); expect(read(t).money.length).toBe(1); } });
  it('a visit to my grandma, a project for school, a low mood', () => { expect(names('went to see my grandma this morning')[0]![0]).toBe('family'); expect(names('spent the whole afternoon on my project for school the python one like four hours')).toEqual([['cs', 240]]); expect(read('my mood is pretty low').mood).toBe(2); });
  it('the first class was missed: no class is drawn', () => { expect(names('missed the first class then maths from ten to noon')).toEqual([['maths', 120]]); });
  it('home at 1 in the morning: the party was in the evening, and long', () => { const [b] = read("ce soir j'ai bu trois verres de vin avec des amis et je suis rentré à une heure du matin").blocks; expect(b!.start).toBeGreaterThanOrEqual(1080); });
});
describe('what Zeus learns about my hours', () => {
  const morning = (then: 'class' | 'scrolling') => {
    const d = new Desk().me(); for (let i = 1; i <= 6; i++) { d.told(ago(i)).block(ago(i), then, 480, { minutes: 240 }).block(ago(i), 'study', 960, { subject: 'maths' }); d.put('plan', ago(i), { day: ago(i), madeAt: 0, advice: [], conditions: [], bed: 1380, light: false, blocks: [{ start: 540, end: 600, agent: 'job', title: 'Maths', activity: 'study', subject: 'maths', sport: null, business: null, part: null, action: '', concepts: [], weight: 0.5, rest: false }] }); }
    return bestHours(d.world())[0]!;
  };
  it('an hour in class says nothing about my mornings, an hour on my phone does', () => { expect(morning('class')).toBeCloseTo(1, 5); expect(morning('scrolling')).toBeLessThan(0.95); });
});
describe('more dictated days', () => {
  const at = (text: string) => read(text).blocks.map((b) => [b.subject ?? b.sport ?? b.title, b.start, b.end]);
  it('five by five is a set, not an hour', () => { const b = read('did legs squats five by five at ninety kilos').blocks; expect(b).toHaveLength(1); expect(b[0]!.end - b[0]!.start).toBe(60); expect(JSON.stringify(b[0])).toContain('"sets":"5","reps":"5","kg":"90"'); });
  it('a guessed grade is neither a grade nor an hour', () => { const u = read('I did a mock exam in physics this afternoon it took three hours and I think I got maybe eleven'); expect(u.grades).toEqual([]); expect(u.blocks[0]!.start).toBeGreaterThanOrEqual(720); expect(u.blocks[0]!.end - u.blocks[0]!.start).toBe(180); });
  it('a sure grade is still written down', () => { expect(read('I got eleven in physics').grades).toEqual([{ subject: 'physics', value: 11 }]); });
  it('until one', () => { expect(at('worked my shift at the bakery from six in the morning until one')).toEqual([['helping', 360, 780]]); expect(at('maths from ten until one')).toEqual([['maths', 600, 780]]); expect(at('maths for an hour until one of my friends called')[0]!.slice(1)).not.toContain(780); });
  it('a podcast about something is still a podcast', () => { const u = read('listened to a podcast about drugs for half an hour'); expect(u.blocks.map((b) => [b.title, b.end - b.start])).toEqual([['podcasts', 30]]); expect(u.slips).toEqual({}); });
  it.each(["didn't touch my phone and did maths for an hour", 'I never checked my phone and did maths for an hour', "j'ai pas touché mon téléphone et j'ai fait 1h de maths"])('the phone I left alone: %s', (text) => { const u = read(text); expect(u.blocks.map((b) => [b.subject, b.end - b.start])).toEqual([['maths', 60]]); expect(u.slips).toEqual({}); expect(u.unknown).toEqual([]); });
  it('asleep on the sofa: a night at eleven, a nap after lunch', () => { const u = read('watched two episodes then I fell asleep on the sofa at eleven'); expect(u.bed).toBe(1380); expect(u.blocks.map((b) => b.title)).toEqual(['watching']); expect(at('fell asleep on the sofa from 3 to 4')).toEqual([['nap', 900, 960]]); expect(read('fell asleep on the sofa after lunch').blocks[0]!.activity).toBe('nap'); });
  it('one book is one reading', () => { expect(at('I started a new book and read for forty five minutes').map(([t, a, b]) => [t, Number(b) - Number(a)])).toEqual([['reading', 45]]); expect(at('read 20 min on the bus and read 30 min in bed')).toHaveLength(2); });
  it('a break and packed orders are understood', () => { expect(read('coded my website from two to six with a fifteen minute break').unknown).toEqual([]); expect(read('packed three orders for 20 minutes').blocks.map((b) => b.activity)).toEqual(['business']); });
});
