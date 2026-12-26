// The reports: a day, a week, a month. Drawings first, few words, thirty seconds.
import type { MonthView, WeekView } from '../../app/views/reports.ts';
import type { Trend } from '../../agents/types.ts';
import { AGENTS } from '../../core/model/kinds.ts';
import { go, useView } from '../hooks.ts';
import { addDay, fact, spell } from '../forms.ts';
import { Bar, Button, Card, Empty, Icon, Medal, NAME, Ready, Round, Segmented, Tag } from '../kit/index.tsx';
import { Bars, Figure, Line, Month } from '../kit/Chart.tsx';
import { gradeText } from './Home.tsx';
import { GradeCard, MoneyToday, Verdict } from './Tell.tsx';

type Span = 'day' | 'week' | 'month';
const SPANS: [Span, string][] = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']], ARROW = { up: 'up', flat: 'flat', down: 'fall', unknown: 'dots' } as const satisfies Record<Trend, string>, SAID = { up: 'rising', flat: 'steady', down: 'falling', unknown: 'too early to say' } as const;
const plus = (now: number, before: number, of: string): string => { const d = Math.round((now - before) * 10) / 10; return d === 0 ? `Same as the ${of} before` : `${Math.abs(d)} ${d > 0 ? 'more' : 'less'} than the ${of} before`; };

