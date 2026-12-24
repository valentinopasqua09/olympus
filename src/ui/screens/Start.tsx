// The first day: Zeus and the four others teach Olympus by making me do it, and learn who I am. One question per screen, one tap to skip.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Player } from '../../app/game.ts';
import { linkOf, prepareLink, type Link } from '../../app/link.ts';
import { MARK, STEPS, type StepId } from '../../app/setup.ts';
import type { StartView } from '../../app/views/start.ts';
import { paint, paintedAt, type Brush } from '../../app/week.ts';
import { readHeight, readWeight, type Measured } from '../../agents/hercules/units.ts';
import { SKILLS, type Skill } from '../../agents/money/ideas.ts';
import { SUBJECT_NAME } from '../../agents/words.ts';
import { AGENTS, SUBJECTS, type Agent, type Severity, type Subject } from '../../core/model/kinds.ts';
import { remove, type Change } from '../../core/model/read.ts';
import { judge, suggest, tidy } from '../../core/secret.ts';
import { Mountain } from '../Sky.tsx';
import { act, buzz, go, toast, useView } from '../hooks.ts';
import { addDay, erase, make, newKey, save, spell } from '../forms.ts';
import { Button, Card, Chip, DayField, Field, hhmm, Icon, Medal, Moods, moodName, More, NAME, NumberField, Portrait, Ready, Round, Say, Scale, Segmented, Sheet, Stepper, TextField, TimeField, Toggle, type IconName, type Tone } from '../kit/index.tsx';
import { BlockSheet, type Draft } from './Block.tsx';
import { Coming, gradeText } from './Home.tsx';
import { habitIcon, Slips, Understood, Composer } from './Tell.tsx';
import { ClassForm, HabitForm } from './Settings.tsx';
import { SportsPick } from './Hercules.tsx';
import { ImportSheet } from './Import.tsx';
import { cap } from './Money.tsx';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], WHOLE = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
type P = { d: StartView; next: Next; back: () => void };
/** Saves what I typed, marks the screen, goes on. */
type Next = (changes?: Change[], as?: 'done' | 'later') => Promise<void>;

// --- the frame ---
/** A constellation: one star lights up for each screen. */
const SPOTS = STEPS.map((_, i): [number, number] => [8 + i * (284 / (STEPS.length - 1)), 17 + 9 * Math.sin(i * 1.7) * Math.cos(i * 0.6)]);
function Way({ at }: { at: number }) {
  return <svg class="way" viewBox="0 0 300 34" role="progressbar" aria-label="The tour" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={at + 1}><polyline class="far" points={SPOTS.map((p) => p.join()).join(' ')} /><polyline class="near" points={SPOTS.slice(0, at + 1).map((p) => p.join()).join(' ')} />{SPOTS.map(([x, y], i) => (i <= at ? <path key={i} class={i === at ? 'lit now' : 'lit'} style={{ transformOrigin: `${x}px ${y}px` }} d={`M${x} ${y - 6}l1.700 4.300 4.300 1.700-4.300 1.700-1.700 4.300-1.700-4.300-4.300-1.700 4.300-1.700Z`} /> : <circle key={i} cx={x} cy={y} r="1.800" />))}</svg>;
}
/** The two buttons at the bottom. `none`: a true answer that is not "later". */
function Foot({ next, changes, ok = true, text = 'Continue', none, last }: { next: Next; changes?: () => Change[]; ok?: boolean; text?: string; none?: string | undefined; last?: boolean }) {
  const [busy, set] = useState(false), once = useRef(false), run = async (list: Change[], as: 'done' | 'later') => { if (once.current) return; once.current = true; set(true); await next(list, as); once.current = false; set(false); };
  return <div class="foot"><Button kind="primary" tone="zeus" large wide busy={busy} disabled={!ok} onClick={() => void run(changes?.() ?? [], 'done')}>{text}</Button>{!last && <div class="line"><span class="grow">{none && <Button kind="plain" onClick={() => void run([], 'done')}>{none}</Button>}</span><Button kind="plain" onClick={() => void run([], 'later')}>Later</Button></div>}</div>;
}
/** Who speaks, what is asked, and the place to answer. */
function Scene({ who, name, role, words, children, foot, wideCard }: { who: Player; /** The question. */ name: string; /** Only when a character comes in for the first time. */ role?: string; words: string; children?: ComponentChildren; foot: ComponentChildren; wideCard?: boolean }) {
  return <section class={`scene t-${who} ${role ? 'enters' : ''} ${wideCard ? 'broad' : ''}`}>
    <div class="stage"><div class="actor"><Portrait who={who} state="speaking" size="100%" /></div><div class="speech">{role && <p class="role"><b>{NAME[who]}</b> {role}</p>}<Say from="none">{words}</Say></div></div>
    <div class="ask-card"><h1>{name}</h1><div class="stack">{children}</div>{foot}</div>
  </section>;
}
const Note = ({ children, bad }: { children: ComponentChildren; bad?: boolean }) => <p class={bad ? 'note bad' : 'note'} role={bad ? 'alert' : 'status'}>{bad && <Icon name="alert" size={18} />}<span>{children}</span></p>;

