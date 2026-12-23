// From a lesson to a list of concepts: copy a request, give it to any AI with the PDF, paste its answer, check, save.
import { useEffect, useState } from 'preact/hooks';
import { client } from '../../app/client.ts';
import type { Draft } from '../../agents/job/import.ts';
import type { SubjectView } from '../../app/views/agents.ts';
import type { Subject } from '../../core/model/kinds.ts';
import { toast, useView } from '../hooks.ts';
import { make, newKey, save } from '../forms.ts';
import { AreaField, Button, DayField, Icon, More, NumberField, Scale, Segmented, Sheet, Tag, TextField } from '../kit/index.tsx';

interface Kept extends Draft { id: string; keep: boolean }
/** Job counts the work from the day of the lesson, and does not ask what was not taught yet. */
export type Seen = 'now' | 'before' | 'later';
export function SeenField({ seen, when, today, onSeen, onWhen }: { seen: Seen; when: string | null; today: string; onSeen: (s: Seen) => void; onWhen: (d: string | null) => void }) {
  return <div class="stack tight"><div class="field"><span class="label">Seen in class?</span><Segmented label="Seen in class?" value={seen} options={[['now', 'This week'], ['before', 'Before'], ['later', 'Not yet']]} onInput={onSeen} /></div>{seen === 'later' && <DayField label="It will be seen on" value={when} onInput={onWhen} min={today} hint="Until then, I do not ask it." />}</div>;
}
export const sinceOf = (seen: Seen, when: string | null, today: string): string | null => (seen === 'now' ? today : seen === 'later' ? when : null);
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export function ImportSheet({ subject, known, today, open, onClose }: { subject: Subject; known: SubjectView['concepts']; today: string; open: boolean; onClose: () => void }) { return <Sheet open={open} onClose={onClose} title="Import a lesson" roomy>{open && <Steps subject={subject} known={known} today={today} onClose={onClose} />}</Sheet>; }
function Steps({ subject, known, today, onClose }: { subject: Subject; known: SubjectView['concepts']; today: string; onClose: () => void }) {
  const prompt = useView('prompt', { subject }).data ?? '', [copied, setCopied] = useState(false), [answer, setAnswer] = useState(''), [list, setList] = useState<Kept[] | null>(null), [ignored, setIgnored] = useState<string[]>([]), [open, setOpen] = useState<string | null>(null), [busy, setBusy] = useState(false), [seen, setSeen] = useState<Seen>('now'), [when, setWhen] = useState<string | null>(null);
  useEffect(() => { if (!answer.trim()) { setList(null); return; } let on = true; const t = setTimeout(() => void client.view('concepts', { subject, answer }).then((p) => { if (!on) return; setIgnored(p.ignored); setList(p.drafts.map((d, i) => ({ ...d, id: `${i}`, keep: d.duplicate === null }))); }, () => on && toast('I could not read this answer.', { bad: true })), 250); return () => { on = false; clearTimeout(t); }; }, [answer]);
  const copy = async () => { try { await navigator.clipboard.writeText(prompt); setCopied(true); } catch { toast('Copy the text by hand below.', { bad: true }); } }, put = (id: string, x: Partial<Kept>) => setList((l) => l && l.map((d) => (d.id === id ? { ...d, ...x } : d))), kept = list?.filter((d) => d.keep && d.title.trim()) ?? [];
  const store = async () => {
    setBusy(true); const keys = new Map(known.map((c) => [plain(c.title), c.key])), mine = kept.map((d) => ({ d, key: newKey() })); for (const m of mine) keys.set(plain(m.d.title), m.key);
    const done = await save(mine.map(({ d, key }) => make('concept', key, { subject, title: d.title.trim(), importance: d.importance, difficulty: d.difficulty, hours: d.hours, prerequisites: [...new Set(d.prerequisites.flatMap((p) => keys.get(plain(p)) ?? []))].filter((k) => k !== key), since: sinceOf(seen, when, today) })), `${kept.length} concepts saved`); setBusy(false); if (done) onClose();
  };
  return <div class="stack import">
    <ol class="how"><li><b class="num">1</b><div class="grow"><p>Copy my request.</p><Button kind={copied ? 'soft' : 'primary'} tone="job" icon={copied ? 'check' : 'copy'} onClick={() => void copy()}>{copied ? 'Copied' : 'Copy the request'}</Button><More title="Read it"><textarea class="input" readOnly rows={7} aria-label="The request" value={prompt} onFocus={(e) => e.currentTarget.select()} /></More></div></li><li><b class="num">2</b><p>Give it to any AI, together with your PDF.</p></li><li><b class="num">3</b><div class="grow"><AreaField label="Paste the answer here" value={answer} onInput={setAnswer} rows={list ? 3 : 6} placeholder="Derivatives | 5 | 3 | 2.5 | Limits" /></div></li></ol>
    {list && (list.length === 0 ? <p class="sub line"><Icon name="alert" />I found no concept in this text. Copy the whole answer.</p> : <><p class="line"><b class="mid grow">{list.length} concepts found</b><span class="sub">Tap to correct</span></p>
      <ul class="drafts">{list.map((d) => <li key={d.id} class={d.keep ? '' : 'off'}><div class="line"><button type="button" class={`tick ${d.keep ? 'on' : ''} t-job`} aria-pressed={d.keep} aria-label={`Keep ${d.title}`} onClick={() => put(d.id, { keep: !d.keep })}>{d.keep && <Icon name="check" size={20} bold />}</button><button type="button" class="grow name" aria-expanded={open === d.id} onClick={() => setOpen(open === d.id ? null : d.id)}><b>{d.title}</b><small>Important {d.importance}, hard {d.difficulty}{d.hours !== null ? `, ${d.hours} h` : ''}{d.prerequisites.length ? `. After ${d.prerequisites.join(', ')}` : ''}</small></button>{d.duplicate !== null ? <Tag alarm>Already there</Tag> : d.guessed.length > 0 && <Tag>Guessed</Tag>}</div>
        {open === d.id && <div class="stack tight inner"><TextField label="Name" value={d.title} onInput={(title) => put(d.id, { title })} /><div class="field"><span class="label">Important</span><Scale label="Importance" tone="job" value={d.importance} onInput={(importance) => put(d.id, { importance })} /></div><div class="field"><span class="label">Difficult</span><Scale label="Difficulty" tone="job" value={d.difficulty} onInput={(difficulty) => put(d.id, { difficulty })} /></div><NumberField label="Hours to learn it" value={d.hours} onInput={(hours) => put(d.id, { hours })} max={200} /></div>}</li>)}</ul></>)}
    {ignored.length > 0 && <More title={`${ignored.length} lines I could not read`}><ul class="small">{ignored.slice(0, 20).map((l, i) => <li key={i}>{l}</li>)}</ul></More>}
    {kept.length > 0 && <SeenField seen={seen} when={when} today={today} onSeen={setSeen} onWhen={setWhen} />}
    {kept.length > 0 && <Button kind="primary" tone="job" large wide busy={busy} disabled={seen === 'later' && !when} onClick={() => void store()}>Save {kept.length} {kept.length === 1 ? 'concept' : 'concepts'}</Button>}
  </div>;
}
