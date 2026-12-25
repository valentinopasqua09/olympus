// The building blocks of every screen.
import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { Hercules, Job, Life, Money, Zeus, type State } from '../art/index.ts';
import type { Player } from '../../app/game.ts';
import { buzz, close, go, stays, toasts, act, useSignal, type Told } from '../hooks.ts';
import { Icon, type IconName } from './Icon.tsx';
export { Icon, type IconName };

type Kids = { children?: ComponentChildren };
export type Tone = Player | 'plain' | 'bad';
const cx = (...l: (string | false | null | undefined)[]) => l.filter(Boolean).join(' ');

export function Button({ kind = 'soft', tone, icon, busy, large, wide, onClick, to, disabled, submit, children, label }: Kids & { kind?: 'primary' | 'soft' | 'plain' | 'danger'; tone?: Tone; icon?: IconName; busy?: boolean; large?: boolean; wide?: boolean; onClick?: () => void; to?: string; disabled?: boolean; submit?: boolean; label?: string }) {
  const inside = <>{busy ? <i class="spin" /> : icon ? <Icon name={icon} size={large ? 24 : 20} /> : null}{children}</>, c = cx('btn', kind, tone && `t-${tone}`, large && 'large', wide && 'wide');
  return to ? <a class={c} href={to} aria-label={label}>{inside}</a> : <button type={submit ? 'submit' : 'button'} class={c} disabled={disabled || busy} aria-busy={busy} aria-label={label} onClick={() => { buzz(); onClick?.(); }}>{inside}</button>;
}
export const Round = ({ icon, label, onClick, tone, bare, disabled, to, size = 22 }: { icon: IconName; label: string; onClick?: () => void; tone?: Tone; bare?: boolean; disabled?: boolean; to?: string; size?: number }) => (to
  ? <a class={cx('round', bare && 'bare', tone && `t-${tone}`)} href={to} aria-label={label}><Icon name={icon} size={size} /></a>
  : <button type="button" class={cx('round', bare && 'bare', tone && `t-${tone}`)} aria-label={label} title={label} disabled={disabled} onClick={() => { buzz(); onClick?.(); }}><Icon name={icon} size={size} /></button>);
export const Card = ({ title, end, children, flat, class: c, tone }: Kids & { title?: string; end?: ComponentChildren; flat?: boolean; class?: string; tone?: Tone }) => (
  <section class={cx('card', flat && 'flat', tone && `t-${tone}`, c)}>{title && <header><h2>{title}</h2>{end}</header>}{children}</section>
);
export const Dot = ({ icon, tone }: { icon: IconName; tone?: Tone }) => <span class={cx('dot-icon', tone && `t-${tone}`)}><Icon name={icon} /></span>;
export function Row({ icon, tone, title, sub, end, onClick, to, label }: { icon?: IconName | undefined; tone?: Tone | undefined; title: ComponentChildren; sub?: ComponentChildren; end?: ComponentChildren; onClick?: (() => void) | undefined; to?: string; label?: string }) {
  const inside = <>{icon && <Dot icon={icon} {...(tone ? { tone } : {})} />}<div class="main"><b>{title}</b>{sub && <span>{sub}</span>}</div>{end !== undefined && <div class="end num">{end}</div>}{(onClick || to) && <Icon name="right" size={18} class="go" />}</>;
  return to ? <a class="row" href={to} aria-label={label}>{inside}</a> : onClick ? <button type="button" class="row" onClick={onClick} aria-label={label}>{inside}</button> : <div class="row">{inside}</div>;
}
export const Chip = ({ on, onClick, children, tone, icon }: Kids & { on?: boolean; onClick: () => void; tone?: Tone; icon?: IconName }) => <button type="button" class={cx('chip', tone && `t-${tone}`)} aria-pressed={on ?? false} onClick={() => { buzz(); onClick(); }}>{icon && <Icon name={icon} size={18} />}{children}</button>;
export const Tag = ({ children, tone, icon, alarm }: Kids & { tone?: Tone; icon?: IconName; alarm?: boolean }) => <span class={cx('tag', tone && `t-${tone}`, alarm && 'alarm')}>{icon && <Icon name={icon} size={14} />}{children}</span>;

