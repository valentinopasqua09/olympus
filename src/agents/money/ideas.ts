// An offline bank of small legal business ideas for a student. General patterns, scored on my criteria and on what worked for me before.
import type { World } from '../world.ts';
import { row } from '../../core/model/read.ts';
import { clamp } from '../stats.ts';
import { Luck } from '../../core/luck.ts';

export const SKILLS = { t: 'teaching', c: 'coding', d: 'design', m: 'handwork', w: 'writing', l: 'languages', v: 'photo and video', p: 'physical work', o: 'organising', a: 'animals', u: 'music', s: 'selling' } as const;
export type Skill = keyof typeof SKILLS;
export const CUSTOMERS = { S: 'students', P: 'families', E: 'older people', N: 'neighbours', B: 'small shops', R: 'restaurants', A: 'associations', C: 'sports clubs', D: 'pet owners', T: 'tourists', K: 'content creators', W: 'tradespeople' } as const;
export type Customer = keyof typeof CUSTOMERS;
/** How to find clients. The first word is what the timetable stores. */
export const CHANNELS = ['asking friends', 'cold messages', 'marketplace ad', 'social post', 'flyers', 'visiting shops'] as const;
/** "Simple website for a shop" already says for whom, and lessons are for the child even when the parents pay. */
const called = (p: Pattern, customer: Customer): string => (/ (for|with|of|to) /.test(p.title) || (customer === 'P' && p.skills.includes('t')) ? p.title : `${p.title} for ${CUSTOMERS[customer]}`);
export interface Pattern { id: string; title: string; type: 'service' | 'product'; /** Euros to start. */ start: number; /** Days before the first money. */ wait: number; /** Euros per hour once it runs. */ rate: number; skills: Skill[]; customers: Customer[] }

