// The door of the parser: my texts of one day in, a timetable with its doubts out.
import type { Activity, FieldsOf, Part, Subject } from '../core/model/kinds.ts';
import { joinLifts, writeLifts } from '../core/model/lifts.ts';
import { DICTIONARY, match, type Sense, type Tag } from './lexicon.ts';
import { place, type Draft } from './place.ts';
import { read, SLIP_ACTS, type Group, type Reading } from './read.ts';
import { tokenize, typos } from './text.ts';
import type { Time } from './times.ts';
import type { DayText, NotDone, Question, ReadBlock, ReadingContext, Span, Understood } from './types.ts';

interface Item extends Draft {
  subject: Subject | null; concepts: string[]; sport: string | null; business: string | null; part: Part | null; action: string; details: Record<string, string>;
  sure: number; group: Group; text: number; slip: string | null; /** A bad habit Zeus is not sure about. */ asks?: string; count: number; /** "One hour each". */ each?: boolean; /** Came from a list of classes. */ listed?: boolean; what: boolean; vagueSubject: boolean;
}
type Act = Extract<Sense, { k: 'act' }>;
const PRODUCTIVE = new Set<Activity>(['study', 'anki', 'sport', 'business']);

/** What a group of words means, once its words are put together. */
function meaning(g: Group, context: ReadingContext, nearBusiness: string | null): Omit<Item, 'group' | 'text' | 'times' | 'writtenAt'> | null {
  const has = (...t: Tag[]) => t.some((x) => g.tags.has(x));
  // "Tennis with my brother" is tennis, "dinner with my family" is family, "cooked dinner" is cooking.
  const light = (s: Act) => (s.id === 'sport:sport' ? 1 : s.a === 'rest' ? 1 : s.a === 'meal' ? 2 : s.a === 'social' ? 3 : s.a === 'family' ? 4 : 5);
  const working = has('cards', 'homework', 'work') || g.senses.some((s) => s.k === 'subject');
  const act = g.senses.filter((s): s is Act => s.k === 'act' && !(s.a === 'transport' && working)).reduce<Act | undefined>((best, s) => (!best || light(s) >= light(best) ? s : best), undefined);
  const concepts = g.senses.filter((s) => s.k === 'concept'), named = g.senses.find((s) => s.k === 'subject');
  const other = concepts.find((c) => c.s === null)?.title;
  const subject = named?.k === 'subject' ? named.s : concepts[0]?.s ?? act?.subject ?? null;
  const business = g.senses.find((s) => s.k === 'business'), part = g.senses.find((s) => s.k === 'part'), habit = g.senses.find((s) => s.k === 'habit');
  const muscles = g.senses.filter((s) => s.k === 'muscle').map((s) => s.name), lifts = g.senses.filter((s) => s.k === 'exercise').map((s) => s.name);
  const timed = g.times.length > 0;
  const make = (activity: Activity, title: string, more: Partial<Item> = {}) => ({
    activity, title, subject: null, concepts: [], sport: null, business: null, part: null, action: '', details: {}, sure: g.doubt ? 0.5 : g.repaired ? 0.85 : 1, slip: null, count: Math.max(1, SLIP_ACTS.has(activity) ? g.count : 1), what: false, vagueSubject: false, ...more,
  });
  const study = () => {
    const exam = has('exam') ? context.exams.find((e) => !subject || e.subject === subject) : undefined;
    return make('study', subject ?? other ?? 'study', { subject, concepts: concepts.flatMap((c) => (c.id ? [c.id] : [])), vagueSubject: subject === null && !other, sure: subject || other ? (has('work', 'homework') || timed ? 1 : 0.7) : 0.6, ...(exam ? {} : {}) });
  };
  if (g.minor) return null;
  if (g.unknown) return timed ? make('other', '', { what: true, sure: 0.3 }) : null;
  if (habit && !act) return make('other', habit.key, { slip: habit.key });
  if (has('alcohol', 'glass', 'drank', 'drunk')) return null; // counted apart

  // Going to a class of something is that thing, except for school subjects.
  if ((business && act?.id === 'chores:paperwork') || ((business || part) && act?.a === 'hobby')) return businessOf();
  if (act && !(act.a === 'business' && subject && !business) && !(act.a === 'scrolling' && has('post') && (business || part || nearBusiness || context.businesses.length === 1))) {
    if (act.a === 'sport' && has('watch')) return make('hobby', 'watching');
    if (act.a === 'sport' || (muscles.length || lifts.length) && act.sport === 'gym') return sportOf(act);
    if (act.learned) return make(act.a, act.title, { subject: act.subject ?? null, sport: act.sport ?? null, ...(SLIP_ACTS.has(act.a) ? { slip: act.a } : {}) });
    if (act.a === 'business' || (business && act.a !== 'study')) return businessOf();
    if (has('cards') && act.a === 'hobby') return make('hobby', act.title);
    if (subject && (has('watch') || act.id === 'scrolling:youtube')) return study();
    if (SLIP_ACTS.has(act.a)) return has('watch') && act.a === 'video-games' ? make('hobby', 'watching') : make(act.a, act.title, { slip: act.a, ...(act.doubt ? { sure: 0.4 } : {}) });
    if (['social', 'meal'].includes(act.a) && g.words.some((x) => /^(with|avec) /.test(x) && /(parents|family|famille|mum|mom|dad|mere|pere|grand|brother|sister|frere|soeur|cousin|aunt|uncle|tante|oncle)/.test(x))) return make('family', 'family');
    if ((act.a === 'meal' || g.words.some((x) => /(beach|plage|lake|lac)$/.test(x))) && has('company')) return make('social', 'friends');
    if ((/^(bus|train|metro|tram|rer)$/.test(g.key) || (act.id === 'rest:break' && !g.times.some((x) => x.from || x.to))) && (!timed || act.id === 'rest:break')) return null;
    return make(act.a, act.title);
  }
  if ((muscles.length || lifts.length || g.facts.some((f) => f.f === 'km' && f.km >= 1)) && !subject) {
    if (!muscles.length && !lifts.length) return sportOf({ k: 'act', a: 'sport', id: 'sport:running', title: 'running', sport: 'running' });
    const alone = muscles.length + lifts.length === 1 && !timed && !g.facts.length && !has('day', 'session', 'work', 'play');
    if (alone && !/^(leg|chest|pecs|push|squat|deadlift|bench press|developpe)/.test(g.key)) return null;
    return sportOf({ k: 'act', a: 'sport', id: 'sport:gym', title: 'gym', sport: 'gym' });
  }
  if (business || part || (act?.a === 'scrolling')) return businessOf();
  if (has('cards')) return has('play') ? make('hobby', 'board games') : make('anki', subject ?? 'anki', { subject });
  if (has('exam')) {
    if (has('work', 'homework', 'watch')) return study();
    const today = context.exams.find((e) => !subject || e.subject === subject);
    if (!today && !timed && !subject) return null;
    const known = today?.start != null ? { start: today.start, end: today.start + 120 } : undefined;
    return make('exam', subject ?? today?.subject ?? 'exam', { subject: subject ?? today?.subject ?? null, ...(known ? { known } : {}) });
  }
  // "home from school", "before class": only a landmark. "behind in physics": only a mention.
  if (/^(from|before|after|avant|apres|depuis)$/.test(g.prep) && has('class') && !timed && !subject) return null;
  if (subject && !timed && !has('work', 'homework', 'class', 'cards', 'exam') && /^(in|en|at|about|of|than|que|like|love|hate|aime|deteste|adore|behind)$/.test(g.prep)) return null;
  if (has('class')) {
    if ((has('work', 'homework') && subject) || (has('watch') && (subject || other))) return study();
    const mine = subject ? context.classes.filter((c) => c.subject === subject) : context.classes;
    return make('class', subject ?? other ?? 'class', { subject, ...(mine.length ? { known: { start: mine[0]!.start, end: mine.at(-1)!.end } } : {}) });
  }
  if (subject || other || has('homework')) return concepts.length && !named && !has('work', 'homework') && !timed ? null : study();
  // "finished work at 5": a job, not studying.
  if (has('work') && /^work( at)?$/.test(g.key) && g.times.length === 1 && g.times[0]!.to && !g.times[0]!.from) return null;
  if (has('work')) return timed || !real(g) ? study() : null;
  if (has('watch')) return make('hobby', 'watching', { sure: 0.7 });
  if (has('play')) return timed ? make('other', 'played', { what: true, sure: 0.3 }) : null;
  if (has('session')) return timed ? make('sport', 'sport', { sure: 0.5, what: true }) : null;
  if (has('people', 'company')) return timed || has('company') ? make('social', 'friends', { sure: 0.8 }) : null;
  return null;

  function sportOf(a: Act) {
    const details: Record<string, string> = {};
    // A weight without an exercise belongs to the exercise said just before.
    g.lifts.forEach((l, i) => { l.exercise ||= g.lifts[i - 1]?.exercise ?? ''; }); Object.assign(details, writeLifts(g.lifts));
    for (const f of g.facts) if (f.f === 'km') details.km = String(f.km);
    if (muscles.length) details.muscles = muscles.join(' ');
    const session = g.senses.find((s): s is Act => s.k === 'act' && s.session !== undefined)?.session;
    if (session) details.session = session;
    const sport = g.senses.find((s): s is Act => s.k === 'act' && s.sport !== undefined)?.sport ?? a.sport ?? (muscles.length || lifts.length ? 'gym' : null);
    return make('sport', session ?? sport ?? 'sport', { sport, details, sure: (g.doubt ? 0.5 : 1) * (sport ? 1 : 0.8) });
  }
  function businessOf() {
    const hinted = context.businesses.filter((b) => b.title.toLowerCase().split(/\W+/).some((x) => x.length >= 4 && (g.words.includes(x) || g.words.includes(`${x}s`))));
    const id = business?.id ?? (context.businesses.length === 1 ? context.businesses[0]!.id : nearBusiness ?? (hinted.length === 1 ? hinted[0]!.id : null));
    const p = part?.k === 'part' ? part : has('post') ? { part: 'clients' as const, action: 'social post' } : null;
    if (!business && !timed && !has('work') && !act && !(part && nearBusiness) && !(part?.k === 'part' && real(g) && (part.action === 'cold messages' || /^(shipped|packed|expedie|emballe)( .*)? (orders?|commandes?|colis|parcels?|packages?)$/.test(g.words.join(' '))))) return null;
    return make('business', context.businesses.find((b) => b.id === id)?.title ?? 'business', { business: id, part: p?.part ?? null, action: p?.action ?? '', sure: id ? 1 : 0.7 });
  }
}

