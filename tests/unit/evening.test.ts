// Whole evenings, on the clock: where things without an hour go, and what a question quotes (D188).
import { describe, expect, it } from 'vitest';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { lessonFrom, understand } from '../../src/parser/understand.ts';

const tell = (text: string, writtenAt = 1380, more = {}) => understand([{ text, writtenAt }], { ...EMPTY_CONTEXT, ...more });
describe('an evening told at 23:00', () => {
  it('dinner with somebody is at dinner time, lunch with somebody at lunch time', () => {
    const at = (text: string) => tell(text).blocks.find((b) => ['family', 'social'].includes(b.activity))!.start;
    for (const t of ['maths 1h, dîner avec ma mère', 'maths 1h, dinner with my parents', 'class 8 to 12, then dinner with friends']) { expect(at(t), t).toBeGreaterThanOrEqual(1080); expect(at(t), t).toBeLessThanOrEqual(1260); }
    expect(at('déjeuner avec mes parents, puis maths de 15h à 17h')).toBeLessThan(840); expect(at('déjeuner avec mes parents, puis maths de 15h à 17h')).toBeGreaterThanOrEqual(690);
  });
  it('a question quotes one sentence, never the end of the one before', () => {
    const q = tell('client call at 11, he wants two lessons a week. puis mon tel pendant 1h30, honte').questions.find((x) => x.ask === 'slip')!;
    expect(q).toMatchObject({ ask: 'slip', habit: 'scrolling' }); expect((q as { quote: string }).quote).toContain('mon tel'); expect((q as { quote: string }).quote).not.toMatch(/week|lessons/);
  });
  it('a grade never draws an exam in my day, even when I typed that exam today', () => {
    for (const t of ['exam results: maths 13.5', 'maths grade: 13.5', 'note de maths : 13,5']) { const u = tell(t, 1380, { exams: [{ subject: 'maths', start: null }] }); expect(u.blocks, t).toEqual([]); expect(u.grades, t).toEqual([{ subject: 'maths', value: 13.5 }]); }
  });
  it('the hour I come back is the end of the sport', () => {
    const [gym, maths] = tell('back from the gym at 8, showered, maths till 10:30').blocks; expect(gym).toMatchObject({ activity: 'sport', end: 1200 }); expect(maths).toMatchObject({ subject: 'maths', end: 1350 });
  });
  it('the subject I tap for "studied" is an answer about today, not a new meaning of the word', () => {
    const maths = { activity: 'study', subject: 'maths', sport: null } as const;
    for (const t of ['swam, showered, studied, slept', "j'ai bien révisé"]) { const u = tell(t), b = u.blocks.find((x) => x.activity === 'study')!; expect(b, t).toBeDefined(); expect(u.questions.some((q) => q.ask === 'subject'), t).toBe(true); expect(lessonFrom(b, maths, 1), t).toBeNull(); }
    expect(lessonFrom(tell('blorped at 16:00').blocks[0]!, maths)).toMatchObject({ word: 'blorped', subject: 'maths' });
  });
  it('a party told the day before is not paid twice, and a hangover alone still counts', () => {
    for (const t of ['up at noon, hungover', 'gueule de bois toute la journée', 'hangover. did nothing']) { expect(tell(t).slips.alcohol, t).toBe(1); expect(tell(t, 1380, { drankBefore: true }).slips.alcohol, t).toBeUndefined(); }
    expect(tell('hungover, and 2 beers tonight', 1380, { drankBefore: true })).toMatchObject({ drinks: 2, slips: { alcohol: 1 } });
  });
  it('drinks at a friend\'s place: the glasses count, and I saw a friend', () => {
    for (const [t, n] of [["pre drinks at Tom's, 5 beers and 2 shots, home at 2", 7], ['apéro chez Tom, 3 bières', 3], ["drinks at Tom's, 4 beers", 4]] as const) { const u = tell(t); expect(u.drinks, t).toBe(n); expect(u.blocks.map((b) => b.activity), t).toEqual(['social']); expect(u.questions.some((q) => q.ask === 'slip'), t).toBe(false); }
    expect(tell('apéro chez moi, 1 bière').blocks).toEqual([]);
  });
  it('"did nothing all day" is an answer already', () => {
    for (const t of ["rien foutu de la journée, netflix 3h", 'did nothing all day', "j'ai rien fait aujourd'hui"]) expect(tell(t).idle, t).toBe(true);
    for (const t of ['did nothing until 2, then maths 1h', 'did nothing all day except maths for 1h', "hier j'ai rien fait"]) expect(tell(t).idle, t).toBeUndefined();
  });
  it('the overworked student: a class is not my own work, and a bag for tomorrow is not a plan', () => {
    expect(tell('maths class 9 to 11, then maths again 11 to 1 and 2 to 8').blocks.map((b) => [b.activity, b.start, b.end])).toEqual([['class', 540, 660], ['study', 660, 780], ['study', 840, 1200]]);
    expect(tell('cours de maths de 8h à 10h puis physique de 10h à 12h').blocks.map((b) => b.activity)).toEqual(['class', 'class']);
    for (const t of ['bag ready for tomorrow. in bed at 10', 'sac prêt pour demain, au lit à 22h']) expect(tell(t).bed, t).toBe(1320);
    expect(tell('burger with everyone').blocks[0]).toMatchObject({ activity: 'social' });
  });
  it('sport with somebody stays sport, and says that I was not alone', () => {
    for (const t of ['walk with Lea 1h', 'tennis avec Paul 1h', 'climbing with a friend 1h', 'ran with my brother 1h']) expect(tell(t).blocks[0], t).toMatchObject({ activity: 'sport', details: { with: 'somebody' } });
    for (const t of ['walk 1h', 'walk with my dog 1h', 'running 1h with music']) expect(tell(t).blocks[0]!.details.with, t).toBeUndefined();
  });
  it('notes cut by strokes and bullets, like people write them', () => {
    for (const t of ['wake 6:30 // gym 7-8 push // class 9-12 // maths 2-4 // bed 10:30', 'wake 6:30 | gym 7-8 | class 9-12 | maths 2-4 | bed 10:30', 'wake 6:30 / gym 7-8 / class 9-12 / maths 2-4 / bed 10:30']) { const u = tell(t); expect([u.wake, u.bed], t).toEqual([390, 1350]); expect(u.blocks.map((b) => [b.activity, b.start, b.end]), t).toEqual([['sport', 420, 480], ['class', 540, 720], ['study', 840, 960]]); }
    expect(tell('maths 12/20 today').grades).toEqual([{ subject: 'maths', value: 12 }]);
  });
  it('"couché 1h" is an hour of the night, "au lit 2h à scroller" is a length', () => {
    for (const [t, bed] of [['un peu de maths (30 min), couché 1h', 1500], ['dodo 1h30', 1530], ['bed 1h', 1500]] as const) expect(tell(t).bed, t).toBe(bed);
    expect(tell('stayed in bed 2h').bed).toBeNull(); expect(tell('au lit 2h à scroller').blocks[0]).toMatchObject({ activity: 'scrolling', start: expect.any(Number) });
  });
  it('two prices in a row, and work that brings money', () => {
    expect(tell('spent 18€ on food, 6€ on the train').money.map((m) => [m.type, m.cents])).toEqual([['cost', 1800], ['cost', 600]]);
    const u = tell('sent 10 emails to clients, got one yes (60€)'); expect(u.blocks.map((b) => b.activity)).toEqual(['business']); expect(u.money).toMatchObject([{ type: 'revenue', cents: 6000 }]);
    expect(tell('visited grandma all afternoon').blocks[0]).toMatchObject({ activity: 'family' });
  });
  it('"I think 8/20" is a feeling, not a grade', () => {
    for (const t of ['physics test went badly, i think 8/20', 'je pense avoir eu 12/20 en maths', 'maths test, probably 14/20']) expect(tell(t).grades, t).toEqual([]);
    expect(tell('physics test went badly, i think 8/20').blocks[0]).toMatchObject({ activity: 'exam', subject: 'physics' }); expect(tell("maths 14/20, i think i'm improving").grades).toEqual([{ subject: 'maths', value: 14 }]);
  });
  it('a night after a party is the last one, and so is the party', () => {
    for (const t of ['slept at 3am after a party, woke up at 1pm', 'couché à 3h après une soirée, levé à 13h']) { const u = tell(t); expect([u.lastBed, u.bed, u.wake], t).toEqual([1620, null, 780]); expect(u.blocks, t).toEqual([]); }
  });
  it("a stroke after a number means minutes", () => { expect(tell("piano 45', maths 1h15', chimie 50'").blocks.map((b) => b.end - b.start)).toEqual([45, 75, 50]); });
});
