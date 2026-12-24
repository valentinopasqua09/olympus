// Two devices, one server that only sees sealed packs, and everything that can go wrong in between.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BetweenDevices } from '../../src/app/between.ts';
import { callsOf } from '../../src/app/calls.ts';
import { Core, type Disk } from '../../src/app/core.ts';
import type { Action } from '../../src/app/protocol.ts';
import type { SealedMessage } from '../../src/core/backend.ts';
import { deriveKeys, openPack, sealPack } from '../../src/core/crypto.ts';
import { momentOf } from '../../src/core/day.ts';
import { exchange, nameOf, pack } from '../../src/core/exchange.ts';
import type { LogEvent } from '../../src/core/log/event.ts';
import { MarkBox } from '../../src/core/log/marks.ts';
import { change, remove, rows, type Change } from '../../src/core/model/read.ts';
import { gradeDay } from '../../src/agents/zeus/grade.ts';

const TZ = 'Europe/Paris', DAY = '2026-11-12', at = (minute: number, day = DAY) => ({ now: momentOf(day, minute, TZ), tz: TZ });
const keys = await deriveKeys('six simple words of a test', new Uint8Array(16)), SPACE = { spaceId: 'space-1', dataKey: keys.dataKey };

/** The server, as it really is: it stores each name once, in the order of arrival, 500 at a time. */
class Server {
  kept: (SealedMessage & { seq: number })[] = []; /** What happens to the next calls. */ fate: ('ok' | 'down' | 'lost answer')[] = [];
  #meet(): 'ok' | 'lost answer' { const f = this.fate.shift() ?? 'ok'; if (f === 'down') throw new Error('offline'); return f; }
  async push(items: SealedMessage[]) { const f = this.#meet(); for (const i of items) { expect(i.body.length).toBeLessThanOrEqual(262_144); if (!this.kept.some((k) => k.id === i.id)) this.kept.push({ ...i, seq: this.kept.length + 1 }); } if (f === 'lost answer') throw new Error('offline'); }
  async pull(after: number) { if (this.#meet() === 'lost answer') throw new Error('offline'); return this.kept.filter((k) => k.seq > after).slice(0, 500); }
}
class Memory implements Disk { events = new Map<string, LogEvent>(); full = false; append(l: readonly LogEvent[]) { if (this.full) return Promise.reject(new Error('disk full')); for (const e of l) this.events.set(e.id, e); return Promise.resolve(); } load() { return Promise.resolve({ events: [...this.events.values()], damaged: 0 }); } }
class Device {
  core!: Core; between!: BetweenDevices; readonly disk = new Memory(); readonly marks = new MarkBox(); #n = 0; readonly name: string; readonly server: Server;
  constructor(name: string, server: Server) { this.name = name; this.server = server; }
  static async on(name: string, server: Server): Promise<Device> { const d = new Device(name, server); await d.restart(); return d; }
  /** The app is killed and opened again: only the disk is left. */
  async restart(): Promise<void> { this.core = await Core.open(this.disk, () => `${this.name}-${this.#n++}`, this.name); this.between = new BetweenDevices(this.core, this.marks); }
  act(a: Action, minute = 1200, day = DAY) { return this.core.act(a, at(minute, day)); }
  /** One exchange. `die`: the app is killed at this step. */
  async trip(minute = 1300, die = Infinity, day = DAY) {
    let n = 0; const go = async <T>(step: Parameters<BetweenDevices['do']>[0]): Promise<T> => { if (n++ >= die) throw new Error('killed'); return this.between.do(step, at(minute, day)) as Promise<T>; };
    let { cursor } = await go<{ cursor: number }>({ step: 'start', space: SPACE.spaceId });
    const t = await exchange(SPACE, this.server, { waiting: () => go({ step: 'waiting' }), sent: (ids) => go({ step: 'sent', ids }), cursor: async () => cursor, take: async (events, c) => { await go({ step: 'take', events, cursor: c }); cursor = c; } });
    const end = await go<{ waiting: number }>({ step: 'end', whole: !t.newer }); return { ...t, left: end.waiting };
  }
  get face(): string { return this.core.app.state.fingerprint(); }
}
const dream = (key: string, title = key): Change => change('dream', key, { title, deadlineAge: 30, importance: 4 }) as Change;
/** Until nobody has anything new to say. A loop that never ends is a fault. */
async function calm(...all: Device[]): Promise<number> { for (let round = 1; round < 12; round++) { let moved = 0; for (const d of all) { const t = await d.trip(); moved += t.sent + t.taken + t.left; } if (!moved) return round; } throw new Error('The devices answer each other for ever'); }
const ME: Change[] = [change('profile', 'me', { wake: 420, bed: 1380 }) as Change, change('exam', 'e1', { day: '2026-11-18', subject: 'maths', title: 'Maths test' }) as Change];

describe('two devices', () => {
  it('both work without internet, then both have everything', async () => {
    const s = new Server(), mac = await Device.on('mac', s), phone = await Device.on('phone', s);
    await mac.act({ do: 'form', changes: ME }, 500); await calm(mac, phone); expect(phone.face).toBe(mac.face);
    await mac.act({ do: 'open' }, 510); await phone.act({ do: 'form', changes: [dream('d1', 'See Kyoto')] }, 520);
    await phone.act({ do: 'tell', day: DAY, text: 'Maths from 14:00 to 15:30. Gym from 17:00 to 18:00.' }, 1290);
    await calm(mac, phone); expect(phone.face).toBe(mac.face); expect(rows(mac.core.app.state, 'dream')).toHaveLength(1);
    expect(rows(mac.core.app.state, 'block').filter((b) => b.day === DAY).map((b) => b.activity).sort()).toEqual(['sport', 'study']);
  });
  it('the same day told on both, offline: it is read as one day, the same on both', async () => {
    const s = new Server(), mac = await Device.on('mac', s), phone = await Device.on('phone', s), alone = await Device.on('alone', new Server());
    await mac.act({ do: 'form', changes: ME }, 500); await calm(mac, phone); await alone.act({ do: 'form', changes: ME }, 500);
    const a = 'Maths from 14:00 to 15:30.', b = 'Gym from 17:00 to 18:00. I scrolled 30 minutes.';
    await mac.act({ do: 'tell', day: DAY, text: a }, 1280); await phone.act({ do: 'tell', day: DAY, text: b }, 1285);
    await calm(mac, phone); expect(phone.face).toBe(mac.face);
    await alone.act({ do: 'tell', day: DAY, text: a }, 1280); await alone.act({ do: 'tell', day: DAY, text: b }, 1285);
    const facts = (d: Device) => rows(d.core.app.state, 'block').filter((x) => x.day === DAY).map((x) => `${x.activity} ${x.start}-${x.end}`).sort();
    expect(facts(mac)).toEqual(facts(alone)); expect(rows(mac.core.app.state, 'dayFacts').find((f) => f.day === DAY)!.slips).toEqual(rows(alone.core.app.state, 'dayFacts').find((f) => f.day === DAY)!.slips);
    expect(gradeDay(mac.core.app.world(at(1300)), DAY).grade).toEqual(gradeDay(phone.core.app.world(at(1300)), DAY).grade);
  });
  it('the same line corrected on both: the last correction wins, on both', async () => {
    const s = new Server(), mac = await Device.on('mac', s), phone = await Device.on('phone', s);
    await mac.act({ do: 'form', changes: ME }, 500); await mac.act({ do: 'tell', day: DAY, text: 'Maths from 14:00 to 15:30.' }, 1280); await calm(mac, phone);
    const key = rows(mac.core.app.state, 'block').find((b) => b.day === DAY)!.key;
    await mac.act({ do: 'edit', key, end: 960 }, 1290); await phone.act({ do: 'edit', key, end: 990 }, 1295); await calm(mac, phone);
    expect(phone.face).toBe(mac.face); expect(rows(mac.core.app.state, 'block').find((b) => b.day === DAY)!.end).toBe(990);
  });
  it('a new device receives a whole life, page after page, and reads nothing twice', async () => {
    const s = new Server(), mac = await Device.on('mac', s), phone = await Device.on('phone', s); await mac.act({ do: 'form', changes: ME }, 500);
    for (let i = 0; i < 700; i++) { await mac.act({ do: 'form', changes: [dream(`i${i}`)] }, 600); if (i % 2) await mac.trip(); }
    await mac.trip(); expect(s.kept.length).toBeGreaterThan(300); const t = await phone.trip(); expect(t.damaged).toBe(0); await calm(mac, phone); expect(phone.face).toBe(mac.face); expect((await phone.trip()).taken).toBe(0);
  }, 60_000);
  it('the server never sees a word', async () => {
    const s = new Server(), mac = await Device.on('mac', s); await mac.act({ do: 'form', changes: ME }, 500); await mac.act({ do: 'tell', day: DAY, text: 'Kyoto with Alma.' }, 1280); await mac.trip();
    expect(s.kept.length).toBeGreaterThan(0); expect(JSON.stringify(s.kept)).not.toMatch(/Kyoto|Alma|dayText|2026-11/);
  });
});

describe('when it goes wrong', () => {
  it('whatever breaks, whenever it breaks: nothing is lost, nothing is doubled, both end the same', () => {
    const op = fc.oneof(
      fc.record({ who: fc.nat(1), do: fc.constantFrom('dream', 'tell', 'tap', 'erase') }),
      fc.record({ who: fc.nat(1), do: fc.constant('trip'), die: fc.option(fc.nat(6), { nil: Infinity }), fate: fc.array(fc.constantFrom('ok', 'down', 'lost answer'), { maxLength: 5 }) }),
      fc.record({ who: fc.nat(1), do: fc.constant('restart') }));
    return fc.assert(fc.asyncProperty(fc.array(op, { minLength: 4, maxLength: 24 }), async (ops) => {
      const s = new Server(), both = [await Device.on('mac', s), await Device.on('phone', s)], wrote = new Set<string>(); let n = 0, minute = 600;
      await both[0]!.act({ do: 'form', changes: ME }, 500);
      for (const o of ops) {
        const d = both[o.who]!, i = n++; minute += 7;
        if (o.do === 'trip') { s.fate = [...(o as { fate: Server['fate'] }).fate]; await d.trip(minute, (o as { die: number }).die).catch(() => d.restart()); s.fate = []; }
        else if (o.do === 'restart') await d.restart();
        else if (o.do === 'dream') { await d.act({ do: 'form', changes: [dream(`d${i}`)] }, minute); wrote.add(`d${i}`); }
        else if (o.do === 'tell') await d.act({ do: 'tell', day: DAY, text: `Maths from ${10 + (i % 8)}:00 to ${10 + (i % 8)}:45.` }, minute);
        else if (o.do === 'tap') await d.act({ do: 'quick', day: DAY, tap: { mood: 1 + (i % 5) } }, minute);
        else { const [one] = rows(d.core.app.state, 'dream'); if (one) { await d.act({ do: 'form', changes: [remove('dream', one.key)] }, minute); wrote.delete(one.key); } }
      }
      const known = new Set(both.flatMap((d) => [...d.disk.events.keys()])); await calm(...both);
      expect(both[0]!.face).toBe(both[1]!.face); for (const id of known) for (const d of both) expect(d.disk.events.has(id)).toBe(true);
      expect(new Set(rows(both[0]!.core.app.state, 'dream').map((x) => x.key))).toEqual(wrote);
      // What is on the disk is what is on the screen.
      const before = both[0]!.face; await both[0]!.restart(); expect(both[0]!.face).toBe(before);
    }), { numRuns: 60 });
  }, 120_000);
  it('a server down for a week: everything waits, then leaves in order', async () => {
    const s = new Server(), mac = await Device.on('mac', s), phone = await Device.on('phone', s); await mac.act({ do: 'form', changes: ME }, 500); await calm(mac, phone);
    for (let d = 13; d < 20; d++) { const day = `2026-11-${d}`; await phone.act({ do: 'open' }, 430, day); await phone.act({ do: 'tell', day, text: 'Physics from 16:00 to 17:00.' }, 1290, day); s.fate = ['down']; await expect(phone.trip(1300, Infinity, day)).rejects.toThrow('offline'); }
    expect(((await phone.between.do({ step: 'state' }, at(0))) as { waiting: number }).waiting).toBeGreaterThan(20);
    await calm(phone, mac); expect(mac.face).toBe(phone.face); expect(rows(mac.core.app.state, 'dayText')).toHaveLength(7);
  });
  it('this device is full while it receives: nothing is lost, and it goes on later', async () => {
    const s = new Server(), mac = await Device.on('mac', s), phone = await Device.on('phone', s); await mac.act({ do: 'form', changes: ME }, 500); await mac.trip();
    phone.disk.full = true; await expect(phone.trip()).rejects.toThrow('disk full'); expect(phone.core.app.state.size).toBe(0);
    phone.disk.full = false; await calm(phone, mac); expect(phone.face).toBe(mac.face);
  });
  it('a damaged pack is counted and does not hide the next ones; a pack of a newer app waits for the update', async () => {
    const s = new Server(), mac = await Device.on('mac', s), phone = await Device.on('phone', s); await mac.act({ do: 'form', changes: ME }, 500); await mac.trip();
    s.kept.push({ id: 'bad', body: 'v2.AAAAAAAAAAAAAAAA.AAAA', seq: s.kept.length + 1 }, { id: 'list', body: await sealPack(keys.dataKey, { events: [{ id: 'x' }, null, 7] }, 'space-1/list'), seq: s.kept.length + 2 });
    await mac.act({ do: 'form', changes: [dream('after')] }, 700); await mac.trip();
    const t = await phone.trip(); expect(t.damaged).toBe(2); expect(rows(phone.core.app.state, 'dream').map((d) => d.key)).toEqual(['after']);
    s.kept.push({ id: 'new', body: 'v3.whatever', seq: s.kept.length + 1 }); const u = await phone.trip(); expect(u.newer).toBe(true); expect((await phone.trip()).newer).toBe(true); // it is asked for again each time, until this app can read it
  });
  it('another space: everything is sent again to the new one', async () => {
    const s = new Server(), mac = await Device.on('mac', s); await mac.act({ do: 'form', changes: ME }, 500); await mac.trip(); const { size } = mac.core.app.state;
    await mac.between.do({ step: 'start', space: 'space-2' }, at(700)); expect(((await mac.between.do({ step: 'state' }, at(700))) as { waiting: number }).waiting).toBe(size);
  });
});

describe('the packs', () => {
  it('a pack always fits, whatever I wrote, and holds the entries in order', () => {
    const e = (id: number, text: string): LogEvent => ({ id: `e${id}`, type: 'dayText', schemaVersion: 1, payload: { key: 'k', fields: { text } }, at: 0, tz: TZ, deviceId: 'd', clock: '000000000-0000-d' });
    return fc.assert(fc.asyncProperty(fc.array(fc.string({ unit: 'binary', maxLength: 20_000, size: 'max' }), { minLength: 1, maxLength: 30 }), async (texts) => {
      const all = texts.map((t, i) => e(i, t)); let left = all; const got: LogEvent[] = [];
      while (left.length) { const p = pack(left); expect(p.length).toBeGreaterThan(0); const body = await sealPack(keys.dataKey, { events: p }, 'c'); expect(body.length).toBeLessThanOrEqual(262_144); got.push(...((await openPack(keys.dataKey, body, 'c')) as { events: LogEvent[] }).events); left = left.slice(p.length); }
      expect(got.map((x) => x.id)).toEqual(all.map((x) => x.id));
    }), { numRuns: 15 });
  }, 120_000);
  it('the same entries have the same name, in any order; one more gives another name', async () => {
    const e = (id: string) => ({ id }) as LogEvent; expect(await nameOf([e('a'), e('b')])).toBe(await nameOf([e('b'), e('a')])); expect(await nameOf([e('a')])).not.toBe(await nameOf([e('a'), e('b')])); expect(await nameOf([e('a')])).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it('a pack put in another place, or opened with other words, does not open', async () => {
    const other = await deriveKeys('six other words of a test', new Uint8Array(16)), body = await sealPack(keys.dataKey, { events: [] }, 'space-1/a');
    await expect(openPack(keys.dataKey, body, 'space-1/b')).rejects.toThrow('passphrase'); await expect(openPack(other.dataKey, body, 'space-1/a')).rejects.toThrow('passphrase');
  });
});

describe('what will ring', () => {
  const life = async () => { const d = await Device.on('mac', new Server()); await d.act({ do: 'form', changes: ME }, 430); await d.act({ do: 'open' }, 435); return d; };
  it('seven days, at most four a day with what already rang, never in my sleep, each with a time and a reason', async () => {
    const d = await life();
    for (const minute of [436, 700, 900, 1100, 1300]) {
      await d.act({ do: 'open' }, minute); const calls = (await callsOf(d.core.app, at(minute)))!; expect(calls.length).toBeGreaterThan(5); expect(calls.length).toBeLessThanOrEqual(28);
      const per = new Map<string, number>(); for (const c of calls) { const day = c.key.slice(0, 10); per.set(day, (per.get(day) ?? 0) + 1); expect(c.at).toBeGreaterThan(at(minute).now); expect(c.title.length + c.body.length).toBeGreaterThan(10); expect(c.to).toMatch(/^#\//); }
      const rang = rows(d.core.app.state, 'notice').filter((n) => n.key.startsWith(DAY)).length; expect(rang + (per.get(DAY) ?? 0)).toBeLessThanOrEqual(4); for (const [, n] of per) expect(n).toBeLessThanOrEqual(4);
    }
  });
  it('what I already did does not ring any more, and the two devices prepare the same thing', async () => {
    const s = new Server(), mac = await Device.on('mac', s), phone = await Device.on('phone', s); await mac.act({ do: 'form', changes: ME }, 430); await mac.act({ do: 'open' }, 435); await calm(mac, phone);
    expect(await callsOf(phone.core.app, at(600))).toEqual(await callsOf(mac.core.app, at(600)));
    const plan = mac.core.app.world(at(600)).plans.get(DAY)!, before = (await callsOf(mac.core.app, at(600)))!, task = plan.blocks.find((b) => !b.rest && b.start > 600 && before.some((c) => c.key.startsWith(`${DAY}/task/${b.start - 5}/`)))!; expect(task).toBeDefined();
    await mac.act({ do: 'add', day: DAY, block: { activity: task.activity, subject: task.subject, sport: task.sport, start: 480, end: 590 } }, 601); const after = (await callsOf(mac.core.app, at(602)))!; expect(after.some((c) => c.key.startsWith(`${DAY}/task`) && c.title.startsWith(task.title))).toBe(false);
  });
  it('nobody has told me who they are: nothing rings', async () => { const d = await Device.on('new', new Server()); expect(await callsOf(d.core.app, at(600))).toEqual([]); });
  it('something changed while the seven days were prepared: they are asked for again', async () => { const d = await life(), wait = callsOf(d.core.app, at(600)); await d.act({ do: 'quick', day: DAY, tap: { mood: 4 } }, 600); expect(await wait).toBeNull(); });
});