// --- Zeus: who I am ---
function Hello({ d, next }: P) {
  const [old, setOld] = useState(false), [busy, setBusy] = useState(false);
  const up = async (l: FileList | null) => { const f = l?.[0]; if (!f) return; setBusy(true); const x = await f.text().then((text) => act({ do: 'restore', text })); setBusy(false); if (x) { toast(`Welcome back. ${x.added ?? 0} things are here.`); go('#/'); } };
  const look = async () => { if (d.known || (await save([make('profile', 'me', {}), make('setting', MARK('hello'), { value: 'done' })]))) { await act({ do: 'open' }); go('#/'); } };
  return <section class="scene hello t-zeus"><div class="olympians" aria-hidden="true"><Mountain /><div class="mid-zeus"><Portrait who="zeus" state="speaking" size="100%" /></div>{AGENTS.map((a, i) => <span key={a} class={`friend f${i}`}><Medal who={a} size={74} state="proud" /></span>)}</div>
    <div class="ask-card"><h1>I am Zeus.</h1><p class="mid">I organise your days. Four others help me.</p><p class="sub">Ten minutes together. Then your first plan.</p><div class="foot"><Button kind="primary" tone="zeus" large wide onClick={() => void next()}>{d.tour.ended ? 'Play it again' : 'Begin'}</Button>{!d.tour.ended && <div class="line wrap centre"><Button kind="plain" onClick={() => setOld(true)}>I already use Olympus</Button><Button kind="plain" onClick={() => void look()}>Look around first</Button></div>}</div></div>
    <Sheet open={old} onClose={() => setOld(false)} title="Welcome back"><div class="stack"><p>Bring the copy you saved on your other device. Everything comes back.</p><label class="btn primary t-zeus large wide file"><input type="file" accept="application/json,.json" class="hide" disabled={busy} onChange={(e) => { void up(e.currentTarget.files); e.currentTarget.value = ''; }} /><Icon name="upload" size={20} />Choose the copy</label></div></Sheet></section>;
}
const yearsAt = (birth: string, day: string): number => Number(day.slice(0, 4)) - Number(birth.slice(0, 4)) - Number(day.slice(5) < birth.slice(5));
function Birth({ d, next }: P) {
  const [v, set] = useState(d.me.birthDate), age = v ? yearsAt(v, d.today) : null, wrong = v !== null && (v > d.today ? 'That day is still to come. Check the year.' : age! > 110 ? `${age} years old? Check the year.` : age! < 8 ? `${age} ${age === 1 ? 'year' : 'years'} old? Check the year.` : null);
  return <Scene who="zeus" name="When were you born?" words="Some dreams have an age. I need yours." foot={<Foot next={next} ok={v !== null && !wrong} changes={() => [make('profile', 'me', { birthDate: v })]} />}>
    <DayField label="Birth date" value={v} onInput={set} min="1900-01-01" max={d.today} />{wrong ? <Note bad>{wrong}</Note> : age !== null && <Note>{age} years old. Noted.</Note>}</Scene>;
}
function Hours({ d, next }: P) {
  const [m, set] = useState({ wake: d.me.wake, bed: d.me.bed, lunch: d.me.lunch, dinner: d.me.dinner }), put = (x: Partial<typeof m>) => set((o) => ({ ...o, ...x })), night = m.wake + 1440 - m.bed;
  const wrong = night < 240 || night > 840 ? `That makes ${spell(Math.max(0, night))} in bed. Is one of the two hours wrong?` : m.lunch <= m.wake || m.lunch >= m.dinner || m.dinner >= m.bed ? 'Lunch, then dinner, then bed. One hour is not in its place.' : null;
  return <Scene who="zeus" name="Your nights" words="Sleep comes first. I never sell it for work." foot={<Foot next={next} ok={!wrong} changes={() => [make('profile', 'me', m)]} />}>
    <div class="pair"><TimeField label="I get up at" value={m.wake} onInput={(v) => v !== null && put({ wake: v })} /><TimeField label="Lights out at" value={m.bed} onInput={(v) => v !== null && put({ bed: v })} /></div>
    {wrong ? <Note bad>{wrong}</Note> : <><div class="night" aria-hidden="true"><i style={{ width: `${Math.min(100, night / 6)}%` }} /></div><Note>{spell(night)} in bed. {night < 420 ? 'Short. Eight hours would give you more points than any study.' : night > 600 ? 'Long. Nice if you can.' : 'Good. I will protect it.'}</Note></>}
    <div class="pair"><TimeField label="Lunch" value={m.lunch} onInput={(v) => v !== null && put({ lunch: v })} /><TimeField label="Dinner" value={m.dinner} onInput={(v) => v !== null && put({ dinner: v })} /></div></Scene>;
}
function Classes({ d, next }: P) {
  const [brush, setBrush] = useState<Subject | 'other'>('maths'), [other, setOther] = useState(''), [off, setOff] = useState(() => (d.classes[0] ? d.classes[0].start % 60 : 0)), [form, setForm] = useState<StartView['classes'][number] | 'new' | null>(null), grid = useRef<HTMLDivElement>(null);
  // The finger is faster than the disk: what I paint is on the screen at once.
  const [mine, setMine] = useState(d.classes), waiting = useRef(0); useEffect(() => { if (!waiting.current) setMine(d.classes); }, [d.classes]);
  const first = Math.min(8, ...mine.map((c) => Math.floor(c.start / 60))), last = Math.max(19, ...mine.map((c) => Math.ceil(c.end / 60))), cols = mine.some((c) => c.weekday === 7) ? 7 : 6, rows = Array.from({ length: last - first }, (_, i) => (first + i) * 60 + off), paintWith = (): Brush => (brush === 'other' ? { subject: null, title: other.trim() || 'Class' } : { subject: brush, title: SUBJECT_NAME[brush] });
  const tap = async (weekday: number, from: number) => { buzz(); const { put, gone } = paint(mine, paintWith(), weekday, from, from + 60, newKey); setMine((l) => [...l.filter((c) => !gone.includes(c.key) && !put.some((x) => x.key === c.key)), ...put]); waiting.current++; await save([...put.map(({ key, ...c }) => make('classBlock', key, c)), ...gone.map((k) => remove('classBlock', k))]); waiting.current--; };
  const hours = mine.reduce((s, c) => s + c.end - c.start, 0);
  return <Scene who="zeus" name="Your classes" words="Choose a colour. Then tap the hours. I plan around them." wideCard foot={<Foot next={next} ok={mine.length > 0} none="I have none" />}>
    <div class="chips brush" role="group" aria-label="Subject">{SUBJECTS.map((s) => <Chip key={s} on={brush === s} onClick={() => setBrush(s)}><i class={`dab k-${s}`} />{SUBJECT_NAME[s]}</Chip>)}<Chip on={brush === 'other'} onClick={() => setBrush('other')}><i class="dab k-other" />Other</Chip></div>
    {brush === 'other' && <TextField label="Its name" value={other} onInput={setOther} placeholder="English" max={40} />}
    <div class="wgrid" ref={grid} style={{ '--n': cols } as Record<string, number>} role="group" aria-label="My week"><span />{DAYS.slice(0, cols).map((w) => <b key={w}>{w}</b>)}
      {rows.map((from) => <>{<time key={`t${from}`} class="num">{hhmm(from)}</time>}{DAYS.slice(0, cols).map((w, i) => { const c = paintedAt(mine, i + 1, from, from + 60), whole = c !== null && c.start <= from, name = c ? (c.subject ? SUBJECT_NAME[c.subject] : c.title) : ''; return <button type="button" key={`${w}${from}`} class={c ? `k-${c.subject ?? 'other'} ${c.start < from ? 'more' : ''} ${c.end > from + 60 ? 'goes' : ''}` : ''} aria-pressed={c !== null} aria-label={`${WHOLE[i]} ${hhmm(from)}${name ? `: ${name}` : ''}`} onClick={() => void tap(i + 1, from)}>{c && (whole || from === rows[0]) && (c.start > from - 60) ? <span>{name.slice(0, 9)}</span> : null}</button>; })}</>)}</div>
    {mine.length > 0 && <Note>{spell(hours)} of class a week.</Note>}
    <More title="Exact hours"><div class="stack tight"><Segmented label="My classes start at" value={String(off)} options={[['0', ':00'], ['15', ':15'], ['30', ':30'], ['45', ':45']]} onInput={(v) => setOff(Number(v))} /><p class="small">One class at a strange hour? Type it.</p><Button icon="plus" wide onClick={() => setForm('new')}>Type a class</Button>{[...mine].sort((a, b) => a.weekday - b.weekday || a.start - b.start).map((c) => <button type="button" key={c.key} class="line exact" onClick={() => setForm(c)}><i class={`dab k-${c.subject ?? 'other'}`} /><b class="grow">{WHOLE[c.weekday - 1]}</b><span class="num">{hhmm(c.start)} to {hhmm(c.end)}</span><Icon name="pencil" size={16} /></button>)}</div></More>
    <Sheet open={form !== null} onClose={() => setForm(null)} title={form === 'new' ? 'New class' : 'My class'}>{form !== null && <div class="stack"><ClassForm edit={form === 'new' ? undefined : form} onDone={() => setForm(null)} />{form !== 'new' && <Button kind="danger" icon="trash" wide onClick={() => void erase('classBlock', form.key).then(() => setForm(null))}>Delete</Button>}</div>}</Sheet></Scene>;
}
const SHARES = [0.4, 0.27, 0.2, 0.13], ABOUT: Record<Agent, string> = { job: 'Studies', hercules: 'Body', money: 'Money', life: 'Joy' };
function Weights({ d, next }: P) {
  const known = d.tour.steps.find((s) => s.id === 'weights')!.state === 'done', [order, set] = useState<Agent[]>(() => (known ? [...AGENTS].sort((a, b) => d.weights[b] - d.weights[a]) : [])), [mine, setMine] = useState(known), tap = (a: Agent) => { setMine(false); set((o) => (o.includes(a) ? o.filter((x) => x !== a) : [...o, a])); };
  const share = (a: Agent) => (mine ? d.weights[a] : SHARES[order.indexOf(a)] ?? 0), fields = { job: 'weightJob', hercules: 'weightHercules', money: 'weightMoney', life: 'weightLife' } as const;
  return <Scene who="zeus" name="What matters most?" words="Tap them, from first to last. Your grade is shared that way." foot={<Foot next={next} ok={order.length === 4} changes={() => (mine ? [] : [make('profile', 'me', Object.fromEntries(AGENTS.map((a) => [fields[a], share(a)])))])} />}>
    <div class="podium">{(['job', 'hercules', 'money', 'life'] as Agent[]).map((a) => { const n = order.indexOf(a) + 1; return <button type="button" key={a} class={`t-${a}`} aria-pressed={n > 0} aria-label={`${ABOUT[a]}${n ? `, number ${n}` : ''}`} onClick={() => { buzz(); tap(a); }}><Medal who={a} size={72} state={n === 1 ? 'proud' : 'calm'} {...(n ? { level: n } : {})} /><b>{ABOUT[a]}</b><small class="num">{n ? `${Math.round(share(a) * 100)}% of the grade` : 'Tap'}</small></button>; })}</div>
    {order.length > 0 && <div class="shares" aria-hidden="true">{order.map((a) => <i key={a} class={`t-${a}`} style={{ flexGrow: share(a) * 100 }} />)}</div>}{order.length === 4 && <Note>You can change it any day in Settings.</Note>}</Scene>;
}