const same = (a: { activity: string; subject: Subject | null; sport: string | null; business?: string | null }, b: { activity: string; subject: Subject | null; sport: string | null; business?: string | null }) =>
  a.activity === b.activity && (a.subject === b.subject || !a.subject || !b.subject) && (a.sport === b.sport || !a.sport || !b.sport) && (!a.business || !b.business || a.business === b.business);
/** "Next friday", "lundi", "after-demain" in the same sentence, and no "tomorrow": another day than tomorrow. */
function notTomorrow(reading: Reading, g: Group): boolean {
  const w = reading.tokens.map((t) => t.w); let a = g.i, b = g.j; while (a > 0 && !/^[.;!?]$/.test(w[a - 1]!)) a--; while (b < w.length && !/^[.;!?]$/.test(w[b]!)) b++;
  const said = ` ${w.slice(a, b).join(' ')} `;
  return / (apres demain|day after tomorrow) /.test(said) || (!/ (tomorrow|demain|tmrw|tmr) /.test(said) && / ((mon|tues|wednes|thurs|fri|satur|sun)day|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|weekend|week end|next (week|month)|(semaine|mois) prochaine?) /.test(said));
}
/** "Gave 30€ to my brother", "lost 20€", "found 10€", "baby-sitting, 50€", "cinema, 45€": which way did the money go? null = I ask nothing and show it. */
function handOver(reading: Reading, g: Group, last: Item | undefined, text: number): 'revenue' | 'cost' | null {
  const w = reading.tokens.map((t) => t.w), before = w.slice(Math.max(0, g.i - 4), g.i).join(' '), after = w.slice(g.j, g.j + 5).join(' ');
  if (/^(but |mais )?(my |mon |ma )?(dad|mum|mom|parents|papa|maman|pere|mere|he|she|they|il|elle|ils|\w+) (paid|paye|a paye|ont paye|m a|treated|invited)/.test(after)) return null;
  if (/(^| )(gave me|m a donne|m ont donne|won|found|trouve|gagne|argent de poche|pocket money|got|recu|eu)( \w+)?$/.test(before)) return 'revenue';
  if (/(^| )(customers?|clients?|sales|ventes|commandes|orders)( |$)/.test(w.slice(Math.max(0, g.i - 8), g.j).join(' '))) return 'revenue';
  if (/(^| )(lost|perdu|gave|give|donne|lent|prete|refunded|rembourse|tipped|fine|amende|paid back|cost|coute)( \w+)?$/.test(before) || /^(d|de) [a-z]{3,}/.test(after) || /(midi|lunch)$/.test(w.slice(g.i, g.j).join(' '))) return 'cost';
  if (!last || last.text !== text || g.i - last.group.j > (last.times.length ? 14 : 6) || /[.;!?]/.test(w.slice(last.group.j, g.i).join(' '))) return null;
  return last.activity === 'chores' && last.title === 'helping' ? 'revenue' : ['meal', 'social', 'transport'].includes(last.activity) || (last.activity === 'hobby' && ['watching', 'outing', 'visiting'].includes(last.title)) || (last.activity === 'chores' && last.title === 'shopping') ? 'cost' : null;
}
/** One says when, the other how long. */
const complete = (a: Time, b: Time) => (a.from !== undefined && !a.to && a.minutes === undefined && b.minutes !== undefined && !b.from) || (b.from !== undefined && !b.to && b.minutes === undefined && a.minutes !== undefined && !a.from);
/** "Sold 2 lessons for 50 euros", "acheté un livre 12€": where the sale or the purchase begins, at most a few words before `i`, in the same sentence. */
const SOLD = /^(sold|vendu|vendue|vendus|vendues)$/, BOUGHT = /^(bought|achete|achetee|achetes)$/;
function tradeAt(reading: Reading, i: number, verb: RegExp): number | null {
  for (let k = i - 1; k >= Math.max(0, i - 8); k--) { const { w } = reading.tokens[k]!; if (verb.test(w)) return /^(not|t|never|pas|jamais|rien)$/.test(reading.tokens[k - 1]?.w ?? '') ? null : k; if (/^([.;!?]|then|puis|after|before|apres|avant|and|et)$/.test(w)) return null; }
  return null;
}
/** My body or my people, not a training: "legs felt great", "when I lift my arm", "brunch with the climbing team", "l'équipe de foot". */
const FEELS = /^((still|really|so|a|bit|little|un|peu|encore|tres|trop|all|just|toujours) )*(felt|feel|feels|feeling|hurt|hurts|hurting|ache|aches|ached|aching|pain|pains|sore|tired|heavy|dead|stiff|burn|burned|burning|lourdes?|lourds?|fatiguees?|fatigues?|mortes?|morts?|raides?|en (compote|feu|vrac)|(me )?(font|faisaient|fait|faisait) mal|((was|were|is|are|sont|etaient|est|etait) )((still|really|so|a|bit|little|un|peu|encore|tres|trop|all|just|toujours) )*(tired|sore|heavy|dead|stiff|burning|hurting|fresh|light|weak|killing|lourdes?|lourds?|fatiguees?|fatigues?|mortes?|morts?|raides?|en (compote|feu|vrac)))\b/;
const LIMBS = /^(les |mes |my |the |le |mon )?(legs?|arms?|chest|back|shoulders?|abs|calves|quads|glutes|biceps|triceps|jambes?|bras|dos|pecs|epaules?|abdos|mollets|cuisses|fessiers)$/;
const TEAM = /^(team|club|buddy|buddies|mates?|friends?|crew|partners?|coach|people|guys|teammates?|gang|squad)$/, TRAINED = /^(train|trained|training|practice|practise|play|played|playing|match|game|session|workout|entrainement|entraine|entrainee|joue|jouer|seance|tournoi|tournament|competition|did|fait)$/;
const MET = /^(met|saw|seen|hung|drinks|drink|beers?|party|vu|vus|croise|rencontre|verre|bieres?|soiree)$/;
function notTraining(reading: Reading, g: Group): 'body' | 'people' | null {
  const w = (from: number, to: number) => reading.tokens.slice(Math.max(0, from), Math.max(0, to)).map((t) => t.w), own = w(g.i, g.j).join(' '), after = w(g.j, g.j + 6).join(' '), before = w(g.i - 6, g.i);
  if (/^box(es)?$/.test(own)) return 'body';
  if (LIMBS.test(own) && !g.times.some((x) => x.minutes !== undefined || (x.from && x.to)) && (FEELS.test(after) || /^(sore|tired|heavy|stiff|dead|aching|painful)$/.test(before.at(-1) ?? ''))) return 'body';
  if (/^(lift|lifts|lifted|lifting)$/.test(own) && /^(my|it|him|her|them|up|this|that|boxes|furniture|the (box|boxes|sofa|bed|table)|heavy (things|boxes|stuff))\b/.test(after)) return 'body';
  const next = reading.tokens[g.j]?.w ?? '', far = reading.tokens[g.j + 1]?.w ?? '', theirs = (TEAM.test(next) && !TRAINED.test(far)) || /(equipe|club|copains?|copines?|potes?|coach|team|prof|gars|mecs|entraineur|partenaires?|amis?)( (de|du|d|de la|de l))?$/.test(before.join(' '));
  return theirs && !before.some((x) => TRAINED.test(x)) ? 'people' : null;
}
/** "Donné un cours à un élève", "tutored a kid": a lesson that I give. */
const TAUGHT = /^(tutored|tutoring|taught|teaching|gave (a|maths|lessons)|donne (un|des) cours|donner un cours)/;
const taught = (g: Group | undefined): boolean => !!g && real(g) && g.words.some((x) => TAUGHT.test(x));
const real = (g: Group) => !g.neg && !g.intent && !g.almost && !g.skip && !g.other && !g.avoided && !g.future && g.day === 'today' && !g.dropped;

