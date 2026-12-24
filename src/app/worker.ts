// The agents think here, away from the screen: a tap is never slowed down by a calculation.
import { EventStore, StorageFullError } from '../core/log/store.ts';
import type { LogEvent } from '../core/log/event.ts';
import { MarkBox, MarkStore } from '../core/log/marks.ts';
import { BetweenDevices } from './between.ts';
import { Core } from './core.ts';
import type { Answer, Ask, Hello, News } from './protocol.ts';
import type { ViewName } from './views/index.ts';

const post = (m: Answer | News): void => (self as unknown as { postMessage(m: unknown): void }).postMessage(m);
const tabs = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('olympus-log');
let greet: (device: string) => void; const device = new Promise<string>((ok) => { greet = ok; });
const ready = (async () => {
  const core = await Core.open(await EventStore.open(), () => crypto.randomUUID(), await device);
  core.onSaved = (events) => tabs?.postMessage(events);
  tabs?.addEventListener('message', (m: MessageEvent<LogEvent[]>) => { core.receive(m.data); post({ news: 'changed', damaged: core.damaged, events: core.app.state.size }); });
  post({ news: 'ready', damaged: core.damaged, events: core.app.state.size });
  return core;
})();
/** Opened only when my devices are linked. */ let between: Promise<BetweenDevices> | null = null;
const link = (core: Core): Promise<BetweenDevices> => (between ??= MarkStore.open().catch(() => new MarkBox()).then((marks) => new BetweenDevices(core, marks)));
self.addEventListener('message', (m: MessageEvent<Ask | Hello>) => void (async () => {
  const q = m.data; if ('hello' in q) { greet(q.hello); return; }
  try { const core = await ready; post({ id: q.id, ok: true, result: 'view' in q ? core.view(q.view as ViewName, q.at, q.args) : 'act' in q ? await core.act(q.act, q.at) : 'between' in q ? await (await link(core)).do(q.between, q.at) : await core.backup(q.at, q.quiet) }); }
  catch (e) { post({ id: q.id, ok: false, error: e instanceof Error ? e.message : String(e), code: e instanceof StorageFullError ? 'full' : e instanceof Error && e.name === 'BackupError' ? 'file' : e instanceof Error && e.message.startsWith('Refused') ? 'refused' : 'broken' }); }
})());