// --- Job: what I study ---
function Targets({ d, next }: P) {
  const [l, set] = useState(() => d.subjects.map(({ subject, target, coefficient }) => ({ subject, target, coefficient }))), put = (s: Subject, x: Partial<(typeof l)[number]>) => set((o) => o.map((y) => (y.subject === s ? { ...y, ...x } : y)));
  return <Scene who="job" role="looks after your studies" name="Which grades do you want?" words="I am Job. I cry over the books, so you don't have to." foot={<Foot next={next} changes={() => l.map((x) => make('subject', x.subject, x))} />}>
    <ul class="lines targets"><li class="line small" aria-hidden="true"><span class="grow" /><span>Out of 20</span><span>Counts for</span></li>{l.map((x) => <li key={x.subject} class="line"><b class="grow">{SUBJECT_NAME[x.subject]}</b><Stepper label={`${SUBJECT_NAME[x.subject]} target`} value={x.target} max={20} step={0.5} onInput={(target) => put(x.subject, { target })} /><Stepper label={`${SUBJECT_NAME[x.subject]} coefficient`} value={x.coefficient} min={0.5} max={30} step={x.coefficient >= 3 ? 1 : 0.5} show={(v) => `×${v}`} onInput={(coefficient) => put(x.subject, { coefficient })} /></li>)}</ul></Scene>;
}
function Exams({ d, next }: P) {
  const [l, set] = useState<Record<Subject, { day: string | null; start: number | null }>>(() => Object.fromEntries(SUBJECTS.map((s) => [s, { day: null, start: null }])) as Record<Subject, { day: string | null; start: number | null }>), put = (s: Subject, x: Partial<{ day: string | null; start: number | null }>) => set((o) => ({ ...o, [s]: { ...o[s], ...x } })), filled = SUBJECTS.filter((s) => l[s].day), wrong = filled.find((s) => l[s].day! <= d.today), far = filled.find((s) => l[s].day! > addDay(d.today, 800));
  const near = filled.filter((s) => l[s].day! > d.today).sort((a, b) => (l[a].day! < l[b].day! ? -1 : 1))[0], days = near ? Math.round((Date.parse(l[near].day!) - Date.parse(d.today)) / 864e5) : 0;
  return <Scene who="job" name="Your next exams" words="Give me the dates. I count the days, and I start in time." foot={<Foot next={next} ok={(filled.length > 0 || d.exams.length > 0) && !wrong && !far} none="No date yet" changes={() => filled.map((s) => make('exam', newKey(), { subject: s, title: `${SUBJECT_NAME[s]} exam`, day: l[s].day!, start: l[s].start, coefficient: 1, concepts: [] }))} />}>
    {d.exams.length > 0 && <ul class="had">{d.exams.map((e) => <li key={e.key} class="line"><Icon name="school" size={18} /><b class="grow">{e.title}</b><span class="sub">{e.when}</span><Round bare icon="trash" size={18} label={`Delete ${e.title}`} onClick={() => void erase('exam', e.key)} /></li>)}</ul>}
    {SUBJECTS.map((s) => <div key={s} class="exam-row"><DayField label={`${SUBJECT_NAME[s]} exam`} value={l[s].day} min={addDay(d.today, 1)} onInput={(day) => put(s, { day })} />{l[s].day && <TimeField label={`${SUBJECT_NAME[s]} starts at`} value={l[s].start} onInput={(start) => put(s, { start })} />}</div>)}
    {wrong ? <Note bad>{SUBJECT_NAME[wrong]}: this day is already here or over. Which one is next?</Note> : far ? <Note bad>{SUBJECT_NAME[far]}: more than two years away. Check the year.</Note> : near && <Note>{SUBJECT_NAME[near]} comes first, {days === 1 ? 'tomorrow' : `in ${days} days`}.</Note>}</Scene>;
}
/** Names with commas or on several lines. A number in front or a full stop at the end is not part of the name. */
export const namesIn = (text: string): string[] => [...new Map(text.split(/[,;\n•]+/).map((x) => x.replace(/^\s*(?:[-*]|\d+[.)])\s*/, '').replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim()).filter((x) => x.length > 1).map((x) => [x.toLowerCase(), cap(x).slice(0, 300)])).values()];
function Lessons({ d, next }: P) {
  const [l, set] = useState<Record<Subject, string>>(() => Object.fromEntries(SUBJECTS.map((s) => [s, ''])) as Record<Subject, string>), [pdf, setPdf] = useState<Subject | null>(null), job = useView('job').data, found = SUBJECTS.flatMap((s) => namesIn(l[s]).filter((n) => !(d.lessons[s] ?? []).some((x) => x.toLowerCase() === n.toLowerCase())).map((n) => [s, n] as const)), had = Object.values(d.lessons).flat().length;
  return <Scene who="job" name="What are you learning now?" words="A few names are enough. I will tell you what to review, and when." foot={<Foot next={next} ok={found.length > 0 || had > 0} changes={() => found.map(([subject, title]) => make('concept', newKey(), { subject, title, importance: 3, difficulty: 3, hours: null, prerequisites: [], since: d.today }))} />}>
    {SUBJECTS.map((s) => <Field key={s} label={SUBJECT_NAME[s]} {...(d.lessons[s]?.length ? { hint: `Already here: ${d.lessons[s]!.slice(0, 4).join(', ')}${d.lessons[s]!.length > 4 ? '...' : ''}` } : {})}>{(id) => <input id={id} class="input" type="text" value={l[s]} maxLength={600} autoComplete="off" placeholder={{ maths: 'Derivatives, limits', physics: 'Newton, waves', chemistry: 'Acids, redox', cs: 'Loops, sorting' }[s]} onInput={(e) => set((o) => ({ ...o, [s]: e.currentTarget?.value ?? (e.target as HTMLInputElement).value }))} />}</Field>)}
    {found.length > 0 && <Note>{found.length} {found.length === 1 ? 'lesson' : 'lessons'}. Commas between them.</Note>}
    <More title="I have a PDF of my course"><div class="stack tight"><p class="sub">Any AI can list its lessons for you. I give you the request, you paste the answer.</p><div class="chips">{SUBJECTS.map((s) => <Chip key={s} tone="job" onClick={() => setPdf(s)}>{SUBJECT_NAME[s]}</Chip>)}</div></div></More>
    {pdf && <ImportSheet subject={pdf} known={job?.subjects.find((x) => x.subject === pdf)?.concepts ?? []} today={d.today} open onClose={() => setPdf(null)} />}</Scene>;
}