// --- fields ---
export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ComponentChildren }) { const id = useId(); return <div class="field"><label class="label" for={id}>{label}</label>{children(id)}{hint && <span class="hint">{hint}</span>}</div>; }
type Base = { label: string; hint?: string };
export const TextField = ({ label, hint, value, onInput, placeholder, max = 300, focus }: Base & { value: string; onInput: (v: string) => void; placeholder?: string; max?: number; focus?: boolean }) => <Field label={label} {...(hint ? { hint } : {})}>{(id) => <input id={id} class="input" type="text" value={value} maxLength={max} placeholder={placeholder} autoComplete="off" autoFocus={focus} onInput={(e) => onInput(e.currentTarget.value)} />}</Field>;
/** Accepts a comma or a point, like I write it. Empty gives null. */
export function NumberField({ label, hint, value, onInput, placeholder, unit, min = 0, max = 1e9, whole }: Base & { value: number | null; onInput: (v: number | null) => void; placeholder?: string; unit?: string; min?: number; max?: number; whole?: boolean }) {
  const [text, set] = useState(value === null ? '' : String(value)), read = (s: string) => { const x = Number(s.replace(',', '.').replace(/\s/g, '')); return s.trim() === '' || !Number.isFinite(x) ? null : Math.max(min, Math.min(max, whole ? Math.round(x) : x)); };
  useEffect(() => { if (read(text) !== value) set(value === null ? '' : String(value)); }, [value]);
  return <Field label={unit ? `${label} (${unit})` : label} {...(hint ? { hint } : {})}>{(id) => <input id={id} class="input num" type="text" inputMode={whole ? 'numeric' : 'decimal'} value={text} placeholder={placeholder} autoComplete="off" onInput={(e) => { set(e.currentTarget.value); onInput(read(e.currentTarget.value)); }} />}</Field>;
}
const two = (n: number) => String(n).padStart(2, '0');
export const hhmm = (m: number): string => `${two(Math.floor(m / 60) % 24)}:${two(m % 60)}`;
/** Minutes of my day. My day ends at 4 in the morning, so 01:00 belongs to the evening before. */
export const minutesFrom = (s: string): number | null => { const m = /^(\d{1,2}):(\d\d)/.exec(s); if (!m) return null; const x = Number(m[1]) * 60 + Number(m[2]); return x < 240 ? x + 1440 : x; };
export const TimeField = ({ label, hint, value, onInput }: Base & { value: number | null; onInput: (v: number | null) => void }) => <Field label={label} {...(hint ? { hint } : {})}>{(id) => <input id={id} class={cx('input num', value === null && 'blank')} type="time" step={300} value={value === null ? '' : hhmm(value)} onChange={(e) => onInput(minutesFrom(e.currentTarget.value))} />}</Field>;
/** An empty date is an empty box on an iPhone: these words say that it wants a tap. */
const Unset = ({ show }: { show: boolean }) => (show ? <span class="unset" aria-hidden="true">Tap to choose<Icon name="down" size={18} /></span> : null);
export const DayField = ({ label, hint, value, onInput, min, max }: Base & { value: string | null; onInput: (v: string | null) => void; min?: string; max?: string }) => <Field label={label} {...(hint ? { hint } : {})}>{(id) => <><input id={id} class={cx('input num', !value && 'blank')} type="date" value={value ?? ''} min={min} max={max} onChange={(e) => onInput(/^\d{4}-\d\d-\d\d$/.test(e.currentTarget.value) ? e.currentTarget.value : null)} /><Unset show={!value} /></>}</Field>;
export const SelectField = <T extends string>({ label, hint, value, options, onInput }: Base & { value: T; options: readonly (readonly [T, string])[]; onInput: (v: T) => void }) => <Field label={label} {...(hint ? { hint } : {})}>{(id) => <select id={id} class="input" value={value} onChange={(e) => onInput(e.currentTarget.value as T)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>}</Field>;
export const AreaField = ({ label, hint, value, onInput, placeholder, rows = 4 }: Base & { value: string; onInput: (v: string) => void; placeholder?: string; rows?: number }) => <Field label={label} {...(hint ? { hint } : {})}>{(id) => <textarea id={id} class="input" rows={rows} value={value} placeholder={placeholder} onInput={(e) => onInput(e.currentTarget.value)} />}</Field>;
export function Segmented<T extends string>({ label, value, options, onInput }: { label: string; value: T; options: readonly (readonly [T, string])[]; onInput: (v: T) => void }) { const name = useId(); return <div class="seg" role="radiogroup" aria-label={label}>{options.map(([v, t]) => <label key={v}><input type="radio" name={name} checked={v === value} onChange={() => { buzz(); onInput(v); }} />{t}</label>)}</div>; }
export const Toggle = ({ label, sub, on, onInput, icon, tone }: { label: string; sub?: string; on: boolean; onInput: (v: boolean) => void; icon?: IconName; tone?: Tone }) => { const id = useId(); return <div class="row">{icon && <Dot icon={icon} {...(tone ? { tone } : {})} />}<label class="main" for={id}><b>{label}</b>{sub && <span>{sub}</span>}</label><input id={id} class="switch" type="checkbox" role="switch" checked={on} onChange={(e) => { buzz(); onInput(e.currentTarget.checked); }} /></div>; };
export function Stepper({ label, value, onInput, min = 0, max = 99, step = 1, show = String }: { label: string; value: number; onInput: (v: number) => void; min?: number; max?: number; step?: number; show?: (v: number) => string }) {
  const set = (v: number) => { buzz(); onInput(Math.max(min, Math.min(max, v))); };
  return <div class="step" role="group" aria-label={label} data-fast><button type="button" class="round" aria-label={`Less: ${label}`} disabled={value <= min} onClick={() => set(value - step)}><Icon name="minus" size={18} bold /></button><output class="num" aria-live="polite">{show(value)}</output><button type="button" class="round" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => set(value + step)}><Icon name="plus" size={18} bold /></button></div>;
}
export const Scale = ({ label, value, onInput, from = 1, to = 5, tone }: { label: string; value: number | null; onInput: (v: number) => void; from?: number; to?: number; tone?: Tone }) => <div class={cx('scale', tone && `t-${tone}`)} role="radiogroup" aria-label={label}>{Array.from({ length: to - from + 1 }, (_, i) => from + i).map((n) => <button type="button" key={n} class="num" role="radio" aria-checked={value === n} onClick={() => { buzz(); onInput(n); }}>{n}</button>)}</div>;
export const More = ({ title, children, open }: Kids & { title: string; open?: boolean }) => <details class="more" open={open}><summary><Icon name="right" size={18} />{title}</summary>{children}</details>;

