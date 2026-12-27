// Tell my day: write or dictate, tap what is quick, look at what Zeus understood, then the grade.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { DayView, Line } from '../../app/views/day.ts';
import { act, buzz, useView, useWide } from '../hooks.ts';
import { activityName, addDay, euro, SUBJECT_LIST } from '../forms.ts';
import { Bar, Button, Card, Chip, Dot, Empty, Field, hhmm, Icon, Medal, minutesFrom, More, Moods, Ready, Round, Say, Scale, Segmented, Stepper, Tag, Toggle, type IconName } from '../kit/index.tsx';
import { Falls } from '../kit/Chart.tsx';
import { Timetable } from '../kit/Timetable.tsx';
import { spell } from '../forms.ts';
import { BlockSheet, draftOf, ExamHour, fresh, type Draft } from './Block.tsx';
import { iconOf, ZeusGrade } from './Home.tsx';

const HABIT_ICON: Record<string, IconName> = { alcohol: 'glass', scrolling: 'phone', masturbation: 'drop', 'video-games': 'pad', 'late-wake': 'sun', 'late-bed': 'moon' };
export const habitIcon = (h: string): IconName => HABIT_ICON[h] ?? 'alert';
const keep = { get: (day: string): string => { try { return localStorage.getItem(`olympus/draft/${day}`) ?? ''; } catch { return ''; } }, set: (day: string, v: string) => { try { if (v) localStorage.setItem(`olympus/draft/${day}`, v); else localStorage.removeItem(`olympus/draft/${day}`); } catch { /* full: the text is still on the screen */ } } };