// --- Hercules: my body ---
function MeasureField({ label, placeholder, value, unit, read, onInput }: { label: string; placeholder: string; value: number | null; unit: string; read: (s: string) => Measured; onInput: (v: number | null) => void }) {
  const [text, set] = useState(value === null ? '' : String(value)), [left, setLeft] = useState(false), m = read(text), asks = m && 'ask' in m;
  return <Field label={label}>{(id) => <><input id={id} class="input num" type="text" inputMode="text" autoComplete="off" value={text} placeholder={placeholder} aria-invalid={Boolean(asks && left)} onInput={(e) => { const v = e.currentTarget.value, r = read(v); set(v); setLeft(false); onInput(r && 'value' in r ? r.value : null); }} onBlur={() => setLeft(true)} />{m && 'value' in m ? <span class="hint">{m.value} {unit}{m.read ? '. Right?' : ''}</span> : asks && left ? <span class="hint bad" role="alert">{m.ask}</span> : null}</>}</Field>;
}
function Body({ d, next }: P) {
  const [h, setH] = useState(d.me.heightCm), [w, setW] = useState(d.me.weightKg);
  return <Scene who="hercules" role="looks after your body" name="Where do you start?" words="I am Hercules. Strength is patience. Nobody sees these numbers but us." foot={<Foot next={next} ok={h !== null && w !== null} changes={() => [make('profile', 'me', { heightCm: h }), make('measure', `height/${d.today}`, { day: d.today, metric: 'height', value: h!, unit: 'cm' }), make('measure', `weight/${d.today}`, { day: d.today, metric: 'weight', value: w!, unit: 'kg' })]} />}>
    <div class="pair"><MeasureField label="Height" placeholder="178 or 1.78" unit="cm" value={h} read={readHeight} onInput={setH} /><MeasureField label="Weight" placeholder="72" unit="kg" value={w} read={readWeight} onInput={setW} /></div>
    <Note>I never give a crash diet, and never a product. Pain means rest, and a doctor.</Note></Scene>;
}
function Sports({ d, next }: P) {
  const n = d.sports.filter((s) => s.active).length;
  return <Scene who="hercules" name="What do you like to do?" words="Strong is good. Strong and happy is better." wideCard foot={<Foot next={next} ok={n > 0} />}><SportsPick sports={d.sports} /></Scene>;
}