// --- faces of the day, drawn like the characters ---
const FACES = [['Awful', '#7d86ad', 'M9 25.5c2-3.500 12-3.500 14 0', 'M9.500 11.500l4 1.500M22.500 11.500l-4 1.500'], ['Low', '#6f9ccf', 'M10 24c2.500-2 9.500-2 12 0', ''], ['Okay', '#4fb3a5', 'M10.500 22.500h11', ''], ['Good', '#74b944', 'M9.500 21c2.500 3.600 10.500 3.600 13 0', ''], ['Great', '#f2b52b', 'M8.500 19.500h15c-.8 5.200-4 7-7.500 7s-6.700-1.800-7.500-7Z', '']] as const;
export const moodName = (n: number): string => FACES[n - 1]?.[0] ?? '';
export const MoodFace = ({ value, size = 38 }: { value: number; size?: number }) => { const f = FACES[value - 1]!; return <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true"><circle cx="16" cy="16" r="15" fill={f[1]} /><ellipse cx="12" cy="7.500" rx="7" ry="3.500" fill="#fff" opacity=".28" /><g fill="#1a2140"><ellipse cx="11.200" cy="14.800" rx="1.700" ry={value === 5 ? 2.4 : 2} /><ellipse cx="20.800" cy="14.800" rx="1.700" ry={value === 5 ? 2.4 : 2} /></g><path d={f[2]} fill={value === 5 ? '#7a2436' : 'none'} stroke="#1a2140" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" />{f[3] && <path d={f[3]} stroke="#1a2140" stroke-width="1.600" stroke-linecap="round" />}</svg>; };
export const Moods = ({ value, onInput, size = 40 }: { value: number | null; onInput: (v: number) => void; size?: number }) => <div class="faces" role="radiogroup" aria-label="Mood" data-chosen={value !== null}>{FACES.map(([name], i) => <button type="button" key={name} role="radio" aria-checked={value === i + 1} onClick={() => { buzz(); onInput(i + 1); }}><MoodFace value={i + 1} size={size} />{name}</button>)}</div>;

// --- people ---
const ART = { money: Money, job: Job, hercules: Hercules, life: Life, zeus: Zeus };
export const NAME: Record<Player, string> = { zeus: 'Zeus', money: 'Money', job: 'Job', hercules: 'Hercules', life: 'Life' };
export function Portrait({ who, state = 'calm', size = 120, hour }: { who: Player; state?: State; size?: number | string; hour?: number }) { const Art = ART[who]; return <Art state={state} size={size} {...(who === 'life' && hour !== undefined ? { hour } : {})} />; }
export function Ring({ value, size = 64, width = 6, tone, children, label }: Kids & { value: number; size?: number; width?: number; tone?: Tone; label?: string }) { const r = (size - width) / 2, all = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value)); return <div class={cx('ringbox ring', tone && `t-${tone}`)} role={label ? 'img' : undefined} aria-label={label}><svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="none" aria-hidden="true"><circle class="track" cx={size / 2} cy={size / 2} r={r} stroke-width={width} />{v > 0 && <circle class="arc" cx={size / 2} cy={size / 2} r={r} stroke-width={width} stroke-dasharray={all} stroke-dashoffset={all * (1 - v)} />}</svg><div>{children}</div></div>; }
/** A face in a circle, with the way to the next level around it. */
export function Medal({ who, state = 'calm', size = 72, level, progress = 0, hour }: { who: Player; state?: State; size?: number; level?: number; progress?: number; hour?: number }) {
  const w = Math.max(3, size * 0.055), r = 50 - w / size * 50, all = 2 * Math.PI * r;
  return <span class={`medal ring t-${who}`} style={{ '--s': `${size}px` } as Record<string, string>}><svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><circle class="track" cx="50" cy="50" r={r} stroke-width={(w / size) * 100} />{progress > 0 && <circle class="arc" cx="50" cy="50" r={r} stroke-width={(w / size) * 100} stroke-dasharray={all} stroke-dashoffset={all * (1 - progress)} transform="rotate(-90 50 50)" />}</svg><span class="face"><Portrait who={who} state={state} size="100%" {...(hour === undefined ? {} : { hour })} /></span>{level !== undefined && <span class="lvl num">{level}</span>}</span>;
}
export const Say = ({ children, from = 'up', tail }: Kids & { from?: 'up' | 'left' | 'none'; tail?: string }) => <div class={cx('say', from)} style={tail ? ({ '--tail': tail } as Record<string, string>) : undefined}>{children}</div>;

