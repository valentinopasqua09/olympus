// Turns a true day into a messy human text, and remembers what was really meant (to score the app).
import type { Activity, Subject } from '../../src/core/model/kinds.ts';
import type { ExamResult, TrueBlock, TrueDay } from '../life.ts';
import type { Person } from '../people.ts';
import { clamp, type Rng } from '../rng.ts';
import { BUSINESS_DETAILS, COUNT_WORDS, DRINKS, FILLERS, FIXES, LINKS, MISHEARD, MOODS, NOTHING_SAID, PAINS, PHRASES, SPORT_NAMES, SUBJECT_NAMES, THINGS_FR, TRAPS, type Lang } from './phrases.ts';

/** What the person meant. Missing = not said, so the app must ask or leave it empty, never invent it. */
export interface Claim {
  about: 'today' | 'tomorrow'; what: Activity | 'wake' | 'bed' | 'drinks' | 'grade' | 'money' | 'mood' | 'sick' | 'pain';
  start?: number; end?: number; minutes?: number; vague?: boolean; value?: number;
  subject?: Subject; sport?: string; title?: string; details?: Record<string, string>; lie?: boolean;
  /** When it really happened. Truth, only for scoring. */
  real?: [start: number, end: number];
}
export interface Said { day: string; writtenAt: number; text: string; claims: Claim[]; traps: string[]; langs: Lang[] }

const SLIPS: Activity[] = ['scrolling', 'video-games', 'masturbation'];
const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/ ,/g, ',').trim();

function sayTime(m: number, lang: Lang, r: Rng): string {
  const h = Math.floor(m / 60) % 24, min = m % 60, two = String(min).padStart(2, '0');
  if (lang === 'fr') {
    if (h === 0 && min === 0) return 'minuit';
    if (h === 12 && min === 0) return 'midi';
    if (h < 5) return `${h}h${min ? two : ''} du mat`;
    return r.weighted([[`${h}h${min ? two : ''}`, 6], [`${h}:${two}`, 1], [`${h} heures${min ? ` ${min}` : ''}`, 1]]);
  }
  if (h === 0 && min === 0) return 'midnight';
  if (h === 12 && min === 0) return 'noon';
  const twelve = h % 12 || 12, half = h < 12 ? 'am' : 'pm';
  if (h < 5) return `${twelve}${min ? `:${two}` : ''}am`;
  const bare = `${twelve}${min ? `:${two}` : ''}`;
  return r.weighted([[`${bare}${half}`, 4], [`${h}:${two}`, 2], [bare, 2], [min === 30 ? `half past ${COUNT_WORDS.en[twelve]}` : `${bare} ${half}`, 1]]);
}
function sayMinutes(n: number, lang: Lang, r: Rng): string {
  const h = Math.floor(n / 60), m = n % 60;
  if (lang === 'fr') {
    if (n === 30) return r.pick(['une demi-heure', '30 min']);
    if (n === 45) return r.pick(["trois quarts d'heure", '45 min', '45 minutes']);
    if (h === 0) return r.pick([`${n} min`, `${n} minutes`]);
    if (m === 0) return r.pick([`${h}h`, h <= 12 ? `${COUNT_WORDS.fr[h]} heure${h > 1 ? 's' : ''}` : `${h}h`]);
    if (m === 30 && r.chance(0.4)) return `${COUNT_WORDS.fr[h] ?? h} heure${h > 1 ? 's' : ''} et demie`;
    return `${h}h${String(m).padStart(2, '0')}`;
  }
  if (n === 30) return r.pick(['half an hour', '30 min', '30 minutes']);
  if (h === 0) return r.pick([`${n} min`, `${n} minutes`, `${n} mins`]);
  if (m === 0) return h === 1 ? r.pick(['an hour', '1h', '1 hour']) : r.pick([`${h}h`, `${h} hours`, `${COUNT_WORDS.en[h] ?? h} hours`]);
  if (m === 30 && r.chance(0.4)) return h === 1 ? 'an hour and a half' : `${COUNT_WORDS.en[h] ?? h} and a half hours`;
  return r.pick([`${h}h${String(m).padStart(2, '0')}`, `${h}h ${m}min`]);
}