// --- Money ---
function Business({ d, next }: P) {
  const [kind, setKind] = useState<'active' | 'idea' | 'none'>('none'), [title, setTitle] = useState(''), [type, setType] = useState<'service' | 'product'>('service'), [budget, setBudget] = useState<number | null>(null), adds = kind !== 'none' && title.trim() !== '';
  return <Scene who="money" role="looks after your money" name="Do you sell something?" words="Call me Money. I don't sell dreams. I count." foot={<Foot next={next} ok={kind === 'none' || adds} changes={() => (adds ? [make('business', newKey(), { title: title.trim(), type, budget: Math.round((budget ?? 0) * 100), status: kind as 'active' | 'idea' })] : [])} />}>
    {d.businesses.length > 0 && <ul class="had">{d.businesses.map((b) => <li key={b.key} class="line"><Icon name="bag" size={18} /><b class="grow">{b.title}</b></li>)}</ul>}
    <Segmented label="Do you sell something?" value={kind} options={[['active', 'Yes'], ['idea', 'I have an idea'], ['none', d.businesses.length ? 'That is all' : 'Not yet']]} onInput={setKind} />
    {kind === 'none' ? <Note>{d.businesses.length ? 'Good. I watch them.' : 'No problem. I look for ideas that suit you.'}</Note> : <><TextField label="Its name" value={title} onInput={setTitle} placeholder="Maths tutoring" max={100} /><Segmented label="Kind" value={type} options={[['service', 'I sell my time'], ['product', 'I sell a thing']]} onInput={setType} /><NumberField label="Budget to start" unit="€" hint="The most you accept to put in it. 0 is fine." value={budget} onInput={setBudget} placeholder="50" max={1e6} /></>}</Scene>;
}
function Ideas({ d, next }: P) {
  const [c, set] = useState(d.criteria), put = (x: Partial<typeof c>) => set((o) => ({ ...o, ...x }));
  return <Scene who="money" name="What are you good at?" words="Then my ideas fit you, not somebody else." foot={<Foot next={next} ok={c.skills.length > 0} changes={() => [make('setting', 'money/criteria', { value: JSON.stringify(c) })]} />}>
    <div class="chips">{(Object.entries(SKILLS) as [Skill, string][]).map(([k, n]) => <Chip key={k} tone="money" on={c.skills.includes(k)} onClick={() => put({ skills: c.skills.includes(k) ? c.skills.filter((x) => x !== k) : [...c.skills, k] })}>{cap(n)}</Chip>)}</div>
    <Segmented label="What would you sell?" value={c.type} options={[['service', 'My time'], ['product', 'Things'], ['both', 'Both']]} onInput={(type) => put({ type })} />
    <div class="line"><span class="grow label">I can spend</span><Stepper label="Budget" value={c.budget / 100} step={10} max={2000} onInput={(v) => put({ budget: v * 100 })} show={(v) => `€${v}`} /></div><div class="line"><span class="grow label">First money within</span><Stepper label="Days to wait" value={c.wait} step={5} min={5} max={120} onInput={(wait) => put({ wait })} show={(v) => `${v} days`} /></div><Toggle label="I like talking to people" on={c.people} onInput={(people) => put({ people })} /></Scene>;
}
const GOALS = ['Put €100 aside first', 'Write down everything I spend', 'Ask 5 people what they would pay for', 'Sell something I no longer use'];
function Goals({ d, next }: P) {
  const [text, set] = useState(''), left = GOALS.filter((g) => !d.goals.some((x) => x.title === g)), add = (title: string) => void save(make('planStep', newKey(), { business: null, part: null, title, order: Math.max(0, ...d.goals.map((s) => s.order)) + 1 }));
  return <Scene who="money" name="Your money plan" words="Small steps. Nobody gets rich on a Monday." foot={<Foot next={next} ok={d.goals.length > 0 || text.trim() !== ''} changes={() => (text.trim() ? [make('planStep', newKey(), { business: null, part: null, title: text.trim(), order: Math.max(0, ...d.goals.map((s) => s.order)) + 1 })] : [])} />}>
    {d.goals.length > 0 && <ol class="had">{d.goals.map((g) => <li key={g.key} class="line"><Icon name="check" size={18} /><b class="grow">{g.title}</b><Round bare icon="trash" size={18} label={`Delete ${g.title}`} onClick={() => void erase('planStep', g.key)} /></li>)}</ol>}
    <form class="addstep" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { add(text.trim()); set(''); } }}><input class="input" type="text" aria-label="My next step" placeholder="My next step" maxLength={200} value={text} onInput={(e) => set(e.currentTarget.value)} /><Round icon="plus" tone="money" label="Add this step" disabled={!text.trim()} onClick={() => { add(text.trim()); set(''); }} /></form>
    {left.length > 0 && <div class="chips">{left.map((g) => <Chip key={g} tone="money" icon="plus" onClick={() => add(g)}>{g}</Chip>)}</div>}</Scene>;
}