function moodOf(g: Group, reading: Reading): number | null {
  const s = g.senses.find((x) => x.k === 'mood');
  if (!s || g.day !== 'today' || g.about) return null;
  const w = reading.tokens.map((t) => t.w), near = w.slice(Math.max(0, g.i - 4), g.i), next = w[g.j] ?? '';
  // "my teacher was funny it was ok": a whole sentence about the day is mine, except right after a person.
  if (g.other && (g.j - g.i < 2 || near.some((x) => /^(he|she|they|il|elle|ils|elles|mum|mom|dad|brother|sister|friend|friends|mere|pere|frere|soeur|pote|potes|ami|amie|copine|copain)$/.test(x)))) return null;
  const edge = (x: string | undefined) => x === undefined || /^[.,;!?]$/.test(x);
  let left = g.i - 1;
  while (/^(pretty|so|very|really|super|quite|kinda|kind|of|a|bit|assez|plutot|un|peu|vraiment|tres|trop|and|et|but|mais|also)$/.test(w[left] ?? '')) left--;
  // "Sunburnt but happy", "énervé contre moi".
  const alone = (/^(but|mais)$/.test(near.at(-1) ?? '') && edge(w[g.j])) || (/^(contre|with|at)$/.test(next) && /^(moi|myself)$/.test(w[g.j + 1] ?? ''));
  const mine = alone || g.j - g.i > 1 || /(^| )(today|hui) (was|is|has been|c etait|c est|etait)( \w+)?$/.test(near.join(' ')) || near.some((x) => /^(feel|felt|feeling|am|m|suis|sens|sentais|etais|humeur|mood|day|journee|moral)$/.test(x)) || /^(day|journee|mood|humeur|today|aujourd)$/.test(next) || (edge(w[left]) && (edge(w[g.j]) || /^(about|because|by|but|and|et|mais|car|parce|a|par|pour|de|d|today|aujourd|ce|this|with|que|que)$/.test(w[g.j] ?? ''))) || ((near.at(-1) === 'un' || near.at(-1) === 'peu' || near.at(-1) === 'bit' || near.at(-1) === 'so') && near.length > 0);
  if (!mine) return null;
  return g.neg ? (s.v >= 4 ? 2 : s.v <= 2 ? 3 : 2) : s.v;
}