function Head({ title, left, right, onLeft, onRight }: { title: string; left: boolean; right: boolean; onLeft: () => void; onRight: () => void }) { return <div class="turner" data-fast><Round icon="left" label="Before" disabled={!left} onClick={onLeft} /><h2>{title}</h2><Round icon="right" label="After" disabled={!right} onClick={onRight} /></div>; }
function Average({ value, before, of, missing }: { value: number | null; before: number | null; of: string; missing: number }) {
  return <Card tone="zeus" class="lead"><p class="line"><b class="huge num">{value === null ? '—' : gradeText(value)}</b><span class="sub">{value === null ? `No grade this ${of}` : <>average out of 20<br />{before !== null ? plus(value, before, of) : `First ${of}`}</>}</span></p>{missing > 0 && <p class="small line"><Icon name="alert" size={16} />{missing === 1 ? '1 day was not told. The average leaves it out.' : `${missing} days were not told. The average leaves them out.`}</p>}</Card>;
}
function DayReport({ day }: { day?: string | undefined }) {
  const v = useView('day', day ? { day } : {}), days = useView('days').data?.days ?? [];
  return <Ready of={v}>{(d) => { const last = days.filter((x) => x.told && x.day <= d.today).at(-1)?.day; if (!day && !d.told && last && last !== d.day) { queueMicrotask(() => go(`#/reports/day/${last}`)); return null; }
    return <div class="stack"><Head title={d.name === d.date ? d.date : d.name} left={days.some((x) => x.told && x.day < d.day) || d.day > '2020'} right={d.day < d.today} onLeft={() => go(`#/reports/day/${addDay(d.day, -1)}`)} onRight={() => go(`#/reports/day/${addDay(d.day, 1)}`)} />
      {!d.told ? <Card><Empty icon="pencil" tone="zeus" title="This day was not told" text="Two lines are enough to get a grade."><Button kind="primary" tone="zeus" to={`#/tell/${d.day}`}>Tell this day</Button></Empty></Card> : <div class="cols"><div class="stack"><Card tone="zeus" class="lead"><p class="line"><b class="huge num">{d.grade ? gradeText(d.grade.value) : '—'}</b><span class="sub">{d.grade ? 'out of 20' : d.sick ? 'You were ill. No grade.' : 'No plan that day, so no grade.'}</span></p>{d.report && <Verdict d={d} />}</Card><Button wide to={`#/plan/${d.day}`}>See the whole day</Button></div><div class="stack">{d.grade && <GradeCard d={d} />}<MoneyToday d={d} /></div></div>}</div>; }}</Ready>;
}
const news = (r: WeekView['verdicts'][number]['report']): string[] => r.evidence.slice(0, 2).filter((e) => !r.advice.includes(fact(e))).map((e) => `${e.label}: ${fact(e)}`);
function Trust({ v }: { v: WeekView['verdicts'] }) {
  return <ul class="says">{v.map(({ agent, report }) => { /** A score needs a week of facts. */ const sure = report.knowledge > 1; return <li key={agent}><a href={`#/${agent}`} class={`t-${agent}`}><Medal who={agent} size={54} progress={sure ? report.score / 100 : 0} state={!sure ? 'calm' : report.score >= 75 ? 'proud' : report.score < 35 ? 'worried' : 'calm'} /><div class="grow"><p class="line"><b class="grow">{NAME[agent]}</b><Tag tone={agent} icon={ARROW[sure ? report.trend : 'unknown']}>{sure && <span class="num">{Math.round(report.score)}</span>}<span class="hide">{sure ? ` of 100, ${SAID[report.trend]}` : SAID.unknown}</span></Tag></p><p class="sub">{report.advice}</p>{/* A number already in the sentence is not said twice. */ news(report).length > 0 && <p class="small">{news(report).join('. ')}</p>}</div></a></li>; })}</ul>;
}
function WeekReport({ until }: { until?: string | undefined }) {
  const v = useView('week', until ? { until } : {});
  return <Ready of={v}>{(d) => <div class="stack"><Head title={d.title} left={d.hasBefore} right={d.hasNext} onLeft={() => go(`#/reports/week/${addDay(d.until, -7)}`)} onRight={() => go(`#/reports/week/${addDay(d.until, 7)}`)} />
    {d.empty ? <Card><Empty icon="chart" tone="zeus" title="Nothing told this week" text="Tell one day and the drawing starts." /></Card> : <div class="cols"><div class="stack">
      <Average value={d.average} before={d.before} of="week" missing={d.missing} />
      <Card><Figure title="Grades" table={{ head: ['Day', 'Grade'], rows: d.bars.map((b) => [b.day.split('-').reverse().slice(0, 2).join('/'), b.grade ?? (b.sick ? 'ill' : 'none')]) }}><Bars tones={['zeus']} max={20} values height={170} show={gradeText} bars={d.bars.map((b) => ({ label: b.label, values: [b.grade], strong: b.today, to: b.told ? () => go(`#/reports/day/${b.day}`) : undefined }))} {...(d.average !== null ? { line: { value: d.average, name: `average ${gradeText(d.average)}` } } : {})} /></Figure></Card>
      <Card title="What each one says"><Trust v={d.verdicts} /></Card>
    </div><div class="stack">
      <Card><Figure title="Where the time went" table={{ head: ['', 'This week', d.running ? 'Same days before' : 'Week before'], rows: d.minutes.map((m) => [NAME[m.agent], spell(m.now), spell(m.before)]) }} {...(d.hasBefore && d.minutes.some((x) => x.before > 0) ? { note: d.running ? 'Grey: the same days last week.' : 'Grey: the week before.' } : {})}><ul class="twin">{d.minutes.map((m) => { const top = Math.max(1, ...d.minutes.flatMap((x) => [x.now, x.before])), past = d.hasBefore && d.minutes.some((x) => x.before > 0); return <li key={m.agent} class={`t-${m.agent}`}><span class="line"><b class="grow">{NAME[m.agent]}</b><span class="num"><b>{spell(m.now)}</b>{past && <small> was {spell(m.before)}</small>}</span></span><i class={m.now ? '' : 'none'} style={{ width: `${(100 * m.now) / top}%` }} />{past && m.before > 0 && <i class="old" style={{ width: `${(100 * m.before) / top}%` }} />}</li>; })}</ul></Figure></Card>
      <Card><Figure title="Sleep" table={{ head: ['Night', 'Hours'], rows: d.sleep.map((s) => [s.day.split('-').reverse().slice(0, 2).join('/'), s.hours === null ? '' : Math.round(s.hours * 10) / 10]) }}><Bars tones={['zeus']} max={11} values height={150} show={(h) => (Math.round(h * 10) / 10).toString()} bars={d.sleep.map((s) => ({ label: s.label, values: [s.hours] }))} line={{ value: 8, name: '8 hours' }} /></Figure></Card>
      <Card title="Bad habits">{d.habits.length ? <ul class="meters">{d.habits.slice(0, 5).map((h) => <li key={h.name} class="t-bad"><span class="line"><b class="grow">{h.name}</b><span class="num">{h.times} {h.times === 1 ? 'time' : 'times'}</span></span><Bar value={h.times / Math.max(7, d.habits[0]!.times)} tone="bad" /></li>)}</ul> : <p class="line"><Icon name="check" />None this week. Bravo.</p>}</Card>
      {d.conditions.length > 0 && <Card title="What Zeus decided"><ul class="says small-faces">{d.conditions.slice(0, 3).map((c) => <li key={c.agent + c.why}><a href={`#/${c.agent}`} class={`t-${c.agent}`}><Medal who={c.agent} size={40} /><p class="grow">{c.why}</p></a></li>)}</ul></Card>}
    </div></div>}</div>}</Ready>;
}
function MonthReport({ month }: { month?: string | undefined }) {
  const v = useView('month', month ? { month } : {}), step = (m: string, n: number) => { const d = new Date(`${m}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
  return <Ready of={v}>{(d: MonthView) => { const m = d.from.slice(0, 7); return <div class="stack"><Head title={d.title} left={d.hasBefore} right={d.hasNext} onLeft={() => go(`#/reports/month/${step(m, -1)}`)} onRight={() => go(`#/reports/month/${step(m, 1)}`)} />
    {d.empty ? <Card><Empty icon="chart" tone="zeus" title="Nothing told this month" text="Tell one day and the drawing starts." /></Card> : <div class="cols mix"><div class="stack">
      <Average value={d.average} before={d.before} of="month" missing={d.missing} />
      <Card title="Every day" end={<span class="small">Deeper is better</span>}><Month days={d.days} onPick={(day) => go(`#/reports/day/${day}`)} /></Card>
      <Card tone="zeus" class="lead"><p class="line"><Medal who="zeus" size={56} /><span><small class="label">The big decision</small><b class="advice block">{d.decision}</b></span></p></Card>
      {d.records.length > 0 && <Card title="Records"><ul class="ticks">{d.records.map((r) => <li key={r}><Icon name="trophy" size={18} />{r}</li>)}</ul></Card>}
      <Card class="late" title="How your grade is shared"><ul class="meters">{AGENTS.map((a) => <li key={a}><span class="line"><span class="grow">{NAME[a]}</span><b class="num">{Math.round(d.weights[a] * 100)}%</b></span><Bar value={d.weights[a]} tone={a} /></li>)}</ul><Button kind="plain" icon="scale" to="#/settings/weights">Change the weights</Button></Card>
    </div><div class="stack">
      <Card title="Progress"><ul class="says small-faces">{d.progress.map((p) => <li key={p.agent}><a href={`#/${p.agent}`} class={`t-${p.agent}`}><Medal who={p.agent} size={44} /><p class="grow">{p.text}</p><Tag tone={p.agent} icon={ARROW[p.trend]}><span class="hide">{SAID[p.trend]}</span></Tag></a></li>)}</ul></Card>
      <Card><Figure title="Hours, week by week" legend={AGENTS.map((a) => ({ name: NAME[a], tone: a }))} table={{ head: ['Week of', ...AGENTS.map((a) => NAME[a])], rows: d.weeks.map((w) => [w.label, ...AGENTS.map((a) => spell(w.minutes[a]))]) }}><Bars piled time tones={[...AGENTS]} names={AGENTS.map((a) => NAME[a])} height={190} show={(x) => spell(Math.round(x))} bars={d.weeks.map((w) => ({ label: w.label, values: AGENTS.map((a) => w.minutes[a]) }))} /></Figure></Card>
      {d.index.length > 1 && <Card><Figure title="Natural testosterone index" table={{ head: ['Week', 'Index'], rows: d.index.map((x) => [x.day.split('-').reverse().slice(0, 2).join('/'), x.value]) }} note="Estimate, not a blood test."><Line tone="hercules" min={0} max={100} height={120} show={(x) => String(Math.round(x))} dots={d.index.map((x) => ({ label: x.day.split('-').reverse().slice(0, 2).join('/'), value: x.value }))} /></Figure></Card>}
    </div></div>}</div>; }}</Ready>;
}
export function ReportsScreen({ span, at }: { span?: string | undefined; at?: string | undefined }) {
  const now = (SPANS.find(([s]) => s === span)?.[0] ?? 'week');
  return <><header class="top"><div><h1>Reports</h1></div></header><div class="stack"><Segmented label="How long" value={now} options={SPANS} onInput={(s) => go(`#/reports/${s}`)} />{now === 'day' ? <DayReport day={at} /> : now === 'week' ? <WeekReport until={at} /> : <MonthReport month={at} />}</div></>;
}