// --- Life ---
function Mood({ d, next }: P) {
  const [fun, set] = useState(d.me.minFunMinutesWeek / 60), [mood, setMood] = useState(d.mood);
  return <Scene who="life" role="looks after your joy" name="How do you feel now?" words="I am Life. The others want you strong. I want you happy." foot={<Foot next={next} ok={mood !== null} changes={() => [make('profile', 'me', { minFunMinutesWeek: fun * 60 })]} />}>
    <Moods value={mood} size={44} onInput={(v) => { setMood(v); void act({ do: 'quick', day: d.today, tap: { mood: v } }); }} />{mood !== null && <Note>{moodName(mood)}. One tap a day, and in three weeks I show you what lifts you.</Note>}
    <div class="line fun"><span class="grow"><b>Free time each week</b><br /><span class="small">Friends, music, nothing. I defend it in front of Zeus.</span></span><Stepper label="Free time a week" value={fun} min={1} max={40} onInput={set} show={(v) => `${v} h`} /></div></Scene>;
}
const DREAMS = ['See the northern lights', 'Learn to surf', 'Run a half marathon', 'Travel with my best friends'];
function Dreams({ d, next }: P) {
  const age = d.me.birthDate ? yearsAt(d.me.birthDate, d.today) : null, [title, setTitle] = useState(''), [before, setBefore] = useState((age ?? 20) + 7), [imp, setImp] = useState(4), late = age !== null && before <= age, one = () => make('dream', newKey(), { title: title.trim(), deadlineAge: before, importance: imp });
  return <Scene who="life" name="What would you regret not doing?" words="Write one dream. Work can wait. Some dreams cannot." foot={<Foot next={next} ok={!late && (title.trim() !== '' || d.dreams.length > 0)} changes={() => (title.trim() ? [one()] : [])} />}>
    {d.dreams.length > 0 && <ul class="had">{d.dreams.map((x) => <li key={x.key} class="line"><Icon name="mountain" size={18} /><b class="grow">{x.title}</b><span class="sub">Before {x.age}</span></li>)}</ul>}
    <TextField label="My dream" value={title} onInput={setTitle} placeholder="See the northern lights" max={200} />
    {!title && <div class="chips">{DREAMS.filter((x) => !d.dreams.some((y) => y.title === x)).map((x) => <Chip key={x} tone="life" onClick={() => setTitle(x)}>{x}</Chip>)}</div>}
    {title && <><div class="line"><span class="grow label">Before what age?</span><Stepper label="Age" value={before} onInput={setBefore} min={10} max={100} /></div>{late && <Note bad>You are {age}. Choose a later age.</Note>}<Field label="How much do I want it?">{() => <Scale label="Importance" tone="life" value={imp} onInput={setImp} />}</Field><Button icon="plus" wide disabled={!title.trim() || late} onClick={() => void save(one(), 'Added').then((x) => x && setTitle(''))}>Add it, and another one</Button></>}</Scene>;
}