export function understand(texts: readonly DayText[], context: ReadingContext): Understood {
  const out: Understood = { blocks: [], wake: null, bed: null, lastBed: null, sleepMinutes: null, mood: null, drinks: null, sick: false, pains: [], weightKg: null, grades: [], money: [], slips: {}, notDone: [], tomorrow: [], questions: [], unknown: [], distress: false };
  let items: Item[] = [];
  const doubts: { habit: string; quote: string }[] = [];
  let alcohol = false, drinks = 0;
  const goods: { text: number; from: number; to: number }[] = [];

  texts.forEach(({ text, writtenAt, late }, n) => {
    const reading = read(text, context, late), quote = (a: number, b: number) => text.slice(a, b).trim();
    out.distress ||= reading.distress;
    const doubt = (habit: string, g: Group) => { doubts.push({ habit, quote: context_(text, g) }); };
    const correction = n > 0 && reading.tokens.slice(0, 3).some((t) => /^(actually|no|non|wait|sorry|pardon|enfin|correction|fait|oops|forgot|not)$/.test(t.w));
    reading.groups.forEach((g, k) => {
      const has = (...t: Tag[]) => t.some((x) => g.tags.has(x));
      if (g.dropped) return;
      const span: Span = { text: n, from: g.from, to: g.to };
      const start = { times: g.times, writtenAt, subject: null, concepts: [], sport: null, business: null, part: null, action: '', details: {}, sure: 1, group: g, text: n, slip: null, count: 1, what: false, vagueSubject: false };

      // --- facts that are not activities ---
      const grade = g.facts.find((f) => f.f === 'grade'), money = g.facts.filter((f) => f.f === 'money');
      if (grade && real(g) && g.tags.has('exam') && g.times.some((t) => t.from)) { const known = g.senses.find((x) => x.k === 'subject'); if (known?.k === 'subject') items.push({ ...start, activity: 'exam', title: known.s, subject: known.s }); }
      if (grade && real(g)) { const s = g.senses.find((x) => x.k === 'subject' || x.k === 'concept'); if ((s?.k === 'subject' || s?.k === 'concept') && s.s !== null) { out.grades = [...out.grades.filter((x) => x.subject !== s.s || !correction), { subject: s.s, value: grade.value }]; } else out.unknown.push({ quote: quote(g.from, g.to), span }); return; }
      if (money.length) {
        if (!real(g)) return;
        const near = reading.groups[k - 1], b = g.senses.find((x) => x.k === 'business'), nearBusiness = near?.senses.find((x) => x.k === 'business');
        const sells = items.at(-1), business = b?.k === 'business' ? b.id : nearBusiness?.k === 'business' && near!.j >= g.i - 4 ? nearBusiness.id : taught(near) && sells?.group === near ? sells!.business : null;
        const lesson = [near, reading.groups[k - 2]].find((x) => taught(x) && g.i - x!.j <= 12 && !reading.tokens.slice(x!.j, g.i).some((t) => /^[.;!?]$/.test(t.w)));
        // "Gave a lesson, 20€", "donné un cours, payé 20€": that is what the lesson brought, unless I say that I bought something.
        const type = lesson && !has('invest') && !reading.tokens.slice(lesson.j, g.j + 1).some((t) => /^(spent|spend|bought|buy|achete|acheter|depense|cost|coute)$/.test(t.w)) ? 'revenue' as const : has('invest') ? 'investment' as const : has('spend') ? 'cost' as const : has('earn', 'got') || g.senses.some((x) => x.k === 'part' && x.part === 'selling') ? 'revenue' as const : reading.tokens[g.i - 1]?.w === 'sent' ? 'cost' as const : tradeAt(reading, g.i, SOLD) !== null ? 'revenue' as const : tradeAt(reading, g.i, BOUGHT) !== null ? 'cost' as const : handOver(reading, g, items.at(-1), n);
        // "Sold 2 lessons, 50€", "acheté un livre 12€": the thing is not something I did.
        const from = type === 'revenue' ? tradeAt(reading, g.i, SOLD) : type === 'cost' ? tradeAt(reading, g.i, BOUGHT) : null; if (from !== null) { goods.push({ text: n, from: reading.tokens[from]!.from, to: g.to }); while (items.at(-1)?.text === n && items.at(-1)!.group.i > from && !items.at(-1)!.times.length && items.at(-1)!.activity !== 'business') items.pop(); }
        // "Payé 12,50 de resto": what the money was for, not two more hours of my day.
        if (type === 'cost') { const j = g.j, bought = reading.groups[k + 1]; if (bought && /^(de|d|pour|en|on|for)$/.test(reading.tokens[j]?.w ?? '') && bought.i - j <= 3 && !bought.times.length) { bought.dropped = true; goods.push({ text: n, from: g.from, to: bought.to }); } }
        if (type) for (const m of money) out.money.push({ type, cents: m.cents, business }); else out.unknown.push({ quote: quote(g.from, g.to), span });
        if (!g.met || !g.times.length) return;
      }
      if (has('sick') && g.senses.length === 0) { if (real(g) && !/^(coach|teacher|prof|friend|pote|mum|mom|dad|mere|pere|soeur|frere|sister|brother|partner|binome|cousin|cousine|il|elle|he|she)$/.test(reading.tokens[g.i - 1]?.w ?? '')) out.sick = true; return; }
      if (has('neutral') && g.senses.length === 0) return;
      if (has('hurt')) { if (real(g)) { const b = g.senses.find((x) => x.k === 'body' || x.k === 'muscle'); if (b?.k === 'body' || b?.k === 'muscle') out.pains.push(b.name); } return; }
      const kilos = g.facts.find((f) => f.f === 'kg');
      if (has('weigh') && kilos) { if (real(g)) out.weightKg = kilos.kg; return; }
      const mood = moodOf(g, reading);
      if (g.senses.some((x) => x.k === 'mood')) { if (mood !== null) out.mood = mood; return; }
      // "woke up at 6:30 but went back to sleep until 8"
      if (has('again') && real(g)) { const end = g.times.find((t) => t.to && !t.from), up = items.findLast((x) => x.activity === 'wake'); if (end) { const { to, ...rest } = end; if (up) up.times = [{ ...rest, from: to! }]; else items.push({ ...start, activity: 'wake', title: '', times: [{ ...rest, from: to! }] }); } return; }
      if (has('slept') && g.senses.length === 0) {
        if (real(g) && g.times.some((t) => t.part && t.full)) { items.push({ ...start, activity: 'rest', title: 'rest' }); return; }
        const until = g.times.find((t) => t.to && !t.from), length = g.times.find((t) => t.minutes !== undefined);
        if (until && real(g)) items.push({ ...start, activity: 'wake', title: '', times: [{ ...until, from: until.to! }].map(({ to: _to, ...x }) => x) });
        else if (real(g) && ((length && length.minutes! <= 180) || g.times.some((t) => t.from && t.to && t.from.some(([a]) => t.to!.some(([b]) => b > a && b - a <= 180 && a >= 600 && a < 1200))))) items.push({ ...start, activity: 'nap', title: 'nap' });
        else if (length && real(g)) out.sleepMinutes = length.minutes!;
        else if (g.times.some((t) => t.from && !t.to) && real(g)) items.push({ ...start, activity: 'bed', title: '' });
        return;
      }
      const night = g.times.find((t) => t.from)?.from?.[0]?.[0];
      if ((has('wake') || has('bed') || has('asleep')) && g.senses.length === 0) {
        // "went to bed at 12:30 and woke up at 7", "woke up at noon because I slept at 4": that was the night before.
        if ((has('bed') || (has('asleep') && night !== undefined && night >= 1230)) && !g.neg && !g.other && night !== undefined) {
          const after = reading.groups[k + 1], before = reading.groups[k - 1], link = (a: number, b: number) => reading.tokens.slice(a, b).map((t) => t.w);
          const thenWoke = after?.tags.has('wake') && after.i - g.j <= 12 && !link(g.j, after.i).some((x) => /^[.;!?]$/.test(x)), because = before?.tags.has('wake') && link(before.j, g.i).some((x) => /^(because|since|as|cause|car|parce|vu)$/.test(x));
          // "Fell asleep at my desk around 3, woke up at 4:30": an hour and a half is a nap, not a night.
          const upAt = thenWoke && has('asleep') ? after!.times.find((t) => t.from)?.from : undefined, dozed = upAt && g.times.find((t) => t.from)!.from!.find(([x]) => x >= 660 && x < 1260 && upAt.some(([y]) => y - x > 0 && y - x <= 180));
          if (dozed && !g.words.some((x) => /soir|night|bed/.test(x))) { items.push({ ...start, activity: 'nap', title: 'nap', times: [{ ...g.times.find((t) => t.from)!, from: [dozed], to: [upAt.find(([y]) => y - dozed[0] > 0 && y - dozed[0] <= 180)!] }] }); after!.dropped = true; return; }
          const m = g.times.find((t) => t.from)!.from!, hour = m.find(([x]) => x >= 1200)?.[0] ?? m[0]![0];
          if (g.day === 'yesterday' || thenWoke || because || Math.min(...m.map(([x]) => (x < 480 ? x + 1440 : x))) > writtenAt + 15) { if (g.day !== 'tomorrow' && !g.future && !g.intent) out.lastBed = hour < 480 ? hour + 1440 : hour; return; }
        }
        if (real(g) && has('asleep') && !g.times.length && (/^(on|sur|in|dans|en|devant)$/.test(reading.tokens[g.j]?.w ?? '') || reading.groups.slice(k + 1).some((x) => !x.unknown && x.senses.some((s) => s.k === 'act' || s.k === 'subject')))) items.push({ ...start, activity: 'nap', title: 'nap', sure: 0.6 });
        if (!real(g) || !g.times.some((t) => t.from || t.to)) return;
        // "fell asleep around 3 and woke up at 4": the end of the nap.
        const doze = items.at(-1), up = g.times.find((t) => t.from);
        if (has('wake') && up && doze?.activity === 'nap' && doze.text === n && g.i - doze.group.j <= 12 && doze.times.length === 1 && doze.times[0]!.from && !doze.times[0]!.to) { doze.times = [{ ...doze.times[0]!, to: up.from! }]; return; }
        const nap = has('asleep') && night !== undefined && night > 660 && night < 1230;
        if (nap) items.push({ ...start, activity: 'nap', title: 'nap' });
        else items.push({ ...start, activity: has('wake') ? 'wake' : 'bed', title: '', times: g.times.map((t) => { if (t.from || !t.to) return t; const { to, ...rest } = t; return { ...rest, from: to }; }) });
        return;
      }
      if (has('alcohol', 'glass', 'drank', 'drunk')) {
        const free = g.words.some((x) => /sans alcool|no alcohol|without alcohol|zero alcohol|alcohol free|non alcoholic|virgin/.test(x));
        if (has('soft') && !has('alcohol') && has('company') && real(g)) { items.push({ ...start, activity: 'social', title: 'friends' }); return; }
        // "Pizza + 2 beers with friends, 8 to 11": an evening with friends. The pizza is part of it.
        if (!has('drunk') && has('company', 'people') && g.times.length && !free && real(g)) {
          const meal = items.at(-1); if (meal?.activity === 'meal' && meal.text === n && !meal.times.length && g.i - meal.group.j <= 2) items.pop();
          const evening = items.at(-1); if (evening?.activity === 'social' && evening.text === n && !evening.times.length && g.i - evening.group.j <= 4) evening.times = g.times; else items.push({ ...start, activity: 'social', title: 'friends' }); if (!has('alcohol', 'drank') && !has('consume') && g.count === 0) { doubt('alcohol', g); return; }
        }
        if (free || (has('soft') && !has('alcohol')) || (!has('alcohol', 'drunk', 'drank') && !has('consume') && g.count === 0)) return;
        if (g.neg || g.intent || g.almost || g.skip || g.avoided || g.future || g.day !== 'today' || g.about) return;
        const other = reading.tokens.slice(Math.max(0, g.i - 6), g.i).some((t) => /^(m|me|moi)$/.test(t.w));
        if (g.other && !other) return;
        const certain = !g.doubt && !g.other && (has('alcohol', 'drunk') || g.count > 0 || /trop|too much|way too|un verre|verres|a drink|drinks|coup/.test([...g.words, ...reading.tokens.slice(g.i, g.j + 2).map((t) => t.w)].join(' ')));
        if (certain) { alcohol = true; drinks += g.count; } else doubt('alcohol', g);
        return;
      }

      // "stickers jusqu'à 10h, livré": delivered. The same letters without the accent are a book.
      const sold = items.at(-1)?.activity === 'business' && items.at(-1)!.text === n && !g.times.length && g.words.join(' ') === 'livre' && (reading.tokens[g.i]?.accent || g.link === 'comma');
      if (sold) g.senses.splice(0, g.senses.length, { k: 'part', part: 'selling', action: 'selling' });
      const named = reading.groups.slice(0, k).flatMap((x) => x.senses.flatMap((s) => (s.k === 'business' ? [s.id] : []))).at(-1) ?? null, m = meaning(g, context, named) ?? (g.skip && !g.other && g.senses.some((s) => s.k === 'concept' && s.s === null && /^(English|French|History|Philosophy|Literature|Economics|Biology|Spanish|German|Geography)$/.test(s.title)) ? { ...meaning({ ...g, skip: false, times: [{ i: g.i, j: g.j, minutes: 60 }] }, context, named)!, activity: 'class' as const } : null);
      if (!m) { if (g.unknown && g.times.length === 0) return; return; }
      // "At Sam's", "chez Léa", said right after: the place of the evening.
      if (m.activity === 'social' && /^(at|chez)$/.test(reading.tokens[g.j]?.w ?? '') && reading.tokens[g.j + 1]?.kind === 'word') { const end = reading.tokens[g.j + 2]?.w === 's' ? g.j + 2 : g.j + 1; goods.push({ text: n, from: reading.tokens[g.j]!.from, to: reading.tokens[end]!.to }); }
      if (['social', 'family'].includes(m.activity) && !g.times.length && reading.tokens.slice(Math.max(0, g.i - 3), g.i + 1).some((x) => /^(argued|arguing|fought|argument|dispute|disputee|engueule|engueulee|embrouille|embrouillee)$/.test(x.w))) return;
      if (['social', 'family', 'meal'].includes(m.activity) && real(g) && !g.times.length) {
        const before = items.at(-1), close = before && before.text === n && !before.times.length && g.day === before.group.day && g.i - before.group.j <= 6;
        // "Mum's birthday": the family. "Date night, cinema then restaurant", "birthday, we ate at a restaurant", "cheat meal, pizza": one moment, told in two words.
        if (/^(birthday|bday|anniv|anniversaire|birthday party)$/.test(g.words[0] ?? '') && (/^(mum|mom|dad|mother|father|sister|brother) s$/.test(reading.tokens.slice(Math.max(0, g.i - 2), g.i).map((x) => x.w).join(' ')) || /^(de|d) ?(ma |mon |la |le )?(mere|pere|soeur|frere|grand|mamie|papi|cousin|cousine|tante|oncle|maman|papa)/.test(reading.tokens.slice(g.j, g.j + 3).map((x) => x.w).join(' ')))) { m.activity = 'family'; m.title = 'family'; }
        const evening = items.findLast((x) => x.text === n && ['social', 'family'].includes(x.activity) && !x.times.length && g.i - x.group.j <= 12), outing = /^(restaurant|resto|bar|pub)$/.test(g.words.at(-1) ?? '');
        if (outing && evening && !reading.tokens.slice(evening.group.j, g.i).some((x) => /^[.;!?]$/.test(x.w))) return;
        if (close && m.activity === 'meal' && before.activity === 'meal' && ['food', 'meal'].includes(m.title) && ['comma', 'and', 'none'].includes(g.link)) return;
      }
      // "Won 3-1 at football, played 90 min": how long the match was.
      const played = items.at(-1); if (m.what && m.title === 'played' && played?.text === n && !played.times.length && ['sport', 'video-games', 'hobby'].includes(played.activity) && g.i - played.group.j <= 8) { played.times = g.times; return; }
      if (m.activity === 'sport' && real(g)) {
        const other = notTraining(reading, g), last = items.at(-1), near = last && last.text === n && g.i - last.group.j <= 5 ? last : null; if (other) goods.push({ text: n, from: reading.tokens[g.i]!.from, to: reading.tokens[Math.min(reading.tokens.length, g.j + (other === 'body' ? 4 : 1)) - 1]!.to });
        if (other === 'body') return;
        if (other === 'people') {
          // Dinner with the team: the hours belong to the dinner. A call or a drink with them: friends. "Climbing club from 6 to 8" stays a training.
          if (near && ['meal', 'social', 'family'].includes(near.activity)) { if (g.times.length && !near.times.length) near.times = g.times; return; }
          const ahead = reading.groups[k + 1], meal = ahead && ahead.i - g.j <= 2 && ahead.senses.some((x) => x.k === 'act' && ['meal', 'social'].includes(x.a)); if (meal) return;
          if (reading.tokens.slice(Math.max(0, g.i - 4), g.i).some((x) => /^(called|call|phoned|texted|talked|chatted|messaged|appele|parle|ecrit)$/.test(x.w))) return;
          if (reading.tokens.slice(Math.max(0, g.i - 6), g.j + 4).some((x) => MET.test(x.w))) { items.push({ ...start, activity: 'social', title: 'friends' }); return; }
        }
      }
      // I sell lessons, and I gave one: my business.
      const teaches = m.activity === 'chores' && taught(g) && !g.words.some((x) => /^(taught|teaching|tutoring) my/.test(x)) ? context.businesses.filter((b) => /tutor|lesson|teach|coach|soutien|cours\b|prof\b/i.test(b.title)) : [];
      if (teaches.length === 1) Object.assign(m, { activity: 'business', title: teaches[0]!.title, business: teaches[0]!.id, action: 'delivery', part: 'selling' });
      const item: Item = { ...m, times: g.times, writtenAt, group: g, text: n, each: g.times.some((x) => /^(each|chacun|chacune)$/.test(reading.tokens[x.j]?.w ?? '')) };
      // "3 past papers, 1h each": three hours.
      const some = Number(reading.tokens[g.i - 1]?.w), one = item.times[0]; if (item.each && Number.isInteger(some) && some >= 2 && some <= 10 && item.times.length === 1 && one?.minutes !== undefined && !one.from && one.minutes * some <= 720) { item.times = [{ ...one, minutes: one.minutes * some }]; item.each = false; }
      // "Wrote a python script for class": homework, not a lesson.
      if (item.activity === 'class' && reading.tokens.slice(g.i + 1, g.j).some((x) => /^(for|pour)$/.test(x.w)) && (item.subject || has('homework'))) item.activity = 'study';
      // "Oral d'anglais demain, j'ai répété 45 min": not a play.
      if (item.title === 'theatre' && g.words.some((x) => /repet/.test(x)) && reading.tokens.slice(Math.max(0, g.i - 10), g.j + 6).some((x) => /^(oral|expose|soutenance|presentation|kholl?e)$/.test(x.w))) { item.activity = 'study'; item.title = 'study'; item.vagueSubject = true; }
      // "What are my notes: 15 in chemistry": the word for the grades, not work.
      if (item.activity === 'study' && !item.subject && !item.times.length && has('got') && g.words.some((x) => /^notes?$/.test(x)) && reading.groups[k + 1]?.facts.some((f) => f.f === 'grade')) return;
      // "rentré des cours à 17h": the end of the class.
      if (item.activity === 'class' && /^(des|de|du|from|of)$/.test(reading.tokens[g.i - 1]?.w ?? '') && reading.tokens.slice(Math.max(0, g.i - 4), g.i).some((x) => /^(rentre|rentree|sorti|sortie|revenu|revenue|back|home|came|returned|out)$/.test(x.w))) item.times = g.times.map((x) => { if (!x.from || x.to) return x; const { from, ...rest } = x; return { ...rest, to: from }; });
      // "Family dinner until 10", "party until 2": the evening.
      if (['social', 'family'].includes(item.activity) && /(dinner|diner|soir|soiree|evening|night|party|bar|repas)/.test(reading.tokens.slice(g.i, g.j).map((x) => x.w).join(' '))) item.times = item.times.map((x) => (x.to && !x.from && x.to.some(([y]) => y >= 1080) ? { ...x, to: x.to.filter(([y]) => y >= 1080) } : x));
      if (item.activity === 'video-games' && item.slip && writtenAt >= 1260) item.times = item.times.map((x) => (x.to && !x.from && x.to.some(([y]) => y >= 1080) ? { ...x, to: x.to.filter(([y]) => y >= 1080) } : x));
      if (g.day === 'yesterday' || g.other || (g.about && item.slip)) return;
      if (item.activity === 'social' && /(with|avec)$/.test(g.words.at(-1) ?? '') && /^((my|mes|ma|mon|the|la|les) )?(parents|family|famille|mum|mom|dad|mere|pere|maman|papa|grandparents|grandma|grandpa|brothers?|sisters?|freres?|soeurs?|cousins?|cousines?)( |$)/.test(reading.tokens.slice(g.j, g.j + 2).map((x) => x.w).join(' '))) { item.activity = 'family'; item.title = 'family'; }
      // "my aunt came over": the family, not a friend.
      if (item.activity === 'social' && g.senses.some((x) => x.k === 'act' && x.id === 'social:visit')) { if (reading.tokens.slice(Math.max(0, g.i - 5), g.j + 5).some((x) => /^(aunt|uncle|cousins?|grandma|grandpa|grandparents|parents|brother|sister|nephew|niece|mum|mom|dad|family|tante|oncle|cousines?|mamie|papi|papy|frere|soeur|famille|neveu|mere|pere|maman|papa)$/.test(x.w))) { item.activity = 'family'; item.title = 'family'; } }
      // "worked on logo design from 10 to 12, sent 20 emails"
      if (item.activity === 'chores' && item.title === 'paperwork' && !item.times.length && items.at(-1)?.activity === 'business' && items.at(-1)!.text === n && g.i - items.at(-1)!.group.j <= 12 && g.words.some((x) => /mail/.test(x))) { if (real(g)) { const b = items.at(-1)!; b.part ??= 'clients'; b.action ||= 'emails'; } return; }
      // "Sold 2 lessons" (vendu 2 cours): something I sold, not a class.
      if (!item.times.length && item.activity === 'class' && tradeAt(reading, g.i, SOLD) !== null) return;
      const wish = { activity: item.activity as Activity, subject: item.subject, sport: item.sport };
      if (g.day === 'tomorrow' || (g.future && !g.intent)) { if (!g.neg && !item.what && !item.slip) out.tomorrow.push(notTomorrow(reading, g) ? { ...wish, later: true } : wish); return; }
      if (!real(g)) {
        if (item.what || (g.intent && g.skip)) return;
        // "Nothing for school today": no study at all, so there is nothing to ask about it.
        if (item.activity === 'class' && !item.subject && reading.tokens.slice(Math.max(0, g.i - 6), g.i).some((x) => /^(nothing|anything|rien|zero)$/.test(x.w))) wish.activity = 'study';
        // "Séché l'anglais": a lesson, not homework.
        if (g.skip && wish.activity === 'study' && !has('work', 'homework')) wish.activity = 'class';
        const why: NotDone['why'] = g.neg || (g.avoided && !g.almost) ? 'denied' : g.skip ? 'skipped' : g.almost ? 'almost' : 'intended';
        // "Actually I didn't go to the gym" takes back what I said before.
        const before = n > 0 || linkedByFix(reading, g) ? items.findLastIndex((x) => same(x as never, wish)) : -1;
        if (before >= 0) items.splice(before, 1);
        if (!item.slip && !['rest', 'transport', 'meal'].includes(item.activity) && !out.notDone.some((x) => same({ ...x, business: null }, { ...wish, business: null }))) out.notDone.push({ ...wish, why });
        return;
      }
      if (item.slip && item.sure < 0.6) { if ((g.tags.has('earn') || g.tags.has('spend')) && !g.tags.has('play') && !g.times.length) return; item.asks = item.slip; item.slip = null; items.push(item); return; }
      // "two classes, physics at 8 and maths at 10", "class from 1 to 5, amphi de maths"
      const lastItem = items.at(-1);
      if (item.activity === 'study' && !g.tags.has('work') && !g.tags.has('homework') && ['comma', 'and'].includes(g.link) && item.times.some((t) => t.from) && lastItem?.activity === 'class' && lastItem.text === n && !lastItem.times.some((t) => t.from && t.to) && (lastItem.subject === null ? !lastItem.times.length : lastItem.listed)) { item.activity = 'class'; item.listed = true; if (lastItem.subject === null) items.pop(); }
      // "cours de maths de 8h à 10h puis physique de 10h à 12h": the next hour of class.
      const until = lastItem?.activity === 'class' && lastItem.text === n ? lastItem.times.find((t) => t.from && t.to)?.to : undefined, next = item.times.find((t) => t.from && t.to)?.from;
      if (item.activity === 'study' && !g.tags.has('work') && !g.tags.has('homework') && until && next && ['then', 'and', 'comma', 'none'].includes(g.link) && until.some(([a]) => next.some(([b]) => b >= a && b - a <= 15))) item.activity = 'class';
      // "mon cours de maths à 8h, celui de physique à 10h"
      if (item.activity === 'study' && lastItem?.activity === 'class' && /^(celui|celle)$/.test(reading.tokens[g.i - 2]?.w ?? '')) item.activity = 'class';
      if (item.activity === 'class' && item.subject && !item.times.length && g.link === 'comma' && lastItem?.activity === 'class' && lastItem.subject === null && lastItem.times.length && lastItem.text === n) { lastItem.subject = item.subject; lastItem.title = item.title; return; }
      // The same thing told again, in a later text or a few words later: one activity, better known.
      // A line I am not sure about waits for its own answer: a clear "tiktok from 21:00" never melts into it.
      const twin = items.findLastIndex((x) => same(x as never, wish) && !x.asks && x.activity !== 'wake' && (x.text < n ? correction || !x.times.length || !item.times.length || sameHours(x.times, item.times) : x === items.at(-1) && ((x.activity === 'sport' && (!x.times.length !== !item.times.length || (g.link === 'comma' && x.times.length === 1 && item.times.length === 1 && complete(x.times[0]!, item.times[0]!)))) || (x.activity === 'rest' && !(x.times.length && item.times.length)))
        // "off to school, we had classes until 3"; "worked on stickers: 2 designs and 10 messages, it took me 2h"
        || (x.text === n && x === items.at(-1) && !x.times.some((t) => t.from || t.to || t.minutes !== undefined) && ((x.activity === 'class' && item.times.length > 0) || (x.activity === 'business' && !g.senses.some((s) => s.k === 'business'))))
        // "physics from 4:30 to 5:30, did the exercises on waves": the exercises are what I did in that hour.
        || (x.text === n && x === items.at(-1) && x.activity === 'study' && x.times.some((t) => t.minutes !== undefined || (t.from && t.to)) && !item.times.length && ['comma', 'none', 'verb'].includes(g.link) && g.i - x.group.j <= (x.subject === null ? 12 : 8) && !g.tags.has('again') && !g.words.includes('more'))
        // "worked on logo design from 10 to 12, did the orders": what I did in those two hours, not two more hours.
        || (x.text === n && x === items.at(-1) && x.activity === 'business' && !item.times.length && ['comma', 'and', 'none', 'verb'].includes(g.link) && g.i - x.group.j <= 18 && !g.senses.some((s) => s.k === 'business'))));
      if (twin >= 0) {
        const old = items[twin]!;
        items[twin] = { ...old, ...(item.subject ? { subject: item.subject } : {}), ...(item.sport ? { sport: item.sport, title: item.title } : {}), concepts: [...new Set([...old.concepts, ...item.concepts])], details: old.activity === 'sport' ? joinLifts(old.details, item.details) : { ...old.details, ...item.details }, part: old.part ?? item.part, action: [...new Set([old.action, item.action].filter(Boolean))].join(', '), times: item.times.length && old.times.length && complete(old.times[0]!, item.times[0]!) ? [...old.times, ...item.times] : item.times.length ? item.times : old.times, sure: Math.max(old.sure, item.sure), group: { ...old.group, to: old.text === n ? g.to : old.group.to } };
        return;
      }
      // "physics test tomorrow so I revised from 5 to 8": the subject was said just before.
      if (item.vagueSubject) { const near = new Set(reading.groups.slice(Math.max(0, k - 3), k).filter((x) => x.i > g.i - 16 && !/^[.;!?]$/.test(reading.tokens.slice(x.j, g.i).map((t) => t.w).find((y) => /^[.;!?]$/.test(y)) ?? '')).flatMap((x) => x.senses.flatMap((s) => (s.k === 'subject' ? [s.s] : [])))); if (near.size === 1) { item.subject = [...near][0]!; item.title = item.subject; item.sure = 0.7; item.vagueSubject = false; } }
      items.push(item);
      // "from 2 to 3 and from 5 to 6": the same activity twice.
      const ranges = g.times.filter((t) => t.from && t.to);
      // "2h this morning and 3h this afternoon"
      const lengths = g.times.filter((t) => t.minutes !== undefined && !t.from), parts = g.times.filter((t) => t.part);
      if (lengths.length === 2 && parts.length === 2) { item.times = [lengths[0]!, parts[0]!]; items.push({ ...item, times: [lengths[1]!, parts[1]!] }); }
      if (ranges.length > 1) { item.times = [ranges[0]!]; for (const r of ranges.slice(1)) items.push({ ...item, times: [r] }); }
    });
    // "Party from 8pm, home at 1", "soirée à 21h, rentré à 1h": coming home is the end of it.
    for (const x of [...reading.lonelyTimes, ...reading.groups.flatMap((y) => (y.neg || y.day !== 'today' ? [] : y.times))]) if (x.from && !x.to && x.minutes === undefined && reading.tokens.slice(Math.max(0, x.i - 3), x.i + 1).some((t) => /^(home|maison|rentre|rentree|rentres)$/.test(t.w))) {
      const night = items.findLast((y) => y.text === n && y.group.j <= x.i), t = night?.times.length === 1 ? night.times[0]! : null;
      if (night && ['social', 'family'].includes(night.activity) && t?.from && t.i !== x.i && !t.to && t.minutes === undefined) night.times = [{ ...t, to: x.from }];
    }
    // "Tomorrow I must finish the CS project, today only 20 min on it": those 20 minutes were done.
    for (const x of [...reading.lonelyTimes, ...reading.groups.filter((y) => y.day === 'tomorrow' || y.future || y.intent).flatMap((y) => y.times.filter((z) => z.i >= y.j))]) if (x.minutes !== undefined && !x.from && /^((on|at) (it|that|this)|dessus)\b/.test(reading.tokens.slice(x.j, x.j + 2).map((y) => y.w).join(' ')) && reading.tokens.slice(Math.max(0, x.i - 5), x.i).some((y) => /^(today|did|spent|fait|passe|auj|hui|aujourd|worked|only)$/.test(y.w))) {
      const about = reading.groups.findLast((y) => y.j <= x.i && !y.unknown && (y.day === 'tomorrow' || y.future || y.intent)), m = about && !about.neg ? meaning(about, context, null) : null;
      if (m && !m.slip && !m.what) { items.push({ ...m, times: [x], writtenAt, group: about!, text: n }); goods.push({ text: n, from: reading.tokens[x.i]!.from, to: reading.tokens[Math.min(reading.tokens.length, x.j + 2) - 1]!.to }); }
    }
    for (const x of reading.lonelyTimes) if (x.minutes !== undefined || (x.from && x.to)) { let b = x.j; while (b < reading.tokens.length && b < x.j + 4 && reading.tokens[b]!.kind === 'word' && !reading.groups.some((g) => b >= g.i && b < g.j)) b++; const from = reading.tokens[x.i]!.from, to = reading.tokens[b - 1]!.to; if (!reading.leftovers.some(([p, q]) => p < b && q > x.i)) out.unknown.push({ quote: quote(from, to), span: { text: n, from, to } }); }
    for (const [a, b] of reading.leftovers) { const from = reading.tokens[a]!.from, to = reading.tokens[b - 1]!.to; if (!items.some((x) => x.what && x.text === n && x.group.from <= from && x.group.to >= to) && !goods.some((x) => x.text === n && x.from <= from && x.to >= to)) out.unknown.push({ quote: quote(from, to), span: { text: n, from, to } }); }
  });

  // "wanted to revise physics but scrolled, so only did 20 min of physics": done after all.
  // "I nearly stayed home instead of training but I went to the gym": training was done.
  out.notDone = out.notDone.filter((x) => !((x.why === 'intended' || x.why === 'almost') && items.some((y) => y.activity === x.activity && !y.what && ((y.subject === x.subject && y.sport === x.sport) || (x.why === 'almost' && x.subject === null && x.sport === null)))));
  // "Maths and physics from 2 to 4": the time is shared. "One hour each": a full hour for everyone.
  items.forEach((x, i) => {
    if (!x.times.length || !PRODUCTIVE.has(x.activity as Activity) || !['and', 'comma', 'none'].includes(x.group.link)) return;
    const t = x.times.find((y) => y.from && y.to) ?? x.times.find((y) => y.minutes !== undefined);
    if (!t) return;
    const team = [x];
    for (let k = i - 1; k >= 0; k--) {
      const y = items[k]!, next = team[0]!;
      if (y.times.length || y.activity !== x.activity || y.text !== x.text || !(next.group.link === 'and' || (x.each && ['comma', 'none'].includes(next.group.link)))) break;
      team.unshift(y);
    }
    if (team.length < 2) return;
    const vague = { i: t.i, j: t.j, vague: true };
    if (t.from && t.to) {
      const a = t.from[0]![0], b = t.to[0]![0], share = Math.round((((b - a + 1440) % 720 || 720) / team.length) / 5) * 5;
      team.forEach((y, k) => { y.times = [{ ...vague, minutes: share, ...(k === 0 ? { from: t.from! } : k === team.length - 1 ? { to: t.to! } : {}) }]; });
    } else { const share = x.each ? t.minutes! : Math.round(t.minutes! / team.length / 5) * 5; team.forEach((y) => { y.times = [{ ...vague, minutes: share }]; }); }
  });

  // One getting up and one going to bed: the last one said is the good one.
  for (const a of ['wake', 'bed'] as const) { const last = items.findLastIndex((x) => x.activity === a); items = items.filter((x, i) => x.activity !== a || i === last); }
  const { placed, wake, bed } = place(items, context);
  out.wake = wake; out.bed = bed; out.drinks = drinks || null;
  const asks: { weight: number; q: Question }[] = doubts.map((d) => ({ weight: 100, q: { ask: 'slip', habit: d.habit, quote: d.quote, block: null } }));
  items.forEach((x, i) => {
    if (x.activity === 'wake' || x.activity === 'bed') return;
    const p = placed[i]!, n = out.blocks.length;
    const words = texts[x.text]!.text.slice(x.group.from, x.group.to);
    const block: ReadBlock = {
      activity: x.activity, title: x.what && !x.title ? words : x.title, subject: x.subject, concepts: x.concepts, sport: x.sport, business: x.business, part: x.part, action: x.action, details: { ...x.details, ...cards(x.group) },
      start: p.start, end: p.end, said: p.said, confidence: Math.round(x.sure * p.sure * 100) / 100, spans: [{ text: x.text, from: x.group.from, to: x.group.to }], words: x.group.key,
    };
    out.blocks.push(block);
    if (x.slip) out.slips[x.slip] = (out.slips[x.slip] ?? 0) + x.count;
    if (x.asks) asks.push({ weight: 100, q: { ask: 'slip', habit: x.asks, quote: context_(texts[x.text]!.text, x.group), block: n } });
    else if (x.what) asks.push({ weight: 80, q: { ask: 'activity', block: n, options: guesses(block) } });
    else if (x.vagueSubject) asks.push({ weight: 50, q: { ask: 'subject', block: n } });
    else if (p.said.minutes === null && PRODUCTIVE.has(x.activity) && !(x.activity === 'anki')) asks.push({ weight: 60, q: { ask: 'minutes', block: n, options: [...new Set([p.end - p.start, 30, 60, 90, 120])].sort((a, b) => a - b).slice(0, 5) } });
  });
  if (alcohol) out.slips.alcohol = 1;
  if (wake !== null && wake > context.wakeTarget + 30) out.slips['late-wake'] = 1;
  if (bed !== null && bed > context.bedTarget + 30) out.slips['late-bed'] = 1;
  if (wake === null && texts.length) asks.push({ weight: 20, q: { ask: 'wake', options: [-30, 0, 30, 60, 120].map((d) => context.wakeTarget + d) } });
  if (bed === null && texts.some((t) => t.writtenAt >= 1680)) asks.push({ weight: 30, q: { ask: 'bed', options: [-30, 0, 30, 60, 120].map((d) => context.bedTarget + d) } });
  // Somebody who is not well is not asked about their bedtime.
  out.questions = out.distress ? [] : asks.sort((a, b) => b.weight - a.weight).slice(0, 3).map((a) => a.q);
  return out;
}

