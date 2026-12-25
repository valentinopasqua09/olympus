// Gate 3, part one: Zeus reads what I write.
import { readLifts } from '../../src/core/model/lifts.ts';
import { existsSync, readFileSync } from 'node:fs';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createEvent, type Json } from '../../src/core/log/event.ts';
import { LogState } from '../../src/core/log/state.ts';
import { change, checkFields, rows } from '../../src/core/model/read.ts';
import { confirm } from '../../src/agents/zeus/timetable.ts';
import { contextOf, EMPTY_CONTEXT } from '../../src/parser/context.ts';
import type { ReadBlock, ReadingContext, Understood } from '../../src/parser/types.ts';
import { lessonCounts, lessonFrom, understand } from '../../src/parser/understand.ts';
import { CONTEXT, got, parseCases } from '../parser/brief.ts';

const load = (name: string) => parseCases(readFileSync(`tests/parser/${name}.txt`, 'utf8'));
const FILES = ['sentences', 'stories', ...Array.from({ length: 30 }, (_, i) => `stories${i + 2}`), 'several', 'frozen', 'frozen2', 'frozen3'];
const tell = (text: string, context: ReadingContext = CONTEXT, writtenAt = 1980): Understood => understand([{ text, writtenAt }], context);
const asksSlip = (u: Understood) => u.questions.some((q) => q.ask === 'slip');