// --- Zeus again: the rules, the evening, the key, the calls ---
const COST: Record<Severity, number> = { minor: 0.1, major: 0.35, ruins: 0.65 }, SAY: Record<Severity | 'never', string> = { never: 'Not me', minor: 'Small', major: 'Big', ruins: 'Ruins it' };
function Habits({ d, next }: P) {
  const [l, set] = useState(() => d.habits.map((h) => ({ ...h, on: h.active }))), [add, setAdd] = useState(false), all = [...l, ...d.habits.filter((h) => !l.some((x) => x.key === h.key)).map((h) => ({ ...h, on: h.active }))], [last, setLast] = useState<string | null>(null);
  const put = (key: string, v: Severity | 'never') => { setLast(key); set(all.map((h) => (h.key !== key ? h : v === 'never' ? { ...h, on: false } : { ...h, on: true, severity: v }))); }, shown = all.find((h) => h.key === last) ?? all.find((h) => h.on), left = shown?.on ? 20 * (1 - COST[shown.severity]) : 20;
  return <Scene who="zeus" name="What pulls you down?" words="No shame here. You choose what each one costs." wideCard foot={<Foot next={next} changes={() => all.map((h) => make('habit', h.key, { title: h.title, severity: h.severity, active: h.on, words: h.words }))} />}>
    <div class="cost" role="status"><b class="num">{gradeText(left)}</b><span>{shown?.on ? <>out of 20, for a perfect day with <b>{shown.title.toLowerCase()}</b> once</> : 'out of 20, for a perfect day'}</span></div>
    <ul class="lines costs">{all.map((h) => <li key={h.key}><b class="line"><Icon name={habitIcon(h.key)} size={20} />{h.title}</b><Segmented label={`${h.title} costs`} value={h.on ? h.severity : 'never'} options={(['never', 'minor', 'major', 'ruins'] as const).map((v) => [v, SAY[v]] as const)} onInput={(v) => put(h.key, v)} /></li>)}</ul>
    <p class="small">Late: more than 30 minutes after your own hour.</p><Button icon="plus" wide onClick={() => setAdd(true)}>Another one</Button>
    <Sheet open={add} onClose={() => setAdd(false)} title="New habit"><HabitForm onDone={() => setAdd(false)} /></Sheet></Scene>;
}
function Practice({ d, next }: P) {
  const v = useView('day', { day: d.today }).data, [draft, setDraft] = useState<Draft | null>(null), wrote = (v?.texts.length ?? 0) > 0;
  return <Scene who="zeus" name="Tell me your day" words={wrote ? 'I understood this. Wrong? Drag a line, or tap it.' : 'This is our evening ritual. Try it now: what did you do so far today?'} wideCard foot={<Foot next={next} ok={wrote} />}>
    {!wrote && <Note>Talk to your phone like to a friend: the little microphone on the keyboard writes for you.</Note>}
    {v && (wrote ? <><Slips d={v} /><Understood d={v} onDraft={setDraft} /><Card><Composer day={d.today} again part /></Card></> : <Composer day={d.today} again={false} part hint="Up at 9 no wait 9:30, maths from 10 to noon, then I scrolled for half an hour" />)}<BlockSheet draft={draft} onClose={() => setDraft(null)} /></Scene>;
}
/** A field for secret words: hidden or shown, and the keyboard corrects nothing. */
const secret = (see: boolean) => ({ type: (see ? 'text' : 'password') as 'password', autoComplete: 'new-password', autoCapitalize: 'off', autoCorrect: 'off', spellcheck: false } as const);
function Safe({ next }: P) {
  const [link, setLink] = useState<Link | null | undefined>(undefined), [one, setOne] = useState(''), [two, setTwo] = useState(''), [see, setSee] = useState(false), [busy, setBusy] = useState(false); useEffect(() => { void linkOf().then(setLink, () => setLink(null)); }, []);
  const j = judge(one), same = tidy(one) === tidy(two), lock = async () => { setBusy(true); try { setLink(await prepareLink(one)); setOne(''); setTwo(''); } catch { toast('This browser refused to keep the key. Try again.', { bad: true }); } setBusy(false); };
  if (link) return <Scene who="zeus" name="Your days are locked" words="Only your devices can open them. Not even I can read them for somebody else." foot={<Foot next={next} last />}><div class="code"><small>Code of your space</small><b class="num">{link.code}</b></div><Note>On your other device: this code, then your secret words. You find the code again in Settings.</Note></Scene>;
  return <Scene who="zeus" name="Your secret words" words="They lock your days before they travel between your phone and your Mac." foot={<div class="foot"><Button kind="primary" tone="zeus" large wide busy={busy} disabled={j !== 'ok' || !same} onClick={() => void lock()}>Lock my days</Button><div class="line"><span class="grow" /><Button kind="plain" onClick={() => void next([], 'later')}>Later</Button></div></div>}>
    <form class="stack" onSubmit={(e) => { e.preventDefault(); if (j === 'ok' && same) void lock(); }}><input class="hide" type="text" autoComplete="username" value="Olympus" readOnly tabIndex={-1} aria-hidden="true" />
      <Field label="Secret words" hint="Long is strong. Six simple words are perfect.">{(id) => <input id={id} class="input" {...secret(see)} value={one} onInput={(e) => setOne(e.currentTarget.value)} />}</Field>
      <Field label="Once more">{(id) => <input id={id} class="input" {...secret(see)} value={two} onInput={(e) => setTwo(e.currentTarget.value)} />}</Field></form>
    <div class="line wrap"><Button icon="spark" onClick={() => { const s = suggest(crypto.getRandomValues(new Uint8Array(6))); setOne(s); setTwo(s); setSee(true); }}>Choose for me</Button><Button kind="plain" onClick={() => setSee(!see)}>{see ? 'Hide' : 'Show'}</Button></div>
    {j === 'short' ? <Note bad>A little longer: 12 letters at least.</Note> : j === 'easy' ? <Note bad>Too easy to guess. Add two words.</Note> : j === 'ok' && !same && two ? <Note bad>The two lines are different.</Note> : j === 'ok' && same ? <Note><b>Write them on paper now.</b> Nobody can give them back to you, not even me.</Note> : <Note>If you lose them, your days stay safe on this device. Only the link between your devices must be made again.</Note>}</Scene>;
}
/** What this device can do about calls. An iPhone only allows them for an app on the Home Screen. */
export function callState(): 'yes' | 'no' | 'ask' | 'install' | 'never' {
  const iphone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  if (iphone && !installed) return 'install'; if (typeof Notification === 'undefined' || !('serviceWorker' in navigator)) return 'never'; return { granted: 'yes', denied: 'no', default: 'ask' }[Notification.permission] as 'yes' | 'no' | 'ask';
}
export const Install = () => <ol class="how install"><li><b class="num">1</b><p>In Safari, tap <span class="key"><Icon name="upload" size={18} /></span> at the bottom.</p></li><li><b class="num">2</b><p>Choose <b>Add to Home Screen</b>.</p></li><li><b class="num">3</b><p>Open Olympus from its new icon.</p></li></ol>;
const CALLS: [IconName, Tone, string, string][] = [['sun', 'zeus', 'Your day is ready', 'Three things. Physics first, at 17:00.'], ['book', 'job', 'Physics, 45 min', '6 h left before your exam, 4 days.'], ['moon', 'zeus', 'Bed at 23:30', '30 min to slow down.']];
function Notices({ next }: P) {
  const [state, set] = useState(callState); const ask = async () => { try { await Notification.requestPermission(); } catch { /* old browser */ } set(callState()); };
  return <Scene who="zeus" name="May I call you?" words={state === 'yes' ? 'Good. I will be short.' : 'Four times a day at most. Never while you sleep.'} foot={state === 'ask' ? <div class="foot"><Button kind="primary" tone="zeus" large wide icon="bell" onClick={() => void ask()}>Yes, call me</Button><div class="line"><span class="grow" /><Button kind="plain" onClick={() => void next([], 'later')}>Later</Button></div></div> : <Foot next={(c) => next(c, state === 'yes' ? 'done' : 'later')} last />}>
    <ul class="calls" aria-label="For example">{CALLS.map(([icon, tone, title, body]) => <li key={title} class={`line t-${tone}`}><span class="dot-icon"><Icon name={icon} /></span><span class="grow"><b>{title}</b><small>{body}</small></span></li>)}</ul>
    {state === 'install' ? <><Note>On an iPhone, Olympus must be on the Home Screen first. It opens faster there too.</Note><Install /></> : state === 'no' ? <Note>Your device says no for now. You can change it in its settings, under Notifications.</Note> : state === 'never' ? <Note>This browser cannot do it.</Note> : null}
    <Note>Without it, nothing is lost: everything waits in your Inbox, behind the red dot.</Note></Scene>;
}
function First({ d, next }: P) {
  const started = useRef(false); useEffect(() => { if (started.current) return; started.current = true; void act({ do: 'begin' }); }, []);
  const n = d.plan.next, today = d.plan.today.filter((l) => !l.rest);
  return <Scene who="zeus" name={n ? `${n.name}, with me` : 'Your first plan'} words={!n ? 'I am thinking.' : n.lines.length ? 'Your first plan. I still guess your rhythm. Each day you tell makes it better.' : 'A free day. You told me enough.'} wideCard foot={<Foot next={next} last ok={n !== null} text="Start my first day" />}>
    {n ? <>{n.lines.length ? <Card class="first-plan"><Coming d={n} />{n.why && <p class="sub">{n.why}</p>}</Card> : <Note>Nothing to do on {n.name.toLowerCase()}. Enjoy it.</Note>}
      {today.length > 0 && <More title={`Still today: ${today.length === 1 ? '1 thing' : `${today.length} things`}`}><Coming d={{ lines: today, bed: null }} /></More>}
      <ul class="ritual">{([['sun', 'Morning', 'Look at your plan.'], ['check', 'In the day', 'Tick what is done.'], ['spark', 'Evening', 'Tell me. One minute.']] as const).map(([icon, when, what]) => <li key={when}><Icon name={icon} size={24} /><b>{when}</b><small>{what}</small></li>)}</ul></> : <div class="bone" style={{ height: '14rem' }} />}</Scene>;
}