// title | s(ervice) or p(roduct) | euros to start | days before the first money | euros per hour | skills | customers. All numbers are rough first guesses.
const TABLE = `Maths tutoring|s|0|7|18|t|PS
Physics and chemistry tutoring|s|0|7|18|t|PS
Homework help after school|s|0|7|14|t|P
Exam bootcamp in small groups|s|10|14|30|to|PS
French lessons for foreigners|s|0|10|17|tl|ST
English conversation lessons|s|0|10|16|tl|PS
Teach older people to use a phone|s|0|10|16|t|E
Teach coding to children|s|0|14|20|tc|P
Chess lessons|s|10|14|15|t|P
Guitar or piano lessons for beginners|s|0|10|18|tu|PS
Swimming help for children|s|0|14|15|tp|P
Running coach for beginners|s|0|14|14|tp|S
Study method coaching|s|0|14|16|to|SP
Oral exam practice|s|0|10|17|t|SP
Reading help for children|s|0|10|14|t|P
Drawing lessons|s|15|14|15|td|P
Simple website for a shop|s|15|21|28|cd|BR
Website for an association|s|15|21|22|cd|A
Online menu with a QR code|s|10|14|25|cd|R
Fix slow or broken websites|s|0|21|25|c|B
Booking page for a hairdresser|s|10|21|25|c|B
Spreadsheet that saves time for a shop|s|0|14|22|co|BW
Small automation of boring tasks|s|0|21|26|c|BK
Discord server setup|s|0|10|14|co|K
Phone app prototype|s|0|30|24|cd|BA
Data entry and cleaning|s|0|10|13|o|BA
Computer clean-up and backup|s|0|7|18|cm|EN
Wi-fi and printer setup at home|s|0|7|18|cm|EN
Phone screen repair|s|60|14|20|m|SN
Game console cleaning and repair|s|40|14|18|m|S
Bike repair|s|50|10|17|m|SN
Bike cleaning|s|15|7|14|mp|SN
Scooter maintenance|s|40|14|17|m|S
Car interior cleaning|s|40|7|18|p|NP
Garden help|s|0|7|15|p|EN
Leaf and snow removal|s|10|7|15|p|EN
Balcony plants care|s|10|10|13|mp|NE
Window cleaning for shops|s|25|10|17|p|B
Moving help|s|0|7|16|p|SN
Furniture assembly|s|15|7|18|m|NS
Small repairs at home|s|40|10|18|m|EN
Bins and post while you travel|s|0|7|12|o|N
Shopping for older people|s|0|7|13|po|E
Home sorting and tidying|s|0|10|15|o|NP
Dog walking|s|5|7|12|ap|D
Cat visits during holidays|s|0|10|13|a|D
Aquarium care|s|10|14|15|a|D
Pet photos|s|0|14|17|va|D
Babysitting|s|0|7|12|t|P
School run with children|s|0|10|12|o|P
Birthday party animation|s|30|14|22|tu|P
Holiday workshops for children|s|30|21|20|to|P
Logo design|s|0|14|20|d|BA
Social media pictures for a shop|s|0|14|18|dv|BR
Posters and flyers design|s|0|10|17|d|ABC
Presentation design|s|0|10|18|d|SB
CV design|s|0|7|17|dw|S
Restaurant menu design|s|0|14|19|d|R
Team shirt design|s|0|14|17|d|C
Game channel banners and overlays|s|0|10|15|d|K
Interior mood boards|s|0|21|16|d|N
Icons and stickers for apps|s|0|21|17|d|K
Photos of dishes|s|0|14|20|v|R
Product photos for small sellers|s|20|14|19|v|BK
Portrait photos outdoors|s|0|14|20|v|SP
Sports match photos|s|0|10|17|v|C
Short video editing|s|0|10|18|v|KB
Subtitles for videos|s|0|10|14|vw|K
Event video|s|0|21|22|v|AC
Photos of flats for rent|s|0|21|20|v|B
Podcast editing|s|0|14|17|u|K
Old photos and tapes to digital|s|40|14|16|vm|E
Family video montage|s|0|14|17|v|PE
Proofreading|s|0|10|15|w|S
Translation of simple texts|s|0|10|17|lw|BT
Product descriptions for online shops|s|0|14|17|w|B
Blog articles for local shops|s|0|21|16|w|B
Cover letter coaching|s|0|7|15|w|S
Newsletter for an association|s|0|14|14|w|A
Speech writing for weddings|s|0|21|18|w|N
Lecture notes made clean|s|0|7|13|w|S
Subtitles translation|s|0|14|15|lv|K
Local guide for tourists|s|0|14|18|lo|T
Letters and forms help|s|0|10|14|w|E
Menu translation|s|0|14|18|l|R
Music for a small event|s|0|21|22|u|AR
Beats and jingles|s|0|30|15|u|K
Sound setup for small parties|s|60|21|20|um|AS
Tournament organisation|s|20|21|17|o|SC
School event organisation|s|20|21|16|o|A
Stand at a local market for others|s|0|14|13|so|B
Selling objects online for others|s|0|10|16|s|EN
Clearing a cellar and selling the rest|s|0|14|17|ps|EN
Customer survey for a shop|s|0|14|14|os|B
Mystery visit report|s|0|21|13|w|BR
Shop window decoration|s|20|21|18|dm|B
Gift wrapping before holidays|s|20|14|13|m|BN
Queue-free deliveries by bike|s|0|10|13|p|BR
Leaflet distribution|s|0|7|11|p|BR
Referee or timekeeper|s|0|14|12|p|C
Ball hitting partner|s|0|10|13|p|C
Home workout planning for beginners|s|0|14|14|tp|S
Language exchange evenings|s|10|21|14|lo|ST
Plant watering in summer|s|0|10|12|o|N
Costume and stage help|s|10|21|13|mo|A
Tech help desk for a club|s|0|14|15|c|AC
Online shop setup|s|20|21|25|cs|B
Search visibility for a local shop|s|0|21|23|cw|BR
Reply to online reviews for a shop|s|0|14|15|w|BR
Virtual tour of a place|s|20|21|20|vc|BT
Second-hand clothes selection|p|40|14|13|s|S
Second-hand sneakers cleaned and sold|p|60|14|15|ms|S
Used textbooks|p|30|10|13|s|S
Used game cartridges|p|60|14|14|s|S
Used bikes repaired|p|80|14|17|ms|SN
Used phones repaired|p|120|21|18|ms|S
Furniture restored|p|40|21|15|m|N
Upcycled jackets|p|40|21|15|md|S
Vintage finds from flea markets|p|60|14|14|s|N
Comics and cards collection boxes|p|60|21|13|s|S
Custom stickers|p|30|10|14|d|SK
Printed tote bags|p|60|21|14|d|SA
Printed T-shirts for a class|p|40|14|16|do|SC
Phone cases with own designs|p|60|21|13|d|S
Hand-made jewellery|p|40|21|13|m|SN
Hand-made candles|p|50|21|13|m|N
Hand-made soap boxes|p|50|30|12|m|N
Knitted hats|p|30|21|11|m|SN
Pottery cups|p|80|30|13|m|N
Resin objects|p|50|21|13|m|S
Key rings from recycled plastic|p|40|21|13|m|ST
Wooden phone stands|p|40|21|14|m|SN
Plant cuttings in pots|p|20|21|13|m|SN
Mini terrariums|p|50|21|15|m|N
Seed bombs and garden kits|p|30|21|12|m|N
Dog bandanas|p|25|21|13|m|D
Pet name tags|p|40|21|13|m|D
3D printed small parts|p|150|21|16|dc|SW
3D printed game accessories|p|150|21|15|d|S
Laser-cut gifts at a makerspace|p|60|21|16|dm|N
City posters|p|40|21|15|d|T
Postcards of my town|p|40|21|14|dv|T
Printed photo magnets|p|30|14|14|v|TP
Calendars with local photos|p|50|30|15|v|N
Personal children's stories|p|20|21|15|wd|P
Birthday boxes|p|50|21|15|o|P
Exam revision sheets|p|0|10|18|w|S
Flash-card decks|p|0|14|17|w|S
Spreadsheet templates|p|0|21|18|co|SK
Notion-style planner templates|p|0|21|17|do|S
Presentation templates|p|0|21|17|d|S
Video presets|p|0|21|16|v|K
Sound packs|p|0|30|15|u|K
Printable colouring pages|p|0|21|15|d|P
Recipe booklet for students|p|10|21|13|w|S
Travel guide of my city by a local|p|10|30|14|wl|T
Small browser game|p|0|45|12|c|S
Browser extension|p|0|45|15|c|S
Mini app for a school|p|0|45|16|c|S
Paid newsletter about a passion|p|0|45|13|w|K
Short online course|p|10|30|18|tv|S
Printed crosswords for older people|p|15|21|13|wd|E
Memory games for families|p|40|30|13|d|P
Escape game to print at home|p|15|30|17|wd|P
Treasure hunt kits|p|15|21|17|wo|P
Board game rental box|p|60|14|13|o|SN
Tool rental between neighbours|p|60|14|13|o|N
Party decoration rental|p|80|21|15|o|PA
Camping gear rental|p|100|21|14|o|S
Student move-in kit|p|80|21|14|o|S
Exam survival kit|p|40|14|14|o|SP
Rain ponchos at events|p|40|14|14|s|T
Reusable cups for associations|p|80|21|14|s|A
Sports club scarves|p|80|21|15|ds|C
Team photo books|p|30|21|16|v|C
Bookmarks and bullet journal sets|p|25|14|13|d|S
Wall art from old maps|p|30|21|15|dm|N
Clean sneakers kit|p|40|21|13|s|S
Desk lamps from recycled objects|p|40|30|14|m|N`;
export const PATTERNS: readonly Pattern[] = TABLE.split('\n').map((l) => { const [title, type, start, wait, rate, skills, customers] = l.split('|') as [string, string, string, string, string, string, string]; return { id: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, ''), title, type: type === 's' ? 'service' : 'product', start: Number(start), wait: Number(wait), rate: Number(rate), skills: [...skills] as Skill[], customers: [...customers] as Customer[] }; });