/** What I am typing is never lost: not by a closed app, not by a full disk. */
export function Composer({ day, again, part, hint }: { day: string; again: boolean; /** Only a piece of the day: it never closes it. */ part?: boolean; hint?: string }) {
  const [text, set] = useState(() => keep.get(day)), [busy, setBusy] = useState(false), ref = useRef<HTMLTextAreaElement>(null), wide = useWide(); useEffect(() => { set(keep.get(day)); if (wide && !again) ref.current?.focus(); }, [day]);
  const now = useRef(text); now.current = text; const type = (v: string) => { now.current = v; set(v); keep.set(day, v); }, send = async () => { if (!text.trim() || busy) return; setBusy(true); const done = await act({ do: 'tell', day, text: text.trim(), ...(part ? { closes: false } : {}) }); setBusy(false); if (done) { /* what I typed while it was leaving stays */ const more = now.current !== text; type(more ? now.current.startsWith(text) ? now.current.slice(text.length).trimStart() : now.current : ''); buzz(20); if (!more) ref.current?.blur(); } };
  return <form class="compose" onSubmit={(e) => { e.preventDefault(); void send(); }}><label class="hide" for="told">My day</label><textarea id="told" ref={ref} class="input" value={text} rows={again ? 2 : 4} maxLength={20_000} placeholder={again ? 'Something to add?' : hint ?? 'Up at 8. Maths from 9 to 11. Gym 1 h, bench 3x8 at 60 kg. Lunch with Tom...'} onInput={(e) => type(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(); } }} />
    <div class="line"><p class="small grow">{text ? (wide ? '⌘ Enter to send' : '') : 'Any order. English or French. Dictation works.'}</p><Button kind="primary" tone="zeus" icon="up" submit busy={busy} disabled={!text.trim()}>Send</Button></div></form>;
}
function TimeTap({ label, icon, value, target, now = false, day, name }: { label: string; icon: IconName; value: number | null; target: number; now?: boolean; day: string; name: 'wake' | 'bed' }) {
  return <div class="field"><label class="label line" for={`tap-${name}`}><Icon name={icon} size={16} />{label}</label><input id={`tap-${name}`} class={`input num ${value === null ? 'blank' : ''}`} type="time" step={300} value={value === null ? '' : hhmm(value)} onChange={(e) => { const v = minutesFrom(e.currentTarget.value); void act({ do: 'quick', day, tap: { [name]: v } }); }} />{value === null && <button type="button" class="chip" onClick={() => void act({ do: 'quick', day, tap: { [name]: target } })}>{hhmm(target)}, {now ? 'now' : 'as planned'}</button>}</div>;
}
const PROTEIN = [['low', 'Low'], ['ok', 'Enough'], ['high', 'High']] as const;
function Quick({ d }: { d: DayView }) {
  const tap = (t: Parameters<typeof act>[0] extends infer A ? (A extends { do: 'quick'; tap: infer T } ? T : never) : never) => void act({ do: 'quick', day: d.day, tap: t }), count = (h: string) => Math.max(d.tapped[h] ?? 0, d.slips.find((s) => s.habit === h)?.times ?? 0),
    bed = d.bed ?? d.me.bed, /** The planned hour is already behind me. */ late = d.minute !== null && d.minute > bed;
  return <Card title="Quick taps"><div class="stack">
    <Moods value={d.mood} onInput={(mood) => tap({ mood })} />
    <div class="pair"><TimeTap label="Got up" icon="sun" value={d.wake} target={d.me.wake} day={d.day} name="wake" /><TimeTap label="Going to bed" icon="moon" value={d.wentToBed} target={late ? Math.round(d.minute! / 5) * 5 : bed} now={late} day={d.day} name="bed" /></div>
    <Field label="Bad habits">{() => <div class="habits">{d.habits.filter((h) => h.key !== 'alcohol').map((h) => { const n = count(h.key); return <div key={h.key} class={`habit ${n ? 'on' : ''}`}><button type="button" class="add" aria-label={`${h.name}: ${n}. Add one`} onClick={() => { buzz(); tap({ habit: { key: h.key, times: n + 1 } }); }}>{n === 0 && <Icon name={habitIcon(h.key)} size={20} />}<span class="what"><span class="cut">{h.name}</span>{n > 0 && <span class="n num">×{n}</span>}</span></button>{n > 0 && <Round bare icon="minus" size={18} label={`One less: ${h.name}`} onClick={() => tap({ habit: { key: h.key, times: n - 1 } })} />}</div>; })}</div>}</Field>
    <div class="line"><Icon name="glass" /><b class="grow">Drinks</b><Stepper label="Drinks" value={d.drinks ?? 0} max={30} onInput={(drinks) => tap({ drinks })} /></div>
    <Field label="Food" hint="1 is junk, 5 is perfect">{() => <Scale label="Food, 1 to 5" tone="hercules" value={d.food} onInput={(food) => tap({ food })} />}</Field>
    <Field label="Protein">{() => <Segmented label="Protein" value={(d.protein ?? '') as 'ok'} options={PROTEIN} onInput={(protein) => tap({ protein })} />}</Field>
    <Toggle label="I'm ill" sub="No grade. Rest comes first." icon="sick" on={d.sick} onInput={(sick) => tap({ sick })} />
  </div></Card>;
}
/** An answered question stays in its place, with my answer marked: nothing jumps under a fast finger, and a wrong tap is repaired by a second one. */
function Asked({ d }: { d: DayView }) {
  const say = (v: number | string | boolean, key: string) => { buzz(); void act({ do: 'answer', day: d.day, key, value: v }); }, asked = useRef(new Set<string>()), [other, setOther] = useState<string | null>(null);
  for (const q of d.questions) if (q.answered === null) asked.current.add(q.key); const shown = d.questions.filter((q) => asked.current.has(q.key)), left = shown.filter((q) => q.answered === null).length;
  if (!shown.length) return null;
  return <Card title={left === 0 ? 'Thank you' : left < shown.length ? `${left} left` : left === 1 ? 'One quick question' : `${left} quick questions`} tone="zeus">{shown.map(({ key, q, about, answered }) => { const at = about ? ` at ${hhmm(about.start)}` : '';
    const text = q.ask === 'minutes' ? `${about?.title}${at}: how long?` : q.ask === 'activity' ? `What was ${about?.words ? `"${about.words}"` : 'this'}${at}?` : q.ask === 'subject' ? `Which subject${at}?` : q.ask === 'slip' ? `"${q.quote}": a bad habit (${d.habits.find((h) => h.key === q.habit)?.name.toLowerCase() ?? q.habit})?` : q.ask === 'wake' ? 'When did you get up?' : q.ask === 'bed' ? 'When do you go to bed?' : q.ask === 'done' ? `${q.title}: done?` : q.ask === 'habit' ? `${d.habits.find((h) => h.key === q.habit)?.name ?? q.habit}: how many times?` : '';
    const options: [number | string | boolean, string][] = q.ask === 'minutes' ? q.options.map((m) => [m, spell(m)]) : q.ask === 'activity' ? q.options.map((a) => [a, activityName(a)]) : q.ask === 'subject' ? SUBJECT_LIST : q.ask === 'slip' ? [[true, 'Yes'], [false, 'Not me']] : q.ask === 'wake' || q.ask === 'bed' ? q.options.map((m) => [m, hhmm(m)]) : q.ask === 'done' ? [[1, 'Yes'], [0.5, 'Half'], [0, 'No']] : q.options.map((n, i) => [n, n === 0 ? 'None' : i === q.options.length - 1 ? `${n} or more` : String(n)]);
    return <div key={key} class={answered === null ? 'ask' : 'ask said'} role="group" aria-label={text}><p>{text}</p>{other === key && (q.ask === 'wake' || q.ask === 'bed') ? <input class="input num" type="time" aria-label={text} autoFocus onChange={(e) => { const v = minutesFrom(e.currentTarget.value); if (v !== null) { say(v, key); setOther(null); } }} /> : other === key && q.ask === 'minutes' ? <form class="line" onSubmit={(e) => { e.preventDefault(); const v = Math.round(Number(new FormData(e.currentTarget).get('minutes'))); if (v >= 1 && v <= 900) { say(v, key); setOther(null); } }}><input class="input num grow" name="minutes" inputMode="numeric" autoComplete="off" aria-label={`${text} In minutes`} placeholder="Minutes" autoFocus /><Button kind="primary" tone="zeus" submit>OK</Button></form> : <div class="chips">{options.map(([v, t]) => <Chip key={String(v)} tone="zeus" on={answered === v} onClick={() => { if (answered !== v) say(v, key); }}>{t}</Chip>)}{answered !== null && !options.some(([v]) => v === answered) && <Chip tone="zeus" on onClick={() => setOther(key)}>{typeof answered === 'number' ? (q.ask === 'minutes' ? spell(answered) : hhmm(answered)) : String(answered)}</Chip>}{(q.ask === 'wake' || q.ask === 'bed' || q.ask === 'minutes') && <Chip onClick={() => setOther(key)}>Other</Chip>}</div>}</div>; })}</Card>;
}
/** Money's word of the evening, brought by Zeus: what came in today, one advice, one new idea. Only when I sell something. */
export function MoneyToday({ d }: { d: DayView }) {
  const m = useView('money').data; if (!m || (!m.businesses.length && !m.loose.length) || d.calm || d.sick || d.day < addDay(d.today, -1)) return null;
  const mine = [...m.businesses.flatMap((b) => b.entries), ...m.loose].filter((e) => e.day === d.day), gain = mine.reduce((s, e) => s + (e.type === 'revenue' ? e.cents : -e.cents), 0), advice = m.head.report.advice, idea = m.ideas.find((i) => !advice.includes(i.title));
  return <Card title="Money's advice"><ul class="says"><li><a href="#/money" class="t-money"><Medal who="money" size={54} /><div class="grow">{mine.length > 0 && <p><b class="num">{gain > 0 ? '+' : ''}{euro(gain)} {d.day === d.today ? 'today' : 'that day'}</b></p>}<p class="sub">{advice}</p>{idea && <p class="small">New idea: {idea.title}</p>}</div></a></li></ul></Card>;
}
/** Bad habits first: one tap removes a false one before it costs anything. */
export function Slips({ d }: { d: DayView }) {
  // Ill, I sleep when I can: that is care, not a bad habit.
  const read = d.slips.filter((s) => !d.sick || !s.habit.startsWith('late-'));
  return read.length ? <Card title="Bad habits I read">{read.map((s) => <div key={s.habit} class="slip"><Dot icon={habitIcon(s.habit)} tone="bad" /><div class="grow"><b>{s.name}{s.times > 1 ? ` ×${s.times}` : ''}</b><br /><q>{s.quote}</q></div><Button onClick={() => void act({ do: 'not-me', day: d.day, habit: s.habit }, 'Removed')}>Not me</Button></div>)}</Card> : null;
}
export function Understood({ d, onDraft }: { d: DayView; onDraft: (b: Draft) => void }) {
  const open = (l: Line) => onDraft(draftOf(l, d.day)), said = d.texts;
  return <Card title={d.sealed ? 'My day' : said.length ? 'Here is what I understood' : 'Already on your day'} end={<Round icon="plus" label="Add a line" onClick={() => onDraft(fresh(d.day, d.real.at(-1)?.end ?? d.minute ?? 840))} />}>
    {d.facts.length > 0 && <p class="line wrap">{d.facts.map((f) => <Tag key={f}>{f}</Tag>)}</p>}
    {d.real.length ? <><Timetable d={d} only="real" onOpen={open} onAdd={(start) => onDraft(fresh(d.day, start))} /><p class="small">Drag a line to move it. Tap it to change it. Stripes: I guessed the time.</p></> : <Empty icon="clock" title="No activity yet" text="Add one with +." />}
    {d.unknown.length > 0 && <div class="stack tight unknown"><b class="line"><Icon name="alert" size={18} />Words I did not understand</b>{d.unknown.map((u) => <div key={u} class="line"><q class="grow sub">{u}</q><Button onClick={() => onDraft(fresh(d.day, d.real.at(-1)?.end ?? 840, { title: u.slice(0, 300) }))}>Explain</Button></div>)}</div>}
    {said.length > 0 && <More title={`What I wrote (${said.length})`}><div class="stack tight">{said.map((t) => <Written key={t.key} t={t} day={d.day} />)}</div></More>}
  </Card>;
}
function Written({ t, day }: { t: { key: string; text: string }; day: string }) {
  const [edit, set] = useState<string | null>(null);
  return edit === null ? <div class="line"><p class="grow sub">{t.text}</p><Round bare icon="pencil" label="Change this text" onClick={() => set(t.text)} /></div>
    : <div class="stack tight"><textarea class="input" aria-label="My text" value={edit} onInput={(e) => set(e.currentTarget.value)} /><div class="line"><Button kind="danger" onClick={() => void act({ do: 'rewrite', day, key: t.key, text: '' }, 'Text deleted')}>Delete</Button><span class="grow" /><Button onClick={() => set(null)}>Cancel</Button><Button kind="primary" tone="zeus" onClick={() => void act({ do: 'rewrite', day, key: t.key, text: edit }, 'Read again').then((ok) => ok && set(null))}>Save</Button></div></div>;
}
export function Verdict({ d }: { d: DayView }) {
  if (!d.report) return null; const l = ([['trophy', 'Best thing', d.report.win, 'life'], ['alert', 'Main problem', d.report.problem, 'hercules'], ['spark', 'Order for tomorrow', d.report.order, 'zeus']] as const).filter((x) => x[2]);
  return <div class="verdicts">{l.map(([icon, name, text, tone]) => <div key={name} class="verdict"><Dot icon={icon} tone={tone} /><p><small>{name}</small><b>{text}</b></p></div>)}</div>;
}
export function GradeCard({ d, title }: { d: DayView; title?: string }) {
  return d.grade && <Card title={title ?? 'Where the points went'} end={<span class="small">out of 20</span>}><Falls falls={d.grade.falls} value={d.grade.value} icon={(f) => (f.kind === 'habit' ? 'alert' : iconOf({ activity: d.planned.find((p) => f.label.startsWith(p.title))?.activity ?? 'other' }))} />{d.grade.advice !== null && <div class="stack tight" style={{ marginTop: '.9rem' }}><Followed name="Tasks done" v={d.grade.objectives} /><Followed name="Advice followed" v={d.grade.advice} /></div>}</Card>;
}
const Followed = ({ name, v }: { name: string; v: number }) => <div><p class="line"><span class="grow sub">{name}</span><b class="num">{Math.round(v * 100)}%</b></p><Bar value={v} tone="zeus" /></div>;
const WHY: Record<string, [string, string]> = { sick: ['No grade today', 'You are ill. Rest comes first, the plan stays light.'], 'after-distress': ['No grade today', 'Yesterday was very hard. What you did today is enough. 3114 answers day and night.'], 'no-plan': ['No grade for this day', 'I had no plan ready. Open me once in the morning and I have one. Your XP still counts.'], 'no-log': ['No grade yet', 'Tell this day to get one.'], 'nothing-understood': ['No grade yet', 'I understood nothing in this text. Add a line by hand.'] };
/** A hard moment. No grade, no pressure, a number to call. */
/** One kind sentence: for a friend in danger, or a day without food. The grade and the rest of the day stay as they are. */
const Cared = ({ d }: { d: DayView }) => d.care === null ? null : d.care === 'friend' ? <section class="card soothe"><div class="stack"><p><b>Your friend matters, and so do you.</b></p><p>Do not carry this alone. Tell an adult you trust. The 3114 is free, day and night, also when you worry for someone. If the danger is now: 15 or 112.</p><Button kind="primary" tone="zeus" large wide to="tel:3114" icon="phone">Call 3114</Button></div></section> : <section class="card soothe"><p><b>Eat something, even small.</b> Your body needs it. If eating is hard these days, tell someone you trust.</p></section>;
const Calm = ({ lines }: { lines: readonly string[] }) => <section class="card soothe"><div class="stack"><Medal who="zeus" size={92} state="calm" />{lines.map((l) => <p key={l}>{l}</p>)}<Button kind="primary" tone="zeus" large wide to="tel:3114" icon="phone">Call 3114</Button></div></section>;

