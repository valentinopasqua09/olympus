// Home: the sky, Zeus and my grade in the middle, the four others around him, and what to do now.
import { useEffect, useState } from 'preact/hooks';
import type { HomeView, Quest } from '../../app/views/home.ts';
import type { Line } from '../../app/views/day.ts';
import { Lightning, Zeus } from '../art/index.ts';
import { act, buzz, go, toast, useClimb, useSignal, useView } from '../hooks.ts';
import { updates } from '../../app/update.ts';
import type { Check } from '../../app/care.ts';
import { alerts, canWait, checks, mend, wait } from '../care.ts';
import { useUpdates } from './Care.tsx';
import { Button, Card, Dot, Empty, hhmm, Icon, Medal, NAME, Ready, Round, Say, Sheet, Tag, type IconName } from '../kit/index.tsx';
import { Bars } from '../kit/Chart.tsx';
import { QUIET, REST } from '../../app/setup.ts';
import { addDay, make, save } from '../forms.ts';
import { Mountain } from '../Sky.tsx';

const ICON: Partial<Record<string, IconName>> = { study: 'book', anki: 'cards', sport: 'dumbbell', business: 'coin', hobby: 'star', social: 'people', family: 'heart', rest: 'moon', nap: 'moon', meal: 'food', chores: 'home', transport: 'bus', class: 'school', exam: 'school', alcohol: 'glass', scrolling: 'phone', 'video-games': 'pad', masturbation: 'drop' };
export const iconOf = (q: { activity: string; sport?: string | null }): IconName => (q.activity === 'sport' && q.sport && q.sport !== 'gym' ? 'run' : ICON[q.activity] ?? 'dots');
export const gradeText = (v: number): string => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');

