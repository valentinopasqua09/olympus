// The door of the parser: my texts of one day in, a timetable with its doubts out.
import { healedIn, wellAgain } from './healed.ts';
import { later, leaveOf, sportAgain, stopOf } from './leave.ts';
import type { Activity, FieldsOf, Part, Subject } from '../core/model/kinds.ts';
import { joinLifts, writeLifts } from '../core/model/lifts.ts';
import { oneClass } from './lexicon.ts';
import { DICTIONARY, match, type Sense, type Tag } from './lexicon.ts';
import { place, type Draft } from './place.ts';
import { read, SLIP_ACTS, type Group, type Reading } from './read.ts';
import { tokenize, typos } from './text.ts';
import { whenSaid } from './when.ts';
import type { Time } from './times.ts';
import type { Announced, DayText, NotDone, Question, ReadBlock, ReadingContext, Span, Understood } from './types.ts';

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
  // A lesson about a word as wide as "chemistry" or "cards": only when nothing else is said with it.
  const lesson = g.words.length === 1 && g.senses.length <= 1 && !g.facts.length ? context.learned.find((l) => l.word === g.key) : undefined;
  if (lesson && g.senses.every((s) => ['subject', 'concept', 'tag'].includes(s.k))) return make(lesson.activity, lesson.word, { subject: lesson.subject, sport: lesson.sport, ...(SLIP_ACTS.has(lesson.activity) ? { slip: lesson.activity } : {}) });
  // "Mal au genou depuis le vélo", "since the ride": the ride of another moment.
  if (g.prep === 'depuis' && !timed) return null;
  if (g.unknown) return timed ? make('other', '', { what: true, sure: 0.3 }) : null;
  if (habit && !act) return make('other', habit.key, { slip: habit.key, count: Math.max(1, g.count) });
  if (has('alcohol', 'glass', 'drank', 'drunk')) return null; // counted apart

  // Going to a class of something is that thing, except for school subjects.
  if ((business && act?.id === 'chores:paperwork') || ((business || part) && act?.a === 'hobby')) return businessOf();
  if (act && !(act.a === 'business' && subject && !business) && !(act.a === 'scrolling' && has('post') && (business || part || nearBusiness || context.businesses.length === 1))) {
    if (act.a === 'sport' && has('watch')) return make('hobby', 'watching');
    if (act.a === 'sport' || (muscles.length || lifts.length) && act.sport === 'gym') return sportOf(act);
    // "Révisé les maths avec ma soeur", "maths with my dad": studying, with somebody.
    if (act.a === 'family' && (subject || other) && !has('exam', 'class')) return study();
    if (act.learned) return make(act.a, act.title, { subject: act.subject ?? null, sport: act.sport ?? null, ...(SLIP_ACTS.has(act.a) ? { slip: act.a } : {}) });
    if (act.a === 'business' || (business && act.a !== 'study')) return businessOf();
    if (has('cards') && act.a === 'hobby') return make('hobby', act.title);
    if (subject && (has('watch') || act.id === 'scrolling:youtube')) return study();
    if (SLIP_ACTS.has(act.a)) return has('watch') && act.a === 'video-games' ? make('hobby', 'watching') : make(act.a, act.title, { slip: act.a, ...(act.doubt ? { sure: 0.4 } : {}) });
    if (['social', 'meal'].includes(act.a) && g.words.some((x) => /^(with|avec) /.test(x) && /(parents|family|famille|mum|mom|dad|mere|pere|grand|brother|sister|frere|soeur|cousin|aunt|uncle|tante|oncle)/.test(x))) return make('family', 'family');
    if ((act.a === 'meal' || g.words.some((x) => /(beach|plage|lake|lac|movie night|soiree film)$/.test(x))) && has('company')) return make('social', 'friends');
    if ((/^(bus|train|metro|tram|rer)$/.test(g.key) || (act.id === 'rest:break' && !g.times.some((x) => x.from || x.to))) && (!timed || act.id === 'rest:break')) return null;
    return make(act.a, act.title);
  }
  if ((muscles.length || lifts.length || g.facts.some((f) => f.f === 'km' && f.km >= 1)) && !subject) {
    if (!muscles.length && !lifts.length) return sportOf({ k: 'act', a: 'sport', id: 'sport:running', title: 'running', sport: 'running' });
    const alone = muscles.length + lifts.length === 1 && !timed && !g.facts.length && !has('day', 'session', 'work', 'play') && !g.words.some((x) => /^back (and|n|day|workout|bi)/.test(x)); // "back and biceps", "back day": a whole workout
    if (alone && !/^(leg|chest|pecs|push|squat|deadlift|bench press|developpe)/.test(g.key)) return null;
    return sportOf({ k: 'act', a: 'sport', id: 'sport:gym', title: 'gym', sport: 'gym' });
  }
  if (business || part || (act?.a === 'scrolling')) return businessOf();
  if (has('cards')) return has('play') ? make('hobby', 'board games') : make('anki', subject ?? 'anki', { subject });
  if (has('exam')) {
    if (has('work', 'homework', 'watch')) return study();
    const today = context.exams.find((e) => !subject || e.subject === subject);
    if (!today && !timed && !subject && g.day !== 'tomorrow') return null;
    const known = today?.start != null ? { start: today.start, end: today.start + 120 } : (() => { const c = context.classes.find((k) => k.subject === subject && subject && (!g.times[0]?.part || (g.times[0].part === 'morning') === (k.start < 720))), m = g.times.find((t) => t.minutes !== undefined)?.minutes; return c ? { start: c.start, end: m ? c.start + m : c.end } : undefined; })();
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
  if (has('work')) return timed || !real(g) || (/^(studied|revised|etudie|revise)$/.test(g.words.join(' ')) && !g.senses.length) ? study() : null; // "Swam, showered, studied"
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
const WEEK: readonly RegExp[] = [/^(monday|mon|lundi)$/, /^(tuesday|tue|tues|mardi)$/, /^(wednesday|wed|mercredi)$/, /^(thursday|thu|thurs|jeudi)$/, /^(friday|fri|vendredi)$/, /^(saturday|sat|samedi)$/, /^(sunday|sun|dimanche)$/];
/** "Tomorrow maths exam at 8", "physics exam on friday": when it is. null: I moved it, or I said no day that a calendar knows. */
function announced(reading: Reading, g: Group, text_: string): Announced | null {
  const w = reading.tokens.map((t) => t.w); let a = g.i, b = g.j; while (a > 0 && !/^[.;!?]$/.test(w[a - 1]!)) a--; while (b < w.length && !/^[.;!?]$/.test(w[b]!)) b++;
  const said = w.slice(a, b), text = ` ${said.join(' ')} `, moved = / (moved|pushed|pushed back|postponed|rescheduled|delayed|shifted|now|reporte|reportee|decale|decalee|repousse|repoussee|deplace|deplacee|avance|avancee|finalement) /.test(text) ? { moved: true as const } : {};
  if (g.other || (g.neg && !moved.moved) || / (cancelled|canceled|annule|annulee|not|no|pas|if|si|maybe|might|peut etre) /.test(text)) return null;
  const when = whenSaid(sentenceOf(reading, text_, a, b)); if (when && when !== 'far') return { start: at(g), days: 'days' in when ? when.days : null, weekday: null, ...('date' in when ? when : {}), ...moved };
  const start = at(g);
  if (/ (apres demain|day after tomorrow) /.test(text)) return { start, days: 2, weekday: null, ...moved }; if (/ (tomorrow|demain|tmrw|tmr) /.test(text)) return { start, days: 1, weekday: null, ...moved };
  const days = [...new Set(said.flatMap((x) => { const n = WEEK.findIndex((r) => r.test(x)); return n < 0 ? [] : [n + 1]; }))]; if (days.length !== 1 || / (weeks?|semaines?|last|dernier|derniere|every|chaque) /.test(text)) return null;
  return { start, days: null, weekday: days[0]!, ...moved };
}
/** The hour of an exam. */
const at = (g: Group): number | null => g.times.flatMap((x) => x.from ?? []).map(([m]) => m).find((m) => m >= 420 && m <= 1140) ?? null;
const sentenceOf = (reading: Reading, text: string, a: number, b: number): string => text.slice(reading.tokens[a]?.from ?? 0, reading.tokens[b - 1]?.to ?? 0);
/** "Chem exam on 24 november", "maths test is now on monday": to come, not something of today. */
function examToCome(reading: Reading, g: Group, text_: string): boolean {
  const w = reading.tokens.map((t) => t.w), said = (end: RegExp, days: RegExp): boolean => {
    let a = g.i, b = g.j; while (a > 0 && !end.test(w[a - 1]!)) a--; while (b < w.length && !end.test(w[b]!)) b++;
    const text = ` ${w.slice(a, b).join(' ')} `; if (/ (had|did|went|was|were|passed|failed|sat|took|finished|results?|today|just|this morning|yesterday|eu|ai|passe|rate|etait|aujourd hui|ce matin|hier|resultats?|last|every|dernier|derniere) /.test(text)) return false;
    return whenSaid(sentenceOf(reading, text_, a, b)) !== null || days.test(text);
  };
  return said(/^[.;!?]$/, / now (on )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday) /) || said(/^[.;!?,]$/, / (monday|tuesday|wednesday|thursday|friday|saturday|sunday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) /);
}
/** "Gave 30€ to my brother", "lost 20€", "found 10€", "baby-sitting, 50€", "cinema, 45€": which way did the money go? null = I ask nothing and show it. */
/** "Sold 2 stickers 6€, pizza 12€": the price of the thing named just before it. */
function priceOfThing(reading: Reading, g: Group): boolean {
  const w = reading.tokens.map((t) => t.w); let s = g.i; while (s > 0 && !/^([.,;:!?]|then|puis|and|et)$/.test(w[s - 1]!)) s--; const own = w.slice(s, Math.max(g.i, g.j)).filter((x) => !/^([\d.,]+|€|eur|euros?|\$|£|quid|bucks|for|pour|a|at|:)$/.test(x)).join(' ');
  if (/^(de|d|of|for|en|on) (courses|shopping|groceries|resto|restaurant|pizza|essence|petrol|gas|taxi|uber|kebab|snacks?|food|bouffe)( |$)/.test(w.slice(g.j, g.j + 2).join(' '))) return true;
  return s > 0 && /^((ordered|bought|had|some|a|an|the|un|une|des|du|les|achete|commande|mange|grabbed) )*(pizzas?|resto|restaurant|kebabs?|sushis?|burgers?|mcdo|mcdonalds|tacos|courses|shopping|groceries|snacks?|lunch|dinner|dejeuner|diner|coffee|cafe|drinks|bar|taxi|uber|bus|train|metro|essence|petrol|cinema|cine|haircut|coiffeur|pharmacie|pharmacy|shoes|chaussures|clothes|vetements|pubs?|ads?|promo|packaging|shipping|postage|livraison|timbres|stamps|cartons)( (insta|instagram|tiktok|facebook|fb|google|meta))?( (lancees?|lances?|boosted|launched))?( ticket| tickets)?$/.test(own);
}
function handOver(reading: Reading, g: Group, last: Item | undefined, text: number): 'revenue' | 'cost' | null {
  const w = reading.tokens.map((t) => t.w), before = w.slice(Math.max(0, g.i - 4), g.i).join(' '), after = w.slice(g.j, g.j + 5).join(' ');
  if (/^(but |mais )?(my |mon |ma )?(dad|mum|mom|parents|papa|maman|pere|mere|he|she|they|il|elle|ils|\w+) (paid|paye|a paye|ont paye|m a|treated|invited)/.test(after)) return null;
  if (/^(de |d |of |in )?(pourboires?|tips?|salaire|paie)( |$)/.test(after)) return 'revenue';
  if (/(^| )(gave me|m a donne|m ont donne|won|found|trouve|gagne|argent de poche|pocket money|got|recu|eu)( \w+)?$/.test(before)) return 'revenue';
  if (/(^| )(customers?|clients?|sales|ventes|commandes|orders)( |$)/.test(w.slice(Math.max(0, g.i - 8), g.j).join(' '))) return 'revenue';
  if (/(^| )(cafe|resto|restaurant|bar|cantine|cinema|cine|snack|kebab|mcdo)( ,)?( pour| for)?$/.test(before)) return 'cost';
  if (/(^| )(lost|perdu|gave|give|donne|lent|prete|refunded|rembourse|tipped|fine|amende|paid back|cost|coute)( \w+)?$/.test(before) || /^(d|de) [a-z]{3,}/.test(after) || /(midi|lunch)$/.test(w.slice(g.i, g.j).join(' '))) return 'cost';
  // "One lesson 1h, 25€": what it brought.
  if (last?.activity === 'business' && last.action === 'delivery' && last.text === text && g.i - last.group.j <= 6 && !/[.;!?]/.test(w.slice(last.group.j, g.i).join(' '))) return 'revenue';
  // "Tutoring 17 to 18, 31€".
  if (!g.senses.length && last?.activity === 'business' && last.times.length && TEACHING.test(last.title) && !/(^| )(then|puis|ensuite|apres|bus|train|taxi|uber|metro|essence|gas|petrol|food|snack) /.test(` ${w.slice(last.group.j, g.i).join(' ')} `) && last.text === text && g.i - last.group.j <= 10 && !/[.;!?]/.test(w.slice(last.group.j, g.i).join(' '))) return 'revenue';
  // "Went out for sushi with my sister (22€)".
  if (last?.activity === 'family' && last.text === text && g.i - last.group.j <= 8 && !/[.;!?]/.test(w.slice(last.group.j, g.i).join(' ')) && /(^| )(sushi|resto|restaurant|pizza|burgers?|mcdo|kebab|cinema|cine|brunch|cafe|bowling|musee|museum)( |$)/.test(w.slice(Math.max(0, last.group.i - 8), g.i).join(' '))) return 'cost';
  if (!last || last.text !== text || g.i - last.group.j > (last.times.length ? 14 : 6) || /[.;!?]/.test(w.slice(last.group.j, g.i).join(' '))) return null;
  return last.activity === 'chores' && last.title === 'helping' ? 'revenue' : ['meal', 'social', 'transport'].includes(last.activity) || (last.activity === 'chores' && last.title === 'doctor') || (last.activity === 'hobby' && ['watching', 'outing', 'visiting'].includes(last.title)) || (last.activity === 'chores' && last.title === 'shopping') ? 'cost' : null;
}
/** I sell lessons. */
const TEACHING = /tutor|lesson|teach|coach|soutien|cours\b|prof\b/i;
/** Money that names no business next to it: whose is it? "Worked on my stickers 1h, sold for 12€", "a student paid me 25€", "got 15€ from a client" when I have one business only. null = mine, tied to nothing. */
function ownerOf(reading: Reading, g: Group, type: 'revenue' | 'cost' | 'investment', items: readonly Item[], text: number, all: ReadingContext['businesses']): string | null {
  const w = reading.tokens.map((t) => t.w); let a = g.i, b = g.j; while (a > 0 && !/^[.;!?]$/.test(w[a - 1]!)) a--; while (b < w.length && !/^[.;!?]$/.test(w[b]!)) b++;
  const line = ` ${w.slice(a, b).join(' ')} `, close = ` ${w.slice(Math.max(a, g.i - 6), Math.min(b, g.j + 6)).join(' ')} `, refund = / (refund|refunded|refunds|rembourse|remboursement) /.test(close);
  // A gift, a find or a wage is not a sale. Of what I buy, only what the work needs belongs to it.
  if (type === 'revenue' && / (mum|mom|dad|parents|maman|papa|mere|pere|grandma|grandpa|mamie|papi|mamy|papy|gift|cadeau|found|trouve|won|birthday|anniversaire|salary|salaire|paie|babysitting|baby|argent de poche|pocket money|bourse|scholarship) /.test(close)) return null;
  if (type === 'cost' && !refund && !/ (ink|paper|hosting|domain|shopify|etsy|vinted|canva|ads|flyers?|packaging|boxes|shipping|stamps?|envelopes?|printer|printing|material|materials|supplies|stock|encre|papier|hebergement|domaine|pubs?|emballages?|cartons?|envois?|timbres?|enveloppes?|imprimante|impression|materiel|fournitures|on them|on it|dessus|pour ca) /.test(` ${w.slice(Math.max(a, g.i - 4), Math.min(b, g.j + 6)).join(' ')} `)) return null;
  const told = [...reading.groups.flatMap((x) => x.senses.flatMap((s) => (s.k === 'business' ? [{ id: s.id, i: x.i }] : []))), ...items.filter((x) => x.text === text && x.business).map((x) => ({ id: x.business!, i: x.group.i }))].filter((x) => x.i >= a && x.i < b), back = told.filter((x) => x.i < g.i).sort((x, y) => y.i - x.i)[0], ahead = told.filter((x) => x.i >= g.i && x.i - g.j <= 5).sort((x, y) => x.i - y.i)[0];
  if (ahead && /^(with|avec|from|for|de|d|grace|thanks|on|sur|pour|en|in)$/.test(w[g.j] ?? '')) return ahead.id; if (back) return back.id;
  if (/ (students?|pupils?|eleves?|lessons?|cours) /.test(line)) { const mine = all.filter((x) => TEACHING.test(x.title)); if (mine.length === 1) return mine[0]!.id; }
  return all.length === 1 && / (clients?|customers?|sales?|sold|ventes?|vendu|vendue|vendus|orders?|ordered|commandes?|commande|buyers?|acheteurs?|acheteuse) /.test(line) ? all[0]!.id : null;
}
/** One says when, the other how long. */
/** "Started chem at 4", then "finished chem at 6". */
const closes = (a: Time[], b: Time[]) => a.length === 1 && b.length === 1 && a[0]!.from !== undefined && !a[0]!.to && a[0]!.minutes === undefined && b[0]!.to !== undefined && !b[0]!.from && b[0]!.minutes === undefined && a[0]!.from.some(([x]) => b[0]!.to!.some(([y]) => y > x && y - x <= 300));
const complete = (a: Time, b: Time) => (a.from !== undefined && !a.to && a.minutes === undefined && b.minutes !== undefined && !b.from) || (b.from !== undefined && !b.to && b.minutes === undefined && a.minutes !== undefined && !a.from);
/** "Sold 2 lessons for 50 euros", "acheté un livre 12€": where the sale or the purchase begins, at most a few words before `i`, in the same sentence. */
const SOLD = /^(sold|vendu|vendue|vendus|vendues)$/, BOUGHT = /^(bought|achete|achetee|achetes)$/;
function tradeAt(reading: Reading, i: number, verb: RegExp): number | null {
  for (let k = i - 1; k >= Math.max(0, i - 8); k--) { const { w } = reading.tokens[k]!; if (verb.test(w)) return /^(not|t|never|pas|jamais|rien)$/.test(reading.tokens[k - 1]?.w ?? '') ? null : k; if (/^([.;!?]|then|puis|after|before|apres|avant|and|et)$/.test(w)) return null; }
  return null;
}
/** My body or my people, not a training: "legs felt great", "when I lift my arm", "brunch with the climbing team", "l'équipe de foot". */
const FEELS = /^((still|really|so|a|bit|little|un|peu|encore|tres|trop|all|just|toujours) )*(felt|feel|feels|feeling|hurt|hurts|hurting|ache|aches|ached|aching|pain|pains|sore|tired|heavy|dead|stiff|burn|burned|burning|lourdes?|lourds?|fatiguees?|fatigues?|mortes?|morts?|raides?|en (compote|feu|vrac)|(me )?(font|faisaient|fait|faisait) mal|((was|were|is|are|sont|etaient|est|etait) )((still|really|so|a|bit|little|un|peu|encore|tres|trop|all|just|toujours) )*(tired|sore|heavy|dead|stiff|burning|hurting|fresh|light|weak|killing|lourdes?|lourds?|fatiguees?|fatigues?|mortes?|morts?|raides?|en (compote|feu|vrac)))\b/;
const LIMBS = /^(les |mes |my |the |le |mon )?(legs?|arms?|chest|back|shoulders?|abs|calves|quads|glutes|biceps|triceps|jambes?|bras|dos|pecs|epaules?|abdos|mollets|cuisses|fessiers)( (and|et|n) (legs?|arms?|chest|back|shoulders?|abs|calves|quads|glutes|biceps|triceps|jambes?|bras|dos|pecs|epaules?|abdos|mollets|cuisses|fessiers))?$/;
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
const TAUGHT = /^(tutored|tutoring|taught|teaching|(gave|giving) (a|maths|lessons)|(donne|donnant) (un|des) cours|donner un cours)/;
const AROUND_LESSON = /^(taught|tutored|coached|a|an|one|two|three|un|une|deux|trois|my|the|wrote|sent|answered|messages?|emails?|to|for|with|about|parents?|students?|pupils?|kids?|eleves?|aux?|pour|avec|des|les)$/;
/** "One lesson 1h, 25€", "cours avec un élève": I gave it. "Two hours of lessons at school" is my own class. */
function sellsLesson(reading: Reading, g: Group): boolean {
  const w = reading.tokens.map((t) => t.w), cut = w.findIndex((x, k) => k >= g.j && /^[.;!?]$/.test(x)), near = ` ${w.slice(Math.max(0, g.i - 6), cut === -1 ? g.j + 12 : Math.min(cut, g.j + 12)).join(' ')} `;
  return /^(lessons?|cours)$/.test(w[g.i] ?? '') && !/ (at school|a l ecole|au lycee|a la fac|my teacher|mon prof|with (mr|mrs|my teacher)|driving|conduite|private lesson with) /.test(near) && (/ (students?|pupils?|kids?|eleves?|parents?|clients?|customers?|€|euros?|bucks|balles) /.test(near) || w.slice(Math.max(0, g.i - 2), g.i).some((x) => /^(vendu|sold)$/.test(x))) && !/ (paid|paye|cost|coute) /.test(near.replace(/ (paid|payed) me /g, ' ').replace(/ (m a|m ont|me) paye /g, ' '));
}
/** "3 episodes", "two films": how long that usually takes. */
const screenTime = (words: string): number | undefined => { const m = /(?:^| )(\d|two|three|four|deux|trois|quatre) (?:\p{L}+ )?(films?|movies?|[eé]pisodes?|eps?)(?: |$)/u.exec(words); if (!m) return undefined; const n = Number(m[1]) || { two: 2, three: 3, four: 4, deux: 2, trois: 3, quatre: 4 }[m[1]!]!; return n >= 1 ? Math.min(360, n * (/^(f|m)/.test(m[2]!) ? 105 : 45)) : undefined; };
const taught = (g: Group | undefined): boolean => !!g && real(g) && g.words.some((x) => TAUGHT.test(x));
const real = (g: Group) => !g.neg && !g.intent && !g.almost && !g.skip && !g.other && !g.avoided && !g.future && g.day === 'today' && !g.dropped;