describe('sentences', () => {
  it.each(FILES)('%s: every text is understood as I meant it', (name) => {
    const cases = load(name);
    expect(cases.length).toBeGreaterThan(5);
    const wrong = cases.filter((c) => got(c).join('; ') !== c.want.join('; ')).map((c) => ({ text: c.text, want: c.want.join('; '), got: got(c).join('; ') }));
    expect(wrong).toEqual([]);
  });
  it('there are enough of them, in both languages, and 90 were written after the freeze', () => {
    const all = FILES.flatMap(load), french = all.filter((c) => /\b(j'ai|je|de|du|les|une|puis|et|h)\b/i.test(c.text));
    expect(all.length).toBeGreaterThanOrEqual(300); expect(load('frozen').length).toBeGreaterThanOrEqual(90); expect(load('frozen2').length).toBeGreaterThanOrEqual(90); expect(load('frozen3').length).toBeGreaterThanOrEqual(90);
    expect(french.length).toBeGreaterThan(all.length / 4); expect(french.length).toBeLessThan(all.length * 0.8);
  });
});

describe('traps', () => {
  it.each(['traps', 'traps2', 'traps3', 'traps4'])('%s: never a false bad habit', (name) => {
    const cases = load(name);
    expect(cases.length).toBeGreaterThanOrEqual(60);
    expect(cases.filter((c) => Object.keys(tell(c.text, CONTEXT, c.writtenAt).slips).length > 0).map((c) => c.text)).toEqual([]);
  });
  it('a typing mistake never becomes a bad habit', () => {
    expect(tell('had two beers then said no to a third').slips).toEqual({ alcohol: 1 });
    for (const text of ["j'ai eu mon contôle de maths", "apres on m'a propoe une biere j'ai dit non", "on m'a propossé une bière j'ai dit non", "j'ai rien bu", 'a beer? I said no', 'my fiend was completely drunk', "un peu de lectuer de 9h à 10h"]) expect(tell(text).slips, text).toEqual({});
  });
  it('"wasted" is about drinking only when I was wasted', () => {
    for (const text of ['the whole day was wasted', 'my morning was wasted', 'the math exam was wasted time', 'two hours got wasted', 'wasted my evening', 'my day was completely wasted', 'I totally wasted my morning']) { expect(tell(text).slips, text).toEqual({}); expect(asksSlip(tell(text)), text).toBe(false); }
    for (const text of ['I was wasted', 'we got wasted at the party', 'I was completely wasted', 'I was so wasted', 'got totally wasted with the guys']) expect(tell(text).slips, text).toEqual({ alcohol: 1 });
  });
  it('where it hurts, whatever the order of the words', () => {
    for (const t of ['my shoulder hurts', 'my shoulder is painful', 'gym 1h, my shoulder is still painful, then maths', "gym 1h, encore mal à l'épaule, maths", 'mon épaule est encore douloureuse']) expect(tell(t).pains, t).toEqual(['shoulder']);
    // Tired muscles after training are not an injury, and an exercise can be painful too.
    for (const t of ["j'ai des courbatures aux jambes", 'a painful maths exercise', 'gym 1h shoulder day']) expect(tell(t).pains, t).toEqual([]);
  });
  it('what I did for a business during its hours is not a second activity', () => {
    const mine: ReadingContext = { ...CONTEXT, businesses: [{ id: 'b1', title: 'phone cases' }] };
    for (const [text, action] of [['worked on phone cases from 10 to 12, did the orders', 'selling'], ["j'ai avancé sur phone cases de 10h à 12h, livré", 'selling'], ['worked on phone cases from 10 to 12, gave out flyers', 'flyers'], ['worked on phone cases from 10 to 12, posted about it on insta', 'social post']] as const) { const b = tell(text, mine).blocks; expect(b.map((x) => x.activity), text).toEqual(['business']); expect(b[0]!.business, text).toBe('b1'); expect(b[0]!.action, text).toContain(action); expect(tell(text, mine).slips, text).toEqual({}); }
    expect(tell('phone cases de 10h à 11h puis un livre de 21h à 22h', mine).blocks.map((x) => x.activity)).toEqual(['business', 'hobby']);
    expect(tell('worked on phone cases from 10 to 11, then phone cases from 15 to 16', mine).blocks).toHaveLength(2);
  });
  it('my own names win over a bad habit', () => {
    const mine: ReadingContext = { ...CONTEXT, businesses: [{ id: 'b1', title: 'phone cases' }] };
    for (const text of ['spent time on my phone cases thing for an hour', 'spet time on my phone cases thing at 7', 'on my phone cases 1h']) { const u = tell(text, mine); expect(u.slips, text).toEqual({}); expect(u.blocks[0]!.business, text).toBe('b1'); }
    expect(tell('on my phone for 1h', mine).slips).toEqual({ scrolling: 1 });
  });
  it('the closest word repairs a typing mistake: letters are swapped or forgotten more than replaced', () => {
    expect(tell("j'ai eu mon contôle de maths").blocks[0]).toMatchObject({ activity: 'exam', subject: 'maths' });
    expect(tell('un peu de lectuer de 9h à 10h').blocks[0]).toMatchObject({ activity: 'hobby', start: 540, end: 600 });
    expect(tell('chez mes gradns-parents de 14h à 15h').blocks[0]).toMatchObject({ activity: 'family' });
  });
  it('a second time is not one more bad habit when it is about something else', () => {
    for (const text of ['played on the ps5 between 11:20 and noon, et chez mes gradns-parents midi-15h15', "j'ai traîné sur mon téléphone de 16h à 16h30, puis blorbu 18 heures-19h30", 'insta 10h-11h, puis un truc à la maison 14h-15h', 'fifa 4-5 et le jardin 18h-19h', 'scrolled from 4 to 5 then some paper stuff from 6 to 7', 'insta 10h-11h, un peu de lectuer 9h-10h']) expect(Object.values(tell(text).slips), text).toEqual([1]);
    expect(tell('scrolled 4 to 5 and again 6 to 7').slips).toEqual({ scrolling: 2 });
  });
  it('the simple ones do not even deserve a question', () => { expect(load('traps').filter((c) => asksSlip(tell(c.text))).map((c) => c.text)).toEqual([]); });
  it('real ones, written as I would write them, are seen', () => {
    const lines = readFileSync('tests/parser/habits.txt', 'utf8').split('\n').filter((x) => x && !x.startsWith('#')).map((x) => x.split(' | ') as [string, string]);
    expect(lines.length).toBeGreaterThan(135);
    for (const [habit, text] of lines) { const u = tell(text), found = Object.keys(u.slips).filter((k) => !k.startsWith('late')); if (habit.startsWith('?')) expect(asksSlip(u) || found.length > 0, text).toBe(true); else expect(found, text).toEqual([habit]); }
  });
  it('and Zeus is not blind: the real ones are found', () => {
    const real = {
      alcohol: ['I drank 2 beers', 'I got drunk', "j'ai bu deux verres de vin", 'on a pris une pinte'], scrolling: ['scrolled for an hour', 'was on tiktok for 20 min', "j'ai scrollé 20 min", "j'ai traîné sur insta"],
      'video-games': ['played video games', 'fifa for 2 hours', "j'ai joué aux jeux vidéo", 'joué à la console 1h'], masturbation: ['I masturbated', 'jerked off', 'je me suis masturbé', 'branlette'],
      'late-wake': ['woke up at 11', 'levé à 11h'], 'late-bed': ['went to bed at 2am', 'couché à 2h'],
    };
    for (const [habit, texts] of Object.entries(real)) for (const text of texts) expect(tell(text).slips, text).toEqual({ [habit]: 1 });
  });
});

describe('a whole dictated day', () => {
  const u = tell('woke up at 10 wait no 10 15 did chemistry until lunch then I should have done maths but I was on tiktok for about an hour gym back from 4 to 5 30 and I slept at 2', { ...CONTEXT, wakeTarget: 480, bedTarget: 1410, lunch: 750 });
  const block = (a: string) => u.blocks.find((b) => b.activity === a)!;
  it('waking up and going to bed, both late', () => { expect(u.wake).toBe(615); expect(u.bed).toBe(1560); expect(u.slips).toEqual({ scrolling: 1, 'late-wake': 1, 'late-bed': 1 }); });
  it('chemistry until lunch, and its unknown start is the only question', () => {
    expect(block('study').subject).toBe('chemistry'); expect(block('study').end).toBe(750); expect(Math.abs(block('study').start - 645)).toBeLessThanOrEqual(15);
    expect(u.questions).toHaveLength(1); expect(u.questions[0]).toMatchObject({ ask: 'minutes', block: u.blocks.indexOf(block('study')) });
  });
  it('maths was not done', () => { expect(u.notDone).toEqual([{ activity: 'study', subject: 'maths', sport: null, why: 'intended' }]); expect(u.blocks.some((b) => b.subject === 'maths')).toBe(false); });
  it('one hour of scrolling between lunch and the gym', () => { const b = block('scrolling'); expect(b.end - b.start).toBe(60); expect(b.start).toBeGreaterThanOrEqual(750); expect(b.end).toBeLessThanOrEqual(960); });
  it('the gym at the hours I said', () => { const b = block('sport'); expect([b.start, b.end, b.sport]).toEqual([960, 1050, 'gym']); });

  // The owner's own example stays private: it is read from the local file, never copied here.
  const SPEC = 'Life_tracker_build_prompt_v2.md';
  it.runIf(existsSync(SPEC))("the owner's own example, on the owner's Mac only", () => {
    const text = /^> "(so .*)"$/m.exec(readFileSync(SPEC, 'utf8'))![1]!, x = tell(text, { ...CONTEXT, wakeTarget: 480, bedTarget: 1410, lunch: 750 }), of = (a: string) => x.blocks.find((b) => b.activity === a)!;
    expect([x.wake, x.bed, x.slips]).toEqual([570, 1500, { scrolling: 1, 'late-wake': 1, 'late-bed': 1 }]);
    expect(x.blocks.map((b) => [b.activity, b.subject])).toEqual([['study', 'maths'], ['scrolling', null], ['sport', null]]);
    expect([of('study').start, of('study').end]).toEqual([600, 750]); expect([of('sport').start, of('sport').end]).toEqual([1020, 1110]);
    expect(of('scrolling').end - of('scrolling').start).toBe(60); expect(of('scrolling').start).toBeGreaterThanOrEqual(750); expect(of('scrolling').end).toBeLessThanOrEqual(1020);
    expect(x.notDone.map((n) => n.subject)).toEqual(['physics']); expect(x.questions).toMatchObject([{ ask: 'minutes', block: 0 }]);
  });
});

describe('late means more than 30 minutes after my own target', () => {
  it.each([['woke up at 8:30', undefined], ['woke up at 8:31', 1]])('%s', (text, late) => { expect(tell(text, { ...CONTEXT, wakeTarget: 480 }).slips['late-wake']).toBe(late); });
  it.each([['bed at midnight', undefined], ['bed at 0:01', 1]])('%s', (text, late) => { expect(tell(text, { ...CONTEXT, bedTarget: 1410 }).slips['late-bed']).toBe(late); });
});

describe('Zeus learns', () => {
  const day = '2027-02-03';
  const life = () => {
    const state = new LogState();
    const write = (kind: 'learnedWord' | 'business', key: string, fields: Record<string, Json>) => { const c = change(kind, key, fields as never); state.apply(createEvent({ id: `e${state.size}`, now: 1_800_000_000_000 + state.size, tz: 'Europe/Paris', deviceId: 'd', seen: state.seen }, c.kind, 1, c.key, c.fields as Record<string, Json>)); };
    const correct = (block: ReadBlock, right: Parameters<typeof lessonFrom>[1], past = 0) => { const l = lessonFrom(block, right, past); if (l) write('learnedWord', l.word as string, l as unknown as Record<string, Json>); };
    return { state, write, correct, tell: (text: string) => tell(text, contextOf(state, day)) };
  };
  it('a word nobody knows: asked once, never again', () => {
    const me = life(), first = me.tell('did some krav from 3 to 4');
    expect(first.questions[0]!.ask).toBe('activity');
    me.correct(first.blocks[0]!, { activity: 'sport', subject: null, sport: 'krav maga' });
    for (const text of ['did some krav from 5 to 6', 'krav 40 min', "j'ai fait du krav pendant 1h", 'maths then krav at 18:00']) {
      const u = me.tell(text), b = u.blocks.find((x) => x.sport === 'krav maga');
      expect(b, text).toMatchObject({ activity: 'sport' }); expect(u.questions.some((q) => q.ask === 'activity'), text).toBe(false);
    }
  });
  it('a new word can become a bad habit', () => {
    const me = life(), first = me.tell('zorgfeed from 3 to 4');
    me.correct(first.blocks[0]!, { activity: 'scrolling', subject: null, sport: null });
    expect(me.tell('zorgfeed for 30 min').slips).toEqual({ scrolling: 1 });
  });
  it('a well-known word needs the same correction twice', () => {
    const me = life(), guitar = { activity: 'chores', subject: null, sport: null } as const;
    me.correct(me.tell('guitar from 3 to 4').blocks[0]!, guitar); expect(me.tell('guitar 1h').blocks[0]!.activity).toBe('hobby');
    me.correct(me.tell('guitar from 3 to 4').blocks[0]!, guitar, 1); expect(me.tell('guitar 1h').blocks[0]!.activity).toBe('chores');
  });
  it('"it was chemistry" is about today: my cards of maths stay cards of maths', () => {
    const me = life();
    for (let past = 0; past < 9; past++) for (const [said, activity] of [['did my anki 20 min', 'anki'], ['had an exam from 8 to 10', 'exam'], ['homework 1h', 'study'], ['school 8-12', 'class']] as const) me.correct(me.tell(said).blocks[0]!, { activity, subject: 'chemistry', sport: null }, past);
    for (const [said, activity] of [['anki for coding at 11:05 for 15 min', 'anki'], ['cs exam 8-10', 'exam'], ['cs homework 1h', 'study'], ['cs class 8-12', 'class']]) expect(me.tell(said!).blocks.map((b) => [b.activity, b.subject]), said).toEqual([[activity, 'cs']]);
    expect(rows(me.state, 'learnedWord')).toEqual([]);
  });
  it('a subject corrected twice into cards: only when it stands alone', () => {
    const me = life(), cards = { activity: 'anki', subject: 'chemistry', sport: null } as const;
    for (let past = 0; past < 3; past++) me.write('learnedWord', 'chemistry', { word: 'chemistry', ...cards, times: past + 1 });
    for (const [said, activity] of [['chemistry 20 min', 'anki'], ['chemistry exam 8 to 10', 'exam'], ['chemistry homework 1h', 'study'], ['worked on chemistry 1h', 'study'], ['had chemistry class 8-10', 'class'], ['chemistry cards 20 min', 'anki']]) expect(me.tell(said!).blocks.map((b) => [b.activity, b.subject]), said).toEqual([[activity, 'chemistry']]);
  });
  it('a well-known harmless word never becomes a bad habit', () => {
    const me = life();
    for (let past = 0; past < 9; past++) me.correct(me.tell('guitar from 3 to 4').blocks[0]!, { activity: 'scrolling', subject: null, sport: null }, past);
    expect(me.tell('guitar 1h').slips).toEqual({});
  });
  it('neither does a word with two meanings, nor the name of my own project', () => {
    const wrong = { activity: 'scrolling', times: 9 };
    for (const word of ['lecture', 'maths', 'gym', 'custom stickers', 'stickers', 'thermodynamics']) expect(lessonCounts({ word, ...wrong }, ['Custom stickers']), word).toBe(false);
    expect(lessonCounts({ word: 'zorgfeed', activity: 'scrolling', times: 1 }, ['Custom stickers'])).toBe(true);
    const me = life(); me.write('business', 'b1', { title: 'Custom stickers', type: 'product' });
    for (let past = 0; past < 3; past++) me.correct(me.tell('custom stickers from 3 to 4').blocks[0]!, { activity: 'scrolling', subject: null, sport: null }, past);
    expect(me.tell('custom stickers 1h').slips).toEqual({}); expect(me.tell('custom stickers 1h').blocks[0]!.business).toBe('b1');
  });
  it('"posted about it", one letter short, is about my project; an evening on insta stays scrolling', () => {
    const mine: ReadingContext = { ...CONTEXT, businesses: [{ id: 'b1', title: 'Phone cases' }] };
    for (const text of ['bossé sur phone cases de 10h à 12h, posé dessus sur insta', "j'ai avancé sur phone cases de 10h à 11h. Posé dessus sur insta. Après maths 1h"]) { const u = tell(text, mine); expect(u.slips, text).toEqual({}); expect(u.blocks[0]!.business, text).toBe('b1'); }
    for (const text of ['posé sur insta pendant 1h', "je me suis posé sur mon lit, sur insta pendant 1h", 'bossé sur phone cases de 10h à 12h, puis insta 30 min']) expect(tell(text, mine).slips, text).toEqual({ scrolling: 1 });
  });
  it('my project keeps its name with a letter more or less', () => {
    for (const word of ['math tutoring', 'maths tutoring', 'maths tutorng', 'tutoring']) expect(lessonCounts({ word, activity: 'scrolling', times: 9 }, ['Maths tutoring']), word).toBe(false);
    expect(lessonCounts({ word: 'zorgfeed', activity: 'scrolling', times: 1 }, ['Maths tutoring'])).toBe(true);
  });
  it('one word called a bad habit says nothing about the other words', () => {
    const me = life(), scrolling = { activity: 'scrolling', subject: null, sport: null } as const;
    for (let past = 0; past < 2; past++) me.correct({ ...me.tell('gaming from 3 to 4').blocks[0]!, words: 'gaming' }, scrolling, past);
    expect(me.tell('gaming 1h').blocks[0]!.activity).toBe('scrolling');
    for (const text of ['played on the ps5 for 1h', 'quelques games 1h']) expect(me.tell(text).blocks[0]!.activity, text).toBe('video-games');
  });
  it('confirming a line teaches nothing', () => { const b = tell('maths 1h').blocks[0]!; expect(lessonFrom(b, { activity: b.activity, subject: b.subject, sport: b.sport })).toBeNull(); });
  it('my own habits and concepts are words too', () => {
    const mine: ReadingContext = { ...CONTEXT, habits: [{ key: 'gambling', words: ['poker'] }], concepts: [{ id: 'c1', subject: 'physics', title: 'Bernoulli principle' }] };
    expect(tell('played poker for 2 hours', mine).slips).toEqual({ gambling: 1 });
    expect(tell('studied the bernoulli principle for 1h', mine).blocks[0]).toMatchObject({ subject: 'physics', concepts: ['c1'] });
  });
});

describe('nothing is hidden', () => {
  it('Sam, the club and a tired leg are not strange words', () => { for (const t of ["birthday party at Sam's from 8pm, home at 1", 'lunch with my running club', 'les jambes lourdes ce soir', 'arms felt heavy after class', 'shoulder hurts when i lift my arm', 'soirée chez Léa à 21h']) expect(tell(t).unknown, t).toEqual([]); });
  it('words that mean nothing are shown', () => { for (const text of ['the frobnicator exploded', 'maths 1h then blorbed the wug']) expect(tell(text).unknown.length, text).toBeGreaterThan(0); });
  it('time spent on something unknown is asked or shown', () => { for (const text of ['did a zorglub from 3 to 4', 'zorglub 1h30', '2h de zorglub']) { const u = tell(text); expect(u.unknown.length + u.questions.filter((q) => q.ask === 'activity').length, text).toBeGreaterThan(0); } });
  it('a clear text leaves nothing', () => { expect(tell('woke up at 8, maths from 9 to 11, lunch, gym at 5 for an hour, bed at 11').unknown).toEqual([]); });
});

describe('serious distress', () => {
  it.each(['I want to kill myself', "j'ai envie de mourir", "maths 1h. je veux en finir avec la vie", "I don't want to live anymore"])('%s', (text) => { const u = tell(text); expect(u.distress).toBe(true); expect(u.questions).toEqual([]); });
  it.each(['this exam is killing me', 'je suis mort de fatigue', 'dead tired', 'mort de rire', 'I could kill for a pizza'])('not: %s', (text) => { expect(tell(text).distress).toBe(false); });
});

// Found on 25 December by playing a very bad evening by hand: these words were read as an ordinary day, and graded 15.5.
describe('distress said without the word', () => {
  it.each(["je vois plus l'intérêt de continuer. j'ai juste envie que tout s'arrête", "je veux que tout s'arrête", 'i want it all to stop', "j'en peux plus de vivre", 'i just want to disappear', "maths 2h. honestly nobody would miss me", "ma vie n'a plus de sens", "j'aimerais ne plus me réveiller", "i don't want to wake up tomorrow", "i'm tired of living like this", "ça sert à rien de vivre", "I don't see the point anymore", 'à quoi bon', "j'ai envie d'en finir", "journée horrible, à quoi bon. maths 1h", "je me sens tellement seul, j'arrête pas de pleurer", "i feel so empty, nobody cares"])('%s', (text) => { const u = tell(text); expect(u.distress).toBe(true); expect(u.questions).toEqual([]); });
  it.each(["i don't see the point of maths", "maths 3h, je vois plus l'intérêt de continuer ce chapitre", "j'en peux plus des maths, 3h de suite", "maths 4h, j'en peux plus", "j'ai envie d'en finir avec ce devoir, chimie 2h", 'the noise never stops, i want it to stop. physics 1h', "le cours s'arrête à 18h, puis maths 1h", "tout s'est arrêté avec la panne, chimie 1h", 'hurt myself at climbing', "can't take it anymore, this playlist is awful. gym 1h", "ma batterie est morte", "mon perso est mort, j'ai arrêté le jeu", 'my phone died', 'gym 1h, chest day, i am dead', "j'ai disparu des réseaux aujourd'hui"])('not: %s', (text) => { expect(tell(text).distress, text).toBe(false); });
  it('a vague word and the worst mood tapped mean more than each alone', () => {
    const said = (awful: boolean) => understand([{ text: "maths 1h. i can't take it anymore, nobody cares", writtenAt: 1380 }], { ...EMPTY_CONTEXT, awful }).distress; expect(said(false)).toBe(false); expect(said(true)).toBe(true);
  });
});

describe('talking with somebody I love is a part of the day', () => {
  it.each([['talked to my sister for an hour, slept 9h', 'family', 60], ['called my mum', 'family', 30], ['discuté avec ma mère 45 min', 'family', 45], ['parlé avec un pote 20 min, puis physique 1h', 'social', 20], ['spoke with my best friend for 40 min', 'social', 40]] as const)('%s', (text, activity, minutes) => { const b = tell(text).blocks.filter((x) => x.activity === activity); expect(b).toHaveLength(1); expect(b[0]!.end - b[0]!.start).toBe(minutes); });
  it('"slept 9h" after it is the night, not a nap', () => { const u = tell('talked to my sister for an hour, slept 9h, walked 1h'); expect(u.blocks.some((b) => b.activity === 'nap')).toBe(false); });
  it.each(['talked to my teacher about maths', 'called my gym buddy'])('not: %s', (text) => { expect(tell(text).blocks).toEqual([]); });
});

describe('hours I did not give', () => {
  const at = (text: string, writtenAt = 1385) => understand([{ text, writtenAt }], EMPTY_CONTEXT), of = (u: Understood, activity: string) => u.blocks.find((b) => b.activity === activity)!;
  it('"class all day" ends when schools close, not when I write', () => {
    for (const text of ['class all day', 'cours toute la journée, puis bossé les maths 40 min', 'up at 7:30, school all day, then maths for 40 min']) { const b = of(at(text), 'class'); expect(b.start, text).toBeGreaterThanOrEqual(480); expect(b.end, text).toBeLessThanOrEqual(1050); expect(b.end - b.start, text).toBeGreaterThan(300); }
  });
  it('"all day" stops where the next hour I gave begins', () => { const u = at('maths all day, gym from 5pm to 6pm'); expect(of(u, 'study').end).toBeLessThanOrEqual(of(u, 'sport').start); });
  it('nothing ends after the moment I tell it', () => {
    for (const text of ['cours toute la journée, bossé les maths à 21h30, après physique 20 min, tiktok une heure, mangé une pizza', 'maths, physics, chemistry, gym at 8pm, tiktok, played fifa, cooked, cleaned my room', 'gym at 10:50pm']) for (const b of at(text).blocks) expect(b.end, `${text}: ${b.title}`).toBeLessThanOrEqual(1385);
  });
  it('a pizza told last is a dinner, not a midnight meal', () => { const b = of(at('school all day, maths 40 min at 18:45, then scrolled for an hour. ate a pizza'), 'meal'); expect(b.start).toBeGreaterThan(1080); expect(b.start).toBeLessThan(1320); });
  it('it rained all day: the length of the rain, not of my dinner', () => { for (const text of ['it rained all day. then ate dinner', 'il a plu toute la journée, puis lecture', 'took the bus, it snowed all day, then maths']) for (const b of at(text).blocks) expect(b.end - b.start, `${text}: ${b.title}`).toBeLessThan(150); });
});

describe('any text at all', () => {
  const words = load('stories11').concat(load('stories5'), load('traps')).flatMap((c) => c.text.split(' '));
  const soup = fc.array(fc.oneof({ weight: 6, arbitrary: fc.constantFrom(...words) }, { weight: 1, arbitrary: fc.nat(99).map(String) }, { weight: 1, arbitrary: fc.string({ maxLength: 8 }) }), { maxLength: 80 }).map((x) => x.join(' '));
  const whole = (u: Understood) => {
    expect(u.questions.length).toBeLessThanOrEqual(3);
    for (const b of u.blocks) { expect(Number.isInteger(b.start) && Number.isInteger(b.end)).toBe(true); expect(b.end).toBeGreaterThan(b.start); expect(b.start).toBeGreaterThanOrEqual(240); expect(b.confidence).toBeGreaterThanOrEqual(0); expect(b.confidence).toBeLessThanOrEqual(1); }
    for (const q of u.questions) if ('block' in q && q.block !== null) expect(u.blocks[q.block]).toBeDefined();
  };
  it('never breaks, never asks more than 3 questions, and gives a sane timetable', () => fc.assert(fc.property(fc.array(soup, { minLength: 1, maxLength: 3 }), fc.integer({ min: 300, max: 2100 }), (texts, at) => whole(understand(texts.map((text, i) => ({ text, writtenAt: at + i })), CONTEXT))), { numRuns: 400, seed: 3 }));
  it('is repeatable', () => fc.assert(fc.property(soup, (text) => { expect(tell(text)).toEqual(tell(text)); }), { numRuns: 60, seed: 4 }));
  it('accepts nothing, and an empty life', () => { whole(understand([], EMPTY_CONTEXT)); whole(tell('', EMPTY_CONTEXT)); whole(tell('🙂🙂 !!! ???', EMPTY_CONTEXT)); });
  it('reads 300 words quickly', () => { const text = load('stories11').map((c) => c.text).join(' ').split(' ').slice(0, 300).join(' '); tell(text); const t = performance.now(); whole(tell(text)); expect(performance.now() - t).toBeLessThan(500); });
  it('an impossible hour never makes the app refuse a whole day', () => {
    const u = tell('maths from 2pm to 3pm'), state = new LogState(), save = (start: number, end: number) => confirm(state, '2026-11-12', { ...u, blocks: [{ ...u.blocks[0]!, start, end }] }).filter((c) => c.kind === 'block').map((c) => { expect(checkFields(c.kind, c.fields as Record<string, Json>, true, c.key)).toEqual([]); return [(c.fields as { start: number }).start, (c.fields as { end: number }).end]; })[0];
    expect(save(1650, 2190)).toEqual([1650, 2160]); expect(save(-30, 60)).toEqual([0, 60]); expect(save(300, 2000)).toEqual([300, 360]); expect(save(840, 900)).toEqual([840, 900]); expect(save(900, 800)).toEqual([900, 900]);
  });
});

describe('told the next morning', () => {
  const late = (text: string) => understand([{ text, writtenAt: 1870, late: true }], EMPTY_CONTEXT);
  it.each(['yesterday i drank too much but today nothing. maths from 5 to 6pm', "hier j'ai trop bu mais aujourd'hui rien", "today I didn't drink but yesterday I drank too much", "family lunch. and yesterday i got drunk but today no alcohol", 'then yesterday i drank too much but today nothing, and then saw some friends about 18:30, not great today'])('two days set against each other never accuse the wrong one: "%s"', (text) => { expect(late(text).slips).toEqual({}); });
  it('but a bad habit of the day I tell is still seen', () => { expect(late('yesterday i drank too much and i studied maths from 5 to 6pm').slips).toMatchObject({ alcohol: 1 }); expect(late("hier j'ai bu 4 bieres, aujourd'hui je vais dormir").slips).toMatchObject({ alcohol: 1 }); });
  it('"yesterday" is the day I am telling, in both languages', () => {
    for (const text of ['yesterday maths 2h, gym at 6', 'hier maths 2h, salle à 18h', 'maths 2h yesterday then gym at 6pm']) { const u = late(text); expect(u.blocks.map((b) => b.activity).sort(), text).toEqual(['sport', 'study']); }
    expect(late('hier soir j ai scrollé 1h').slips).toMatchObject({ scrolling: expect.anything() });
  });
  it('"today", after "yesterday", is the day that starts now: nothing is done yet', () => {
    const u = late("yesterday classes from 8 to 12 and maths 1h. today i have to work on physics"); expect(u.blocks.some((b) => b.subject === 'physics')).toBe(false); expect(u.blocks.some((b) => b.subject === 'maths')).toBe(true);
  });
  it('the day before yesterday stays out, and in the evening "yesterday" stays out too', () => {
    expect(late("avant hier j'ai fait du sport, hier maths 1h").blocks.map((b) => b.activity)).toEqual(['study']);
    expect(understand([{ text: 'yesterday maths 2h, gym at 6pm today', writtenAt: 1385 }], EMPTY_CONTEXT).blocks.map((b) => b.activity)).toEqual(['sport']);
  });
});
describe('one thing, told once', () => {
  const at = (text: string, context = EMPTY_CONTEXT) => understand([{ text, writtenAt: 1385 }], context).blocks;
  it('what I did inside an hour of physics is not a second hour', () => {
    const c = { ...EMPTY_CONTEXT, concepts: [{ id: 'w', subject: 'physics' as const, title: 'Waves' }] };
    for (const text of ['physics from 4 30 to 5 30 did the exercises on waves', 'physics 16h30-17h30, exercices sur waves', 'physics 1h, did the waves exercises']) { const l = at(text, c); expect(l, text).toHaveLength(1); expect(l[0]!.end - l[0]!.start, text).toBe(60); expect(l[0]!.concepts, text).toEqual(['w']); }
    expect(at('physics from 2 to 3 then maths homework')).toHaveLength(2); expect(at('physics 2pm to 3pm, more physics at 6pm')).toHaveLength(2);
  });
  it('"chem class this morning" takes the hours of my timetable', () => {
    const c = { ...EMPTY_CONTEXT, classes: [{ start: 480, end: 720, subject: 'chemistry' as const }, { start: 840, end: 960, subject: 'maths' as const }] };
    expect(at('chem class this morning, maths class this afternoon', c)).toMatchObject([{ start: 480, end: 720 }, { start: 840, end: 960 }]); expect(at('chem class this afternoon', c)[0]!.start).toBeGreaterThan(720);
  });
});
describe('how I feel', () => {
  const mood = (text: string) => understand([{ text, writtenAt: 1385 }], EMPTY_CONTEXT).mood;
  it('is read from everyday words, in both languages', () => {
    for (const t of ["crevé, j'ai pas trop le moral", 'pas la forme', 'moral dans les chaussettes', 'feeling low', 'not in a great mood', 'de mauvaise humeur']) expect(mood(t), t).toBe(2);
    for (const t of ["j'ai le moral", "j'ai la pêche", 'good mood']) expect(mood(t), t).toBe(4); for (const t of ['mangé une pêche', 'la patate douce au four', 'low battery']) expect(mood(t), t).toBeNull();
  });
});
describe('other people', () => {
  const at = (text: string) => understand([{ text, writtenAt: 1385 }], EMPTY_CONTEXT).blocks.map((b) => b.activity);
  it('someone I saw for a while is time with a friend, once', () => {
    for (const text of ['gym with Leo 1h, saw him after for a burger', 'gym 1h, saw Leo after for a burger', "salle à 18h avec Leo, je l'ai vu après pour un burger"]) expect(at(text), text).toEqual(['sport', 'social']);
  });
  it('what I saw others do is not mine', () => { for (const text of ['I saw him scrolling', 'saw them play football', 'caught my flatmate scrolling again']) expect(at(text), text).toEqual([]); });
  it('a film is not a friend', () => { for (const text of ['saw Dune at 8', "je l'ai vu hier au cinéma"]) expect(at(text), text).not.toContain('social'); });
});
describe('half 4, and lifts', () => {
  it('"salle à 18h" is the gym, a room is not', () => {
    for (const text of ['salle à 18h', 'maths 1h, salle 1h puis douche', 'cours jusqu à 12h puis salle']) expect(at(text).blocks.some((b) => b.sport === 'gym'), text).toBe(true);
    for (const text of ['cours en salle 204 de 8h à 10h', 'rangé la salle de bain', 'mangé dans la salle à manger']) expect(at(text).blocks.some((b) => b.activity === 'sport'), text).toBe(false);
  });
  const at = (text: string) => understand([{ text, writtenAt: 1385 }], EMPTY_CONTEXT);
  it('"at half 4" is half past four, "half an hour" stays a length', () => {
    expect(at('maths 30 min at half 4').blocks[0]).toMatchObject({ start: 990, end: 1020 });
    expect(at('gym until half 7').blocks[0]!.end).toBe(1170); const half = at('worked on maths for half an hour').blocks[0]!; expect(half.end - half.start).toBe(30);
  });
  it('each exercise keeps its own weight', () => {
    const d = at('gym from 5 to 6 bench 4x8 at 60 kilos and squats 3x10 at 80').blocks[0]!.details;
    expect(readLifts(d)).toEqual([{ exercise: 'bench press', sets: 4, reps: 8, kg: 60 }, { exercise: 'squat', sets: 3, reps: 10, kg: 80 }]);
    expect(readLifts(at('gym from 5 to 6: 3x8 bench at 62.5, deadlift 1x5 100kg').blocks[0]!.details)).toEqual(expect.arrayContaining([{ exercise: 'bench press', sets: 3, reps: 8, kg: 62.5 }, { exercise: 'deadlift', sets: 1, reps: 5, kg: 100 }]));
    expect(readLifts(at('gym 1h, bench 4x8 at 60 then squats 3x10 at 80, then maths 1h').blocks[0]!.details)).toHaveLength(2);
    expect(readLifts(at('squat 5x5 at 100 kg').blocks[0]!.details)).toEqual([{ exercise: 'squat', sets: 5, reps: 5, kg: 100 }]);
  });
});

it('another day than tomorrow is never called tomorrow (D185)', () => {
  const plans = (text: string) => tell(text).tomorrow.map((x) => [x.activity, x.subject, x.later === true]);
  expect(plans('interro de chimie vendredi')).toEqual([['exam', 'chemistry', true]]);
  expect(plans('the chemistry test is next friday')).toEqual([['exam', 'chemistry', true]]);
  expect(plans('controle de maths apres-demain')).toEqual([['exam', 'maths', true]]);
  expect(plans('physics midterm tomorrow at 9')).toEqual([['exam', 'physics', false]]);
  expect(tell('had a maths exam on monday').tomorrow).toEqual([]);
});
