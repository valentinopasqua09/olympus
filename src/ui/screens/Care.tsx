// My devices, the calls, and the health of the app itself.
import { useEffect, useState } from 'preact/hooks';
import { alarmFile } from '../../app/alarm.ts';
import type { Call } from '../../app/calls.ts';
import type { Check } from '../../app/care.ts';
import { client } from '../../app/client.ts';
import { giveFile } from '../../app/files.ts';
import { eraseLink, joinLink, leaveLink, type JoinError } from '../../app/link.ts';
import { askCalls, callState, forgetCalls } from '../../app/push.ts';
import { sync, type SyncState } from '../../app/sync.ts';
import { updates, type UpdateState } from '../../app/update.ts';
import type { SettingsView } from '../../app/views/settings.ts';
import { checks, diagnostic, look, mend } from '../care.ts';
import { act, toast, useSignal, useView } from '../hooks.ts';
import { Button, Card, Dot, Field, Icon, Medal, NAME, Row, Sheet, TimeField, type IconName, type Tone } from '../kit/index.tsx';

export function useSync(): SyncState { const [s, set] = useState(sync.state); useEffect(() => { set(sync.state); return sync.listen(() => set(sync.state)); }, []); return s; }
export function useUpdates(): UpdateState { const [s, set] = useState(updates.state); useEffect(() => { set(updates.state); return updates.listen(() => set(updates.state)); }, []); return s; }
const ago = (t: number | null): string => { if (t === null) return 'Not yet'; const m = Math.round((Date.now() - t) / 60_000); return m < 2 ? 'Just now' : m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };

// --- my devices ---
const WHY: Record<JoinError, string> = { code: 'A code has 10 letters and numbers. Look at it again on your other device.', unknown: 'No space has this code. Look at it again on your other device.', words: 'These words do not open this space. Nothing was changed.', offline: 'No internet. Try again in a moment.', server: 'The server does not answer. Try again in a moment.' };
/** The code and the words of my other device. */
export function JoinForm({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState(''), [words, setWords] = useState(''), [see, setSee] = useState(false), [busy, set] = useState(false), [why, setWhy] = useState<JoinError | null>(null), s = useSync(), ready = code.trim().length > 0 && words.trim().length > 0;
  const join = async () => {
    if (!ready || busy) return; set(true); setWhy(null); const from = location.hash;
    try { const r = await joinLink(code, words); if (!r.ok) { setWhy(r.why); set(false); return; } forgetCalls(); await sync.look(); await sync.now(); await act({ do: 'open' }); setWords(''); toast(sync.state.trouble ? 'Linked. The rest comes with the internet.' : 'Your devices are linked.'); set(false); /* My days are there before the exchange ends: if I already went to write something, nothing takes me away from it. */ if (location.hash === from) onDone(); return; } catch { toast('This browser refused to keep the key. Try again.', { bad: true }); }
    set(false);
  };
  return <form class="stack" onSubmit={(e) => { e.preventDefault(); void join(); }}>
    <Field label="Code of your space" hint="On your other device: Settings, My devices.">{(id) => <input id={id} class="input num code-in" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellcheck={false} value={code} onInput={(e) => { setCode(e.currentTarget.value); setWhy(null); }} />}</Field>
    <Field label="Your secret words">{(id) => <input id={id} class="input" type={(see ? 'text' : 'password') as 'password'} autoComplete="current-password" autoCapitalize="off" autoCorrect="off" spellcheck={false} value={words} onInput={(e) => { setWords(e.currentTarget.value); setWhy(null); }} />}</Field>
    {why && <p class="note bad" role="alert"><Icon name="alert" size={18} /><span>{WHY[why]}</span></p>}{busy && s.taken > 0 && <p class="note" role="status">{s.taken} things received.</p>}
    <div class="line wrap"><Button kind="primary" tone="zeus" large submit busy={busy} disabled={!ready}>Link this device</Button><Button kind="plain" onClick={() => setSee(!see)}>{see ? 'Hide' : 'Show'}</Button></div></form>;
}
export function Devices() {
  const s = useSync(), [form, open] = useState<'join' | 'leave' | 'erase' | null>(null), [busy, set] = useState(false);
  const leave = async (erase: boolean) => { set(true); try { await (erase ? eraseLink() : leaveLink()); forgetCalls(); await sync.look(); set(false); open(null); toast(erase ? 'Erased from the server. Your days are still here.' : 'This device is alone again. Your days are still here.'); } catch { toast('The server does not answer. Nothing was changed.', { bad: true }); } set(false); };
  const [icon, tone, title]: [IconName, Tone, string] = !s.link ? ['cloud', 'plain', ''] : s.busy ? ['refresh', 'zeus', 'Exchanging'] : s.trouble === 'offline' ? ['nocloud', 'plain', 'No internet for now'] : s.trouble ? ['alert', 'bad', 'The exchange waits'] : ['check', 'zeus', s.link.online ? 'Everything is exchanged' : 'Ready to link'];
  return <>{s.link ? <><Card title="My devices" class="airy"><div class="code"><small>Code of your space</small><b class="num">{s.link.code}</b></div>
    <div class="list" role="status"><Row icon={icon} tone={tone} title={title} sub={`${s.waiting ? `${s.waiting} waiting. ` : ''}Last time: ${ago(s.last).toLowerCase()}.`} /></div>{/* Never closed while an exchange runs by itself: my tap waits for it and gets its answer. */}<Button wide icon="refresh" onClick={() => void mend('retry')}>Exchange now</Button></Card>
    <Card title="Add a device" class="airy"><ol class="how install"><li><b class="num">1</b><p>Open Olympus on the other device.</p></li><li><b class="num">2</b><p>Tap <b>I already use Olympus</b>, or Settings, then My devices.</p></li><li><b class="num">3</b><p>Type the code, then your secret words.</p></li></ol><p class="small">Everything is locked before it leaves. The server cannot read anything. PDFs stay on their device.</p></Card>
    <Card title="Stop"><div class="list"><Row icon="close" title="Unlink this device" sub="Your days stay here and on the others." onClick={() => open('leave')} /><Row icon="trash" tone="bad" title="Erase the server copy" sub="Every device keeps its days." onClick={() => open('erase')} /></div></Card></>
    : <Card title="My devices" class="airy"><p>Your phone and your Mac can show the same life. Your secret words lock it before it travels.</p><div class="stack"><Button kind="primary" tone="zeus" large wide to="#/start/safe/one">Choose my secret words</Button><Button large wide onClick={() => open('join')}>I have a code</Button></div></Card>}
    <Sheet open={form === 'join'} onClose={() => open(null)} title="Link this device"><div class="stack"><p class="sub">What is already here is added to the rest.</p><JoinForm onDone={() => open(null)} /></div></Sheet>
    <Sheet open={form === 'leave'} onClose={() => open(null)} title="Unlink this device?"><div class="stack"><p>It keeps everything it has, and receives nothing more. You can link it again with the code and your words.</p><Button large wide busy={busy} onClick={() => void leave(false)}>Unlink</Button></div></Sheet>
    <Sheet open={form === 'erase'} onClose={() => open(null)} title="Erase the server copy?"><div class="stack"><p>The locked copy and the calls disappear from the server for good. Your devices keep their days, but no longer talk to each other.</p><Button large wide kind="danger" busy={busy} onClick={() => void leave(true)}>Erase it</Button></div></Sheet></>;
}

// --- the calls ---
export const Install = () => <ol class="how install"><li><b class="num">1</b><p>In Safari, tap <span class="key"><Icon name="upload" size={18} /></span> at the bottom.</p></li><li><b class="num">2</b><p>Choose <b>Add to Home Screen</b>.</p></li><li><b class="num">3</b><p>Open Olympus from its new icon.</p></li></ol>;
export function Calls({ d }: { d: SettingsView }) {
  const s = useSync(), [state, set] = useState(callState), [list, setList] = useState<Call[] | null>(null), [minute, setMinute] = useState(Math.max(600, d.me.bed - 45)), [tried, setTried] = useState(false);
  useEffect(() => { const f = () => set(callState()); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  useEffect(() => { let on = true; void client.between<Call[] | null>({ step: 'calls' }).then((l) => { if (on) setList(l); }, () => undefined); return () => { on = false; }; }, [d.size]);
  const yes = async () => { set(await askCalls()); void sync.now(); void look(); }, test = async () => { setTried(true); toast(await sync.test() ? 'In about a minute. You can close me.' : 'Not now. Health of Olympus says why.', {}); };
  const when = (t: number) => { const x = new Date(t), today = new Date(), day = x.toDateString() === today.toDateString() ? 'Today' : new Date(t - 86_400_000).toDateString() === today.toDateString() ? 'Tomorrow' : x.toLocaleDateString('en-GB', { weekday: 'long' }); return `${day}, ${x.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`; };
  return <><Card title="Calls from Zeus" class="airy"><p class="sub">Four a day at most, never while you sleep. Without them, everything waits in the Inbox.</p>
    {state === 'yes' ? !s.link ? <><p>One thing is missing: your secret words. They lock what I send, so that only you can read it.</p><Button kind="primary" tone="zeus" large wide to="#/start/safe/one">Choose my secret words</Button></> : <><div class="list"><Row icon="check" tone="zeus" title="Calls are on" sub={s.queue ? `${s.queue.count} are ready for the next days.` : 'I prepare the next days.'} /></div><Button wide icon="bell" disabled={tried} onClick={() => void test()}>Call me now, to try</Button></>
      : state === 'ask' ? <Button kind="primary" tone="zeus" large wide icon="bell" onClick={() => void yes()}>Yes, call me</Button> : state === 'install' ? <><p>On an iPhone, Olympus must be on the Home Screen first.</p><Install /></> : state === 'no' ? <p>This device says no. In its settings, open Notifications, then Olympus, and allow them. Then come back here.</p> : <p>This browser cannot do it.</p>}</Card>
    {list && list.length > 0 && <Card title="Coming next"><ul class="notices">{list.slice(0, 4).map((c) => <li key={c.key} class="notice"><div class="line"><Dot icon={c.to === '#/tell' ? 'moon' : c.to === '#/plan' ? 'sun' : 'spark'} tone="zeus" /><div class="grow"><time class="small">{when(c.at)}</time><b class="block">{c.title}</b><p class="sub">{c.body}</p></div></div></li>)}</ul></Card>}
    <Card title="An alarm without internet" class="airy"><p class="sub">One line in your calendar, every evening: “Zeus is waiting for your day”.</p><TimeField label="Every evening at" value={minute} onInput={(m) => setMinute(m ?? minute)} /><Button wide icon="plan" onClick={() => void giveFile('olympus-evening.ics', alarmFile(d.today, minute, Date.now()), 'text/calendar')}>Add to my calendar</Button></Card></>;
}

// --- the health of the app ---
const LOOK: Record<Check['state'], [IconName, Tone]> = { fine: ['check', 'zeus'], note: ['spark', 'plain'], bad: ['alert', 'bad'] };
export function Health() {
  const list = useSignal(checks), u = useUpdates(), v = useView('health'), [busy, set] = useState<string | null>(null), [file, setFile] = useState<string | null>(null), [ask, open] = useState(false);
  useEffect(() => { void look().catch(() => undefined); }, []);
  const run = async (c: Check) => { if (!c.fix || busy) return; set(c.id); try { await mend(c.fix.do); } catch { toast('It did not work. Try again.', { bad: true }); } set(null); }, bad = (list ?? []).filter((c) => c.state === 'bad').length, right = v.data?.accuracy ?? [];
  return <><Card title={list === null ? 'Checking' : bad ? `${bad} ${bad === 1 ? 'thing needs' : 'things need'} you` : 'All is well'}><p class="sub">I check myself each time you open me.</p><ul class="checks">{(list ?? []).map((c) => <li key={c.id} class={c.state}><Dot icon={LOOK[c.state][0]} tone={LOOK[c.state][1]} /><div class="grow"><b>{c.title}</b><p class="sub">{c.text}</p></div>{c.fix && <Button {...(c.state === 'bad' ? { kind: 'primary' as const, tone: 'zeus' as const } : {})} busy={busy === c.id} onClick={() => void run(c)}>{c.fix.text}</Button>}</li>)}</ul></Card>
    <Card title="Can you trust us?"><p class="sub">What was planned, and what you did, in the last eight weeks.</p>{right.length ? <ul class="checks">{right.map((a) => <li key={a.agent}><Medal who={a.agent} size={44} /><div class="grow"><b>{NAME[a.agent]}</b><p class="sub">{a.planned} min planned, {a.done} min done, on average.</p></div><span class="num right"><b>{a.error} min</b><small>usual error</small></span></li>)}</ul> : <p>After three things planned and done, each agent shows how right it was.</p>}<Button kind="plain" to="#/job">Exam grades: expected and real</Button></Card>
    <Card title="Something is wrong?" class="airy"><p class="sub">I make a small file for whoever repairs me. No name, no text, nothing you wrote.</p><Button wide icon="alert" onClick={() => { setFile(null); open(true); void diagnostic().then(setFile, () => { open(false); toast('The file could not be made. Try again.', { bad: true }); }); }}>Something is wrong</Button></Card>
    {u.versions?.previous && !u.versions.back && <Card title="The version before" class="airy"><p class="sub">If the new one annoys you, take the old one back. Your days stay.</p><Button wide icon="undo" onClick={() => void updates.goBack().then((ok) => { if (!ok) toast('The version before is no longer here.', { bad: true }); })}>Go back</Button></Card>}
    <Sheet open={ask} onClose={() => open(false)} title="Something is wrong"><div class="stack"><p>Keep this file, and send it with one line that says what happened.</p>{file ? <><pre class="file-in" tabIndex={0} aria-label="What is in the file">{file}</pre><Button kind="primary" tone="zeus" large wide icon="download" onClick={() => void giveFile('olympus-diagnostic.json', file)}>Save the file</Button></> : <div class="bone" style={{ height: '10rem' }} />}</div></Sheet></>;
}
