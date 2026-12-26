// One line of my day: what it was, when, and its details. To repair a line or to add one.
import { useEffect, useState } from 'preact/hooks';
import { EXERCISES, MUSCLES, SESSIONS, SPORTS } from '../../agents/hercules/sports.ts';
import type { Line } from '../../app/views/day.ts';
import { PARTS, type Activity, type Part, type Subject } from '../../core/model/kinds.ts';
import { act, useView } from '../hooks.ts';
import { toldBefore } from '../told.ts';
import { activityName, BAD, GOOD, make, newKey, PLAIN, save, SPORT_LIST, SUBJECT_LIST } from '../forms.ts';
import { toneOf } from '../../app/tone.ts';
import { Button, Chip, Field, Icon, More, NumberField, Scale, Segmented, SelectField, Sheet, TextField, TimeField } from '../kit/index.tsx';
import { iconOf } from './Home.tsx';

export interface Draft { key: string | null; day: string; start: number; end: number; activity: Activity | null; subject: Subject | null; sport: string | null; business: string | null; part: Part | null; action: string; effort: number | null; details: Record<string, string>; title: string }
export const fresh = (day: string, start: number, more: Partial<Draft> = {}): Draft => ({ key: null, day, start, end: start + 60, activity: null, subject: null, sport: null, business: null, part: null, action: '', effort: null, details: {}, title: '', ...more });
export const draftOf = (l: Line, day: string): Draft => fresh(day, l.start, { key: l.key, end: l.end, activity: l.activity, subject: l.subject, sport: l.sport });
const UNIT: Record<string, string> = { km: 'km', kg: 'kg', time: 'min', watts: 'W', meters: 'm', elevation: 'm' };
const WORDS = new Set(['position', 'match or training', 'surface', 'opponent', 'partner', 'stroke', 'singles or doubles']);