/** "Like I said, maths from 10 to 11": the same start and the same end. */
function sameHours(a: Item['times'], b: Item['times']): boolean {
  const hours = (l: Item['times']) => { const t = l.find((x) => x.from && x.to); return t ? `${t.from![0]![0] % 720}-${t.to![0]![0] % 720}` : null; };
  return hours(a) !== null && hours(a) === hours(b);
}
/** The words around, cut at whole words: what I see in the question. */
function context_(text: string, g: Group): string {
  const a = Math.max(0, g.from - 25), b = Math.min(text.length, g.to + 15);
  return text.slice(a === 0 ? 0 : text.indexOf(' ', a) + 1, b === text.length ? b : Math.max(g.to, text.lastIndexOf(' ', b))).trim();
}
function linkedByFix(reading: Reading, g: Group): boolean {
  return reading.tokens.slice(Math.max(0, g.i - 7), g.i).some((t) => /^(wait|actually|fait|attends|pardon|sorry|oops)$/.test(t.w));
}
function cards(g: Group): Record<string, string> {
  const d: Record<string, string> = {};
  for (const f of g.facts) { if (f.f === 'cards') d[f.fresh ? 'new' : 'cards'] = String(f.n); if (f.f === 'percent' && f.p <= 100) d.correct = String(f.p / 100); }
  return d;
}
function guesses(b: ReadBlock): Activity[] {
  const night = b.start >= 1200;
  return night ? ['hobby', 'social', 'video-games', 'study', 'chores'] : ['study', 'sport', 'hobby', 'social', 'chores'];
}