interface Piece { words: string; claims: Claim[]; order: number; trap?: string; must?: boolean }

export function speak(person: Person, today: TrueDay, results: readonly ExamResult[], businessName: (id: string) => string, rng: Rng): Said | null {
  const r = rng.fork(`speech/${today.day}`);
  const quiet = person.logs * (today.sick ? 0.8 : 1) * (today.mood <= 1.5 ? 0.75 : 1) * (today.drinks > 3 ? 0.6 : 1);
  if (!r.chance(quiet)) return null;
  const nextMorning = r.chance(0.22);
  const writtenAt = nextMorning ? today.bed : Math.max(today.wake + 60, Math.min(today.bed - 5, today.bed - r.int(5, 90)));
  const mixed = person.french > 0.2 && person.french < 0.8 && r.chance(0.4);
  const main: Lang = r.chance(person.french) ? 'fr' : 'en';
  const lang = (): Lang => (mixed && r.chance(0.4) ? (main === 'fr' ? 'en' : 'fr') : main);
  const used = new Set<Lang>();
  const talk = clamp(person.talk + r.normal(0, 0.22));
  const detail = clamp(person.detail + r.normal(0, 0.18));
  const pieces: Piece[] = [];

  const when = (b: { start: number; end: number }, l: Lang, boast: number): { words: string; claim: Partial<Claim> } => {
    if (!r.chance(0.25 + 0.72 * detail)) return { words: '', claim: {} };
    const vague = r.chance(0.55 - 0.35 * detail);
    const grid = vague ? 30 : r.pick([5, 5, 15]);
    const round = (x: number, g = grid) => Math.round(x / g) * g;
    const start = round(b.start), minutes = Math.max(5, round((b.end - b.start) * boast)), end = Math.max(start + 5, round(boast > 1 ? b.start + minutes : b.end));
    const about = vague ? r.pick(l === 'fr' ? ['vers', 'environ', 'à peu près'] : ['around', 'about', 'like']) : '';
    const T = (m: number) => sayTime(m, l, r), D = () => sayMinutes(minutes, l, r);
    const v = vague ? { vague: true } : {};
    const wrongFirst = r.chance(0.045);
    const fix = (wrong: string, right: string) => (wrongFirst ? `${wrong} ${r.pick(FIXES[l])} ${right}` : right);
    const other = minutes + (minutes > 60 ? -30 : 30);
    switch (r.weighted([['range', 4], ['length', 4], ['from+length', 2.5], ['start', 1.5], ['until', 0.8]] as const)) {
      case 'range': return { words: l === 'fr' ? r.pick([`de ${T(start)} à ${T(end)}`, `${T(start)}-${T(end)}`]) : r.pick([`from ${T(start)} to ${T(end)}`, `${T(start)}-${T(end)}`, `between ${T(start)} and ${T(end)}`]), claim: { start, end, minutes: end - start, ...v } };
      case 'length': return { words: `${l === 'fr' ? r.pick(['pendant', '']) : r.pick(['for', 'for', ''])} ${vague ? about.replace('vers', 'environ') : ''} ${fix(sayMinutes(other, l, r), D())}`, claim: { minutes, ...v } };
      case 'from+length': return { words: `${l === 'fr' ? about || 'à' : about || 'at'} ${T(start)} ${l === 'fr' ? 'pendant' : 'for'} ${fix(sayMinutes(other, l, r), D())}`, claim: { start, minutes, end: start + minutes, ...v } };
      case 'start': return { words: `${l === 'fr' ? about.replace('environ', 'vers') || 'à' : about || 'at'} ${T(start)}`, claim: { start, ...v } };
      case 'until': return { words: `${l === 'fr' ? "jusqu'à" : 'until'} ${T(end)}`, claim: { end, ...v } };
    }
  };

  const describe = (b: Pick<TrueBlock, 'activity' | 'title' | 'subject' | 'sport' | 'session' | 'business'>, l: Lang): [article: string, bare: string] => {
    if (b.subject && b.activity !== 'class') return r.pick(SUBJECT_NAMES[l][b.subject]);
    if (b.activity === 'sport') { const n = r.pick(SPORT_NAMES[l][b.session && r.chance(0.6) ? b.session : b.sport!]!); return [n, n]; }
    if (b.activity === 'business') { const n = businessName(b.business!).toLowerCase(); return [n, n]; }
    const n = l === 'fr' ? THINGS_FR[b.title] ?? b.title : b.title;
    return [n, n];
  };

  const likely: Partial<Record<Activity, number>> = { study: 0.93, anki: 0.8, exam: 0.97, sport: 0.95, business: 0.9, social: 0.85, family: 0.85, class: 0.4, hobby: 0.6, chores: 0.35, nap: 0.55, meal: 0.13, rest: 0.12, scrolling: 0.5, 'video-games': 0.7, masturbation: 0.6 };
  let classSaid = false;
  for (const b of today.blocks) {
    if (b.end > writtenAt || (b.activity === 'class' && classSaid)) continue;
    const slip = SLIPS.includes(b.activity) || (b.drinks ?? 0) > 0;
    let p = (likely[b.activity] ?? 0) * (0.5 + 0.55 * detail) * (b.end - b.start < 20 && !slip ? 0.5 : 1);
    if (slip && r.chance(person.optimism * 0.45)) p = 0; // a small lie by silence
    if (!r.chance(p)) continue;
    const l = lang();
    const [x, bare] = describe(b, l);
    const boast = ['study', 'business', 'sport'].includes(b.activity) && r.chance(person.optimism) ? r.range(1.15, 1.6) : 1;
    let span: { start: number; end: number } = b;
    if (b.activity === 'class') { classSaid = true; const all = today.blocks.filter((c) => c.activity === 'class'); span = { start: all[0]!.start, end: all.at(-1)!.end }; if (span.end > writtenAt) continue; }
    const t = when(span, l, boast);
    const phrase = r.pick(PHRASES[l][b.activity]!);
    let words = phrase.replace('{x}', x).replace('{b}', bare).replace('{t}', t.words);
    const claim: Claim = { about: 'today', what: b.activity, real: [span.start, span.end], ...t.claim, ...(b.subject && (phrase.includes('{b}') || phrase.includes('{x}')) && b.activity !== 'class' ? { subject: b.subject } : {}), ...(b.sport ? { sport: b.sport } : {}), ...(boast > 1 && t.claim.minutes ? { lie: true } : {}) };
    const claims = [claim];
    if (b.activity === 'sport' && b.details && r.chance(0.6 * detail)) {
      const d = b.details;
      if (d.kg) { words += ` ${d.exercise} ${d.sets}x${d.reps} ${r.pick([`${d.kg}kg`, `${d.kg} kg`, l === 'fr' ? `à ${d.kg} kilos` : `at ${d.kg}`])}`; claim.details = d; }
      else if (d.km) { words += ` ${l === 'fr' ? d.km.replace('.', ',') : d.km} km`; claim.details = d; }
    }
    // Drawn apart, so that the other words of the day stay the same.
    if (b.activity === 'business' && b.action) { const q = rng.fork(`business/${today.day}/${b.start}`); if (q.chance(0.35 + 0.5 * detail)) { words += `, ${q.pick(BUSINESS_DETAILS[l][b.action]!)}`; claim.details = { action: b.action }; } }
    if (b.activity === 'anki' && r.chance(0.5 * detail)) { words += ` ${b.details!.cards} ${l === 'fr' ? 'cartes' : 'cards'}`; claim.details = { cards: b.details!.cards! }; }
    if (b.drinks && r.chance(0.8)) {
      const [one, many] = r.pick(DRINKS[l]);
      const n = Math.max(1, Math.round(b.drinks * (r.chance(person.optimism) ? 0.6 : 1)));
      words += ` ${b.drinks === 1 || n === 1 ? one : many.replace('{n}', r.chance(0.5) || n > 12 ? String(n) : COUNT_WORDS[l][n]!)}`;
      claims.push({ about: 'today', what: 'drinks', value: n, ...(n < b.drinks ? { lie: true } : {}) });
    }
    pieces.push({ words: tidy(words), claims, order: b.start, must: b.activity === 'exam' });
    used.add(l);
  }

  const say = (order: number, make: (l: Lang) => { words: string; claims?: Claim[]; trap?: string }) => { const l = lang(); used.add(l); const { words, claims = [], trap } = make(l); pieces.push({ words: tidy(words), claims, order, ...(trap ? { trap } : {}) }); };
  if (r.chance(0.35 + 0.4 * detail)) say(0, (l) => { const m = Math.round(today.wake / 15) * 15; return { words: `${l === 'fr' ? r.pick(['levé à', 'réveillé à', 'debout à']) : r.pick(['woke up at', 'got up at', 'up at'])} ${sayTime(m, l, r)}`, claims: [{ about: 'today', what: 'wake', start: m, real: [today.wake, today.wake] }] }; });
  if (nextMorning && r.chance(0.6)) say(9998, (l) => { const m = Math.round(today.bed / 15) * 15; return { words: `${l === 'fr' ? r.pick(['couché à', 'au lit à', 'dodo à']) : r.pick(['went to bed at', 'in bed at', 'slept at'])} ${sayTime(m, l, r)}`, claims: [{ about: 'today', what: 'bed', start: m, real: [today.bed, today.bed] }] }; });
  for (const g of results) if (g.toldOn === today.day && r.chance(0.85)) say(r.int(600, 1200), (l) => ({ words: `${l === 'fr' ? r.pick(["j'ai eu", 'note de']) : r.pick(['got', 'i got'])} ${String(g.grade).replace('.', l === 'fr' ? ',' : '.')}/20 ${l === 'fr' ? 'en' : 'in'} ${SUBJECT_NAMES[l][g.exam.subject][0]![1]}`, claims: [{ about: 'today', what: 'grade', value: g.grade, subject: g.exam.subject }] }));
  for (const m of today.money) if (r.chance(0.75)) say(1300, (l) => {
    const e = m.cents % 100 ? (m.cents / 100).toFixed(2).replace('.', l === 'fr' ? ',' : '.') : String(m.cents / 100);
    const verb = m.type === 'revenue' ? (l === 'fr' ? r.pick(['vendu pour', "j'ai gagné", 'encaissé']) : r.pick(['made', 'sold for', 'earned'])) : l === 'fr' ? r.pick(['dépensé', 'payé']) : r.pick(['spent', 'paid']);
    return { words: `${verb} ${r.pick([`${e}€`, `${e} euros`, `€${e}`])} ${businessName(m.business).toLowerCase()}`, claims: [{ about: 'today', what: 'money', value: m.type === 'revenue' ? m.cents : -m.cents, title: businessName(m.business) }] };
  });
  if (r.chance(0.35 + 0.3 * talk)) say(9999, (l) => ({ words: r.pick(MOODS[l][today.mood - 1]!), claims: [{ about: 'today', what: 'mood', value: today.mood }] }));
  if (today.sick && r.chance(0.8)) say(1, (l) => ({ words: l === 'fr' ? r.pick(['je suis malade', "j'ai de la fièvre"]) : r.pick(['i am sick', 'got a fever']), claims: [{ about: 'today', what: 'sick' }] }));
  // Drawn apart, so that the other words of the day stay the same.
  const pain = today.hurts ? PAINS[today.hurts] : undefined, q = rng.fork(`pain/${today.day}`);
  if (pain && q.chance(0.4)) { const l: Lang = q.chance(person.french) ? 'fr' : 'en'; pieces.push({ words: l === 'fr' ? q.pick([`j'ai mal ${pain[2]}`, `encore mal ${pain[2]}`]) : q.pick([`my ${pain[1]} hurts`, `my ${pain[1]} is painful`, `my ${pain[1]} still hurts`]), claims: [{ about: 'today', what: 'pain', title: pain[0] }], order: q.int(500, 1500) }); used.add(l); }
  const clean = today.drinks === 0 && !today.blocks.some((b) => SLIPS.includes(b.activity));
  if (r.chance(clean ? 0.3 : 0.14)) say(r.int(700, 1500), (l) => {
    // A true denial only: never "zero tiktok" on a day with tiktok.
    const safe = TRAPS[l].filter((s) => (today.drinks === 0 || !/drink|bu |beer|bière|today nothing|là rien/.test(s)) && (!today.blocks.some((b) => b.activity === 'scrolling') || !/tiktok|phone in bed|téléphone au lit|almost scrolled|failli scroller/.test(s)) && (!today.blocks.some((b) => b.activity === 'video-games') || !/not me|pas moi/.test(s)));
    const s = r.pick(safe); return { words: s, trap: s };
  });
  if (r.chance(0.12 + 0.2 * talk)) say(10000, (l) => {
    const subject = r.pick(['maths', 'physics', 'chemistry', 'cs'] as const);
    const name = SUBJECT_NAMES[l][subject][0]!;
    return { words: l === 'fr' ? r.pick([`demain je bosse ${name[0]}`, `demain faut que je révise ${name[0]}`]) : r.pick([`tomorrow i will do ${name[1]}`, `need to study ${name[1]} tomorrow`]), claims: [{ about: 'tomorrow', what: 'study', subject }] };
  });
  for (let n = r.poisson(talk * 1.6); n > 0; n--) say(r.int(500, 1500), (l) => ({ words: r.pick(NOTHING_SAID[l]) }));

  pieces.sort((a, b) => a.order - b.order);
  for (let i = 1; i < pieces.length; i++) if (r.chance(0.12)) [pieces[i - 1], pieces[i]] = [pieces[i]!, pieces[i - 1]!];
  const count = (list: Piece[]) => list.reduce((s, p) => s + p.words.split(' ').length + 2, 0);
  while (count(pieces) > 270) pieces.splice(pieces.findLastIndex((p) => !p.must), 1);
  while (pieces.reduce((s, p) => s + p.words.split(' ').length, 0) < 5) say(1000, (l) => ({ words: r.pick(NOTHING_SAID[l]) }));

  const punctuation = r.weighted([['none', 0.35], ['commas', 0.4], ['full', 0.25]] as const);
  const noise = r.chance(0.45) ? r.range(0.01, 0.05) : 0;
  let text = pieces.map((p, i) => {
    const link = i && r.chance(0.55) ? r.pick(LINKS[main]) : '';
    const filler = r.chance(0.08 * (1 + talk)) ? r.pick(FILLERS[main]) : '';
    const s = tidy(`${link} ${filler} ${p.words}`);
    return punctuation === 'full' ? s[0]!.toUpperCase() + s.slice(1) : s;
  }).join(punctuation === 'full' ? '. ' : punctuation === 'commas' ? ', ' : ' ');
  if (noise) text = text.split(' ').map((w) => {
    const swap = MISHEARD[main].find(([a]) => a === w);
    if (swap && r.chance(0.15)) return swap[1];
    if (/\d/.test(w) || w.length < 5 || !r.chance(noise)) return w;
    const i = r.int(1, w.length - 2);
    return r.pick([w.slice(0, i) + w.slice(i + 1), w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2), w.slice(0, i) + w[i] + w.slice(i)]);
  }).join(' ');
  if (r.chance(0.2)) text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return { day: today.day, writtenAt: nextMorning ? writtenAt + r.int(420, 640) : writtenAt, text, claims: pieces.flatMap((p) => p.claims), traps: pieces.flatMap((p) => p.trap ?? []), langs: [...used] };
}
