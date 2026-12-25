// Every way to say a length or an hour, crossed with activities and parts of the day: the right answer is known by construction.
// Found on 25 December: "gym 1h in the morning" was read as one o'clock at night.
import { describe, expect, it } from 'vitest';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { understand } from '../../src/parser/understand.ts';

type Act = [text: string, what: string]; type Part = [text: string, from: number, to: number]; type Hour = [text: string, start: number | null, end: number | null];
const EN: Act[] = [['maths', 'maths'], ['physics homework', 'physics'], ['gym', 'gym'], ['guitar', 'hobby'], ['worked on my shop', 'business'], ['studied chemistry', 'chemistry'], ['went running', 'running']];
const FR: Act[] = [['maths', 'maths'], ['devoirs de physique', 'physics'], ['muscu', 'gym'], ['guitare', 'hobby'], ["j'ai fait des maths", 'maths'], ['révisé la chimie', 'chemistry'], ['foot', 'football']];
const LONG_EN: [string, number][] = [['1h', 60], ['2h', 120], ['1h30', 90], ['45 min', 45], ['an hour', 60], ['for 2 hours', 120], ['for an hour and a half', 90], ['1.5h', 90], ['half an hour', 30], ['3h', 180]];
const LONG_FR: [string, number][] = [['1h', 60], ['2h', 120], ['1h30', 90], ['45 min', 45], ['une heure', 60], ['pendant 2 heures', 120], ['une heure et demie', 90], ['une demi-heure', 30]];
const PARTS_EN: Part[] = [['this morning', 240, 780], ['in the morning', 240, 780], ['in the afternoon', 690, 1200], ['in the evening', 1020, 1560], ['tonight', 1020, 1560], ['after school', 480, 1560], ['after lunch', 720, 1560], ['before dinner', 480, 1230]];
const PARTS_FR: Part[] = [['ce matin', 240, 780], ['le matin', 240, 780], ["l'après-midi", 690, 1200], ['cet aprem', 690, 1200], ['ce soir', 1020, 1560], ['après les cours', 480, 1560], ['après manger', 720, 1560], ['avant le dîner', 480, 1230]];
const HOURS_EN: Hour[] = [['from 5 to 7', 1020, 1140], ['5-7pm', 1020, 1140], ['17:00-19:00', 1020, 1140], ['at 6', 1080, null], ['at 6 for an hour', 1080, 1140], ['at half past 6', 1110, null], ['until 7pm', null, 1140], ['from 9 to 11 this morning', 540, 660], ['from 2.30 to 4.15', 870, 975], ['at 8 this morning', 480, null], ['at 8 in the evening', 1200, null], ['from 10am to noon', 600, 720], ['starting at 5pm for 90 min', 1020, 1110]];
const HOURS_FR: Hour[] = [['de 17h à 19h', 1020, 1140], ['17h30-19h', 1050, 1140], ['de 5h à 7h ce soir', 1020, 1140], ['à 18h', 1080, null], ['à 18h30 pendant 45 min', 1110, 1155], ["jusqu'à 19h", null, 1140], ['ce matin de 9h à 11h', 540, 660], ['de 10h à midi', 600, 720], ['à 20h ce soir', 1200, null], ['de 17 à 19h', 1020, 1140]];

const read = (text: string) => understand([{ text, writtenAt: 1410 }], EMPTY_CONTEXT).blocks;
const say = (text: string) => `${text} => ${read(text).map((b) => `${b.subject ?? b.sport ?? b.activity} ${b.start}-${b.end}`).join('; ')}`;
type Block = ReturnType<typeof read>[number];
const isIt = (b: Block | undefined, what: string): b is Block => !!b && (b.subject === what || b.sport === what || b.activity === what);
const fits = (b: Block | undefined, what: string, h: Hour) => isIt(b, what) && (h[1] === null || b.start === h[1]) && (h[2] === null || b.end === h[2]);

