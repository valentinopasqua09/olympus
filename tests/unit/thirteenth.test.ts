// A twelfth person played by hand: messy, answers by "no", changes the length in the evening, comes back after two days.
import { describe, expect, it } from 'vitest';
import { didStep } from '../../src/parser/step.ts';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { understand } from '../../src/parser/understand.ts';

const read = (...texts: string[]) => understand(texts.map((text, i) => ({ text, writtenAt: 1390 - 200 * (texts.length - 1 - i) })), EMPTY_CONTEXT);
const names = (...texts: string[]) => read(...texts).blocks.map((b) => [b.sport ?? b.subject ?? b.activity, b.end - b.start]);
describe('"no" after the word', () => {
  it.each([['gym no, too tired', 'gym'], ['gym: no', 'gym'], ['muscu non, trop fatigué', 'gym'], ['maths : non', 'maths'], ['maths no', 'maths']])('%s', (text, what) => { const u = read(text); expect(u.blocks).toEqual([]); expect(u.notDone.map((x) => x.sport ?? x.subject)).toEqual([what]); });
  it('one yes and one no', () => { expect(names('gym? no. maths? yes 1h')).toEqual([['maths', 60]]); expect(names('gym no and maths 1h')).toEqual([['maths', 60]]); });
  it.each(['gym no pain today 1h', 'gym 1h, no maths', 'I said no to beer, gym 1h'])('still done: %s', (text) => { expect(names(text)).toEqual([['gym', 60]]); });
});
describe('a length corrected later', () => {
  it('changes the first line, and adds none', () => {
    expect(names('cycling 40 min', 'no wait the ride was 1h not 40 min. chem 45 min')).toEqual([['cycling', 60], ['chemistry', 45]]);
    expect(names('maths 40 min', 'the maths was 1h not 40 min')).toEqual([['maths', 60]]); expect(names('maths 1h then maths was 2h not 1h')).toEqual([['maths', 120]]);
  });
  it('two sessions stay two sessions', () => { expect(names('maths 40 min', 'maths 1h, not physics')).toHaveLength(2); expect(names('maths 40 min', 'maths 1h more')).toHaveLength(2); });
  it('a ride alone is not guessed', () => { expect(names('the ride was 1h')).not.toContainEqual(['cycling', 60]); });
});
it('the saturday told on monday is not today', () => { expect(names('yesterday I did chem 2h, saturday nothing special just family')).toEqual([]); expect(names("hier rien, samedi piscine, aujourd'hui maths 1h")).toEqual([['maths', 60]]); });
describe('short lists and other people', () => {
  const at = (text: string) => read(text).blocks.map((b) => [b.sport ?? b.subject ?? b.title, b.end - b.start]);
  it('lengths: a bare number after others, pomodoros, twice each', () => {
    expect(at('chem 1h, break, chem 1h, break, chem 30')).toEqual([['chemistry', 60], ['chemistry', 60], ['chemistry', 30]]); expect(read('maths 1h, chem 15').blocks[1]!.said.minutes).toBeNull();
    expect(at('3 pomodoros of chem')).toEqual([['chemistry', 75]]); expect(at('walked the dog x2, 30 min each')).toEqual([['walking', 60]]); expect(at('gym twice, 45 min each')).toEqual([['gym', 90]]);
  });
  it('a thing sold is not a ride', () => { const u = read('bike sold, 80 in cash'); expect(u.blocks).toEqual([]); expect(u.money).toMatchObject([{ type: 'revenue', cents: 8000 }]); });
  it('money without the sign, never a grade', () => { expect(read('helped dad move furniture 2h, he gave me 20').money).toMatchObject([{ cents: 2000 }]); expect(read('my teacher gave me 15').money).toEqual([]); expect(read('helped dad 2h, he gave me 20 minutes').money).toEqual([]); });
  it('screen time told once', () => { expect(at('phone 3h according to screen time')).toEqual([['scrolling', 180]]); });
  it('"chem mostly" is what the hours were about', () => { expect(at('studied at the library 9-12 then 14-16, chem mostly')).toEqual([['chemistry', 180], ['chemistry', 120]]); });
  it('no sport because of my knee: the knee hurts', () => { for (const x of ['no climbing because of my knee', 'pas de sport à cause de mon genou']) expect(read(x).pains, x).toEqual(['knee']); expect(read('no sport because of the rain').pains).toEqual([]); expect(read('no gym because my knee hurts').pains).toEqual(['knee']); });
  it('a bad night of five hours', () => { expect(read("didn't sleep well, 5h max").sleepMinutes).toBe(300); expect(read('mal dormi, 4h').sleepMinutes).toBe(240); expect(read("didn't sleep well, maths 3h").sleepMinutes).toBeNull(); });
  it('a movie night at home is a film, elsewhere it is friends', () => { expect(at('movie night, 2 films').map((x) => x[0])).toEqual(['watching']); for (const x of ['movie night with friends', 'movie night, home at 1am']) expect(read(x).blocks.map((b) => b.activity), x).toEqual(['social']); });
});
describe('what I announce, and what I correct', () => {
  const at = (writtenAt: number, text: string) => understand([{ text, writtenAt }], EMPTY_CONTEXT), acts = (writtenAt: number, text: string) => at(writtenAt, text).blocks.map((b) => b.activity);
  it('a party of tonight, told at 19:00, is not done yet; told late, it is', () => {
    expect(acts(1140, 'chem exam went well. party tonight!')).toEqual(['exam']); expect(acts(1140, 'ce soir cine avec des potes')).toEqual([]); expect(acts(840, 'maths 1h, gym later')).toEqual(['study']); expect(acts(610, 'chem lab 10 to 12 later')).toEqual([]);
    expect(acts(1330, 'party tonight')).toEqual(['social']); expect(acts(1140, 'maths 1h tonight')).toEqual(['study']); expect(acts(1140, 'tonight I went to a party')).toEqual(['social']); expect(acts(1140, 'gym at 5, tennis later')).toEqual(['sport', 'sport']); expect(acts(1140, 'party 9pm tonight')).toEqual(['social']);
  });
  it('another chapter, the same hours', () => {
    const c = { ...EMPTY_CONTEXT, concepts: [{ id: 'c1', subject: 'chemistry' as const, title: 'Redox' }, { id: 'c2', subject: 'chemistry' as const, title: 'Acids' }] };
    for (const text of ['worked 14-16 on redox. actually it was acids', 'worked 14-16 on redox. no wait it was acids', 'worked 14-16 on redox, actually it was acids']) expect(understand([{ text, writtenAt: 1120 }], c).blocks.map((b) => [b.concepts, b.start, b.end]), text).toEqual([[['c2'], 840, 960]]);
    expect(understand([{ text: 'maths 2h, actually it was hard', writtenAt: 1120 }], c).blocks.map((b) => b.subject)).toEqual(['maths']);
  });
  it('"the ride", corrected in the evening, is a word I understood', () => { const u = understand([{ text: 'cycling 40 min', writtenAt: 900 }, { text: 'no wait the ride was 1h not 40 min', writtenAt: 1390 }], EMPTY_CONTEXT); expect(u.unknown).toEqual([]); expect(u.blocks.map((b) => b.end - b.start)).toEqual([60]); });
  it('my step, told in the past, is done', () => {
    expect(didStep('Sell my old bike', ['sold my old bike 80€!! gym no'])).toBe(true); expect(didStep('Sell my old bike', ['no gym. old bike sold, 80 in cash'])).toBe(true); expect(didStep('Climb in Yosemite: Find out what it takes', ['found out what the trip costs'])).toBe(true); expect(didStep('Vendre mon vieux vélo', ['vendu mon vieux vélo 80€'])).toBe(true); expect(didStep('Call the bank', ['called the bank'])).toBe(true);
    for (const x of ['tried to sell my old bike', 'sold my old phone', "didn't sell my old bike", 'I want to sell my old bike', 'cleaned my old bike', 'almost sold my old bike', 'sell my old bike']) expect(didStep('Sell my old bike', [x]), x).toBe(false);
    expect(didStep('Spend less', ['spent less today'])).toBe(false);
  });
});
it('"nothing today": nobody asks whether the chemistry was done', () => {
  for (const x of ['nothing today. just scrolled. feel useless', 'nothing today', "rien aujourd'hui"]) expect(read(x).idle, x).toBe(true);
  for (const x of ['nothing today, maths 1h', 'nothing special today', 'nothing bad today']) expect(read(x).idle, x).toBeUndefined(); expect(read('just scrolled. feel useless')).toMatchObject({ mood: 2, unknown: [], distress: false });
});
