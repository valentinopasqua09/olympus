// The top of every agent's page: who is talking, the verdict with one advice, then today. The proof is one tap away.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { Head } from '../../app/views/agents.ts';
import type { Quest } from '../../app/views/home.ts';
import { useView, useWide } from '../hooks.ts';
import { euro, make, save, spell } from '../forms.ts';
import { Bar, Button, Card, Icon, Medal, More, NAME, Round, Say, Sheet, Tag } from '../kit/index.tsx';
import { QuestRow, QuestSheet } from './Home.tsx';

/** A number with its unit, the way I would say it. */
export function fact({ value, unit }: { value: number; unit: string }): string {
  const n = Math.round(value * 10) / 10; if (unit === '€') return euro(Math.round(value * 100)); if (unit === 'min') return spell(Math.round(value)); if (unit.startsWith('%') || unit.startsWith('/')) return `${n}${unit}`; return unit ? `${n} ${unit}` : String(n);
}
export const Facts = ({ list }: { list: { label: string; text: string }[] }) => <dl class="facts">{list.map((f) => <div key={f.label}><dt>{f.label}</dt><dd class="num">{f.text}</dd></div>)}</dl>;
const TREND = { up: ['up', 'rising'], flat: ['flat', 'steady'], down: ['fall', 'falling'] } as const; const TRUST = { 1: 'A first guess: I do not know you well yet.', 2: 'Still a rough guess. Each day you tell makes it better.', 3: 'Solid: it comes from many of your days.' } as const, SURE = { 1: 'first guess', 2: 'still wide', 3: 'solid' } as const;
export function AgentTop({ head, today, picture, first, children }: { head: Head; today: string; picture?: ComponentChildren; /** The one thing to do now, next to the verdict. */ first?: ComponentChildren; children?: ComponentChildren }) {
  const home = useView('home').data, wide = useWide(), me = home?.agents.find((a) => a.agent === head.agent), [open, setOpen] = useState<Quest | null>(null), quests = head.today.map((l): Quest => ({ ...l, index: Number(l.key.split('/').at(-1)), xp: 0 })), { rank, report, agent } = head;
  return <><header class={`agent-top t-${agent} ${picture ? 'has-picture' : ''}`}>
    {picture && <div class="picture" aria-hidden="true">{picture}</div>}{!wide && <Round icon="left" label="Back" to="#/" />}
    <div class="who">{!picture && <Medal who={agent} size={wide ? 132 : 104} state={me?.face ?? 'calm'} progress={rank.progress} />}<div class="grow"><h1>{NAME[agent]}</h1><p class="line wrap"><Tag tone={agent} icon="star">Level {rank.level}</Tag>{report.trend !== 'unknown' && <Tag icon={TREND[report.trend][0]}><span class="num">{Math.round(report.score)}/100</span><span class="hide"> this week, {TREND[report.trend][1]}</span></Tag>}</p><div class="xpbar"><Bar value={rank.progress} tone={agent} /><small class="num">{rank.rank}. {rank.next} to level {rank.level + 1}</small></div></div></div>
    <Say from={picture ? 'none' : 'up'} tail="3.2rem"><p class="advice">{report.advice}</p>{first}</Say>
  </header>
  <div class="stack">
    {head.orders.length > 0 && <div class="orders t-zeus"><Medal who="zeus" size={44} /><div><small>Zeus decided</small>{head.orders.map((o) => <p key={o}>{o}</p>)}</div></div>}
    {quests.length > 0 && <Card title="Today"><ul class="quests">{quests.map((q) => <QuestRow key={q.key} q={q} day={today} onOpen={setOpen} />)}</ul></Card>}
    {children}
  </div>
  <QuestSheet q={open && (quests.find((q) => q.key === open.key) ?? null)} day={today} onClose={() => setOpen(null)} /></>;
}
/** The proof of the advice, and what this agent knows about me. I can make it forget. */
export function Behind({ head, today }: { head: Head; today: string }) {
  const [ask, set] = useState(false), { agent, report } = head;
  return <Card title={`Why ${NAME[agent]} says this`} end={<span class="small">Last 7 days</span>}><Facts list={report.evidence.map((e) => ({ label: e.label, text: fact(e) }))} /><p class="small">{TRUST[report.knowledge]}</p>
    <More title="What I learned about you">{head.learned.length > 0 ? <ul class="learned">{head.learned.map((l) => <li key={l.label}><span>{l.label}</span><b class="num">{fact(l)}</b><small>{SURE[l.knowledge]}</small></li>)}</ul> : <p class="sub">Nothing yet. Tell me a few days.</p>}{head.forgotAt && <p class="small">Learning again since {head.forgotAt.split('-').reverse().join('/')}.</p>}{head.learned.length > 0 && <Button kind="plain" icon="refresh" onClick={() => set(true)}>Forget and start again</Button>}</More>
    <Sheet open={ask} onClose={() => set(false)} title={`Make ${NAME[agent]} forget?`}><div class="stack"><p>{NAME[agent]} will only look at what happens from today. Your days, grades and points stay.</p><Button kind="danger" large wide onClick={() => void save(make('setting', `forget/${agent}`, { value: today }), `${NAME[agent]} starts again`).then((x) => x && set(false))}>Forget</Button><Button wide onClick={() => set(false)}>Keep it</Button></div></Sheet></Card>;
}
export const Stat = ({ icon, name, value, sub, tone }: { icon?: Parameters<typeof Icon>[0]['name']; name: string; value: string; sub?: string; tone?: string }) => <div class={`stat ${tone ? `t-${tone}` : ''}`}><small>{icon && <Icon name={icon} size={16} />}{name}</small><b class="num">{value}</b>{sub && <span>{sub}</span>}</div>;
/** Deleting always asks once, unless it can be undone by the message. */
export const useKey = <T extends { key: string }>(list: readonly T[], key: string | null): T | null => (key === null ? null : list.find((x) => x.key === key) ?? null);