const NOUNS_EN = ['maths', 'physics', 'gym', 'my homework', 'my run', 'guitar', 'my chemistry exercises'], NOUNS_FR = ['maths', 'physique', 'muscu', 'mes devoirs', 'guitare', 'chimie', 'sport'];
const NOT_EN = ["didn't do X", 'no X today', 'skipped X', "couldn't do X", 'forgot to do X', "didn't have time for X", 'too tired for X', 'wanted to do X but no energy', 'should have done X', 'almost did X', "haven't done X", "didn't touch X", 'X tomorrow', "I'll do X tomorrow", 'need to do X', 'my brother did X', 'my sister did X for 2h', 'X was cancelled', 'I hate X', 'thinking about X'];
const NOT_FR = ['pas fait X', "je n'ai pas fait X", "j'ai séché X", "j'ai oublié X", 'pas eu le temps de faire X', 'trop fatigué pour X', "j'aurais dû faire X", "j'ai failli faire X", 'demain X', 'je ferai X demain', 'faut que je fasse X', 'mon frère a fait X', 'ma sœur a fait X pendant 2h', 'X annulé', 'aucun X'];
const YES_EN = ['finally did X', "didn't want to but did X", 'did X even though tired', 'did X with no phone', 'X done', "X wasn't easy but done", 'did X instead of sleeping', 'got X done', 'a bit of X', 'did a lot of X'], YES_FR = ['enfin fait X', "j'avais pas envie mais j'ai fait X", 'X fait', "j'ai réussi à faire X", "j'ai fait X sans téléphone", 'un peu de X', "j'ai fait X au lieu de dormir"];

const HABITS: [string, string[]][] = [['scrolling', ['tiktok', 'scrolling', 'instagram', 'my phone', 'reels']], ['video-games', ['video games', 'fifa', 'gaming', 'fortnite']], ['alcohol', ['beer', 'alcohol', 'wine', 'vodka']]];
const NEVER = ['no X today', "didn't touch X", 'zero X', 'resisted X', 'avoided X', 'my brother was on X all day', 'wanted X but resisted', 'deleted X', 'X free day', 'day without X', 'thinking of X', 'almost X but no', 'talked about X in class', 'an essay about X', 'yesterday X, not today', 'pas de X', 'aucun X', "j'ai résisté à X", "j'ai pas touché à X", 'mon frère était sur X', 'sans X'];

