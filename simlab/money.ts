// Small student businesses. Whether an idea is good is hidden; the person finds out by working.
import type { Part } from '../src/core/model/kinds.ts';
import { P } from './params.ts';
import type { Person } from './people.ts';
import type { Rng } from './rng.ts';

/** Hidden: how many prospects one hour of each action really brings. */
export const ACTIONS: Record<string, number> = { 'cold messages': 1.1, flyers: 0.35, 'social post': 0.7, 'asking friends': 1.5, 'marketplace ad': 0.9 };
/** Title, type, price, cost of one sale, minutes to deliver one sale. */
const IDEAS: [string, 'service' | 'product', number, number, number][] = [
  ['Maths tutoring', 'service', 2200, 0, 60], ['Phone repair', 'service', 4500, 1500, 60], ['Custom stickers', 'product', 900, 250, 10], ['Logo design', 'service', 6000, 0, 240],
  ['Second-hand clothes', 'product', 1800, 700, 20], ['Bike cleaning', 'service', 1500, 100, 45], ['Website building', 'service', 15000, 500, 720], ['Phone cases', 'product', 1600, 600, 10],
];
export interface MoneyMove { business: string; type: 'investment' | 'cost' | 'revenue'; cents: number; note: string }

export class Business {
  readonly id: string; readonly title: string; readonly type: 'service' | 'product'; readonly budget: number; readonly bornOn: number;
  readonly #quality: number; readonly #price: number; readonly #unitCost: number; readonly #setupMinutes: number; readonly #delivery: number;
  #setup = 0; #owed = 0; #prospects = 0; #awareness = 0;
  stopped = false; revenue = 0; spent = 0; minutes = 0; lastSale: number;

  constructor(n: number, bornOn: number, rng: Rng) {
    const [title, type, price, unit, delivery] = rng.pick(IDEAS);
    this.id = `business-${n}`; this.title = title; this.type = type; this.bornOn = bornOn; this.lastSale = bornOn;
    this.#quality = rng.chance(P.goodIdeaShare) ? rng.range(0.12, 0.35) : rng.range(0.01, 0.07);
    this.#price = Math.round(price * rng.range(0.8, 1.3)); this.#unitCost = Math.round(unit * rng.range(0.8, 1.2));
    this.#setupMinutes = rng.int(240, 900); this.#delivery = delivery; this.budget = rng.int(2, 30) * 1000;
  }
  get ready(): number { return Math.min(1, this.#setup / this.#setupMinutes); }
  get waiting(): number { return this.#prospects; }
  /** What the person feels they should do next. */
  nextPart(rng: Rng): Part { return this.ready < 1 ? 'initialisation' : this.#owed > 0 || this.#prospects > 2 || rng.chance(0.3) ? 'selling' : 'clients'; }

  work(part: Part, action: string, minutes: number, day: number, rng: Rng): MoneyMove[] {
    this.minutes += minutes;
    const moves: MoneyMove[] = [];
    if (part === 'initialisation') {
      this.#setup += minutes;
      if (rng.chance(0.3) && this.spent < this.budget) moves.push(this.#pay('investment', Math.min(this.budget - this.spent, rng.int(3, 40) * 100), rng.pick(['material', 'tools', 'website'])));
    } else if (part === 'clients') {
      const found = rng.poisson((minutes / 60) * (ACTIONS[action] ?? 0.5) * (0.4 + 0.6 * this.ready));
      this.#prospects += found; this.#awareness += found * 0.06;
    } else {
      // First finish what is owed (paid on delivery), then talk to new people.
      const before = this.#owed, spent = Math.min(before, minutes);
      this.#owed = before - spent;
      const delivered = Math.ceil(before / this.#delivery) - Math.ceil(this.#owed / this.#delivery);
      for (let i = 0; i < delivered; i++) moves.push(...this.#sell(day));
      const tried = Math.min(this.#prospects, Math.floor((minutes - spent) / 20));
      for (let i = 0; i < tried; i++) { this.#prospects--; if (rng.chance(this.#quality)) this.#owed += this.#delivery; }
    }
    return moves;
  }
  /** Customers who come alone, and fixed costs. */
  passive(day: number, rng: Rng): MoneyMove[] {
    if (this.stopped || this.ready < 1) return [];
    this.#awareness *= 1 - P.awarenessLossPerDay;
    this.#owed += this.#delivery * rng.poisson(this.#awareness * this.#quality * 0.25);
    const moves: MoneyMove[] = [];
    if ((day - this.bornOn) % 30 === 29) moves.push(this.#pay('cost', rng.int(3, 15) * 100, 'subscription'));
    return moves;
  }
  #pay(type: 'investment' | 'cost', cents: number, note: string): MoneyMove { this.spent += cents; return { business: this.id, type, cents, note }; }
  #sell(day: number): MoneyMove[] {
    this.revenue += this.#price; this.lastSale = day;
    const sale: MoneyMove = { business: this.id, type: 'revenue', cents: this.#price, note: 'sale' };
    return this.#unitCost ? [sale, this.#pay('cost', this.#unitCost, 'material')] : [sale];
  }
}

export const wantsNewBusiness = (person: Person, active: number, rng: Rng): boolean =>
  active < 1 + Math.round(person.businessDrive) && rng.chance(0.012 * (0.2 + person.businessDrive * 1.6));