/** What Zeus learns when I correct a block. `past` = how many times I already made this correction. */
export function lessonFrom(block: ReadBlock, right: { activity: Activity; subject: Subject | null; sport: string | null }, past = 0): FieldsOf<'learnedWord'> | null {
  if (!block.words || (block.activity === right.activity && block.subject === right.subject && block.sport === right.sport)) return null;
  return { word: block.words, ...right, times: past + 1 };
}
/** "Math tutoring" is my project "Maths tutoring". */
const alike = (a: string, b: string): boolean => a === b || (Math.min(a.length, b.length) >= 4 && typos(a, b, 1) <= 1);
/** Does Zeus believe this lesson? A new word: at once. A well-known word ("maths", "guitar"): only after the same correction twice, because
 * the mistake may be mine. And a well-known harmless word, or the name of one of my projects or concepts, never becomes a bad habit. */
export function lessonCounts({ word, activity, times }: { word: string; activity: string; times: number }, names: readonly string[] = []): boolean {
  const w = word.split(' '), known = match(DICTIONARY, w, 0);
  const clear = known !== null && known.words.length === w.length && (known.sense.k === 'subject' || known.sense.k === 'concept' || (known.sense.k === 'act' && !known.sense.doubt) || (known.sense.k === 'tag' && known.sense.t !== 'neutral'));
  const whole = known !== null && known.words.length === w.length;
  const mine = names.some((name) => { const n = tokenize(name).map((x) => x.w); return n.length > 0 && (n.every((x) => w.some((y) => alike(x, y))) || w.every((x) => n.some((y) => alike(x, y)))); });
  const harmless = mine || (whole && !(known.sense.k === 'act' && SLIP_ACTS.has(known.sense.a)));
  return harmless && SLIP_ACTS.has(activity as Activity) ? false : times >= (clear || mine ? 2 : 1);
}
