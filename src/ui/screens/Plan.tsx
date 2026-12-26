// The plan: seven days, then one day hour by hour, planned beside real.
import { useState } from 'preact/hooks';
import type { DayView, Line } from '../../app/views/day.ts';
import { act, useView } from '../hooks.ts';
import { addDay, make, newKey, save, SUBJECT_LIST } from '../forms.ts';
import type { Subject } from '../../core/model/kinds.ts';
import { Button, Card, Chip, DayField, Empty, hhmm, Icon, NumberField, Ready, Round, Say, Sheet, Tag, TextField, TimeField, type IconName } from '../kit/index.tsx';
import { Timetable } from '../kit/Timetable.tsx';
import { BlockSheet, draftOf, fresh, type Draft } from './Block.tsx';
import { gradeText, QuestSheet } from './Home.tsx';
import { GradeCard, Verdict } from './Tell.tsx';
import type { Quest } from '../../app/views/home.ts';
import { once } from '../say.ts';

const LETTER = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const weekdayOf = (day: string): string => LETTER[new Date(`${day}T12:00:00Z`).getUTCDay()]!;
/** Seven days around the one I look at. Under each one, its grade. */
function Strip({ day, today }: { day: string; today: string }) {
  const known = useView('days').data?.days ?? [], first = addDay(day <= today && addDay(day, 3) > addDay(today, 1) ? addDay(today, 1) : addDay(day, 3), -6);
  return <nav class="days" aria-label="Days">{Array.from({ length: 7 }, (_, i) => addDay(first, i)).map((x) => { const g = known.find((k) => k.day === x); return <a key={x} href={`#/plan/${x}`} aria-current={x === day ? 'date' : undefined}><span>{x === today ? 'Today' : weekdayOf(x)} </span><b class="num">{Number(x.slice(8))}</b>{g?.grade != null && <span class="hide">, grade </span>}<i class="num">{g?.grade != null ? gradeText(g.grade) : g?.sick ? <Icon name="sick" size={14} /> : ''}</i></a>; })}</nav>;
}
type What = 'event' | 'exam' | 'task' | 'anki' | null;
const ADD: [What | 'block', string, IconName, string][] = [['block', 'Something I did', 'check', 'zeus'], ['event', 'Appointment', 'clock', 'plain'], ['task', 'Homework', 'doc', 'job'], ['exam', 'Exam', 'school', 'job']];
export function EventForm({ day, onDone, edit }: { day: string; onDone: () => void; edit?: { key: string; title: string; day: string; start: number; end: number } }) {
  const [title, setTitle] = useState(edit?.title ?? ''), [on, setOn] = useState<string | null>(edit?.day ?? day), [start, setStart] = useState<number | null>(edit?.start ?? 840), [end, setEnd] = useState<number | null>(edit?.end ?? 900), ok = title.trim() && on && start !== null && end !== null && end > start;
  return <div class="stack"><TextField label="What" value={title} onInput={setTitle} placeholder="Dentist" focus /><DayField label="Day" value={on} onInput={setOn} /><div class="pair"><TimeField label="From" value={start} onInput={(v) => { setStart(v); if (v !== null && (end === null || end <= v)) setEnd(v + 60); }} /><TimeField label="To" value={end} onInput={setEnd} /></div><Button kind="primary" tone="zeus" large wide disabled={!ok} onClick={() => void save(make('fixedEvent', edit?.key ?? newKey(), { day: on!, start: start!, end: end!, title: title.trim() }), edit ? 'Saved. The plan follows.' : 'Added. The plan follows.').then((x) => x && onDone())}>{edit ? 'Save' : 'Add'}</Button></div>;
}
export function ExamForm({ subject, day, onDone, edit }: { subject?: Subject; day: string; onDone: () => void; edit?: { key: string; title: string; day: string; start: number | null; coefficient: number; concepts: string[] } }) {
  const [s, setS] = useState<Subject>(subject ?? 'maths'), job = useView('job').data, [title, setTitle] = useState(edit?.title ?? ''), [on, setOn] = useState<string | null>(edit?.day ?? addDay(day, 14)), [start, setStart] = useState<number | null>(/* never an hour I did not choose */ edit?.start ?? null), [weight, setWeight] = useState<number | null>(edit?.coefficient ?? 1), [on2, set2] = useState<string[]>(edit?.concepts ?? []), concepts = job?.subjects.find((x) => x.subject === s)?.concepts ?? [];
  return <div class="stack">{!edit && <div class="chips" role="group" aria-label="Subject">{SUBJECT_LIST.map(([id, n]) => <Chip key={id} tone="job" on={s === id} onClick={() => { setS(id); set2([]); }}>{n}</Chip>)}</div>}<TextField label="Name" value={title} onInput={setTitle} placeholder="Mechanics test" /><div class="pair"><DayField label="Day" value={on} onInput={setOn} /><TimeField label="Starts at" value={start} onInput={setStart} /></div><NumberField label="Coefficient" value={weight} onInput={setWeight} min={0} max={100} />
    {concepts.length > 0 && <div class="field"><span class="label">What is in it?</span><div class="chips">{concepts.map((c) => <Chip key={c.key} tone="job" on={on2.includes(c.key)} onClick={() => set2(on2.includes(c.key) ? on2.filter((x) => x !== c.key) : [...on2, c.key])}>{c.title}</Chip>)}</div><span class="hint">Nothing chosen: everything seen so far.</span></div>}
    <Button kind="primary" tone="job" large wide disabled={!on} onClick={() => void save(make('exam', edit?.key ?? newKey(), { subject: s, title: title.trim() || 'Exam', day: on!, start, coefficient: weight ?? 1, concepts: on2 }), edit ? 'Saved' : 'Added. The plan follows.').then((x) => x && onDone())}>{edit ? 'Save' : 'Add'}</Button></div>;
}
export function TaskForm({ subject, day, onDone }: { subject?: Subject; day: string; onDone: () => void }) {
  const [s, setS] = useState<Subject>(subject ?? 'maths'), [title, setTitle] = useState(''), [due, setDue] = useState<string | null>(addDay(day, 2)), [minutes, setMinutes] = useState<number | null>(null);
  return <div class="stack"><div class="chips" role="group" aria-label="Subject">{SUBJECT_LIST.map(([id, n]) => <Chip key={id} tone="job" on={s === id} onClick={() => setS(id)}>{n}</Chip>)}</div><TextField label="What" value={title} onInput={setTitle} placeholder="Exercises 4 to 9" focus /><div class="pair"><DayField label="For" value={due} onInput={setDue} /><NumberField label="Time" unit="min" whole value={minutes} onInput={setMinutes} placeholder="I will guess" min={1} max={6000} /></div><Button kind="primary" tone="job" large wide disabled={!title.trim()} onClick={() => void save(make('studyTask', newKey(), { subject: s, title: title.trim(), due, minutes }), 'Added. The plan follows.').then((x) => x && onDone())}>Add</Button></div>;
}
export function PlanScreen({ day }: { day?: string | undefined }) {
  const v = useView('day', day ? { day } : {}), [quest, setQuest] = useState<Quest | null>(null), [draft, setDraft] = useState<Draft | null>(null), [menu, setMenu] = useState(false), [form, setForm] = useState<What>(null);
  return <Ready of={v}>{(d: DayView) => {
    const open = (l: Line, planned: boolean) => { if (!planned) setDraft(draftOf(l, d.day)); else setQuest({ ...l, index: Number(l.key.split('/').at(-1)), xp: 0 }); }, both = !d.future && (d.real.length > 0 || d.day <= d.today), live = quest && d.planned.find((p) => p.key === quest.key), done = d.planned.filter((l) => !l.rest);
    return <div class="plan"><header class="top"><div><p class="small">{d.date}</p><h1>{d.name}</h1></div>{d.day === d.today && !d.told && <Button icon="refresh" onClick={() => void act({ do: 'replan' }, 'New plan')}>Replan</Button>}<Round icon="plus" tone="zeus" label="Add" onClick={() => setMenu(true)} /></header>
      <div class="stack"><Strip day={d.day} today={d.today} />
        {d.plan?.changed && <Say from="none"><p class="line"><Icon name="spark" />New plan: {d.plan.changed}.</p></Say>}
        {d.plan && d.plan.orders.length > 0 && <Say from="none"><p class="small">Zeus decided</p>{once(d.plan.orders.slice(0, 3).map((o) => o.why)).map((x) => <p key={x}>{x}</p>)}</Say>}
        <div class="cols wide-left"><Card>
          {d.planned.length || d.real.length || d.busy.length ? <>{both ? <div class="heads"><span>Planned</span><span>Real {d.real.length === 0 && <small>tap to add</small>}</span></div> : <div class="line"><b class="grow">Planned</b><Tag icon="moon">Lights out {d.bed !== null ? hhmm(d.bed) : hhmm(d.me.bed)}</Tag></div>}<Timetable d={d} onOpen={open} {...(both ? { onAdd: (start: number) => setDraft(fresh(d.day, start)) } : { only: 'plan' as const })} /></> : <Empty icon="plan" title={d.future ? 'Not planned yet' : 'Nothing here'} text={d.future ? 'Zeus plans a day the evening before.' : 'No plan, and nothing told.'}>{!d.future && <Button kind="primary" tone="zeus" to={`#/tell/${d.day}`}>Tell this day</Button>}</Empty>}
        </Card>
          <div class="stack">{d.grade && !d.grade.soFar ? <GradeCard d={d} title={`Grade ${gradeText(d.grade.value)}`} /> : !d.future && done.length > 0 && <Card title="So far"><p class="line"><b class="big num">{done.filter((l) => l.done >= 0.95).length}</b><span class="sub">of {done.length} done</span></p></Card>}{d.report && <Card><Verdict d={d} /></Card>}{!d.future && !d.told && <Button kind="primary" tone="zeus" large wide icon="spark" to={d.day === d.today ? '#/tell' : `#/tell/${d.day}`}>Tell this day</Button>}{d.told && <Button wide to={`#/tell/${d.day}`}>Open what I told</Button>}</div>
        </div></div>
      <Sheet open={menu} onClose={() => setMenu(false)} title="Add"><div class="list">{ADD.map(([what, name, icon, tone]) => <button type="button" key={name} class="row" onClick={() => { setMenu(false); if (what === 'block') setDraft(fresh(d.future ? d.today : d.day, d.minute ?? 840)); else setForm(what); }}><span class={`dot-icon t-${tone}`}><Icon name={icon} /></span><div class="main"><b>{name}</b></div><Icon name="right" size={18} class="go" /></button>)}</div></Sheet>
      <Sheet open={form !== null} onClose={() => setForm(null)} title={form === 'event' ? 'Appointment' : form === 'exam' ? 'Exam' : 'Homework'}>{form === 'event' ? <EventForm day={d.day < d.today ? d.today : d.day} onDone={() => setForm(null)} /> : form === 'exam' ? <ExamForm day={d.today} onDone={() => setForm(null)} /> : form === 'task' ? <TaskForm day={d.today} onDone={() => setForm(null)} /> : null}</Sheet>
      {d.future ? <Sheet open={quest !== null} onClose={() => setQuest(null)} title={live?.title ?? ''}>{live && <div class="stack"><p class="line wrap"><Tag tone={live.tone} icon="clock">{hhmm(live.start)} to {hhmm(live.end)}</Tag></p>{live.sub && <p class="mid">{live.sub}</p>}{live.why && <Say from="none">{live.why}</Say>}</div>}</Sheet> : <QuestSheet q={live ? { ...quest!, ...live } : null} day={d.day} onClose={() => setQuest(null)} />}
      <BlockSheet draft={draft} onClose={() => setDraft(null)} />
    </div>;
  }}</Ready>;
}