function moodOf(g: Group, reading: Reading): number | null {
  const s = g.senses.find((x) => x.k === 'mood');
  if (!s || g.day !== 'today' || g.about) return null;
  const w = reading.tokens.map((t) => t.w), near = w.slice(Math.max(0, g.i - 4), g.i), next = w[g.j] ?? '';
  // "my teacher was funny it was ok": a whole sentence about the day is mine, except right after a person.
  if (g.other && (g.j - g.i < 2 || near.some((x) => /^(he|she|they|il|elle|ils|elles|mum|mom|dad|brother|sister|friend|friends|mere|pere|frere|soeur|pote|potes|ami|amie|copine|copain)$/.test(x)))) return null;
  const edge = (x: string | undefined) => x === undefined || /^[.,;!?]$/.test(x);
  if (/(pas mal|not bad)/.test(g.words.join(' ')) && !edge(next || undefined)) return null; // "pas mal bossé les maths": how much, not how I feel
  let left = g.i - 1;
  while (/^(pretty|so|very|really|super|quite|kinda|kind|of|a|bit|assez|plutot|un|peu|vraiment|tres|trop|and|et|but|mais|also)$/.test(w[left] ?? '')) left--;
  // "Sunburnt but happy", "énervé contre moi".
  const alone = (/^(but|mais)$/.test(near.at(-1) ?? '') && edge(w[g.j])) || (/^(contre|with|at)$/.test(next) && /^(moi|myself)$/.test(w[g.j + 1] ?? ''));
  const mine = alone || g.j - g.i > 1 || /(^| )(today|hui) (was|is|has been|c etait|c est|etait)( \w+)?$/.test(near.join(' ')) || near.some((x) => /^(feel|feels|felt|feeling|am|m|suis|sens|sentais|etais|humeur|mood|day|journee|moral)$/.test(x)) || /^(day|journee|mood|humeur|today|aujourd)$/.test(next) || (edge(w[left]) && (edge(w[g.j]) || /^(about|because|by|but|and|et|mais|car|parce|a|par|pour|de|d|today|aujourd|ce|this|with|que|que)$/.test(w[g.j] ?? ''))) || ((near.at(-1) === 'un' || near.at(-1) === 'peu' || near.at(-1) === 'bit' || near.at(-1) === 'so') && near.length > 0);
  if (!mine) return null;
  return g.neg ? (s.v >= 4 ? 2 : s.v <= 2 ? 3 : 2) : s.v;
}