function Kind({ list, v, set, title }: { list: Activity[]; v: Activity | null; set: (a: Activity) => void; title: string }) { return <div role="group" aria-label={title} class="acts">{list.map((a) => <button type="button" key={a} class={`t-${toneOf(a)}`} aria-pressed={v === a} onClick={() => set(a)}><Icon name={iconOf({ activity: a })} />{activityName(a)}</button>)}</div>; }
export function BlockSheet({ draft, onClose }: { draft: Draft | null; onClose: () => void }) {
  const [b, set] = useState<Draft | null>(draft), money = useView('money').data, day = useView('day', draft ? { day: draft.day } : {}).data, [mine, setMine] = useState(false); useEffect(() => { if (draft) { set(draft); setMine(false); } }, [draft]);
  const put = (x: Partial<Draft>) => set((o) => (o ? { ...o, ...x } : o)), detail = (k: string, v: string) => set((o) => (o ? { ...o, details: Object.fromEntries(Object.entries({ ...o.details, [k]: v }).filter(([, z]) => z !== '')) } : o));
  /** I told "cards at 17:30", and now I add its numbers: the line keeps its hour, and is never counted twice. An hour I typed myself stays. */
  const pick = (x: Partial<Draft>) => set((o) => { if (!o) return o; const n = { ...o, ...x }, told = n.key === null && !mine && day?.day === n.day ? toldBefore(day.real, n) : null; return told ? { ...n, start: told.start, end: told.end } : n; });
  if (!b) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
  const isNew = b.key === null, sport = SPORTS[b.sport ?? ''], ok = b.activity !== null && b.end > b.start && (b.activity !== 'sport' || b.sport !== null), tone = b.activity ? toneOf(b.activity) : 'plain';
  const save = async () => {
    if (!b.activity) return; const subject = b.activity === 'study' || b.activity === 'anki' ? b.subject : null, sportId = b.activity === 'sport' ? b.sport : null, said = isNew ? 'Added' : 'Corrected';
    // Bad habits have their own count, so a line added by hand counts like a told one.
    const more = b.activity === 'anki' && b.details.reviewed && subject ? [make('anki', newKey(), { subject, day: b.day, reviewed: Number(b.details.reviewed) || 0, fresh: Number(b.details.fresh) || 0, minutes: b.end - b.start, correct: b.details.correct ? Math.min(1, Number(b.details.correct) / 100) : null })] : [];
    const done = isNew ? await act({ do: 'add', day: b.day, block: { activity: b.activity, start: b.start, end: b.end, subject, sport: sportId, business: b.activity === 'business' ? b.business : null, part: b.activity === 'business' ? b.part : null, action: b.action, effort: b.activity === 'sport' ? b.effort : null, details: b.activity === 'sport' ? b.details : {}, title: b.title }, ...(more.length ? { more } : {}) }, said)
      : await act({ do: 'edit', key: b.key!, start: b.start, end: b.end, right: { activity: b.activity, subject, sport: sportId }, ...(b.title ? { title: b.title } : {}) }, said);
    if (done) onClose();
  };
  return <Sheet open={draft !== null} onClose={onClose} title={isNew ? 'Add to my day' : 'Repair this line'}><div class="stack">
    <div class="pair"><TimeField label="From" value={b.start} onInput={(v) => { if (v !== null) { setMine(true); put({ start: v, end: v + b.end - b.start }); } }} /><TimeField label="To" value={b.end} onInput={(v) => { if (v !== null) { setMine(true); put({ end: v }); } }} /></div>
    {b.end <= b.start && <p class="small" role="alert">The end must come after the start.</p>}
    <Kind title="Work and life" list={GOOD} v={b.activity} set={(activity) => pick({ activity })} />
    {(b.activity === 'study' || b.activity === 'anki') && <div class="chips" role="group" aria-label="Subject">{SUBJECT_LIST.map(([s, n]) => <Chip key={s} tone="job" on={b.subject === s} onClick={() => pick({ subject: s })}>{n}</Chip>)}</div>}
    {b.activity === 'anki' && isNew && <div class="three"><NumberField label="Reviewed" whole value={b.details.reviewed ? Number(b.details.reviewed) : null} onInput={(v) => detail('reviewed', v === null ? '' : String(v))} /><NumberField label="New" whole value={b.details.fresh ? Number(b.details.fresh) : null} onInput={(v) => detail('fresh', v === null ? '' : String(v))} /><NumberField label="Correct" unit="%" whole max={100} value={b.details.correct ? Number(b.details.correct) : null} onInput={(v) => detail('correct', v === null ? '' : String(v))} /></div>}
    {b.activity === 'sport' && <SelectField label="Which sport" value={b.sport ?? ''} options={[['', 'Choose'], ...SPORT_LIST]} onInput={(v) => pick({ sport: v || null, details: {} })} />}
    {b.activity === 'sport' && isNew && sport && <>
      <Field label="How hard was it?" hint="1 is a walk, 10 is everything I had">{() => <Scale label="How hard, 1 to 10" tone="hercules" to={10} value={b.effort} onInput={(effort) => put({ effort })} />}</Field>
      {b.sport === 'gym' && <><div class="chips" role="group" aria-label="Session">{Object.keys(SESSIONS).map((s) => <Chip key={s} tone="hercules" on={b.details.session === s} onClick={() => detail('session', b.details.session === s ? '' : s)}>{s}</Chip>)}</div><SelectField label="Main exercise" value={b.details.exercise ?? ''} options={[['', 'None'], ...Object.keys(EXERCISES).map((e): [string, string] => [e, e])]} onInput={(v) => detail('exercise', v)} /></>}
      <div class="pair">{sport.fields.filter((f) => f !== 'exercise' && f !== 'muscles').map((f) => (WORDS.has(f) ? <TextField key={f} label={f[0]!.toUpperCase() + f.slice(1)} max={60} value={b.details[f] ?? ''} onInput={(v) => detail(f, v)} /> : <NumberField key={f} label={f[0]!.toUpperCase() + f.slice(1)} {...(UNIT[f] ? { unit: UNIT[f] } : {})} value={b.details[f] ? Number(b.details[f]) : null} onInput={(v) => detail(f, v === null ? '' : String(v))} />))}</div>
      <More title="Which muscles?"><div class="chips">{MUSCLES.map((m) => { const on = (b.details.muscles ?? '').split(', ').includes(m), l = (b.details.muscles ?? '').split(', ').filter(Boolean); return <Chip key={m} tone="hercules" on={on} onClick={() => detail('muscles', (on ? l.filter((x) => x !== m) : [...l, m]).join(', '))}>{m}</Chip>; })}</div></More>
    </>}
    {b.activity === 'business' && isNew && <>{(money?.businesses.length ?? 0) > 0 && <SelectField label="Which business" value={b.business ?? ''} options={[['', 'None yet'], ...money!.businesses.map((x): [string, string] => [x.key, x.title])]} onInput={(v) => put({ business: v || null })} />}<Segmented label="Part" value={b.part ?? 'initialisation'} options={PARTS.map((p): [Part, string] => [p, p[0]!.toUpperCase() + p.slice(1)])} onInput={(part) => put({ part })} /><TextField label="What I did" max={60} value={b.action} placeholder="Called 5 shops" onInput={(action) => put({ action })} /></>}
    <More title="Something else" open={Boolean(b.activity && (PLAIN.includes(b.activity) || BAD.includes(b.activity)))}><div class="stack tight"><Kind title="Ordinary" list={PLAIN} v={b.activity} set={(activity) => put({ activity })} /><Kind title="Bad habits" list={BAD} v={b.activity} set={(activity) => put({ activity })} /></div></More>
    <Button kind="primary" tone={tone === 'plain' || tone === 'bad' ? 'zeus' : tone} large wide disabled={!ok} onClick={() => void save()}>{isNew ? 'Add' : 'Save'}</Button>
    {!isNew && <Button kind="danger" icon="trash" wide onClick={() => { void act({ do: 'remove', key: b.key! }, 'Removed'); onClose(); }}>It did not happen</Button>}
  </div></Sheet>;
}
/** An exam known by its day only: Zeus must not guess its hour. */
export function ExamHour({ id, title }: { id: string; title: string }) {
  const [at, set] = useState<number | null>(null);
  return <div class="line end"><div class="grow"><TimeField label={`${title}: at what time?`} value={at} onInput={set} /></div><Button kind="primary" tone="job" disabled={at === null} onClick={() => void save(make('exam', id, { start: at }), 'Noted')}>Save</Button></div>;
}