export function TellScreen({ day }: { day?: string | undefined }) {
  const v = useView('day', day ? { day } : {}), [draft, setDraft] = useState<Draft | null>(null), [change, setChange] = useState(false), wide = useWide();
  return <Ready of={v}>{(d) => {
    const said = d.texts.length > 0 || d.real.length > 0, /** I wrote something. A task ticked during the day is not a story yet: the box still comes first. */ wrote = d.texts.length > 0 || d.told, waiting = d.questions.filter((q) => q.answered === null).length, seal = async () => { buzz(25); if (!d.told) await act({ do: 'close', day: d.day }); await act({ do: 'seal', day: d.day }); setChange(false); scrollTo({ top: 0, behavior: 'smooth' }); };
    const showGrade = d.told && d.sealed && !change, name = d.name === 'Today' ? 'my day' : d.name.toLowerCase();
    const head = <header class="top"><div><p class="small">{d.date}</p><h1>{showGrade ? 'My day' : `Tell ${name}`}</h1></div>{showGrade && <Round icon="pencil" label="Change something" onClick={() => setChange(true)} />}<Round icon="left" label="The day before" to={`#/tell/${addDay(d.day, -1)}`} />{d.day < d.today && <Round icon="right" label="The day after" to={`#/tell/${addDay(d.day, 1)}`} />}</header>;
    const sheet = <BlockSheet draft={draft} onClose={() => setDraft(null)} />;
    if (d.future) return <>{head}<Card><Empty icon="plan" title="Not yet" text="This day is still to come."><Button to="#/tell">Today</Button></Empty></Card></>;
    if (d.calm) return <>{head}<div class="stack"><Calm lines={d.calm} /><More title="My text"><Understood d={d} onDraft={setDraft} /></More></div>{sheet}</>;
    if (showGrade) return <>{head}<div class="cols rise">
      <div class="stack"><Cared d={d} /><section class="reveal">{d.grade ? <ZeusGrade key={d.day} /* never the number of another day, not even while it climbs */ value={d.grade.value} label="out of 20" state={d.grade.value >= 13 ? 'proud' : d.grade.value < 7 ? 'worried' : 'calm'} size={wide ? 300 : 250} /> : <Medal who="zeus" size={150} state={d.sick ? 'worried' : 'calm'} />}{!d.grade && d.why && <div class="empty"><h2>{WHY[d.why]?.[0]}</h2><p>{WHY[d.why]?.[1]}</p></div>}</section>{d.report && <Card><Verdict d={d} /></Card>}{d.mood === null && <Card title="How do you feel?"><Moods value={null} onInput={(mood) => void act({ do: 'quick', day: d.day, tap: { mood } }, 'Noted')} /></Card>}
        {d.tomorrow && <Card title={d.tomorrow.day === addDay(d.today, 1) ? 'Tomorrow' : 'The day after'} end={<Button kind="plain" to={`#/plan/${d.tomorrow.day}`}>Open</Button>}><ul class="mini">{d.tomorrow.exams.map((e) => <li key={e.title} class="line t-plain"><time class="num sub">{e.start === null ? '' : hhmm(e.start)}</time><i /><b class="cut grow">{e.title}</b></li>)}{d.tomorrow.lines.filter((l) => !l.rest).slice(0, 4).map((l) => <li key={l.key} class={`line t-${l.tone}`}><time class="num sub">{hhmm(l.start)}</time><i /><b class="cut grow">{l.title}</b></li>)}</ul>{d.tomorrow.ask.map((e) => <ExamHour key={e.key} id={e.key} title={e.title} />)}</Card>}<MoneyToday d={d} /></div>
      <div class="stack"><GradeCard d={d} />{!wide ? <More title="See the whole day"><Understood d={d} onDraft={setDraft} /></More> : <Understood d={d} onDraft={setDraft} />}</div>
    </div>{sheet}</>;
    // The box keeps its place in the page when the rest arrives (a task ticked just before): never rebuilt under my fingers, or the keyboard would close and the first letters be lost.
    const box = <div key="box" class="stack">{!wrote && <Say from="none"><div class="line"><Medal who="zeus" size={56} state="speaking" /><p>How was {d.name === 'Today' ? 'your day' : d.name.toLowerCase()}?</p></div></Say>}<Card><Composer day={d.day} again={wrote} /></Card></div>, quick = <Quick key="quick" d={d} />;
    return <>{head}<div class="cols">
      {wide && said && <div key="story" class="stack"><Cared d={d} /><Slips d={d} /><Asked d={d} /><Understood d={d} onDraft={setDraft} /></div>}
      {wide ? <div key="mine" class="stack">{box}{said && quick}</div> : <div key="mine" class="stack">{!wrote && box}{said && <Cared key="cared" d={d} />}{said && <Slips key="slips" d={d} />}{said && <Asked key="asked" d={d} />}{!wrote && quick}{said && <Understood key="story" d={d} onDraft={setDraft} />}{wrote && box}{wrote && quick}</div>}
      {wide && !said && quick}
      {said && <div class="sticky full"><Button kind="primary" tone="zeus" large wide icon="check" onClick={() => void seal()}>{d.ungraded ? 'That was all' : !d.told ? 'That was all. Grade me' : waiting ? 'Skip the questions. Grade me' : 'It is right. Grade me'}</Button></div>}
    </div>{sheet}</>;
  }}</Ready>;
}