describe('crossed sentences', () => {
  it('a bad habit that did not happen is never counted', () => {
    const wrong: string[] = [];
    for (const [habit, names] of HABITS) for (const x of names) for (const frame of NEVER) for (const text of [frame.replace('X', x), `${frame.replace('X', x)}. maths 1h`]) if ((understand([{ text, writtenAt: 1410 }], EMPTY_CONTEXT).slips[habit] ?? 0) > 0) wrong.push(text);
    expect(wrong).toEqual([]);
  });
  it.each([['a beer', 1], ['3 beers', 3], ['two glasses of wine', 2], ['a beer and 2 shots', 3], ['2 beers and a shot', 3], ['un verre de vin', 1], ['deux verres de vin', 2]])('%s: %i', (text, n) => { for (const f of ['had X', 'X at a party', 'maths 1h, X']) expect(understand([{ text: f.replace('X', text), writtenAt: 1410 }], EMPTY_CONTEXT).drinks, f).toBe(n); });
  it('money: the amount and the way it went', () => {
    const wrong: string[] = [];
    for (const [a, cents] of [['20€', 2000], ['20 euros', 2000], ['€20', 2000], ['12.50€', 1250], ['12,50€', 1250], ['20 balles', 2000], ['1 200 €', 120000], ['20 bucks', 2000], ['15e', 1500]] as const) for (const [f, type] of [['spent X on lunch', 'cost'], ['bought shoes for X', 'cost'], ['paid X for a book', 'cost'], ['earned X tutoring', 'revenue'], ['sold a jacket for X', 'revenue'], ['got paid X', 'revenue'], ['dépensé X', 'cost'], ["j'ai gagné X", 'revenue'], ['acheté des chaussures X', 'cost'], ['grandma gave me X', 'revenue']] as const) { const m = understand([{ text: f.replace('X', a), writtenAt: 1410 }], EMPTY_CONTEXT).money; if (m.length !== 1 || m[0]!.cents !== cents || m[0]!.type !== type) wrong.push(`${f.replace('X', a)} => ${JSON.stringify(m)}`); }
    expect(wrong).toEqual([]);
  });
  it('marks, always out of 20', () => {
    const wrong: string[] = [];
    for (const [g, value] of [['14/20', 14], ['12.5/20', 12.5], ['7/10', 14], ['28/40', 14], ['16 out of 20', 16], ['8 sur 10', 16], ['16 sur 20', 16]] as const) for (const f of ['got X in maths', 'got X at my maths test', 'maths test: X', 'X in maths', "j'ai eu X en maths", 'maths mark X', 'my maths grade is X', 'got my maths test back, X']) { const r = understand([{ text: f.replace('X', g), writtenAt: 1410 }], EMPTY_CONTEXT).grades; if (r.length !== 1 || r[0]!.value !== value || r[0]!.subject !== 'maths') wrong.push(`${f.replace('X', g)} => ${JSON.stringify(r)}`); }
    expect(wrong).toEqual([]);
  });
  it.each(['did 7/10 exercises in maths', 'maths exam on 7/10', 'mood 7/10, maths 1h', 'slept 7h, energy 6/10 in class', 'won 3/5 sets in tennis', 'maths ds le 7/10'])('no mark in: %s', (text) => { expect(understand([{ text, writtenAt: 1410 }], EMPTY_CONTEXT).grades).toEqual([]); });
  it('what I did not do is never a line, and never hides what comes after', () => {
    const wrong: string[] = [];
    for (const [nouns, frames, after] of [[NOUNS_EN, NOT_EN, 'history 1h'], [NOUNS_FR, NOT_FR, 'histoire 1h']] as const) for (const frame of frames) for (const x of nouns) { const text = frame.replace('X', x), both = `${text}, ${after}`, r = read(both); if (read(text).length) wrong.push(say(text)); if (r.length !== 1 || r[0]!.end - r[0]!.start !== 60) wrong.push(say(both)); }
    expect(wrong).toEqual([]);
  });
  it('what I did is a line, even with words that look like a no', () => {
    const wrong: string[] = [];
    for (const [nouns, frames] of [[NOUNS_EN.filter((x) => x !== 'my run'), YES_EN], [NOUNS_FR, YES_FR]] as const) for (const frame of frames) for (const x of nouns) if (read(frame.replace('X', x)).length !== 1) wrong.push(say(frame.replace('X', x)));
    expect(wrong).toEqual([]);
  });
  it('the hour I got up and the hour I slept', () => {
    const night = (text: string) => understand([{ text, writtenAt: 1410 }], EMPTY_CONTEXT), wrong: string[] = [];
    for (const [h, m] of [['7', 420], ['7:30', 450], ['7h30', 450], ['6.45', 405], ['8am', 480], ['half past 7', 450], ['11:15', 675], ['noon', 720]] as const) for (const f of ['woke up at H', 'up at H', 'got up at H', 'wake up H', 'woke at H, maths 1h']) if (night(f.replace('H', h)).wake !== m) wrong.push(f.replace('H', h));
    for (const [h, m] of [['11', 1380], ['11pm', 1380], ['23h', 1380], ['10:45', 1365], ['midnight', 1440], ['1am', 1500], ['half past 11', 1410]] as const) for (const f of ['slept at H', 'went to bed at H', 'in bed at H', 'fell asleep at H', 'asleep by H']) for (const y of ['last night', 'yesterday']) if (night(`${f.replace('H', h)} ${y}`).lastBed !== m) wrong.push(`${f.replace('H', h)} ${y}`);
    for (const [h, m] of [['23h', 1380], ['minuit', 1440], ['1h', 1500], ['22h30', 1350]] as const) for (const f of ['couché à H hier', 'je me suis couché à H hier soir', 'endormi à H hier soir']) if (night(f.replace('H', h)).lastBed !== m) wrong.push(f.replace('H', h));
    expect(wrong).toEqual([]);
  });
  it('a length and a part of the day, in every order', () => {
    const wrong: string[] = [];
    for (const [acts, longs, parts] of [[EN, LONG_EN, PARTS_EN], [FR, LONG_FR, PARTS_FR]] as const) for (const [act, what] of acts) for (const [long, minutes] of longs) for (const [part, from, to] of parts) for (const text of [`${act} ${long} ${part}`, `${part}, ${act} ${long}`, `${act} ${part} ${long}`]) {
      const list = read(text).filter((b) => b.activity !== 'meal'), b = list[0]; if (list.length !== 1 || !isIt(b, what) || Math.abs(b.end - b.start - minutes) > 5 || b.start < from || b.end > to + 5) wrong.push(say(text));
    }
    expect(wrong).toEqual([]);
  });
  it('hours, in every order', () => {
    const wrong: string[] = [];
    for (const [acts, hours] of [[EN, HOURS_EN], [FR, HOURS_FR]] as const) for (const [act, what] of acts) for (const h of hours) for (const text of [`${act} ${h[0]}`, `${h[0]} ${act}`, `${h[0]}: ${act}`, `${act}, ${h[0]}`, `woke up at 7. ${act} ${h[0]}`]) { const b = read(text); if (b.length !== 1 || !fits(b[0], what, h)) wrong.push(say(text)); }
    expect(wrong).toEqual([]);
  });
  it('two activities: each keeps its own hours', () => {
    const wrong: string[] = [];
    for (const [acts, hours, links] of [[EN, HOURS_EN, [', ', ' then ', ' and ', '. ']], [FR, HOURS_FR, [', ', ' puis ', ' et ', '. ']]] as const) for (const [i, [a, wa]] of acts.entries()) { const [b, wb] = acts[(i + 1) % acts.length]!; if (wa === wb) continue; for (const x of hours.filter((h) => h[1] !== null && h[2] !== null && h[2] <= 990)) for (const y of hours.filter((h) => (h[1] ?? 0) >= 1020)) for (const link of links) for (const text of [`${a} ${x[0]}${link}${b} ${y[0]}`, `${x[0]} ${a}${link}${y[0]} ${b}`]) { const r = read(text); if (r.length !== 2 || !fits(r[0], wa, x) || !fits(r[1], wb, y)) wrong.push(say(text)); } }
    expect(wrong).toEqual([]);
  });
  it('1,500 messages of two to five things joined at random: every line keeps its own length or hour', () => {
    let seed = 1; const r = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, pick = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)]!, wrong: string[] = [];
    const en: Act[] = [['maths', 'maths'], ['physics', 'physics'], ['chemistry homework', 'chemistry'], ['gym', 'gym'], ['a run', 'running'], ['guitar', 'hobby'], ['worked on my shop', 'business'], ['hung out with friends', 'social'], ['cooked dinner', 'chores'], ['revised computer science', 'cs'], ['anki', 'anki'], ['called my mum', 'family']];
    const fr: Act[] = [['maths', 'maths'], ['physique', 'physics'], ['exos de chimie', 'chemistry'], ['muscu', 'gym'], ['guitare', 'hobby'], ['bossé sur ma boutique', 'business'], ['vu des potes', 'social'], ['fait le ménage', 'chores'], ['révisé l’info', 'cs'], ['anki', 'anki'], ['appelé ma mère', 'family'], ['couru', 'running']];
    for (let i = 0; i < 1500; i++) {
      const french = r() < 0.4, acts = french ? fr : en, longs = (french ? LONG_FR : LONG_EN).filter(([, m]) => m >= 30), links = french ? [', ', ' puis ', ', puis ', ' et ', '. ', ' ensuite ', '\n'] : [', ', ' then ', ', then ', ' and ', '. ', ' after that ', '\n', ' + '];
      const size = 2 + Math.floor(r() * 4), used = new Set<string>(), parts: { text: string; what: string; long: number | null; at: number | null }[] = []; let t = 510;
      while (parts.length < size) {
        const [act, what] = pick(acts); if (used.has(what)) continue; used.add(what); const kind = r(), a = Math.ceil(t / 30) * 30, long = pick([30, 60, 90, 120]), b = a + long, h = (x: number) => (french ? `${Math.floor(x / 60)}h${x % 60 || ''}` : `${Math.floor(x / 60) % 12 || 12}${x % 60 ? `:${x % 60}` : ''}`);
        if (kind < 0.55) { const [l, m] = pick(longs); parts.push({ text: `${act} ${l}`, what, long: m, at: null }); t += m; } else if (kind < 0.85) { if (b > 1320) break; parts.push({ text: french ? `${act} de ${h(a)} à ${h(b)}` : `${act} from ${h(a)} to ${h(b)}${b >= 720 ? 'pm' : 'am'}`, what, long, at: a }); t = b; } else { parts.push({ text: act, what, long: null, at: null }); t += 120; }
      }
      // "Maths and physics 2h" is one length for two things: not this test.
      let text = ''; parts.forEach((p, j) => { let link = pick(links); while (j && parts[j - 1]!.long === null && /^( and | \+ | et )$/.test(link)) link = pick(links); text += (j ? link : '') + p.text; });
      const blocks = read(text); if (blocks.length !== parts.length || parts.some((p) => { const l = blocks.filter((b) => isIt(b, p.what)); return l.length !== 1 || (p.long !== null && l[0]!.end - l[0]!.start !== p.long) || (p.at !== null && l[0]!.start !== p.at); })) wrong.push(say(text));
    }
    expect(wrong).toEqual([]);
  });
});