export function understand(texts: readonly DayText[], context: ReadingContext): Understood {
  let spending: { text: number; j: number } | null = null, came = { text: -1, j: 0, type: 'cost' as 'revenue' | 'cost' | 'investment' };
  let tonight: number | null = null;
  const out: Understood = { away: null, blocks: [], wake: null, bed: null, lastBed: null, sleepMinutes: null, mood: null, drinks: null, sick: false, pains: [], healed: [], weightKg: null, grades: [], money: [], slips: {}, notDone: [], tomorrow: [], questions: [], unknown: [], distress: false };
  let items: Item[] = [];
  const doubts: { habit: string; quote: string }[] = [];
  let alcohol = false, drinks = 0, heavy = 0; const paid: string[] = [], denials = new Map<object, number>(), announcedToday: { activity: string; subject: string | null; sport: string | null; times: Item['times'] }[] = []; const clean = new Set<string>();
  const goods: { text: number; from: number; to: number }[] = [];

  texts.forEach(({ text, writtenAt, late }, n) => {
    // The same message sent twice in a row: once.
    const twice = texts[n - 1]; if (twice && twice.text.trim().toLowerCase() === text.trim().toLowerCase() && writtenAt - twice.writtenAt <= 10 && text.trim().includes(' ') && !/\b(another|more|again|encore|autre)\b/i.test(text)) return;
    const reading = read(text, context, late), quote = (a: number, b: number) => text.slice(a, b).trim();
    // "No tiktok", "Alcohol: 0", said in the evening about the whole day. Not "no tiktok until noon", nor "no more beer", nor somebody else.
    const none = (g: Group) => texts[n]!.writtenAt >= 1200 && g.day === 'today' && !g.other && !g.about && !g.intent && !g.future && !g.times.length && !reading.tokens.slice(Math.max(0, g.i - 3), g.j + 3).some((x) => /^(until|till|before|after|during|while|in|at|since|jusqu|jusque|avant|apres|pendant|depuis|en|more|plus|again|except|sauf|only|but|mais|much|beaucoup|trop|too|enough|assez)$/.test(x.w));
    out.distress ||= reading.distress; heavy += reading.heavy; const healed = healedIn(reading.tokens.map((t) => t.w)), hurts: { name: string; at: number }[] = []; out.away = leaveOf(` ${reading.tokens.map((t) => t.w).join(' ')} `) ?? out.away; const trip = later(` ${reading.tokens.map((t) => t.w).join(' ')} `); if (trip) for (const g of reading.groups) if (g.i < trip.to && g.j > trip.from) g.dropped = true;
    const doubt = (habit: string, g: Group) => { doubts.push({ habit, quote: context_(text, g) }); };
    // "Better now", "the flu is gone": the clause that says it is not about being ill any more.
    const fine: [number, number][] = []; for (let a = 0, b = 0; b <= reading.tokens.length; b++) if (b === reading.tokens.length || /^([.,;!?]|but|mais)$/.test(reading.tokens[b]!.w)) { if (b > a && wellAgain(` ${reading.tokens.slice(a, b).map((t) => t.w).join(' ')} `)) { fine.push([a, b]); goods.push({ text: n, from: reading.tokens[a]!.from, to: reading.tokens[b - 1]!.to }); } a = b + 1; }
    const well = (i: number) => fine.some(([a, b]) => i >= a && i < b);
    const correction = n > 0 && reading.tokens.slice(0, 3).some((t) => /^(actually|no|non|wait|sorry|pardon|enfin|correction|fait|oops|forgot|not)$/.test(t.w));
    reading.groups.forEach((g, k) => {
      const has = (...t: Tag[]) => t.some((x) => g.tags.has(x));
      if (g.dropped) return;
      // "Bought new climbing shoes", "acheté une guitare": a thing, not a session.
      if (!g.times.length && g.senses.some((s) => s.k === 'act' && ['sport', 'hobby'].includes(s.a)) && / (bought|buy|buying|ordered|achete|acheter|commande|sold|vendu) ((?!and |et |then |puis |went )\S+ ){0,3}$/.test(` ${reading.tokens.slice(Math.max(0, g.i - 5), g.i).map((t) => t.w).join(' ')} `) && !/^(at|in|with|au|avec)$/.test(reading.tokens[g.i - 1]?.w ?? '')) return;
      // "Bike sold, 80 in cash".
      if (!g.times.length && g.senses.some((s) => s.k === 'act' && ['sport', 'hobby'].includes(s.a)) && /^((was|is|got|est) )?(sold|vendue?)( |$)/.test(reading.tokens.slice(g.j, g.j + 3).map((t) => t.w).join(' '))) return;
      // "I hate my homework": an opinion, not an hour of work.
      if (!g.times.length && !g.facts.length && !g.lifts.length && !g.senses.some((s) => s.k === 'mood') && / (hate|hates|deteste) ((my|the|this|any|all|every|le|la|les|mon|ma|mes|l|tout|tous les|toutes les) )?$/.test(` ${reading.tokens.slice(Math.max(0, g.i - 3), g.i).map((t) => t.w).join(' ')} `)) return;
      const span: Span = { text: n, from: g.from, to: g.to };
      const start = { times: g.times, writtenAt, subject: null, concepts: [], sport: null, business: null, part: null, action: '', details: {}, sure: 1, group: g, text: n, slip: null, count: 1, what: false, vagueSubject: false };

      // --- facts that are not activities ---
      const grade = g.facts.find((f) => f.f === 'grade'), money = g.facts.filter((f) => f.f === 'money');
      if (grade && real(g) && g.tags.has('exam') && g.times.some((t) => t.from || t.minutes !== undefined)) { const known = g.senses.find((x) => x.k === 'subject'); if (known?.k === 'subject') items.push({ ...start, activity: 'exam', title: known.s, subject: known.s }); }
      // "Physics test went badly, I think 8/20": a feeling, not a grade.
      if (grade && real(g) && / (think|guess|maybe|probably|hope|hoping|expect|expecting|pense|crois|espere|dirais|surement|probablement|peut etre) /.test(` ${reading.tokens.slice(Math.max(0, g.i - 4), g.j).map((x) => x.w).join(' ')} `)) { const s = g.senses.find((x) => x.k === 'subject'); if (g.tags.has('exam')) items.push({ ...start, activity: 'exam', title: s?.k === 'subject' ? s.s : 'exam', subject: s?.k === 'subject' ? s.s : null }); goods.push({ text: n, from: g.from, to: g.to }); return; }
      // "A physics oral (I got 11)": the grade of that oral.
      const oral = reading.groups[k - 1], its = grade && !g.senses.length && oral?.tags.has('exam') && g.i - oral.j <= 4 ? oral.senses.find((x) => x.k === 'subject') : undefined;
      if (grade && real(g)) { const s = g.senses.find((x) => x.k === 'subject' || x.k === 'concept') ?? its; if ((s?.k === 'subject' || s?.k === 'concept') && s.s !== null) { out.grades = [...out.grades.filter((x) => x.subject !== s.s || !correction), { subject: s.s, value: grade.value }]; } else out.unknown.push({ quote: quote(g.from, g.to), span }); return; }
      if (money.length) {
        if (!real(g)) return;
        const near = reading.groups[k - 1], b = g.senses.find((x) => x.k === 'business'), nearBusiness = near?.senses.find((x) => x.k === 'business');
        const sells = items.at(-1), business = b?.k === 'business' ? b.id : nearBusiness?.k === 'business' && near!.j >= g.i - 4 && !(has('spend') && near!.times.length > 0) ? nearBusiness.id : taught(near) && sells?.group === near ? sells!.business : sells?.activity === 'business' && sells.action === 'delivery' && sells.text === n && g.i - sells.group.j <= 6 ? sells.business : null;
        const lesson = [near, reading.groups[k - 2]].find((x) => taught(x) && g.i - x!.j <= 12 && !reading.tokens.slice(x!.j, g.i).some((t) => /^[.;!?]$/.test(t.w)));
        // "Gave a lesson, 20€", "donné un cours, payé 20€": that is what the lesson brought, unless I say that I bought something.
        const type = lesson && !has('invest') && !reading.tokens.slice(lesson.j, g.j + 1).some((t) => /^(spent|spend|bought|buy|achete|acheter|depense|cost|coute|then|puis|ensuite|bus|train|taxi|uber|metro|essence|petrol|snack|lunch|dinner|midi|cinema|cine|resto|restaurant|kebab|coffee|cafe)$/.test(t.w)) ? 'revenue' as const : has('invest') ? 'investment' as const : has('spend') || priceOfThing(reading, g) ? 'cost' as const : has('earn', 'got') || g.senses.some((x) => x.k === 'part' && x.part === 'selling') ? 'revenue' as const : reading.tokens[g.i - 1]?.w === 'sent' ? 'cost' as const : tradeAt(reading, g.i, SOLD) !== null ? 'revenue' as const : tradeAt(reading, g.i, BOUGHT) !== null ? 'cost' as const : spending && spending.text === n && g.i - spending.j <= 8 && /^(,|and|et|plus|&)$/.test(reading.tokens[g.i - 1]?.w ?? '') && /^(on|for|de|d|pour|en)$/.test(reading.tokens[g.j]?.w ?? '') ? 'cost' as const /* "18€ on food, 6€ on the train" */ : handOver(reading, g, items.at(-1), n) ?? moneyWords(reading, g, came.text === n && g.i - came.j <= 3 ? came.type : null); if (type) came = { text: n, j: g.j, type }; if (type === 'cost') spending = { text: n, j: g.j };
        // "Sold 2 lessons, 50€", "acheté un livre 12€": the thing is not something I did.
        const from = type === 'revenue' ? tradeAt(reading, g.i, SOLD) : type === 'cost' ? tradeAt(reading, g.i, BOUGHT) : null; if (from !== null) { goods.push({ text: n, from: reading.tokens[from]!.from, to: g.to }); while (items.at(-1)?.text === n && items.at(-1)!.group.i > from && !items.at(-1)!.times.length && (items.at(-1)!.activity !== 'business' || (type === 'revenue' && !items.at(-1)!.action && !items.at(-1)!.part))) items.pop(); }
        // "Payé 12,50 de resto": what the money was for, not two more hours of my day.
        if (type === 'cost') { const j = g.j, bought = reading.groups[k + 1]; if (bought && /^(de|d|pour|en|on|for)$/.test(reading.tokens[j]?.w ?? '') && bought.i - j <= 3 && !reading.tokens.slice(j, bought.i).some((t) => t.kind === 'sign') && !bought.times.length) { bought.dropped = true; goods.push({ text: n, from: g.from, to: bought.to }); } }
        // "150€ should come next week", "sent the invoice, 120€": not yet mine.
        if (/(^| )(sent|send|envoye|envoyer|envoyee|made|did|fait) (an |the |my |une |la |ma |sa |his |her )?(invoice|facture)( |$)/.test(clauseOf(reading, g)) && !/(^| )(paid|paye|payee|received|recu|regle|reglee)( |$)/.test(clauseOf(reading, g)) || /^((it |that |ca )?(should|will|ll|to|is|devrait|va) (come|arrive|be paid|arriver|coming|due)|(coming|due|expected|pending|payable) |([,.;] )?(but |mais )?(still )?(not (yet )?(paid|received)|unpaid|pas (encore )?(paye|payee|recu)|waiting for (it|the money|payment)|(they|he|she) (haven|hasn) t paid)|(next|la semaine prochaine|le mois prochain|a venir))/.test(`${reading.tokens.slice(g.j, g.j + 5).map((t) => t.w).join(' ')} `)) { goods.push({ text: n, from: g.from, to: reading.tokens[Math.min(reading.tokens.length, g.j + 5) - 1]!.to }); return; }
        // "Spent 12€ on lunch", then "lunch was 14€ actually": one lunch, with its right price.
        const line = clauseOf(reading, g), last = money.length === 1 ? out.money.findLastIndex((m, x) => (!type || m.type === type) && paid[x] !== undefined && m.cents <= money[0]!.cents * 3 && m.cents * 3 >= money[0]!.cents && (/(^| )(it|that|c|ca) (was|cost|came to|etait|a coute|m a coute)( |$)/.test(line) || paid[x]!.split(' ').some((word) => word.length > 3 && line.split(' ').includes(word) && !/^(spent|spend|paid|cost|coute|achete|depense|paye|bought|euros?|balles|actually|finalement|today|with|pour|dans|avec|this|that|from)$/.test(word)))) : -1;
        if (last >= 0 && /(^| )(actually|in fact|en fait|finalement|correction|sorry|pardon|oops|i meant|not \d+|pas \d+)( |$)/.test(line)) { out.money[last] = { ...out.money[last]!, cents: money[0]!.cents }; goods.push({ text: n, from: g.from, to: g.to }); return; }
        if (type) for (const m of money) paid[out.money.push({ type, cents: m.cents, business: business ?? ownerOf(reading, g, type, items, n, context.businesses) }) - 1] = line; else out.unknown.push({ quote: quote(g.from, g.to), span });
        // "Sent 10 emails to clients, got one yes (60€)": the money came, and the work was done too.
        if ((!g.met || !g.times.length) && !(type === 'revenue' && g.words.some((x) => /^(emails?|emailed|mails?|messages?|messaged) .*(clients?|customers)$/.test(x)))) return;
      }
      if (has('sick') && g.senses.length === 0) { if (real(g) && !/^(coach|teacher|prof|friend|pote|mum|mom|dad|mere|pere|soeur|frere|sister|brother|partner|binome|cousin|cousine|il|elle|he|she)$/.test(reading.tokens[g.i - 1]?.w ?? '') && !well(g.i)) { out.sick = true; out.healed = out.healed.filter((x) => x !== 'well'); } return; }
      if (has('neutral') && g.senses.length === 0) return;
      // "No sport because of my knee", "no climbing bc shoulder": the knee hurts.
      if ((g.neg || g.skip) && real({ ...g, neg: false, skip: false })) { const at = g.j, why = reading.tokens.slice(at, at + 7).map((x) => x.w).join(' ').match(/^(?:today )?(?:because of|because|bc|cause|due to|a cause de|a cause du) (?:(?:my|the|mon|ma|mes|l|la|le) )?/); if (why) { const k = at + why[0].trim().split(' ').length, body = match(DICTIONARY, reading.tokens.map((x) => x.w), k); if (body && (body.sense.k === 'body' || body.sense.k === 'muscle') && g.senses.some((s) => (s.k === 'act' && s.a === 'sport') || s.k === 'muscle')) { if (!out.pains.includes(body.sense.name) && !reading.groups.some((x) => x.tags.has('hurt') && x.i <= k && x.j >= k)) out.pains.push(body.sense.name); hurts.push({ name: body.sense.name, at: k }); } } }
      if (has('hurt')) { if (real(g)) { for (const b of g.senses) if (b.k === 'body' || b.k === 'muscle') { out.pains.push(b.name); hurts.push({ name: b.name, at: g.i }); } } return; }
      const kilos = g.facts.find((f) => f.f === 'kg');
      if (has('weigh') && kilos) { if (real(g)) out.weightKg = kilos.kg; return; }
      const mood = moodOf(g, reading);
      if (g.senses.some((x) => x.k === 'mood')) { if (mood !== null) out.mood = mood; return; }
      // "woke up at 6:30 but went back to sleep until 8"
      if (has('again') && real(g)) { const end = g.times.find((t) => t.to && !t.from), up = items.findLast((x) => x.activity === 'wake'); if (end) { const { to, ...rest } = end; if (up) up.times = [{ ...rest, from: to! }]; else items.push({ ...start, activity: 'wake', title: '', times: [{ ...rest, from: to! }] }); } return; }
      if (has('slept') && g.senses.length === 0) {
        // "Slept 3h last night": a short night, not a nap.
        const night = g.times.find((t) => t.minutes !== undefined && !t.from && !t.to); if (night && !g.neg && !g.other && / (last night|cette nuit|la nuit derniere) /.test(` ${reading.tokens.slice(Math.max(0, g.i - 5), g.j + 8).map((t) => t.w).join(' ')} `)) { out.sleepMinutes = night.minutes!; return; }
        if (real(g) && g.times.some((t) => t.part && t.full)) { items.push({ ...start, activity: 'rest', title: 'rest' }); return; }
        // "Slept from 11 to 7": the night, both ends.
        const both = g.times.find((t) => t.from && t.to), eve = both?.from!.map(([x]) => (x < 360 ? x + 1440 : x)).find((x) => x >= 1230 && x <= 1680), dawn = both && eve !== undefined ? both.to!.map(([x]) => x).find((x) => x + 1440 - eve >= 180 && x + 1440 - eve <= 840 && x < 840) : undefined;
        // "Had lunch, slept from 1 to 4, then maths": after something I did, an afternoon sleep.
        const noon = both && dawn !== undefined ? both.from!.map(([x]) => (x < 420 ? x + 720 : x >= 1440 && x < 1860 ? x - 720 : x)).find((x) => x >= 720 && x <= 1080) : undefined, up2 = noon === undefined ? undefined : both!.to!.map(([x]) => (x < 720 ? x + 720 : x)).find((x) => x - noon >= 20 && x - noon <= 300);
        if (real(g) && noon !== undefined && up2 !== undefined && !g.words.some((x) => /night|nuit/.test(x)) && items.some((x) => x.text === n && x.activity !== 'wake' && x.activity !== 'bed') && !/ (last night|cette nuit|only|que|seulement) /.test(` ${reading.tokens.slice(Math.max(0, g.i - 4), g.j + 8).map((t) => t.w).join(' ')} `)) { items.push({ ...start, activity: 'nap', title: 'nap', times: [{ ...both!, from: [[noon, 1]], to: [[up2, 1]] }] }); return; }
        if (real(g) && both && eve !== undefined && dawn !== undefined) { const { to, ...rest } = both; void to; out.lastBed = eve; items.push({ ...start, activity: 'wake', title: '', times: [{ ...rest, from: [[dawn, 0]] }] }); return; }
        const until = g.times.find((t) => t.to && !t.from), length = g.times.find((t) => t.minutes !== undefined);
        if (until && real(g)) items.push({ ...start, activity: 'wake', title: '', times: [{ ...until, from: until.to! }].map(({ to: _to, ...x }) => x) });
        else if (real(g) && ((length && length.minutes! <= 180) || g.times.some((t) => t.from && t.to && t.from.some(([a]) => t.to!.some(([b]) => b > a && b - a <= 420 && a >= 600 && a < 1200))))) items.push({ ...start, activity: 'nap', title: 'nap' });
        else if (length && (real(g) || (g.neg && !g.other && length.minutes! >= 60 && length.minutes! <= 330))) out.sleepMinutes = length.minutes!; // "pas dormi, 4h max"
        else if (g.times.some((t) => t.from && !t.to) && real(g)) items.push({ ...start, activity: 'bed', title: '' });
        return;
      }
      const said0 = g.times.find((t) => t.from)?.from ?? (has('asleep', 'bed') ? g.times.find((t) => t.to)?.to : undefined), lastNight = has('asleep') && / (last night|yesterday|hier) /.test(` ${reading.tokens.slice(g.i, g.j + 6).map((t) => t.w).join(' ')} `);
      const night = (lastNight ? said0?.find(([x]) => x >= 1230) : undefined)?.[0] ?? said0?.[0]?.[0];
      if ((has('wake') || has('bed') || has('asleep')) && g.senses.length === 0) {
        // "went to bed at 12:30 and woke up at 7", "woke up at noon because I slept at 4": that was the night before.
        if ((has('bed') || (has('asleep') && night !== undefined && night >= 1230)) && !g.neg && !g.other && night !== undefined) {
          const party = reading.groups[k + 1]?.senses.some((x) => x.k === 'act' && x.a === 'social') && !reading.groups[k + 1]!.times.length && reading.tokens.slice(g.j, reading.groups[k + 1]!.i).some((t) => /^(after|apres)$/.test(t.w)) ? reading.groups[k + 1] : undefined, after = reading.groups[party ? k + 2 : k + 1], before = reading.groups[k - 1], link = (a: number, b: number) => reading.tokens.slice(a, b).map((t) => t.w);
          const thenWoke = after?.tags.has('wake') && after.i - g.j <= 12 && !link(g.j, after.i).some((x) => /^[.;!?]$/.test(x)), because = before?.tags.has('wake') && link(before.j, g.i).some((x) => /^(because|since|as|cause|car|parce|vu)$/.test(x));
          // "Fell asleep at my desk around 3, woke up at 4:30": an hour and a half is a nap, not a night.
          const upAt = thenWoke && has('asleep') ? after!.times.find((t) => t.from)?.from : undefined, dozed = upAt && g.times.find((t) => t.from)!.from!.find(([x]) => x >= 660 && x < 1260 && upAt.some(([y]) => y - x > 0 && y - x <= 180));
          if (dozed && !g.words.some((x) => /soir|night|bed/.test(x))) { items.push({ ...start, activity: 'nap', title: 'nap', times: [{ ...g.times.find((t) => t.from)!, from: [dozed], to: [upAt.find(([y]) => y - dozed[0] > 0 && y - dozed[0] <= 180)!] }] }); after!.dropped = true; return; }
          const m = said0!, hour = m.find(([x]) => x >= 1200)?.[0] ?? m[0]![0];
          // "Up at 7. Maths 1h. Bed at midnight", written at 23:20: the last word of a day is this evening's bed.
          const late = hour < 480 ? hour + 1440 : hour, ends = g.day === 'today' && !thenWoke && !because && !reading.groups.slice(k + 1).some((x) => !x.dropped && !x.unknown) && late > writtenAt + 15 && late <= writtenAt + 150 && reading.groups.slice(0, k).filter((x) => !x.dropped && !x.unknown && x.day === 'today').length >= 2 && !/(^| )(went|slept|fell|suis|dormi|etais|was)( |$)/.test(reading.tokens.slice(Math.max(0, g.i - 3), g.j).map((t) => t.w).join(' '));
          if (ends) { tonight = late; return; }
          if (g.day === 'yesterday' || thenWoke || because || Math.min(...m.map(([x]) => (x < 480 ? x + 1440 : x))) > writtenAt + 15) { if (g.day !== 'tomorrow' && !g.future && !g.intent) { out.lastBed = hour < 480 ? hour + 1440 : hour; if (party && (thenWoke || g.day === 'yesterday')) party.dropped = true; /* the party was last night */ } return; }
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
        if (context.drankBefore && !has('alcohol', 'glass', 'drank') && /hungover|hangover|gueule/.test(g.words.join(' '))) return; // the party of yesterday, already counted yesterday
        // "Pre drinks at Tom's", "apéro chez Tom": I was with somebody.
        const at = reading.tokens.slice(g.i, g.j + 3), k0 = at.findIndex((x, i) => i > 0 && ((x.w === 'at' && at[i + 2]?.w === 's') || x.w === 'chez')), who = at[k0 + 1];
        if (k0 > 0 && who && real(g) && /^(pre|predrinks|apero|drinks)( |$)/.test(g.words.join(' ')) && (g.i === 0 || reading.tokens[g.i - 1]!.kind === 'sign' || /^(then|puis|and|et|soir|tonight|evening|apres|after)$/.test(reading.tokens[g.i - 1]!.w)) && g.times.every((x) => x.part && !x.from && x.minutes === undefined) && !has('company', 'people') && /^\p{Lu}/u.test(texts[n]!.text.slice(who.from, who.to)) && !items.some((x) => x.text === n && x.activity === 'social')) items.push({ ...start, activity: 'social', title: 'friends' });
        // "Apéro chez Tom, j'ai pris un coca": the word names the evening, the glass was a coke.
        const dry = g.count === 0 && /^(apero|aperos|l apero|drinks|un verre)$/.test(g.words.join(' ')) && reading.groups.some((b) => b.i >= g.j && b.i - g.j <= 10 && b.tags.has('soft') && !b.neg && !b.other) && !reading.groups.some((b) => b !== g && b.tags.has('alcohol') && !b.neg && !b.avoided);
        const free = dry || g.words.some((x) => /sans alcool|no alcohol|without alcohol|zero alcohol|alcohol free|non alcoholic|virgin/.test(x));
        if (has('soft') && !has('alcohol') && has('company') && real(g)) { items.push({ ...start, activity: 'social', title: 'friends' }); return; }
        // "Pizza + 2 beers with friends, 8 to 11": an evening with friends. The pizza is part of it.
        if (!has('drunk') && has('company', 'people') && (g.times.length || (has('glass') && !has('alcohol') && g.count === 0 && !items.some((x) => ['social', 'family', 'meal'].includes(x.activity)))) && !free && real(g)) {
          const meal = items.at(-1); if (meal?.activity === 'meal' && meal.text === n && !meal.times.length && g.i - meal.group.j <= 2) items.pop();
          const evening = items.at(-1); if (evening?.activity === 'social' && evening.text === n && !evening.times.length && g.i - evening.group.j <= 4) evening.times = g.times; else items.push({ ...start, activity: 'social', title: 'friends' }); if (!has('alcohol', 'drank') && !has('consume') && g.count === 0) { doubt('alcohol', g); return; }
        }
        if (free || (has('soft') && !has('alcohol')) || (!has('alcohol', 'drunk', 'drank') && !has('consume') && g.count === 0)) return;
        if (g.neg && none(g)) clean.add('alcohol');
        if (g.neg || g.intent || g.almost || g.skip || g.avoided || g.future || g.day !== 'today' || g.about) return;
        const other = reading.tokens.slice(Math.max(0, g.i - 6), g.i).some((t) => /^(m|me|moi)$/.test(t.w));
        if (g.other && !other) return;
        const certain = !g.doubt && !g.other && (has('alcohol', 'drunk') || g.count > 0 || /trop|too much|way too|un verre|verres|a drink|drinks|coup/.test([...g.words, ...reading.tokens.slice(g.i, g.j + 2).map((t) => t.w)].join(' ')));
        if (certain) { alcohol = true; /* "3 beers in total" */ drinks = / (in total|total|in all|altogether|overall|en tout|au total) /.test(` ${reading.tokens.slice(Math.max(0, g.i - 3), g.j + 4).map((t) => t.w).join(' ')} `) && g.count > 0 ? Math.max(drinks, g.count) : drinks + g.count; } else doubt('alcohol', g);
        return;
      }

      // "stickers jusqu'à 10h, livré": delivered. The same letters without the accent are a book.
      const sold = items.at(-1)?.activity === 'business' && items.at(-1)!.text === n && !g.times.length && g.words.join(' ') === 'livre' && (reading.tokens[g.i]?.accent || g.link === 'comma');
      if (sold) g.senses.splice(0, g.senses.length, { k: 'part', part: 'selling', action: 'selling' });
      const named = reading.groups.slice(0, k).flatMap((x) => x.senses.flatMap((s) => (s.k === 'business' ? [s.id] : []))).at(-1) ?? null, m = meaning(g, context, named) ?? (g.skip && !g.other && g.senses.some((s) => s.k === 'concept' && s.s === null && /^(English|French|History|Philosophy|Literature|Economics|Biology|Spanish|German|Geography)$/.test(s.title)) ? { ...meaning({ ...g, skip: false, times: [{ i: g.i, j: g.j, minutes: 60 }] }, context, named)!, activity: 'class' as const } : null);
      if (!m) { if (g.unknown && g.times.length === 0) return; return; }
      // "Friends at 1, then class": the classes that come after, not those of the morning.
      if (m.activity === 'class' && m.known && !g.times.length) { const b = items.at(-1), hour = b?.text === n ? b.times.find((x) => x.from) : undefined; if (hour && /(^| )(then|after|afterwards|puis|ensuite|apres)( |$)/.test(reading.tokens.slice(b!.group.i, g.j).map((x) => x.w).join(' '))) { const mine = context.classes.filter((c) => !m.subject || c.subject === m.subject), fits = hour.from!.filter(([x]) => x >= 300 && mine.some((c) => c.start >= x)); if (fits.length) { /* "Ran at 7, then class": seven in the morning. */ hour.from = fits; const after = mine.filter((c) => c.start >= fits[0]![0]); m.known = { start: after[0]!.start, end: after.at(-1)!.end }; } } }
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
      // "Gym at 7am before class! Back and biceps 1h": one session.
      const gym = items.at(-1); if (m.sport === 'gym' && real(g) && gym?.sport === 'gym' && gym.text === n && g.i - gym.group.j <= 12 && g.senses.length > 0 && g.senses.every((x) => x.k === 'muscle') && g.times.length === 1 && g.times[0]!.minutes !== undefined && !g.times[0]!.from && gym.times.some((x) => x.from && !x.to) && !gym.times.some((x) => x.minutes !== undefined)) { gym.times = [{ ...gym.times.find((x) => x.from)!, minutes: g.times[0]!.minutes }]; gym.details = joinLifts(gym.details, m.details); return; }
      // "Cinema with Emma at 8, 11€, great film": one film.
      const seen = items.at(-1); if (m.title === 'watching' && real(g) && !g.times.length && seen?.title === 'watching' && seen.text === n && g.i - seen.group.j <= 12 && !reading.tokens.slice(seen.group.j, g.i).some((x) => /^([.;!?]|then|puis|after|apres|and|et)$/.test(x.w))) return;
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
      const teaches = ((m.activity === 'chores' && taught(g)) || (m.activity === 'other' && /^(taught|tutored|coached)$/.test(reading.tokens[g.i]?.w ?? '')) || (m.activity === 'class' && !m.subject && sellsLesson(reading, g))) && !g.words.some((x) => /^(taught|teaching|tutoring) my/.test(x)) ? context.businesses.filter((b) => /tutor|lesson|teach|coach|soutien|cours\b|prof\b/i.test(b.title)) : [];
      if (teaches.length === 1) Object.assign(m, { activity: 'business', title: teaches[0]!.title, business: teaches[0]!.id, action: 'delivery', part: 'selling', what: false, sure: 1 });
      // "In the evening a beer, and then a film": the film too was in the evening.
      const beer = reading.groups[k - 1], evening = !g.times.length && ['and', 'then', 'comma'].includes(g.link) && ['hobby', 'social'].includes(m.activity) && beer && (beer.tags.has('alcohol') || beer.tags.has('glass')) && beer.times.length === 1 && beer.times[0]!.part === 'evening' && !beer.times[0]!.from ? beer.times : null;
      const item: Item = { ...m, times: evening ?? g.times, writtenAt, group: g, text: n, each: g.times.some((x) => /^(each|chacun|chacune)$/.test(reading.tokens[x.j]?.w ?? '')) };
      // "2 deep work sessions of 90 min": three hours.
      const s0 = reading.tokens.slice(Math.max(0, g.i - 3), g.j), many = s0.findIndex((x, y) => /^[2-6]$|^(two|three|four|deux|trois|quatre)$/.test(x.w) && s0.slice(y + 1, y + 5).some((z) => /^(sessions|seances|blocks|blocs)$/.test(z.w))), only1 = item.times[0]; if (many >= 0 && item.times.length === 1 && only1?.minutes !== undefined && !only1.from && !item.each && /^(of|de|d)$/.test(reading.tokens[only1.i - 1]?.w ?? reading.tokens[only1.i]?.w ?? '')) { const c = { two: 2, three: 3, four: 4, deux: 2, trois: 3, quatre: 4 }[s0[many]!.w] ?? Number(s0[many]!.w); if (only1.minutes * c <= 720) item.times = [{ ...only1, minutes: only1.minutes * c }]; }
      // "3 past papers, 1h each": three hours.
      const some = Number(reading.tokens[g.i - 1]?.w) || { two: 2, three: 3, four: 4, five: 5, deux: 2, trois: 3, quatre: 4, cinq: 5 }[reading.tokens[g.i - 1]?.w ?? ''] || (reading.tokens.slice(g.j, g.j + 4).map((x) => x.w).join(' ').match(/(?:^| )(?:x ?([2-6])|([2-6]) ?x|(twice))(?= |$)/)?.slice(1).reduce((s, x) => s || (x === 'twice' ? 2 : Number(x ?? 0)), 0) ?? NaN), one = item.times[0]; if (item.each && Number.isInteger(some) && some >= 2 && some <= 10 && item.times.length === 1 && one?.minutes !== undefined && !one.from && one.minutes * some <= 720) { item.times = [{ ...one, minutes: one.minutes * some }]; item.each = false; }
      // "Walk with Lea", "tennis with a friend": sport, and time with somebody too.
      if (item.activity === 'sport') { const at = reading.tokens.findIndex((x, i) => i >= g.i && i <= g.j + 1 && /^(with|avec)$/.test(x.w)), who = reading.tokens[at + 1]; if (g.tags.has('company') || (at >= 0 && who?.kind === 'word' && /^\p{Lu}\p{Ll}/u.test(texts[n]!.text.slice(who.from, who.to))) || (at >= 0 && /^(my|mon|ma|mes)$/.test(who?.w ?? '') && /^(mum|mom|dad|mere|pere|parents|brother|sister|frere|soeur|cousin|cousine|friends?|girlfriend|boyfriend|copine|copain|potes?|amis?)$/.test(reading.tokens[at + 2]?.w ?? ''))) item.details = { ...item.details, with: 'somebody' }; }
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
      // "Coffee with Tom at 10": the morning.
      if (item.activity === 'social' && /^(coffee|cafe|brunch|petit)/.test(g.words[0] ?? '')) item.times = item.times.map((x) => (x.from && x.from.some(([y]) => y >= 420 && y < 1140) ? { ...x, from: x.from.filter(([y]) => y >= 420 && y < 1140) } : x));
      // "Went to bed at 11 but doomscrolled till 1", "netflix till 1" told the next morning: at night.
      if ((item.activity === 'scrolling' || item.title === 'watching') && item.times.length === 1 && !item.times[0]!.from && item.times[0]!.minutes === undefined && item.times[0]!.to) { const inBed = /(^| )(bed|lit|couche|couchee) (at |a |by |around |vers )?(9|10|11|12|21|22|23|0|midnight|minuit)( |$)/.test(reading.tokens.slice(Math.max(0, g.i - 9), g.j + 8).map((t) => t.w).join(' ')), x = item.times[0]!, early = x.to!.map(([y]) => (y > 1440 ? y - 1440 : y)).find((y) => y > 0 && y <= 300), night = early && !/^(pm|[.:]?1[2-7])$/.test(reading.tokens[x.j - 1]?.w ?? '') ? 1440 + early : 0; const more = /^(then|puis|ensuite|and|et|,)$/.test(reading.tokens[x.j]?.w ?? '') && reading.tokens.length > x.j + 2; if (night && (inBed || (writtenAt >= night && early! <= 180 && !more))) item.times = [{ ...x, to: [[night, 1]] }]; }
      if (item.activity === 'video-games' && item.slip && writtenAt >= 1260) item.times = item.times.map((x) => (x.to && !x.from && x.to.some(([y]) => y >= 1080) ? { ...x, to: x.to.filter(([y]) => y >= 1080) } : x));
      if (g.day === 'yesterday' || g.other || (g.about && item.slip)) return;
      if (item.activity === 'social' && /(with|avec)$/.test(g.words.at(-1) ?? '') && /^((my|mes|ma|mon|the|la|les) )?(parents|family|famille|mum|mom|dad|mere|pere|maman|papa|grandparents|grandma|grandpa|brothers?|sisters?|freres?|soeurs?|cousins?|cousines?)( |$)/.test(reading.tokens.slice(g.j, g.j + 2).map((x) => x.w).join(' '))) { item.activity = 'family'; item.title = 'family'; }
      // "my aunt came over": the family, not a friend.
      if (item.activity === 'social' && g.senses.some((x) => x.k === 'act' && x.id === 'social:visit')) { if (reading.tokens.slice(Math.max(0, g.i - 5), g.j + 5).some((x) => /^(aunt|uncle|cousins?|grandma|grandpa|grandparents|parents|brother|sister|nephew|niece|mum|mom|dad|family|tante|oncle|cousines?|mamie|papi|papy|frere|soeur|famille|neveu|mere|pere|maman|papa)$/.test(x.w))) { item.activity = 'family'; item.title = 'family'; } }
      // "worked on logo design from 10 to 12, sent 20 emails"
      if (item.activity === 'chores' && item.title === 'paperwork' && !item.times.length && items.at(-1)?.activity === 'business' && items.at(-1)!.text === n && g.i - items.at(-1)!.group.j <= 12 && g.words.some((x) => /mail/.test(x))) { if (real(g)) { const b = items.at(-1)!; b.part ??= 'clients'; b.action ||= 'emails'; } return; }
      // "Sold 2 lessons" (vendu 2 cours): something I sold, not a class.
      if (!item.times.length && item.activity === 'class' && tradeAt(reading, g.i, SOLD) !== null) return;
      // "Cycling 40 min", then in the evening "the ride was 1h, not 40 min".
      if (item.what && /^(bike )?ride$/.test(g.words.join(' ')) && items.some((x) => x.sport === 'cycling')) Object.assign(item, { activity: 'sport', sport: 'cycling', title: 'cycling', what: false, slip: null, sure: 1 }), goods.push({ text: n, from: reading.tokens[Math.max(0, g.i - 1)]!.from, to: g.to });
      // "Party tonight!" at 19:00, "gym later": not done yet, so it is not written on my day. Told in the evening, it was done.
      if (ahead(reading, g, item, writtenAt)) { if (item.times.length) announcedToday.push({ activity: item.activity, subject: item.subject, sport: item.sport, times: item.times }); return; }
      // "Been at it since 2", "je bosse les maths depuis 14h": until now.
      const open = item.times.length === 1 ? item.times[0]! : null; if (open?.from && !open.to && open.minutes === undefined && real(g) && /^(since|depuis)$/.test(reading.tokens[open.i]?.w ?? '') && ['study', 'business', 'anki', 'class', 'hobby', 'video-games'].includes(item.activity)) { const [m] = open.from.map(([x]) => (x >= 1440 ? x - 720 : x < writtenAt && x + 720 <= writtenAt - 15 && writtenAt - x > 420 ? x + 720 : x)); if (writtenAt - m! >= 20 && writtenAt - m! <= 420) item.times = [{ ...open, from: [[m!, 1]], to: [[writtenAt, 1]] }]; }
      // "Gym at 6 tonight", then in the evening "gym was great": it was at the hour I had said.
      if (real(g) && !item.times.length) { const said = announcedToday.findIndex((x) => x.activity === item.activity && x.subject === item.subject && x.sport === item.sport); if (said >= 0) item.times = announcedToday.splice(said, 1)[0]!.times; }
      // "Series til now", "netflix until now", "maths de 20h à maintenant": it ends when I write.
      if (real(g)) { const first = item.times[0], from = first ? Math.max(g.j, first.j) : g.j, w = reading.tokens.slice(from, from + 4).map((t) => t.w), n2 = /^(until|till|til|to|a) (now|maintenant)( |$)/.test(w.join(' ')) ? 2 : /^jusqu a maintenant( |$)/.test(w.join(' ')) ? 3 : 0; if (n2 && item.times.length <= 1 && !first?.to && (!first?.from || first.from.some(([m]) => m < writtenAt))) { item.times = [{ ...(first ?? { i: from, j: from + n2 }), to: [[writtenAt, 1]] }]; goods.push({ text: n, from: reading.tokens[from]!.from, to: reading.tokens[from + n2 - 1]!.to }); } }
      const wish = { activity: item.activity as Activity, subject: item.subject, sport: item.sport };
      // "Studied 2h", then "the 2h were physics": the same two hours.
      if (n > 0 && item.activity === 'study' && item.subject && item.times.length === 1 && item.times[0]!.minutes !== undefined && /^(the|those|these|my|les|mes|ces) .*(were|was|etait|etaient)/.test(reading.tokens.slice(0, g.i + 1).map((t) => t.w).join(' ')) && items.some((x) => x.text < n && x.activity === 'study' && !x.subject && x.times.length === 1 && x.times[0]!.minutes === item.times[0]!.minutes)) item.times = [];
      // "Chem test got moved to friday": the exam changes its day.
      if (item.activity === 'exam' && item.subject && g.neg) { const exam = announced(reading, g, texts[n]!.text); if (exam?.moved) out.tomorrow.push({ ...wish, later: true, exam }); }
      if (g.day === 'tomorrow' || (g.future && !g.intent) || (['social', 'family'].includes(item.activity) && real(g) && !g.times.length && /(^| )(i|we|j|on|nous) (have|ve|ve got|got|ai|a|avons) (a |an |my |un |une |mon |ma |le |la |l )?([a-z]+ ){1,4}(on |this |next |ce |cette )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)( |$)/.test(reading.tokens.slice(Math.max(0, g.i - 5), g.j + 4).map((t) => t.w).join(' '))) || (item.activity === 'exam' && real(g) && (item.subject ? examToCome(reading, g, texts[n]!.text) : /^(is |est )?(in|dans|d ici) (\w+ )?\w+ (days?|weeks?|months?|jours?|semaines?|mois)\b/.test(reading.tokens.slice(g.j, g.j + 6).map((t) => t.w).join(' '))))) { if (!g.neg && !item.what && !item.slip) { const exam = item.activity === 'exam' && item.subject ? announced(reading, g, texts[n]!.text) : null; const span = item.times[0], long = span?.minutes ?? (span?.from && span.to ? span.to[0]![0] - span.from[0]![0] : 0); out.tomorrow.push({ ...wish, ...(!exam && long > 0 && long <= 600 ? { minutes: long } : {}), ...(notTomorrow(reading, g) || (exam && exam.days !== 1) || (g.day !== 'tomorrow' && !g.future) ? { later: true as const } : {}), ...(exam ? { exam } : {}) }); } return; }
      if (!real(g)) {
        if (item.what || (g.intent && g.skip)) return;
        // "Nothing for school today": no study at all, so there is nothing to ask about it.
        if (item.activity === 'class' && !item.subject && reading.tokens.slice(Math.max(0, g.i - 6), g.i).some((x) => /^(nothing|anything|rien|zero)$/.test(x.w))) wish.activity = 'study';
        // "Séché l'anglais": a lesson, not homework.
        if (g.skip && wish.activity === 'study' && !has('work', 'homework') && !reading.tokens.slice(Math.max(0, g.i - 6), g.i).some((x) => /^(time|temps|tired|lazy|busy|fatigue|fatiguee|creve|crevee|flemme)$/.test(x.w))) wish.activity = 'class';
        const why: NotDone['why'] = g.neg || (g.avoided && !g.almost) ? 'denied' : g.skip ? 'skipped' : g.almost ? 'almost' : 'intended';
        // "Actually I didn't go to the gym" takes back what I said before.
        const before = n > 0 || linkedByFix(reading, g) ? items.findLastIndex((x) => same(x as never, wish)) : -1;
        if (before >= 0) items.splice(before, 1);
        if (item.slip && g.neg && none(g)) clean.add(item.slip);
        if (!item.slip && !['rest', 'transport', 'meal'].includes(item.activity) && !out.notDone.some((x) => same({ ...x, business: null }, { ...wish, business: null }))) { const no = { ...wish, why }; out.notDone.push(no); denials.set(no, n); }
        return;
      }
      if (item.slip && item.sure < 0.6) { if ((g.tags.has('earn') || g.tags.has('spend')) && !g.tags.has('play') && !g.times.length) return; item.asks = item.slip; item.slip = null; items.push(item); return; }
      // "two classes, physics at 8 and maths at 10", "class from 1 to 5, amphi de maths"
      const lastItem = items.at(-1);
      if (item.activity === 'study' && !g.tags.has('work') && !g.tags.has('homework') && ['comma', 'and'].includes(g.link) && /* "Class, maths 6 to 7:30", "cours, rentré à 17h, maths 18h": the school is closed. */ item.times.some((t) => t.from?.some(([m]) => m >= 450 && m < 1050)) && !/ (home|back|rentree?s?) /.test(` ${reading.tokens.slice(lastItem?.group.j ?? g.i, g.i).map((t) => t.w).join(' ')} `) && lastItem?.activity === 'class' && lastItem.text === n && !lastItem.times.some((t) => t.from && t.to) && (lastItem.subject === null ? !lastItem.times.length : lastItem.listed)) { item.activity = 'class'; item.listed = true; if (lastItem.subject === null) items.pop(); }
      // "cours de maths de 8h à 10h puis physique de 10h à 12h": the next hour of class.
      const until = lastItem?.activity === 'class' && lastItem.text === n ? lastItem.times.find((t) => t.from && t.to)?.to : undefined, next = item.times.find((t) => t.from && t.to)?.from;
      // "maths class 9 to 11, then maths again 11 to 1": the second one is mine.
      const again = reading.tokens.slice(Math.max(0, g.i - 2), g.j + 2).some((x) => /^(again|encore|more|myself|alone|seul|seule)$/.test(x.w));
      if (item.activity === 'study' && !again && !g.tags.has('work') && !g.tags.has('homework') && until && next && ['then', 'and', 'comma', 'none'].includes(g.link) && until.some(([a]) => next.some(([b]) => b >= a && b - a <= 15))) item.activity = 'class';
      // "mon cours de maths à 8h, celui de physique à 10h"
      if (item.activity === 'study' && lastItem?.activity === 'class' && /^(celui|celle)$/.test(reading.tokens[g.i - 2]?.w ?? '')) item.activity = 'class';
      if (item.activity === 'class' && item.subject && !item.times.length && g.link === 'comma' && lastItem?.activity === 'class' && lastItem.subject === null && lastItem.times.length && lastItem.text === n) { lastItem.subject = item.subject; lastItem.title = item.title; return; }
      // The same thing told again, in a later text or a few words later: one activity, better known.
      // A line I am not sure about waits for its own answer: a clear "tiktok from 21:00" never melts into it.
      // "Actually maths was only 1h, not 1h30": the first line changes, no second one appears.
      const said = reading.tokens.map((t) => t.w), moreOf = / (more|again|another|extra|encore|aussi|also|too|plus de|autre) /.test(` ${said.slice(Math.max(0, g.i - 3), g.j + 3).join(' ')} `), mended = !moreOf && g.times.length > 0 && /(^| )(actually|in fact|finalement|en fait|correction|sorry|pardon|i meant|wait|no) ?,?( the| my| le| la| les| du| de la)?$/.test(said.slice(Math.max(0, g.i - 4), g.i).join(' ')) && (/^(was|were|took|lasted|only|just|a dure|c etait|seulement|juste|dure|etait|n etait|pris|a pris)( |$)/.test(said.slice(g.j, g.j + 3).join(' ')) || / (not|pas) /.test(` ${said.slice(g.j, g.j + 9).join(' ')} `)) || (!moreOf && g.times.length > 0 && /^(was|were|took|lasted|started|began|ended|finished|a dure|a commence|a fini|c etait|etait|a pris) (?:(?:actually|in fact|really|en fait|finalement|plutot|rather|more like) |(?:\S+ ){1,4}(?:actually|in fact|en fait|finalement)$)/.test(`${said.slice(g.j, g.j + 7).join(' ')}${said.length > g.j + 7 ? ' ' : ''}`)) || (!moreOf && g.times.length > 0 && /^(it |ca )?(was|were|took|lasted|a dure|c etait|etait|a pris) (?:\S+ ){1,4}(not|and not|pas|et pas|instead of|rather than|au lieu de) (?:de )?(\d|an? |une? )/.test(`${said.slice(g.j, g.j + 10).join(' ')} `));
      const twin = items.findLastIndex((x) => same(x as never, wish) && !x.asks && x.activity !== 'wake' && mended && x.times.length > 0) >= 0 ? items.findLastIndex((x) => same(x as never, wish) && !x.asks && x.activity !== 'wake' && x.times.length > 0) : items.findLastIndex((x) => same(x as never, wish) && !x.asks && x.activity !== 'wake' && (x.text < n ? (correction && !moreOf) || !x.times.length || !item.times.length || sameHours(x.times, item.times) || closes(x.times, item.times) : x === items.at(-1) && ((x.activity === 'sport' && (!x.times.length !== !item.times.length || (g.link === 'comma' && x.times.length === 1 && item.times.length === 1 && complete(x.times[0]!, item.times[0]!)))) || (x.activity === 'rest' && !(x.times.length && item.times.length)))
        // "off to school, we had classes until 3"; "worked on stickers: 2 designs and 10 messages, it took me 2h"
        || (x.text === n && x === items.at(-1) && !x.times.some((t) => t.from || t.to || t.minutes !== undefined) && ((x.activity === 'class' && item.times.length > 0) || (x.activity === 'business' && !g.senses.some((s) => s.k === 'business'))))
        // "physics from 4:30 to 5:30, did the exercises on waves": the exercises are what I did in that hour.
        || (x.text === n && x === items.at(-1) && x.activity === 'study' && x.times.some((t) => t.minutes !== undefined || (t.from && t.to)) && !item.times.length && ['comma', 'none', 'verb'].includes(g.link) && g.i - x.group.j <= (x.subject === null ? 12 : 8) && !g.tags.has('again') && !g.words.includes('more'))
        // "worked on logo design from 10 to 12, did the orders": what I did in those two hours, not two more hours.
        || (x.text === n && x === items.at(-1) && x.activity === 'business' && !item.times.length && ['comma', 'and', 'none', 'verb'].includes(g.link) && g.i - x.group.j <= 18 && !g.senses.some((s) => s.k === 'business' || (s.k === 'act' && s.learned)))));
      if (twin >= 0) {
        const old = items[twin]!, was = old.times.find((t) => t.from), now_ = item.times.length === 1 && item.times[0]!.minutes !== undefined && !item.times[0]!.from && !item.times[0]!.to ? item.times[0]! : null;
        // Only the length was corrected: it still started at the hour I gave.
        if ((mended || (correction && old.text < n)) && was?.from && now_) { const { to: _, minutes: __, ...start } = was; items[twin] = { ...old, times: [{ ...start, minutes: now_.minutes! }] }; return; }
        // "Physics 9-11", then "physics was until 12 actually" or "started at 10 actually": the other end stays.
        const span = old.times.find((t) => t.from && t.to), end = item.times.length === 1 ? item.times[0]! : null;
        if (mended && span && end && end.minutes === undefined && !end.from !== !end.to) { items[twin] = { ...old, times: [{ ...span, ...(end.from ? { from: end.from } : { to: end.to! }) }] }; return; }
        items[twin] = { ...old, writtenAt: closes(old.times, item.times) ? Math.max(old.writtenAt, item.writtenAt) : old.writtenAt, ...(item.subject ? { subject: item.subject } : {}), ...(item.sport ? { sport: item.sport, title: item.title } : {}), concepts: [...new Set([...old.concepts, ...item.concepts])], details: old.activity === 'sport' ? joinLifts(old.details, item.details) : { ...old.details, ...item.details }, part: old.part ?? item.part, action: [...new Set([old.action, item.action].filter(Boolean))].join(', '), times: item.times.length && old.times.length && (complete(old.times[0]!, item.times[0]!) || closes(old.times, item.times)) ? closes(old.times, item.times) ? [{ ...old.times[0]!, to: item.times[0]!.to! }] : [...old.times, ...item.times] : item.times.length ? item.times : old.times, sure: Math.max(old.sure, item.sure), group: { ...old.group, to: old.text === n ? g.to : old.group.to } };
        return;
      }
      // "Revised 30 min the acids": the chapter comes after the length.
      const topic = reading.groups[k + 1]; if (item.vagueSubject && topic && !topic.unknown && !topic.neg && !topic.times.length && topic.day === g.day && topic.i - g.j <= 5 && topic.senses.length > 0 && topic.senses.every((s) => s.k === 'concept' || s.k === 'subject') && !topic.tags.size && reading.tokens.slice(g.j, topic.i).every((t) => /^(\d+|h|min|mins|minutes?|hours?|heures?|the|on|of|le|la|les|l|du|de|des|sur|my|mes|en|d)$/.test(t.w) || /^\d/.test(t.w))) {
        const s = topic.senses.flatMap((x) => ((x.k === 'concept' || x.k === 'subject') && x.s ? [x.s] : [])); if (new Set(s).size === 1) { item.subject = s[0]!; item.title = s[0]!; item.sure = 1; item.vagueSubject = false; item.concepts = topic.senses.flatMap((x) => (x.k === 'concept' && x.id ? [x.id] : [])); }
      }
      // "physics test tomorrow so I revised from 5 to 8": the subject was said just before.
      if (item.vagueSubject) { const near = new Set(reading.groups.slice(Math.max(0, k - 3), k).filter((x) => /* "No maths, homework 1h": not of maths. */ !x.neg && (!x.skip || reading.tokens.slice(x.j, g.j + 1).some((t) => /^(recording|recordings|enregistrement|replay|rattrape|caught|online)$/.test(t.w))) && x.i > g.i - 16 && !/^[.;!?]$/.test(reading.tokens.slice(x.j, g.i).map((t) => t.w).find((y) => /^[.;!?]$/.test(y)) ?? '')).flatMap((x) => x.senses.flatMap((s) => (s.k === 'subject' ? [s.s] : [])))); if (near.size === 1) { item.subject = [...near][0]!; item.title = item.subject; item.sure = 0.7; item.vagueSubject = false; } }
      items.push(item);
      // "from 2 to 3 and from 5 to 6": the same activity twice.
      const ranges = g.times.filter((t) => t.from && t.to);
      // "2h this morning and 3h this afternoon"
      const lengths = g.times.filter((t) => t.minutes !== undefined && !t.from), parts = g.times.filter((t) => t.part);
      if (lengths.length === 2 && parts.length === 2) { item.times = [lengths[0]!, parts[0]!]; items.push({ ...item, times: [lengths[1]!, parts[1]!] }); }
      if (ranges.length > 1) { item.times = [ranges[0]!]; for (const r of ranges.slice(1)) items.push({ ...item, times: [r] }); }
    });
    // "Back at 4. Physics 1h": what I tell next was not before I came home.
    for (const g of reading.groups) { const x = g.senses.length === 0 && !g.neg && !g.skip && g.day === 'today' ? g.times[0] : undefined; if (!x || g.times.length !== 1 || !(x.from ?? x.to) || (x.from && x.to) || !/(^| )(home|rentre|rentree|rentres|revenu|revenue)( |$)/.test(g.words.join(' '))) continue; const next = items.find((y) => y.text === n && y.group.i >= g.j); if (next && !/(^| )(before|avant|earlier|plus tot)( |$)/.test(reading.tokens.slice(g.j, next.group.i).map((t) => t.w).join(' '))) next.since = (x.from ?? x.to)!; }
    // "Got home at 6:30 then maths 8 to 9:30", "back at 6, ate, chemistry 8 to 9": the same, when the hour stands alone.
    for (const x of [...reading.lonelyTimes, ...reading.groups.flatMap((y) => (y.neg || y.day !== 'today' ? [] : y.times))]) {
      if (!(x.from ?? x.to) || (x.from && x.to) || x.minutes !== undefined) continue; const l = reading.tokens.slice(Math.max(0, x.i - 5), x.i).map((t) => t.w), at = l.findLastIndex((y) => /^(home|back|rentre|rentree|rentres|revenu|revenue)$/.test(y));
      if (at < 0 || !l.slice(at + 1).every((y) => /^(home|at|by|around|about|a|vers|chez|moi|la|the|maison|from|du|de|des|school|class|work|lycee|cours|fac|uni|bahut|taf|boulot|d|ecole|l)$/.test(y)) || l[at - 1] === 'stayed') continue;
      const next = items.find((y) => y.text === n && y.group.i >= x.j); if (next && !next.since && !/(^| )(before|avant|earlier|plus tot)( |$)/.test(reading.tokens.slice(x.j, next.group.i).map((t) => t.w).join(' '))) next.since = (x.from ?? x.to)!;
    }
    // "Party from 8pm, home at 1", "soirée à 21h, rentré à 1h": coming home is the end of it.
    for (const x of [...reading.lonelyTimes, ...reading.groups.flatMap((y) => (y.neg || y.day !== 'today' ? [] : y.times))]) if (x.from && !x.to && x.minutes === undefined && reading.tokens.slice(Math.max(0, x.i - 3), x.i + 1).some((t) => /^(home|maison|rentre|rentree|rentres)$/.test(t.w))) {
      const night = items.findLast((y) => y.text === n && y.group.j <= x.i), t = night?.times.length === 1 ? night.times[0]! : null; if (night?.title === 'watching' && /^(movie night|soiree film)$/.test(night.group.words.join(' '))) Object.assign(night, { activity: 'social', title: 'friends' }); // and I came home: it was somewhere else
      if (night && ['social', 'family'].includes(night.activity) && t?.from && t.i !== x.i && !t.to && t.minutes === undefined) night.times = [{ ...t, to: x.from }];
      // "This evening wine with friends, home at 1"
      else if (night && ['social', 'family'].includes(night.activity) && night.times.every((y) => !y.from && !y.to && y.minutes === undefined) && night.times.every((y) => y.part !== 'morning' && y.part !== 'afternoon' && y.part !== 'day')) { const home = x.from.map(([m]) => (m < 300 ? m + 1440 : m)).filter((m) => m >= 1260 && m <= 1740).sort((p, q) => q - p)[0]; if (home) { night.usual = Math.max(60, home - 1200); if (!night.times.length) night.times = [{ i: x.i, j: x.j, part: 'evening' }]; } }
    }
    // "Tomorrow I must finish the CS project, today only 20 min on it": those 20 minutes were done.
    for (const x of [...reading.lonelyTimes, ...reading.groups.filter((y) => y.day === 'tomorrow' || y.future || y.intent).flatMap((y) => y.times.filter((z) => z.i >= y.j))]) if (x.minutes !== undefined && !x.from && /^((on|at) (it|that|this)|dessus)\b/.test(reading.tokens.slice(x.j, x.j + 2).map((y) => y.w).join(' ')) && reading.tokens.slice(Math.max(0, x.i - 5), x.i).some((y) => /^(today|did|spent|fait|passe|auj|hui|aujourd|worked|only)$/.test(y.w))) {
      const about = reading.groups.findLast((y) => y.j <= x.i && !y.unknown && (y.day === 'tomorrow' || y.future || y.intent)), m = about && !about.neg ? meaning(about, context, null) : null;
      if (m && !m.slip && !m.what) { items.push({ ...m, times: [x], writtenAt, group: about!, text: n }); goods.push({ text: n, from: reading.tokens[x.i]!.from, to: reading.tokens[Math.min(reading.tokens.length, x.j + 2) - 1]!.to }); }
    }
    // "Didn't sleep well, 5h max".
    // "Pas dormi de la nuit", "didn't sleep at all": zero hours, and the next evening is protected.
    if (out.sleepMinutes === null && / (pas (ferme l oeil|dormi) de (la|toute la) nuit|(did not|didn t|haven t|have not) (sleep|slept) (at all|a minute|a second|last night)|no sleep (at all|last night)|zero sleep|nuit blanche|pulled an all ?nighter|pas dormi du tout) /.test(` ${reading.tokens.filter((x) => x.kind !== 'sign').map((x) => x.w).join(' ')} `) && !reading.groups.some((x) => x.tags.has('slept') && x.times.length)) out.sleepMinutes = 0;
    for (const x of reading.lonelyTimes) if (out.sleepMinutes === null && x.minutes !== undefined && x.minutes >= 120 && x.minutes <= 780 && !x.from && / (sleep|slept|dormi|dors) (well|badly|bad|terribly|bien|mal|much|enough|great|assez|beaucoup|a lot|horrible|pourrie)? ?(last night|cette nuit)? ?,? ?(only|like|just|max|maybe|genre|a peine|environ|about)? ?$/.test(` ${reading.tokens.slice(Math.max(0, x.i - 6), x.i).map((y) => y.w).join(' ')} `)) { out.sleepMinutes = x.minutes; goods.push({ text: n, from: reading.tokens[x.i]!.from, to: reading.tokens[Math.min(reading.tokens.length, x.j + 1) - 1]!.to }); reading.lonelyTimes = reading.lonelyTimes.filter((y) => y !== x); break; }
    for (const x of reading.lonelyTimes) if (x.minutes !== undefined || (x.from && x.to)) { let b = x.j; while (b < reading.tokens.length && b < x.j + 4 && reading.tokens[b]!.kind === 'word' && !reading.groups.some((g) => b >= g.i && b < g.j)) b++; const from = reading.tokens[x.i]!.from, to = reading.tokens[b - 1]!.to; if (!reading.leftovers.some(([p, q]) => p < b && q > x.i)) out.unknown.push({ quote: quote(from, to), span: { text: n, from, to } }); }
    // The last word wins: a pain told after "it is fine" is back.
    const spoken = ` ${reading.tokens.map((t) => t.w).join(' ')} `, stop = stopOf(spoken), again = !stop && sportAgain(spoken); if (stop) out.stop = stop; else if (again) out.healed = [...new Set([...out.healed, 'sport'])]; if (fine.length) out.healed = [...new Set([...out.healed, 'well'])];
    if (stop || again) items = items.filter((x) => !(x.text === n && x.activity === 'sport' && !x.times.length)); // "I can run again": not a run
    for (const { name } of hurts) out.healed = out.healed.filter((x) => x !== name);
    for (const { name, at } of healed) if (!hurts.some((x) => x.name === name && x.at > at + 3)) { out.healed = [...new Set([...out.healed, name])]; out.pains = out.pains.filter((x) => x !== name); }
    /** "Taught 2h", "one lesson", "messages to parents for lessons": the words around a lesson I sold are understood with it. */
    const ofLesson = (a: number, b: number): boolean => items.some((x) => x.text === n && x.activity === 'business' && x.action === 'delivery' && a < x.group.j && b >= x.group.i - 1 && reading.tokens.slice(a, b).every((t) => AROUND_LESSON.test(t.w)));
    for (const [a, b] of reading.leftovers) { if (ofLesson(a, b) || /^(super|crazy|really|way|so|trop|tres) (late|tard)( like| genre)?$/.test(reading.tokens.slice(a, b).map((t) => t.w).join(' '))) continue; const from = reading.tokens[a]!.from, to = reading.tokens[b - 1]!.to; if (/^(for|on|with|pour|sur|avec|my|the|mon|ma)? ?\S+$/.test(reading.tokens.slice(a, b).map((t) => t.w).join(' ')) && reading.tokens[b - 1]!.w.length >= 4 && context.businesses.some((y) => y.title.toLowerCase().split(/\W+/).includes(reading.tokens[b - 1]!.w))) continue; if (trip && a < trip.to && b > trip.from) continue; if (out.away && leaveOf(` ${reading.tokens.slice(a, b).map((t) => t.w).join(' ')} `)) continue; if (!items.some((x) => x.what && x.text === n && x.group.from <= from && x.group.to >= to) && !goods.some((x) => x.text === n && x.from <= from && x.to >= to)) out.unknown.push({ quote: quote(from, to), span: { text: n, from, to } }); }
  });

  // "No gym today", then "I went to the gym after all".
  out.notDone = out.notDone.filter((x) => !items.some((y) => y.text > 0 && y.activity === x.activity && y.subject === x.subject && y.sport === x.sport && !y.what && (denials.get(x) ?? Infinity) < y.text));
  // "wanted to revise physics but scrolled, so only did 20 min of physics": done after all.
  // "I nearly stayed home instead of training but I went to the gym": training was done.
  out.notDone = out.notDone.filter((x) => !((x.why === 'intended' || x.why === 'almost') && items.some((y) => y.activity === x.activity && !y.what && ((y.subject === x.subject && y.sport === x.sport) || (x.why === 'almost' && x.subject === null && x.sport === null)))));
  // "Maths and physics from 2 to 4": the time is shared. "One hour each": a full hour for everyone.
  items.forEach((x, i) => {
    if (!x.times.length || !PRODUCTIVE.has(x.activity as Activity) || !['and', 'comma', 'none', ...(x.each ? ['then'] : [])].includes(x.group.link)) return;
    const t = x.times.find((y) => y.from && y.to) ?? x.times.find((y) => y.minutes !== undefined);
    if (!t) return;
    const team = [x];
    for (let k = i - 1; k >= 0; k--) {
      const y = items[k]!, next = team[0]!;
      if (y.times.length || y.activity !== x.activity || y.text !== x.text || !(next.group.link === 'and' || (x.each && ['comma', 'none', 'then'].includes(next.group.link)))) break;
      team.unshift(y);
    }
    if (team.length < 2) return;
    const vague = { i: t.i, j: t.j, vague: true };
    if (t.from && t.to) {
      const a = t.from[0]![0], b = t.to[0]![0], share = Math.round((((b - a + 1440) % 720 || 720) / team.length) / 5) * 5;
      team.forEach((y, k) => { y.times = [{ ...vague, minutes: share, ...(k === 0 ? { from: t.from! } : k === team.length - 1 ? { to: t.to! } : {}) }]; });
    } else { const share = x.each ? t.minutes! : Math.round(t.minutes! / team.length / 5) * 5; team.forEach((y) => { y.times = [{ ...vague, minutes: share }]; }); }
  });

  // "Fell asleep on the sofa at eleven": that is my night, not a nap. "I started a new book and read for 45 minutes": one reading.
  for (const x of items) if (x.activity === 'nap' && /^fell asleep/.test(x.group.words.join(' ')) && x.times.length === 1 && !x.times[0]!.to && x.times[0]!.from?.some(([m]) => m >= 1260 && m <= 1560)) x.activity = 'bed';
  items = items.filter((x, i) => { const y = items[i + 1]; return !(x.activity === 'hobby' && x.title === 'reading' && !x.times.length && y && y.text === x.text && y.activity === 'hobby' && y.title === 'reading' && y.times.length > 0 && y.group.link === 'and'); });
  // "Class 8 to 1, then slept until 4": a nap after a morning of work, not the hour I got up.
  items.forEach((x, k) => {
    const b = items[k - 1], up = x.times[0]; if (x.activity !== 'wake' || !/^(slept|dormi)/.test(x.group.words.join(' ')) || !b || b.text !== x.text || !up?.from || !['class', 'business', 'study', 'chores', 'sport', 'exam', 'other'].includes(b.activity)) return;
    const over = b.times.find((t) => t.to)?.to?.map(([m]) => (m > 1440 ? m - 720 : m < 420 ? m + 720 : m)).find((m) => m >= 480 && m <= 1200), until = up.from.map(([m]) => (m < (over! < 660 && m >= 660 ? 660 : 720) ? m + 720 : m)).find((m) => over !== undefined && m > over + 10 && m - over <= 330);
    if (over !== undefined && until !== undefined) { x.activity = 'nap'; x.title = 'nap'; const { from: _from, ...rest } = up; void _from; x.times = [{ ...rest, from: [[over, 0]], to: [[until, 0]] }]; }
  });
  // "2h on insta and tiktok": one time, with two names.
  items = items.filter((x, k) => { const b = items[k - 1]; return !(b && ['scrolling', 'video-games'].includes(x.activity) && x.activity === b.activity && x.text === b.text && /^\s*(and|et|\+|&)\s*$/i.test(texts[x.text]!.text.slice(b.group.to, x.group.from)) && b.times.length > 0 && !x.times.length && x.count <= 1); });
  // "Revised chem 1h30 before the exam": the exam is about what I revised for it.
  for (const [k, x] of items.entries()) { const b = items[k - 1]; if (x.activity === 'exam' && !x.subject && b?.activity === 'study' && b.subject && b.text === x.text && /^[^.;!?]*\b(before|avant|for|pour)\s+(the|my|le|l'|mon|ma|la)?\s*$/i.test(texts[x.text]!.text.slice(b.group.from, x.group.from))) Object.assign(x, { subject: b.subject, title: b.subject }); }
  // One getting up and one going to bed: the last one said is the good one.
  // "Alarm at 6:30, school 8 to 6, fell asleep on my desk. Woke up at 10": that was a nap. I got up at 6:30.
  { const ups = items.filter((x) => x.activity === 'wake' && x.times.some((t) => t.from)), one = ups[0], two = ups.at(-1); if (one && two && one !== two && one.text === two.text && !/\b(actually|en fait|finalement|non|sorry|i mean|enfin)\b/i.test(texts[two.text]!.text.slice(one.group.from, two.group.from)) && items.slice(items.indexOf(one) + 1, items.indexOf(two)).some((x) => x.times.some((t) => t.from) && ['class', 'study', 'sport', 'exam', 'business', 'other'].includes(x.activity))) items = items.filter((x) => x.activity !== 'wake' || x === one); }
  for (const a of ['wake', 'bed'] as const) { const last = items.findLastIndex((x) => x.activity === a); items = items.filter((x, i) => x.activity !== a || i === last); }
  // "I studied on the train, 1h of physics": one study, told twice.
  for (let k = items.length - 1; k >= 0; k--) { const x = items[k]!; if (x.activity === 'study' && !x.subject && !x.times.length && /^(studied|revised|etudie|revise)$/.test(x.group.words.join(' ')) && items.some((y) => y !== x && y.text === x.text && y.activity === 'study')) items.splice(k, 1); }
  // "Worked on my store 9 to 11 (product photos)": what is between brackets is that work, not photography.
  items = items.filter((x, k) => { const b = items[k - 1]; return !(b?.activity === 'business' && b.times.length && x.activity === 'hobby' && x.text === b.text && !x.times.length && /\((\w+ ){0,2}$/.test(texts[x.text]!.text.slice(b.group.from, x.group.from))); });
  // "Spent the evening with my girlfriend 7 to 11, restaurant then a series": that is what we did in these hours.
  for (let k = 0; k < items.length; k++) {
    const x = items[k]!; if (!['social', 'family'].includes(x.activity) || !x.times.some((t) => t.from && t.to)) continue;
    while (items[k + 1]) { const y = items[k + 1]!, said = texts[x.text]!.text.slice(Math.max(0, x.group.from - 40), y.group.from).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), own = said.split(/[.!?;\n]\s/); if (y.text !== x.text || y.times.length || !(['social', 'meal'].includes(y.activity) || y.title === 'watching') || !/\b(evening|soiree|afternoon|aprem|apres-midi|night|day|journee)\b[^.;!?]*\b(with|avec)\b/.test(own.at(-1)!) || y.group.i - x.group.j > 16) break; items.splice(k + 1, 1); }
  }
  // "At the library from 2 to 6: 2h maths, 1h chem, 1h break": the parts follow each other inside these hours.
  for (let k = 0; k < items.length; k++) {
    const x = items[k]!, range = x.times.length === 2 ? x.times.find((t) => t.from && t.to) : undefined, own = x.times.find((t) => t.minutes !== undefined && !t.from && !t.to); if (x.activity !== 'study' || !x.subject || !range || !own) continue;
    const parts: Item[] = [x]; for (const y of items.slice(k + 1)) { if (y.text !== x.text || y.activity !== 'study' || !y.subject || y.times.length !== 1 || y.times[0]!.minutes === undefined || y.times[0]!.from || y.times[0]!.to) break; parts.push(y); }
    const long = [own.minutes!, ...parts.slice(1).map((y) => y.times[0]!.minutes!)], sum = long.reduce((s, m) => s + m, 0), first = range.from!.find(([a]) => range.to!.some(([b]) => b > a && b - a <= 600 && sum <= b - a + 15 && sum * 2 >= b - a)); if (!first || parts.length < 2) continue;
    let at = first[0]; parts.forEach((y, i) => { y.times = [{ ...(i ? y.times[0]! : own), from: [[at, first[1]]], minutes: long[i]! }]; at += long[i]!; });
  }
  // "I worked from 14h to 17h: 1h maths, 1h chemistry, 1h CS": the first line is the sum of the others, not three hours more.
  for (let k = 0; k < items.length; k++) {
    const all = items[k]!, t0 = all.times.find((x) => x.from && x.to); if (all.activity !== 'study' || all.subject || all.times.length !== 1) continue;
    // "Work: 4h (2h maths, 2h physics)": the same with lengths only.
    const whole = all.times[0]!; if (!t0 && whole.minutes !== undefined && !whole.from && !whole.to) { const parts = items.slice(k + 1).filter((x) => x.text === all.text), end = parts.findIndex((x) => x.activity !== 'study' || (!x.subject && /^(study|studied|)$/.test(x.title)) || x.times.length !== 1 || x.times[0]!.minutes === undefined || x.times[0]!.from), mine = end < 0 ? parts : parts.slice(0, end), apart = /^(then|and)$/.test(mine[0]?.group.link ?? ''); if (mine.length > 1 && !apart && Math.abs(mine.reduce((s, x) => s + x.times[0]!.minutes!, 0) - whole.minutes) <= 5) items.splice(k, 1); continue; }
    if (!t0) continue;
    const parts: Item[] = []; for (const x of items.slice(k + 1)) { if (x.text !== all.text || x.activity !== 'study' || !x.subject || x.times.length !== 1 || x.times[0]!.minutes === undefined || x.times[0]!.from) break; parts.push(x); }
    // "Library 14h-17h: 1h30 of maths, 1h of physics, the rest on insta": what follows the two points is inside, even when it does not fill it.
    const colon = !!parts[0] && /:\s/.test(texts[all.text]!.text.slice(all.group.from, parts[0].group.from)), sum = parts.reduce((s, x) => s + x.times[0]!.minutes!, 0); if (parts.length < (colon ? 1 : 2)) continue;
    const start0 = t0.from!.find(([a]) => t0.to!.some(([b]) => Math.abs(b - a - sum) <= 15 || (colon && b > a && b - a <= 600 && sum <= b - a + 15 && sum * 2 >= b - a))); if (!start0) continue;
    let at = start0[0]; for (const x of parts) { const m = x.times[0]!.minutes!; x.times = [{ ...x.times[0]!, from: [[at, start0[1]]] }]; at += m; } items.splice(k, 1);
  }
  // "Worked all afternoon, mostly maths, 2 to 6": these hours are the afternoon, not something on top of it.
  for (let k = 0; k + 1 < items.length; k++) { const x = items[k]!, y = items[k + 1]!; if (x.activity === 'study' && !x.subject && x.times.length === 1 && x.times[0]!.part && x.times[0]!.full && x.times[0]!.minutes === undefined && y.activity === 'study' && y.subject && y.text === x.text && y.times.some((t) => t.from?.some(([m]) => ({ morning: m >= 360 && m < 780, afternoon: m >= 720 && m < 1140, evening: m >= 1020, day: true })[x.times[0]!.part!]) && t.to) && !/[.!?;\n]\s|\b(then|puis|ensuite|also|aussi)\b/i.test(texts[x.text]!.text.slice(x.group.to, y.group.from))) items.splice(k, 1); }
  // "Studied at the library until 6, mostly chemistry": one line, of chemistry.
  for (let k = 0; k + 1 < items.length; k++) { const x = items[k]!, y = items[k + 1]!; if (x.activity === 'study' && !x.subject && x.times.length && y.activity === 'study' && y.subject && !y.times.length && y.text === x.text && /^[^.!?;\n]*\b(mostly|mainly|surtout|principalement)\b[^.!?;\n]*$/i.test(texts[x.text]!.text.slice(x.group.to, y.group.from)) && !(/* "mostly maths, a bit of physics": both are in it */ items[k + 2]?.activity === 'study' && items[k + 2]!.text === x.text && !items[k + 2]!.times.length && /\b(bit of|little|un peu de)\b/i.test(texts[x.text]!.text.slice(y.group.to, items[k + 2]!.group.from)))) { y.times = x.times; items.splice(k, 1); } }
  // "Worked 9 to 12, maths and physics", "bossé de 14h à 19h, maths puis chimie": the subjects share these hours, none of them comes on top.
  const shares = new Map<Item, Item[]>();
  for (let k = 0; k < items.length; k++) {
    const x = items[k]!; if (x.activity !== 'study' || !x.times.length || x.group.senses.length || x.group.tags.size !== 1 || !x.group.tags.has('work') || /library|biblio|(^| )bu( |$)/.test(x.group.words.join(' '))) continue;
    let from = k; while (items[from + 1]?.group.i === x.group.i && items[from + 1]!.text === x.text && items[from + 1]!.activity === 'study') from++;
    const mine = items.slice(k, from + 1), more: Item[] = []; let at = items[from]!.group;
    for (const y of items.slice(from + 1)) { const between = texts[x.text]!.text.slice(at.to, y.group.from).toLowerCase(); if (y.text !== x.text || y.activity !== 'study' || !y.subject || y.times.length || y.group.tags.size || !/^[\s,;:+&/()\d.h-]*(?:(?:a bit of|bit of|a little|little|un peu de|un peu d'|and|et|then|puis|plus|also|aussi|mostly|mainly|surtout|principalement|surtout de|on|of|in|en|de|du|la|le|les|des|l'|d'|the|some|my|mes|from|to|until|till|à|a|jusqu'à|min|mins|minutes|hours?|heures?|am|pm)[\s,;:+&/()\d.h-]*)*$/.test(between)) break; more.push(y); at = y.group; }
    const last = items[from]!, all = [...(last.subject ? [{ ...last }] : []), ...more]; if (all.length < 2 && (mine.length < 2 || !all.length || x.subject)) { k = from; continue; }
    const take = (m: Item, y: Item) => Object.assign(m, { subject: y.subject, title: y.title, concepts: y.concepts, sure: y.sure, vagueSubject: false });
    if (mine.length === 1) { take(x, all[0]!); shares.set(x, all.slice(1)); }
    else if (all.length === 1 || all.length === mine.length) mine.forEach((m, i) => take(m, all[all.length === 1 ? 0 : i]!));
    else { k = from; continue; }
    items.splice(from + 1, more.length); k = from;
  }
  // "Orthodontist", and my week says 16:00: its hour is known. "Maths this morning", and that is my class: I was in class.
  // "Vaped twice": it counts, but nobody draws three quarters of an hour for it. With a length ("poker 2h") it has its place.
  for (let i = items.length - 1; i >= 0; i--) { const x = items[i]!; if (x.activity !== 'other' || !x.slip) continue; if (!x.times.length) { out.slips[x.slip] = (out.slips[x.slip] ?? 0) + x.count; items.splice(i, 1); } else x.title = context.habits.find((h) => h.key === x.slip)?.words[0] ?? x.title; }
  // "Physics, maths, then cards 30 min", on a day with these classes: I was in class. Later in my story, a subject alone is my own work.
  const school = !items.some((x) => x.activity === 'class' && x.title === 'class');
  for (const [i, x] of items.entries()) {
    if (x.activity !== 'study' || x.times.some((t) => t.minutes !== undefined || t.from || t.to || t.until || t.before || t.after) || x.group.tags.size || x.concepts.length || x.action || /* "did some maths": my own work */ /(^|[^a-zà-ÿ])(did|do|done|some|bit|fait|faire|peu|worked|grind|grinded|reviewed|studied|revised|révisé|bossé|travaillé)([^a-zà-ÿ][^,.;!?\n]*)?$/i.test(texts[x.text]!.text.slice(Math.max(0, x.group.from - 24), x.group.from))) { if (x.activity === 'wake' || x.activity === 'class') continue; break; }
    const part = x.times.find((t) => t.part)?.part, k = school ? context.classes.find((k) => (x.subject ? k.subject === x.subject : k.title && oneClass(k.title, x.title)) && (part !== 'morning' || k.start < 720) && (part !== 'afternoon' || k.start >= 720)) : undefined; if (!k || items.slice(0, i).some((y) => y.known?.start === k.start)) break;
    x.activity = 'class'; x.vagueSubject = false; x.known = { start: k.start, end: k.end }; x.times = []; if (!k.subject && k.title) x.title = k.title;
  }
  // "Slides for the pitch night 2h": getting ready for it. The night itself is another line.
  for (let i = items.length - 1; i >= 0; i--) { const x = items[i]!; if (!/^(for|pour)$/.test(x.group.prep) || !x.group.senses.some((s) => s.k === 'act' && s.learned) || !context.events?.some((v) => sameThing(v.title, x.title, simple(x.group.key)))) continue; const b = items[i - 1]; if (b?.text === x.text) { if (!b.times.length) b.times = x.times; items.splice(i, 1); } }
  const met = new Set<unknown>();
  for (const x of items) {
    if (x.activity === 'study' && (!x.subject || !x.group.senses.some((s) => s.k === 'subject' || s.k === 'concept' || (s.k === 'act' && s.learned)))) { const c = clause(texts[x.text]!.text, x.group), mine = context.homework?.filter((h) => { const n = simple(h.title); return n.length > 0 && n.some((w) => w.length > 1) && n.every((w) => c.includes(w)); }) ?? []; if (!mine.length) mine.push(...(context.homework?.filter((h) => simple(h.title).some((w) => c.includes(w) && /^(expose|presentation|essay|dissertation|report|rapport|project|projet|worksheet|poster|dm)$/.test(w))) ?? [])); if (mine.length === 1) { if (x.title === 'study' || x.title === x.subject) x.title = mine[0]!.subject; x.subject = mine[0]!.subject; x.vagueSubject = false; } }
    // "Practice 1h30", and I play basketball: that is my practice.
    const only = context.sports?.filter((s) => !/^(gym|running|calisthenics|walking|yoga|stretching|cycling|hiking)$/.test(s)) ?? []; if (((x.activity === 'study' && !x.subject && /^(practice|a practice|team practice)$/.test(x.group.words.join(' '))) || (/* "13/20 maths test, practice 40 min" */ x.activity === 'study' && x.group.words.join(' ') === 'practice' && !x.group.senses.some((s) => s.k === 'subject')) || (x.activity === 'sport' && x.title === 'sport' && x.group.words.some((s) => /^(practice|training|match|tournament|entrainement|tournoi)$/.test(s)))) && only.length) { x.activity = 'sport'; x.subject = null; x.vagueSubject = false; x.title = x.sport = only.length === 1 ? only[0]! : 'sport'; }
    if (x.times.some((t) => t.from || t.to || t.until || t.before || t.after)) continue;
    const e = context.events?.find((v) => sameThing(v.title, x.title, /* slides "for the pitch night" are not the pitch night */ beforeFor(clause(texts[x.text]!.text, x.group)))); if (e && !met.has(e) && !x.times.some((t) => t.part) && !(minutes_(x) !== undefined && Math.abs(minutes_(x)! - (e.end - e.start)) > 45)) { met.add(e); x.known = { start: e.start, end: e.end }; if (x.activity === 'other' || (x.activity === 'business' && !x.business)) x.title = e.title; continue; }
    const minutes = x.times.find((t) => t.minutes !== undefined)?.minutes, fits = (k: { start: number; end: number }) => minutes === undefined || Math.abs(minutes - (k.end - k.start)) <= 30;
    if (x.activity === 'class' && !x.subject && !x.known) { const k = context.classes.find((k) => k.title && (sameThing(k.title, x.title, clause(texts[x.text]!.text, x.group)) || oneClass(k.title, x.title))); if (k && fits(k)) { x.known = { start: k.start, end: k.end }; x.title = k.title!; } /* "English 1h", in the evening: at my desk */ else if (k) x.activity = 'study'; if (k) continue; }
    const part = x.times.find((t) => t.part)?.part, c = x.activity === 'study' && x.subject && !x.group.tags.size && (part === 'morning' || part === 'afternoon') ? context.classes.find((k) => k.subject === x.subject && (part === 'morning' ? k.start < 720 : k.start >= 720) && fits(k)) : undefined;
    if (c) { x.activity = 'class'; x.known = { start: c.start, end: c.end }; }
  }
  // "Cours, anglais": the English class is inside the day of school I just told.
  if (items.some((x) => x.activity === 'class' && !x.subject && !x.known && x.title === 'class')) for (let i = items.length - 1; i >= 0; i--) if (items[i]!.activity === 'class' && !items[i]!.subject && items[i]!.known && items[i]!.title !== 'class') items.splice(i, 1);
  const { placed, wake, bed } = place(items.map((x) => (['social', 'family'].includes(x.activity) && !x.times.some((t) => t.from || t.to || t.part) ? { ...x, title: mealIn(texts[x.text]!.text, x.group) ?? x.title } : x.title === 'watching' ? { ...x, usual: x.usual ?? screenTime(texts[x.text]!.text.slice(x.group.from, x.group.to).toLowerCase()) } : x)), context);
  out.wake = wake; out.bed = bed ?? tonight; out.drinks = drinks || null;
  for (let i = items.length - 1; i >= 0; i--) {
    const x = items[i]!, rest = shares.get(x), p = placed[i]!; if (!rest) continue;
    const all = [x, ...rest], cut = (k: number) => (k === all.length ? p.end : p.start + Math.round(((p.end - p.start) * k) / all.length / 5) * 5), parts = all.map((_, k) => ({ ...p, start: cut(k), end: cut(k + 1), sure: p.sure * 0.8, said: { start: k === 0 ? p.said.start : null, end: k === all.length - 1 ? p.said.end : null, minutes: p.said.minutes === null ? null : cut(k + 1) - cut(k), vague: true } }));
    items.splice(i, 1, ...all); placed.splice(i, 1, ...parts);
  }
  const asks: { weight: number; q: Question }[] = doubts.map((d) => ({ weight: 100, q: { ask: 'slip', habit: d.habit, quote: d.quote, block: null } }));
  items.forEach((x, i) => {
    if (x.activity === 'wake' || x.activity === 'bed') return;
    const p = placed[i]!, n = out.blocks.length;
    const words = texts[x.text]!.text.slice(x.group.from, x.group.to);
    const block: ReadBlock = {
      activity: x.activity, title: x.what && !x.title ? words : x.title, subject: x.subject, concepts: x.concepts, sport: x.sport, business: x.business, part: x.part, action: x.action, details: { ...x.details, ...cards(x.group) },
      ...((x.known && !['class', 'exam'].includes(x.activity) && p.start === x.known.start && p.end === x.known.end) || /* "all afternoon" */ (x.activity === 'study' && x.times.some((t) => t.full && t.part && t.minutes === undefined)) ? { booked: true as const } : {}), start: p.start, end: p.end, said: p.said, confidence: Math.round(x.sure * p.sure * 100) / 100, spans: [{ text: x.text, from: x.group.from, to: x.group.to }], words: x.group.key,
    };
    out.blocks.push(block);
    if (x.slip) out.slips[x.slip] = (out.slips[x.slip] ?? 0) + x.count;
    if (x.asks) asks.push({ weight: 100, q: { ask: 'slip', habit: x.asks, quote: context_(texts[x.text]!.text, x.group), block: n } });
    else if (x.what) asks.push({ weight: 80, q: { ask: 'activity', block: n, options: guesses(block) } });
    else if (x.vagueSubject) asks.push({ weight: 50, q: { ask: 'subject', block: n } });
    else if (p.said.minutes === null && PRODUCTIVE.has(x.activity) && !(x.activity === 'anki')) asks.push({ weight: 60, q: { ask: 'minutes', block: n, options: [...new Set([p.end - p.start, 30, 60, 90, 120])].sort((a, b) => a - b).slice(0, 5) } });
  });
  if (alcohol) out.slips.alcohol = 1;
  const never = [...clean].filter((h) => !out.slips[h] && !out.blocks.some((b) => b.activity === h)).sort(); if (never.length) out.clean = never;
  if (wake !== null && wake > context.wakeTarget + 30) out.slips['late-wake'] = 1;
  if (bed !== null && bed > context.bedTarget + 30) out.slips['late-bed'] = 1;
  if (wake === null && texts.length) asks.push({ weight: 20, q: { ask: 'wake', options: [-30, 0, 30, 60, 120].map((d) => context.wakeTarget + d) } });
  if (bed === null && texts.some((t) => t.writtenAt >= 1680)) asks.push({ weight: 30, q: { ask: 'bed', options: [-30, 0, 30, 60, 120].map((d) => context.bedTarget + d) } });
  // Somebody who is not well is not asked about their bedtime.
  // "Rien foutu de la journée": I said it, so nobody asks whether the chemistry was done.
  if (!out.blocks.some((b) => PRODUCTIVE.has(b.activity)) && texts.some((x) => /(^| )(did (absolutely |literally |basically )?nothing|rien (fait|foutu|branle|glande)|nothing done|zero productivity) ((du tout|at all|productive) )?(all day|today|the whole day|de la journee|de toute la journee|du jour|aujourd hui|auj)( |$)/.test(tokenize(x.text).filter((t) => t.kind !== 'sign').map((t) => t.w).join(' ')) || /(^|[.;,!?] ?)(nothing|rien)( at all| du tout)? (today|aujourd hui|auj)( ?[.;,!?]|$)/.test(tokenize(x.text).map((t) => t.w).join(' ')))) out.idle = true;
  // No single word says it, but together they do: a terrible day, nothing else to tell, or a second sign.
  if (heavy && heavy + (out.mood === 1 || context.awful ? 1 : 0) + (out.blocks.length || /* a sore leg has to stop, not a life */ out.pains.length ? 0 : 1) >= 3) out.distress = true;
  out.questions = out.distress ? [] : asks.sort((a, b) => b.weight - a.weight).slice(0, 3).map((a) => a.q);
  return out;
}

/** "Like I said, maths from 10 to 11": the same start and the same end. */
function sameHours(a: Item['times'], b: Item['times']): boolean {
  const hours = (l: Item['times']) => { const t = l.find((x) => x.from && x.to); return t ? `${t.from![0]![0] % 720}-${t.to![0]![0] % 720}` : null; };
  return hours(a) !== null && hours(a) === hours(b);
}
/** The words around, cut at whole words: what I see in the question. */
/** The meal named in "dinner with my mother", "déjeuner chez mamie". */
function mealIn(text: string, g: Group): 'dinner' | 'lunch' | 'breakfast' | null {
  const said = text.slice(g.from, g.to).toLowerCase();
  return /\b(dinner|supper|souper)\b|d[iî]ner/.test(said) && !/d[eé]jeuner/.test(said) ? 'dinner' : /\b(lunch|brunch|cantine|canteen|cafeteria)\b|d[eé]jeuner/.test(said) && !/petit/.test(said) ? 'lunch' : /breakfast|petit d[eé]j/.test(said) ? 'breakfast' : null;
}
function context_(text: string, g: Group): string {
  const a = Math.max(0, g.from - 25), b = Math.min(text.length, g.to + 15);
  const left = text.slice(a === 0 ? 0 : text.indexOf(' ', a) + 1, g.from), right = text.slice(g.to, b === text.length ? b : Math.max(g.to, text.lastIndexOf(' ', b)));
  // Never across the end of a sentence: "lessons a week. puis mon tel" is two things.
  return `${left.slice(Math.max(...[...left.matchAll(/[.!?;]\s|\n/g)].map((m) => m.index + 1), 0))}${text.slice(g.from, g.to)}${right.split(/[.!?;](\s|$)|\n/)[0]}`.replace(/[\s,;:]+$/, '').trim();
}
/** The words around a group, up to a point or a comma: a dictated message has none, so never far. */
function clauseOf(reading: Reading, g: Group): string {
  const stop = (k: number) => /^[.;!?,]$/.test(reading.tokens[k]!.w); let a = g.i, b = g.j; while (a > g.i - 7 && a > 0 && !stop(a - 1)) a--; while (b < g.j + 3 && b < reading.tokens.length && !stop(b)) b++;
  return reading.tokens.slice(a, b).map((t) => t.w).join(' ');
}
/** "Salary came in 450€", "facebook ads 10€", "35€ and 12€": what the words around say when no verb does. */
function moneyWords(reading: Reading, g: Group, before: 'revenue' | 'cost' | 'investment' | null): 'revenue' | 'cost' | 'investment' | null {
  const w = reading.tokens.map((t) => t.w); let s = Math.max(0, g.i - 5); for (let k = g.i - 1; k >= s; k--) if (/^[.;!?,]$/.test(w[k]!)) s = k + 1;
  const mine = w.slice(s, g.j);
  if (mine.some((x) => /^(salary|wages?|paycheck|payslip|salaire|paie|bourse|scholarship|allowance|tips?|pourboires?)$/.test(x))) return 'revenue';
  if (mine.some((x) => /^(ads?|pub|pubs|shipping|postage|fees?|frais|subscription|abonnement|rent|loyer|groceries|courses|uber|taxi|ticket|resto|restaurant)$/.test(x))) return 'cost';
  return before && /^(and|et|,|plus|&)$/.test(w[g.i - 1] ?? '') && (w[g.j] === undefined || /^([.,;!?]|and|et)$/.test(w[g.j]!)) ? before : null;
}
/** Something of today that I only announce. */
function ahead(reading: Reading, g: Group, item: { activity: string; times: Item['times'] }, writtenAt: number): boolean {
  const w = reading.tokens.map((t) => t.w); if (g.neg || g.intent || g.skip || g.almost || g.day !== 'today') return false;
  let a = g.i, b = Math.max(g.j, ...item.times.map((x) => x.j)); while (a > 0 && !/^[.;!?]$/.test(w[a - 1]!)) a--; while (b < w.length && !/^[.;!?,]$/.test(w[b]!)) b++;
  const all = w.slice(a, b).join(' '), here = w.slice(Math.max(a, g.i - 3), b).join(' ');
  // "Going to the gym now, back at 7", "about to start 2h of maths", "je pars en cours": it begins, it is not done.
  const start = w.slice(a, g.i + 1).join(' ');
  if (!/(^| )(was|were|etais|etait|went|just)( |$)/.test(start) && (/(^| )(about to|(am|m) starting|sur le point de)( |$)/.test(start) || /^(ok |so |hey |bon |allez |alright )?(i |i m |i am |am )?(off to|heading (to|out|off)|on my way to|leaving for|je pars|je file|j y vais|je commence|je m y mets)( |$)/.test(start) || (/(^| )(going|vais)( |$)/.test(start) && /(^| )(now|maintenant|la|right away|tout de suite)$/.test(here.replace(/ (for|pour) .*$/, ''))))) return !/(^| )(then|puis|et|and) /.test(start);
  if (/(^| )(went|had|did|was|were|saw|played|watched|studied|worked|ate|ran|came|got|ended|ai|suis|etait|avons|sommes|a|alle|allee|fait|just|already|deja)( |$)/.test(all.replace(/\b(have|got|had) (a|an|to)\b/g, '')) || g.words.some((x) => /[a-z]{2}ed$/.test(x))) return false;
  const long = { social: 110, family: 110, hobby: 100, exam: 120 }[item.activity] ?? 60, until = item.times.find((x) => x.to)?.to?.map(([m]) => m) ?? [];
  if (/(^| )(later|plus tard|tout a l heure)$/.test(here)) return !/(^| )(then|puis) /.test(all) && (until.length ? Math.max(...until) > writtenAt : writtenAt < 1080 && !/\d ?(h|min|hours?|minutes?|heures?)? (later|plus tard)$/.test(here));
  // "Gym at 6 tonight", said at one o'clock.
  const hour = item.times.find((x) => x.from)?.from?.[0]?.[0]; if (hour !== undefined && writtenAt < 1080 && /(^| )(tonight|ce soir)( |$)/.test(here)) return (hour < 720 ? hour + 720 : hour) > writtenAt + 15;
  return /(^| )(tonight|ce soir)( |$)/.test(here) && !item.times.some((x) => x.from || x.to || x.minutes !== undefined) && writtenAt < 1440 && 1080 + long > writtenAt + 15;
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

/** "Did my anki", then "it was chemistry": which subject it was today. The word itself means every subject. */
function onlyToday(word: string, activity: string): boolean {
  const w = word.split(' '), known = match(DICTIONARY, w, 0); if (known?.words.length !== w.length || known.sense.k !== 'tag') return false;
  return ({ work: 'study', homework: 'study', cards: 'anki', exam: 'exam', class: 'class' } as Record<string, string>)[known.sense.t] === activity;
}
/** What Zeus learns when I correct a block. `past` = how many times I already made this correction. */
export function lessonFrom(block: ReadBlock, right: { activity: Activity; subject: Subject | null; sport: string | null }, past = 0): FieldsOf<'learnedWord'> | null {
  if (!block.words || (block.activity === right.activity && block.subject === right.subject && block.sport === right.sport)) return null;
  // "Studied", then "which subject?", then "maths": an answer about today, not the meaning of the word for ever.
  if (block.activity === right.activity && onlyToday(block.words, right.activity)) return null;
  return { word: block.words, ...right, times: past + 1 };
}
/** "Math tutoring" is my project "Maths tutoring". */
const alike = (a: string, b: string): boolean => a === b || (Math.min(a.length, b.length) >= 4 && typos(a, b, 1) <= 1);
/** "Orthodontiste" and the appointment "Orthodontist", "dentist" and "Dentiste": the same thing. */
function sameThing(event: string, title: string, said: readonly string[]): boolean {
  const mine = simple(event).filter((w) => w.length > 2 && !/^(the|and|avec|with|chez|les|des|une|for|pour)$/.test(w)), own = mine.filter((w) => w.length > 3 && !COMMON.test(w)), is = (w: string) => said.some((x) => x === w || (w.length > 5 && x.slice(0, 6) === w.slice(0, 6)));
  return own.some(is) || (mine.length > 0 && mine.every(is)) || own.some((w) => { const m = match(DICTIONARY, [w], 0); return m?.sense.k === 'act' && m.sense.title === title && title === 'doctor'; });
}
const beforeFor = (l: string[]): string[] => { const k = l.findIndex((w) => /^(for|pour)$/.test(w)); return k > 0 ? l.slice(0, k) : l; };
const minutes_ = (x: { times: Time[] }): number | undefined => x.times.find((t) => t.minutes !== undefined)?.minutes;
const simple = (text: string): string[] => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/** Words that many appointments share: alone, they name none of them. */
const COMMON = /^(call|appel|meeting|reunion|rendez|vous|appointment|match|game|night|soiree|lesson|lecon|cours|class|session|dinner|lunch|diner|dejeuner|repas|visit|visite|test|birthday|anniversaire|practice|training|entrainement|party|with)$/;
/** The words around a thing I told, between two commas. */
const clause = (text: string, g: { from: number; to: number }): string[] => { const a = Math.max(...[',', '.', ';', '\n', '!'].map((c) => text.lastIndexOf(c, Math.max(0, g.from - 1)))) + 1, ends = [',', '.', ';', '\n', '!'].map((c) => text.indexOf(c, g.to)).filter((x) => x >= 0); return simple(text.slice(g.from === 0 ? 0 : a, ends.length ? Math.min(...ends) : text.length)); };
/** Does Zeus believe this lesson? A new word: at once. A well-known word ("maths", "guitar"): only after the same correction twice, because
 * the mistake may be mine. And a well-known harmless word, or the name of one of my projects or concepts, never becomes a bad habit. */
export function lessonCounts({ word, activity, times }: { word: string; activity: string; times: number }, names: readonly string[] = []): boolean {
  const w = word.split(' '), known = match(DICTIONARY, w, 0);
  const clear = known !== null && known.words.length === w.length && (known.sense.k === 'subject' || known.sense.k === 'concept' || (known.sense.k === 'act' && !known.sense.doubt) || (known.sense.k === 'tag' && known.sense.t !== 'neutral'));
  const whole = known !== null && known.words.length === w.length;
  const mine = names.some((name) => { const n = tokenize(name).map((x) => x.w); return n.length > 0 && (n.every((x) => w.some((y) => alike(x, y))) || w.every((x) => n.some((y) => alike(x, y)))); });
  const harmless = mine || (whole && !(known.sense.k === 'act' && SLIP_ACTS.has(known.sense.a)));
  return onlyToday(word, activity) || (harmless && SLIP_ACTS.has(activity as Activity)) ? false : times >= (clear || mine ? 2 : 1);
}