const SCREENS: Record<StepId, (p: P) => ComponentChildren> = { hello: Hello, me: Birth, hours: Hours, classes: Classes, weights: Weights, targets: Targets, exams: Exams, lessons: Lessons, body: Body, sports: Sports, business: Business, ideas: Ideas, goals: Goals, mood: Mood, dreams: Dreams, habits: Habits, tell: Practice, safe: Safe, notices: Notices, plan: First };
export function StartScreen({ step, alone }: { step?: string | undefined; /** One quest, then back home. */ alone?: boolean }) {
  const v = useView('start');
  // Where I am when nothing says it: fixed at the first look, so an answer never makes the screen jump.
  const here = useRef<StepId | null>(null); if (v.data && !here.current) here.current = v.data.tour.begun && !v.data.tour.ended ? v.data.tour.at : 'hello';
  return <Ready of={v}>{(d) => {
    const id = STEPS.some((s) => s.id === step) ? (step as StepId) : here.current!, at = STEPS.findIndex((s) => s.id === id), Screen = SCREENS[id], state = d.tour.steps[at]!.state;
    const next: Next = async (changes = [], as = 'done') => {
      // "Later" never forgets an answer I already gave.
      const mark = as === 'later' && state === 'done' ? [] : [make('setting', MARK(id), { value: as })];
      if (!(await save([...changes, ...mark, ...(alone ? [make('setting', 'start/quiet', { value: d.today })] : [])]))) return;
      if (alone) { toast(as === 'done' ? 'Thank you. The plan follows.' : 'Another day, then.'); go('#/'); return; }
      go(id === 'plan' ? '#/' : `#/start/${STEPS[at + 1]!.id}`);
    };
    const stop = async () => { if (!d.known && !(await save([make('profile', 'me', {}), make('setting', MARK('hello'), { value: 'done' })]))) return; await act({ do: 'open' }); go('#/'); };
    return <><header class="start-top">{at > 0 && !alone ? <Round icon="left" label="Back" to={`#/start/${STEPS[at - 1]!.id}`} /> : <span class="gap" />}<Way at={at} />{id === 'hello' && !d.known ? <span class="gap" /> : <Round icon="close" label="Stop for now" onClick={() => void stop()} />}</header><Screen key={id} d={d} next={next} back={() => history.back()} /></>;
  }}</Ready>;
}