// --- a page above the page ---
export function Sheet({ open, onClose, title, children, roomy }: Kids & { open: boolean; onClose: () => void; title: string; roomy?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId(), from = useRef<number | null>(null), shut = useRef(onClose); shut.current = onClose;
  // What it shows stays inside while it slides away.
  const [shown, set] = useState(open), kept = useRef(children), was = useRef(false), times = useRef(0); if (open) kept.current = children;
  // Each opening starts clean: the answers of the last form never come back in the next one.
  if (open && !was.current) times.current++; was.current = open;
  useEffect(() => { const d = ref.current; if (!d) return; if (open) { set(true); d.style.removeProperty('--drag'); if (!d.open) { d.showModal(); /* The window itself is in focus, not its close button. */ if (!d.querySelector('[autofocus]')) d.focus(); } return; } if (!d.open) return; d.close(); /* Without movement, no transition ever ends. */ const t = setTimeout(() => set(false), 700); return () => clearTimeout(t); }, [open]);
  const move = (e: PointerEvent) => { if (from.current !== null) ref.current!.style.setProperty('--drag', `${Math.max(0, e.clientY - from.current)}px`); };
  const drop = (e: PointerEvent) => { if (from.current === null) return; const far = e.clientY - from.current; from.current = null; const d = ref.current!; d.classList.remove('held'); if (far > 110) shut.current(); else d.style.setProperty('--drag', '0px'); };
  const grab = { onPointerDown: (e: PointerEvent) => { if (matchMedia('(min-width: 900px)').matches || (e.target as Element).closest('button')) return; from.current = e.clientY; (e.currentTarget as Element).setPointerCapture(e.pointerId); ref.current!.classList.add('held'); }, onPointerMove: move, onPointerUp: drop, onPointerCancel: drop };
  return (
    <dialog ref={ref} tabIndex={-1} class={cx('sheet', roomy && 'roomy')} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); shut.current(); }} onClose={() => { if (open) shut.current(); }} onClick={(e) => { if (e.target === ref.current) shut.current(); }} onTransitionEnd={(e) => { if (e.target === ref.current && !ref.current!.open) set(false); }}>
      <div class="grab" {...grab} /><div class="head" {...grab}><h2 id={id}>{title}</h2><Round icon="close" label="Close" onClick={() => shut.current()} /></div>
      <div class="body" key={times.current}>{(open || shown) && (open ? children : kept.current)}</div>
    </dialog>
  );
}
function Toast({ t }: { t: Told }) {
  // Two frames later it has been drawn, however long the page was busy.
  useEffect(() => { let clock: ReturnType<typeof setTimeout> | undefined, f = requestAnimationFrame(() => { f = requestAnimationFrame(() => { clock = setTimeout(() => close(t.id), stays(t)); }); }); return () => { cancelAnimationFrame(f); clearTimeout(clock); }; }, [t.id]);
  return <div class={cx('toast', t.bad && 'bad')} onClick={() => close(t.id)}><p>{t.text}</p>{t.undo ? <button type="button" onClick={() => { close(t.id); void act({ do: 'undo', id: t.undo! }, 'Undone'); }}>Undo</button> : t.button ? <button type="button" onClick={() => { close(t.id); t.button!.run(); }}>{t.button.text}</button> : null}</div>;
}
export const Toasts = () => <div class="toasts" role="status" aria-live="polite">{useSignal(toasts).map((t) => <Toast key={t.id} t={t} />)}</div>;

