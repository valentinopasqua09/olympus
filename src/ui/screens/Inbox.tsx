// What Zeus sent me. Opening it is reading it: the red dot goes away.
import { useEffect } from 'preact/hooks';
import type { InboxView } from '../../app/views/settings.ts';
import { act, useView } from '../hooks.ts';
import { Card, Dot, Empty, Medal, Ready, type IconName, type Tone } from '../kit/index.tsx';

const LOOK: Record<string, [icon: IconName, tone: Tone, to: string]> = { morning: ['sun', 'zeus', '#/plan'], task: ['spark', 'zeus', '#/'], bed: ['moon', 'zeus', '#/tell'], calm: ['heart', 'life', '#/tell'], week: ['chart', 'zeus', '#/reports/week'], month: ['chart', 'zeus', '#/reports/month'], welcome: ['spark', 'zeus', '#/'] };
type Item = InboxView['items'][number];
function Notice({ n }: { n: Item }) { const [icon, tone, to] = LOOK[n.code] ?? LOOK.task!; return <li class={n.read ? 'notice' : 'notice new'}><a href={to}><Dot icon={icon} tone={tone} /><div class="grow"><p class="line"><b class="grow">{n.title}</b><time class="small num">{n.when}</time></p>{n.body && <p class="sub">{n.body}</p>}</div></a></li>; }
export function InboxScreen() {
  const v = useView('inbox'), unread = v.data?.unread ?? 0;
  // Read once it has really been on the screen for a moment.
  useEffect(() => { if (!unread) return; const t = setTimeout(() => { if (!document.hidden) void act({ do: 'read-notices' }); }, 1600); return () => clearTimeout(t); }, [unread]);
  return <><header class="top"><div><h1>Inbox</h1></div><Medal who="zeus" size={58} state={unread ? 'speaking' : 'calm'} /></header><Ready of={v}>{(d) => d.items.length === 0 ? <Card><Empty art="zeus" title="Nothing yet" text="I write at most 4 times a day, and never while you sleep." /></Card>
    : <div class="stack narrow">{[...new Set(d.items.map((i) => i.day))].map((day) => <Card key={day} title={day}><ul class="notices">{d.items.filter((i) => i.day === day).map((n) => <Notice key={n.key} n={n} />)}</ul></Card>)}</div>}</Ready></>;
}