/** Zeus, alive, with my grade in his heart. */
export function ZeusGrade({ value, label, state, size }: { value: number | null; label: string; state: HomeView['face']; size: number }) {
  const v = useClimb(value), said = value === null ? 'Zeus' : `Zeus. Grade ${label}: ${gradeText(value)} out of 20`;
  return <div class={`zg ${state}`} style={{ width: `${size}px`, height: `${size}px` }}><Lightning state={state} size={size} /><Zeus state={state} size={size} alive heart={value !== null} label={said} />{v !== null && <div class="g num" style={{ fontSize: `${size * 0.185}px` }} aria-hidden="true"><b>{gradeText(v)}</b>{' '}<small>{label}</small></div>}</div>;
}
export function QuestSheet({ q, day, onClose }: { q: Quest | null; day: string; onClose: () => void }) {
  const mark = (share: number, said: string) => { if (!q) return; void act({ do: 'tick', day, index: q.index, share }, said); onClose(); };
  return <Sheet open={q !== null} onClose={onClose} title={q?.title ?? ''}>{q && <div class="stack">
    <p class="line wrap"><Tag tone={q.tone} icon="clock">{hhmm(q.start)} to {hhmm(q.end)}</Tag>{q.xp > 0 && <Tag icon="star">+{q.xp} {q.xp === 1 ? 'point' : 'points'}</Tag>}{q.done >= 0.95 ? <Tag tone="life" icon="check">Done</Tag> : q.done > 0.05 ? <Tag>{Math.round(q.done * 100)}% done</Tag> : null}</p>
    {q.sub && <p class="mid">{q.sub}</p>}{q.why && <Say from="none">{q.why}</Say>}
    <Button kind="primary" tone={q.tone} large wide icon="check" onClick={() => mark(1, 'Done')}>Done</Button><div class="pair"><Button onClick={() => mark(0.5, 'Half done')}>Half of it</Button><Button onClick={() => mark(0, 'Not done')}>Not done</Button></div>
    {q.tone !== 'plain' && q.tone !== 'bad' && <Button kind="plain" tone={q.tone} to={`#/${q.tone}`}>Ask {NAME[q.tone]}</Button>}
  </div>}</Sheet>;
}
function Tick({ q, day, big }: { q: Quest; day: string; big?: boolean }) {
  // The circle answers at once; the engine follows.
  const [want, setWant] = useState<boolean | null>(null), done = want ?? q.done >= 0.95, [won, set] = useState(0); useEffect(() => setWant(null), [q.done]);
  const tap = () => { buzz(done ? 6 : 18); setWant(!done); if (!done) set((n) => n + 1); void act({ do: 'tick', day, index: q.index, share: done ? 0 : 1 }).then((x) => { if (!x) setWant(null); }); };
  return <button type="button" class={`tick ${done ? 'on' : ''} ${big ? 'big' : ''}`} aria-pressed={done} aria-label={`${q.title}: done`} onClick={tap}>{done && <Icon name="check" size={big ? 30 : 20} bold />}{won > 0 && done && q.xp > 0 && <i key={won} class="xp num">+{q.xp}</i>}</button>;
}
export function QuestRow({ q, day, onOpen }: { q: Quest; day: string; onOpen: (q: Quest) => void }) {
  return <li class={`quest t-${q.tone} ${q.done >= 0.95 ? 'done' : ''}`}><button type="button" class="open" onClick={() => onOpen(q)}><time class="num">{hhmm(q.start)}</time><span class="dot-icon"><Icon name={iconOf(q)} /></span><span class="main"><b>{q.title}</b>{q.sub && <span class="cut">{q.sub}</span>}</span></button>{!q.rest && <Tick q={q} day={day} />}</li>;
}
/** What tomorrow looks like, before I sleep. */
export function Coming({ d }: { d: { lines: Line[]; bed: number | null; exams?: { start: number | null; title: string }[] } }) {
  return <ul class="quests">{d.exams?.map((e) => <li key={e.title} class="quest t-plain"><div class="open"><time class="num">{e.start === null ? '' : hhmm(e.start)}</time><span class="dot-icon"><Icon name="star" /></span><span class="main"><b>{e.title}</b><span class="cut">Nothing else before it</span></span></div></li>)}{d.lines.map((q) => <li key={q.key} class={`quest t-${q.tone}`}><div class="open"><time class="num">{hhmm(q.start)}</time><span class="dot-icon"><Icon name={iconOf(q)} /></span><span class="main"><b>{q.title}</b>{q.sub && <span class="cut">{q.sub}</span>}</span></div></li>)}{d.bed !== null && <li class="quest bed"><div class="open"><time class="num">{hhmm(d.bed)}</time><span class="dot-icon"><Icon name="moon" /></span><span class="main"><b>Lights out</b></span></div></li>}</ul>;
}
function Word({ d }: { d: HomeView }) {
  const { word } = d, run = () => { if (word.to === 'replan') void act({ do: 'replan' }, 'New plan'); else if (word.to) go(word.to); };
  return <Say><div class="word"><p>{word.text}</p>{word.to && <Button kind="primary" tone="zeus" onClick={run}>{word.button}</Button>}</div></Say>;
}
/** What I skipped at the start comes back like a small quest. "Not now" gives me three days of peace. */
function Side({ s, day }: { s: NonNullable<HomeView['side']>; day: string }) {
  return <section class={`card t-${s.who}`} aria-label="Side quest"><div class="side-quest"><Medal who={s.who} size={54} {...(s.resume ? { progress: s.resume.done / s.resume.all } : {})} /><div class="grow"><small>{s.resume ? `${s.resume.done} of ${s.resume.all} done` : 'Side quest, one minute'}</small><b>{s.title}</b></div><Button tone={s.who} to={s.resume ? `#/start/${s.id}` : `#/start/${s.id}/one`}>{s.resume ? 'Go on' : 'Do it'}</Button><Round bare icon="close" size={18} label="Not now" onClick={() => void save(make('setting', QUIET, { value: addDay(day, REST - 1) }), 'Later, then')} /></div></section>;
}
/** A problem of the app itself, or a new version. One at a time, and only when it needs me. */
function Alert() {
  const list = alerts(useSignal(checks)), u = useUpdates(), [hidden, hide] = useState(false), [busy, set] = useState(false), one = list.find((c) => !canWait(c)), soft = list.find(canWait);
  const run = (c: Check) => { set(true); void mend(c.fix!.do).catch(() => toast('It did not work. Try again.', { bad: true })).finally(() => set(false)); };
  if (one) return <section class="card alarmed" role="status"><div class="side-quest alert"><Dot icon="alert" tone="bad" /><div class="grow"><b>{one.title}</b><small>{one.text}</small></div><Button to="#/settings/care">Look</Button></div></section>;
  if (u.ready && !hidden) return <section class="card t-zeus" role="status"><div class="side-quest alert"><Medal who="zeus" size={54} state="proud" /><div class="grow"><b>A new Olympus is ready</b><small>A copy of everything first. You can go back.</small></div><Button tone="zeus" busy={busy} onClick={() => { set(true); void updates.now().catch(() => { set(false); toast('The copy could not be made, so nothing changed.', { bad: true }); }); }}>Update</Button><Round bare icon="close" size={18} label="Later" onClick={() => hide(true)} /></div></section>;
  if (soft?.fix) return <section class="card alarmed" role="status"><div class="side-quest alert"><Dot icon={soft.id === 'copy' ? 'download' : 'bell'} tone="bad" /><div class="grow"><b>{soft.title}</b><small>{soft.text}</small></div><Button busy={busy} onClick={() => run(soft)}>{soft.fix.text}</Button><Round bare icon="close" size={18} label="In a week" onClick={() => wait(soft)} /></div></section>;
  if (u.fresh && !hidden) return <section class="card t-zeus" role="status"><div class="side-quest alert"><Medal who="zeus" size={54} state="proud" /><div class="grow"><b>Olympus is up to date</b><small>Something you dislike? Take the old one back.</small></div><Button onClick={() => void updates.goBack()}>Go back</Button><Round bare icon="close" size={18} label="Keep the new one" onClick={() => hide(true)} /></div></section>;
  return null;
}
export function HomeScreen() {
  const v = useView('home'), [open, setOpen] = useState<Quest | null>(null), trouble = alerts(useSignal(checks)).length > 0;
  return <Ready of={v}>{(d) => {
    const rest = d.quests.filter((q) => q.index !== d.next?.index);
    return <div class="home">
      <header class="top"><div><p class="small">{d.date}</p><h1>{d.hello}</h1></div>{d.streak.days > 0 && <span class="streak num only-phone" title={`Best: ${d.streak.best}`}><Icon name="flame" size={20} />{d.streak.days}<span class="hide"> {d.streak.days === 1 ? 'day' : 'days'} told in a row</span></span>}<span class="only-phone gear"><Round icon="gear" label="Settings" to="#/settings" />{trouble && <i class="red" role="status"><span class="hide">Something needs you</span></i>}</span></header>
      <section class="hero" aria-label="Zeus and the four agents"><Mountain />
        <svg class="links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{[[14, 15], [86, 15], [14, 66], [86, 66]].map(([x, y], i) => <line key={i} x1="50" y1="41" x2={x} y2={y} />)}</svg>
        {d.grade ? <a class="zeus-at" href={d.grade.to} aria-label={`Grade: ${gradeText(d.grade.value)} ${d.grade.label}, out of 20. Where the points went`}><ZeusGrade value={d.grade.value} label={d.grade.label} state={d.face} size={216} /></a> : <div class="zeus-at"><ZeusGrade value={null} label="" state={d.face} size={216} /></div>}
        {d.agents.map((a, i) => <a key={a.agent} href={`#/${a.agent}`} class={`who-at at${i} t-${a.agent}`}><Medal who={a.agent} state={a.face} size={78} level={a.rank.level} progress={a.rank.progress} hour={d.minute / 60} /><b>{NAME[a.agent]}</b></a>)}
      </section>
      <div class="now stack rise"><Word d={d} />
        {d.next && <section class={`next card t-${d.next.line.tone}`} aria-label="Next action"><button type="button" class="open" onClick={() => setOpen(d.next!.line)}><span class="when"><Icon name={iconOf(d.next.line)} size={18} />{d.next.when}</span><b class="mid">{d.next.line.title}</b>{d.next.line.sub && <span class="sub">{d.next.line.sub}</span>}</button><Tick q={d.next.line} day={d.day} big /></section>}
        {d.after ? <Card title="Tomorrow" end={<Button kind="plain" to={`#/plan/${d.after.day}`}>Open</Button>}><Coming d={d.after} /></Card> : rest.length > 0 && <Card title={!d.told && d.next && rest.every((q) => q.start >= d.next!.line.start) ? 'Then' : 'Today'} end={<span class="small num">{d.done} of {d.asked} done</span>}><ul class="quests">{rest.map((q) => <QuestRow key={q.key} q={q} day={d.day} onOpen={setOpen} />)}{d.bed !== null && <li class="quest bed"><div class="open"><time class="num">{hhmm(d.bed)}</time><span class="dot-icon"><Icon name="moon" /></span><span class="main"><b>Lights out</b>{d.bedWhy && <small>{d.bedWhy}</small>}</span></div></li>}</ul></Card>}
        <Alert />{d.side && <Side s={d.side} day={d.day} />}
        {d.week.length > 0 && <Card title="Last 7 days" end={<a class="small" href="#/reports/week">See the week</a>}><Bars values height={124} max={20} tones={['zeus']} show={gradeText} bars={d.week.map((b) => ({ label: b.label, values: [b.grade], strong: b.today, to: () => go(`#/reports/day/${b.day}`) }))} /></Card>}
        {!d.quests.length && d.ready && !(d.told && d.after) && <Card>{d.calm ? <Empty icon="heart" title="Nothing else today" text="Tomorrow stays light. I take care of it." /> : d.night ? <Empty icon="moon" title="Time to sleep" text="Your next plan is ready when you wake up." /> : <Empty icon="sun" title="Free day" text="Nothing is planned." />}</Card>}
      </div>
      <QuestSheet q={open && (d.quests.find((q) => q.key === open.key) ?? null)} day={d.day} onClose={() => setOpen(null)} />
    </div>;
  }}</Ready>;
}