// --- nothing yet, wait, problem ---
export const Empty = ({ art, icon, tone, title, text, children }: Kids & { art?: Player; icon?: IconName; tone?: Tone; title: string; text?: string }) => <div class={cx('empty', tone && `t-${tone}`)}>{art ? <Medal who={art} size={104} /> : icon ? <Dot icon={icon} {...(tone ? { tone } : {})} /> : null}<h2>{title}</h2>{text && <p>{text}</p>}{children}</div>;
export const Bones = ({ rows = 3, height = 84 }: { rows?: number; height?: number }) => <div class="stack" aria-busy="true"><span class="hide">Loading</span>{Array.from({ length: rows }, (_, i) => <div key={i} class="bone" style={{ height: `${height * (i === 0 ? 1.6 : 1)}px` }} />)}</div>;
export const Fail = ({ again, text }: { again: () => void; text?: string }) => <div class="card"><Empty art="zeus" title="Something went wrong" text={text ?? 'Your days are safe on this device. Try again.'}><Button kind="primary" tone="zeus" icon="refresh" onClick={again}>Try again</Button></Empty></div>;
/** Shows the skeleton, the problem, or the screen. */
export function Ready<T>({ of, children, rows }: { of: { data: T | null; error: Error | null; again: () => void }; children: (data: T) => ComponentChildren; rows?: number }) { return of.data !== null ? <>{children(of.data)}</> : of.error ? <Fail again={of.again} /> : <Bones {...(rows ? { rows } : {})} />; }
export const Bar = ({ value, tone }: { value: number; tone?: Tone }) => <div class={cx('bar', tone && `t-${tone}`)}><i style={{ width: `${Math.round(100 * Math.max(0, Math.min(1, value)))}%` }} /></div>;
export { go, cx };