/** What I answered in the tutorial. */
export interface Criteria { /** In cents. */ budget: number; type: 'service' | 'product' | 'both'; skills: Skill[]; /** At ease with talking to strangers. */ people: boolean; /** Days I accept to wait for the first money. */ wait: number }
export const FIRST_CRITERIA: Criteria = { budget: 5000, type: 'both', skills: [], people: true, wait: 30 };
export function criteriaOf(world: World): Criteria {
  try { const c = JSON.parse(row(world.state, 'setting', 'money/criteria')?.value ?? '{}') as Partial<Criteria>; return { ...FIRST_CRITERIA, ...c }; } catch { return FIRST_CRITERIA; }
}
export interface Idea { id: string; pattern: Pattern; customer: Customer; channel: (typeof CHANNELS)[number]; title: string; score: number; why: { code: 'worked-before' | 'your-skill' | 'cheap' | 'fast' | 'well-paid'; text: string } }
const SHY = new Set<string>(['visiting shops', 'flyers', 'asking friends']);

/** `liked`: from -1 (failed) to 1 (worked) for kinds of business I already tried. `channel`: chance that this way of finding clients works for me. */
export function ideas(world: World, count: number, seed: string, liked: { type: Partial<Record<string, number>>; skill: Partial<Record<string, number>>; customer: Partial<Record<string, number>> }, channel: Partial<Record<string, number>>): Idea[] {
  const c = criteriaOf(world), rejected = new Set(world.all('rejectedIdea').map((r) => r.idea)), mine = world.all('business').map((b) => b.title.toLowerCase()), out: Idea[] = [], luck = new Luck(seed);
  for (const p of PATTERNS) {
    if (rejected.has(p.id) || p.start * 100 > c.budget || (c.type !== 'both' && p.type !== c.type) || mine.some((t) => t === p.title.toLowerCase())) continue;
    const skill = p.skills.filter((s) => c.skills.includes(s)).length / p.skills.length, learned = (liked.type[p.type] ?? 0) * 0.5 + Math.max(-1, Math.min(1, p.skills.reduce((s, k) => s + (liked.skill[k] ?? 0), 0)));
    for (const customer of p.customers) for (const ch of CHANNELS) {
      if (rejected.has(`${p.id}/${customer}`) || (!c.people && SHY.has(ch) && ch !== 'asking friends')) continue;
      if (ch === 'visiting shops' && !'BRAC'.includes(customer)) continue;
      const parts = { rate: clamp(p.rate / 28), fast: clamp(1 - p.wait / Math.max(10, 1.5 * c.wait)), cheap: 1 - p.start / Math.max(1, c.budget / 100), skill: c.skills.length ? skill : 0.5, learned: (learned + 1.5) / 3, customer: ((liked.customer[customer] ?? 0) + 1) / 2, channel: channel[ch] ?? 0.35 };
      const score = 100 * (0.22 * parts.rate + 0.16 * parts.fast + 0.1 * parts.cheap + 0.22 * parts.skill + 0.14 * parts.learned + 0.06 * parts.customer + 0.1 * parts.channel) + 6 * luck.next();
      const why: Idea['why'] = learned > 0.3 ? { code: 'worked-before', text: 'Close to what already worked for you.' } : c.skills.length && skill >= 0.5 ? { code: 'your-skill', text: `Uses your ${SKILLS[p.skills.find((s) => c.skills.includes(s))!]}.` } : p.start === 0 ? { code: 'cheap', text: 'Costs nothing to start.' } : p.wait <= 10 ? { code: 'fast', text: `First money possible in ${p.wait} days.` } : { code: 'well-paid', text: `Around €${p.rate} an hour once it runs. First guess.` };
      out.push({ id: `${p.id}/${customer}/${ch}`, pattern: p, customer, channel: ch, title: called(p, customer), score, why });
    }
  }
  // One idea per pattern: three different things, not three times the same.
  const best = new Map<string, Idea>();
  for (const i of out.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1))) if (!best.has(i.pattern.id)) best.set(i.pattern.id, i);
  return [...best.values()].slice(0, count);
}
