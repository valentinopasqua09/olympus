// The day, hour by hour: the plan on the left, what I really did on the right. One drag repairs a line.
import { useEffect, useRef, useState } from 'preact/hooks';
import { SUBJECT_NAME } from '../../agents/words.ts';
import type { DayView, Line } from '../../app/views/day.ts';
import { act, buzz } from '../hooks.ts';
import { cx, hhmm, Icon } from './index.tsx';
import { LEAST, PX, lanes, nameOf, reach } from './lanes.ts';

const SNAP = 5;
/** "cs" is CS, "watching" begins with a capital letter: what a person would write. */
const spelled = (l: Line): string => (l.subject && l.sub === l.subject ? SUBJECT_NAME[l.subject] : l.sub.slice(0, 1).toUpperCase() + l.sub.slice(1));
interface Hold { key: string; how: 'move' | 'end'; from: number; start: number; end: number; moved: boolean }
/** How many whole lines of small text fit under the title, in a box of `h` pixels, with the letter size of this phone. */
const fits = (h: number): number => { const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; return Math.max(1, Math.floor((h - 1.23 * rem) / (0.91 * rem))); };
export function Timetable({ d, onOpen, onAdd, only }: { d: DayView; onOpen: (l: Line, planned: boolean) => void; onAdd?: (start: number) => void; only?: 'plan' | 'real' }) {
  const all = [...(only === 'real' ? [] : d.planned), ...(only === 'plan' ? [] : d.real)], edges = [...(only === 'real' && all.length ? [d.wake, d.wentToBed].filter((x) => x !== null) : [d.me.wake, d.bed ?? d.me.bed, d.wake ?? d.me.wake]), ...all.flatMap((l) => [l.start, l.end]), ...d.busy.flatMap((b) => [b.start, b.end])], from = Math.floor((Math.min(...edges) - 10) / 60) * 60, to = Math.ceil((Math.max(...edges) + 10) / 60) * 60;
  const hold = useRef<Hold | null>(null), wait = useRef(0), box = useRef<HTMLDivElement>(null), [ghost, setGhost] = useState<{ key: string; start: number; end: number; live: boolean } | null>(null);
  useEffect(() => { setGhost((g) => (g && !g.live ? null : g)); }, [d.real]); useEffect(() => () => clearTimeout(wait.current), []);
  // Today opens on now, not on an empty morning. After the page itself went back to the top.
  useEffect(() => { if (d.minute === null) return; const f = requestAnimationFrame(() => { const now = box.current?.querySelector('.nowline')?.getBoundingClientRect(); if (now && now.top > innerHeight * 0.6) scrollTo(0, scrollY + now.top - innerHeight * 0.34); }); return () => cancelAnimationFrame(f); }, [d.day]);
  const y = (m: number) => (m - from) * PX, drag = (l: Line, how: Hold['how'], e: PointerEvent, el: Element) => { hold.current = { key: l.key, how, from: e.clientY, start: l.start, end: l.end, moved: false }; try { el.setPointerCapture(e.pointerId); } catch { /* the finger already left */ } setGhost({ key: l.key, start: l.start, end: l.end, live: true }); buzz(14); };
  const down = (l: Line, how: Hold['how']) => (e: PointerEvent) => { if (e.button) return; const el = e.currentTarget as Element; e.stopPropagation(); if (e.pointerType === 'mouse' || how === 'end' || (e.target as Element).closest('.grip')) { drag(l, how, e, el); return; } clearTimeout(wait.current); const x = e.clientX, y0 = e.clientY, stop = (m: PointerEvent) => { if (Math.hypot(m.clientX - x, m.clientY - y0) > 8) off(); }, off = () => { clearTimeout(wait.current); removeEventListener('pointermove', stop); removeEventListener('pointerup', off); }; addEventListener('pointermove', stop); addEventListener('pointerup', off); wait.current = window.setTimeout(() => { off(); drag(l, how, e, el); }, 260); };
  const move = (e: PointerEvent) => { const h = hold.current; if (!h) return; const by = Math.round((e.clientY - h.from) / PX / SNAP) * SNAP; if (by) h.moved = true; const start = h.how === 'move' ? Math.max(240, Math.min(1650, h.start + by)) : h.start, end = h.how === 'move' ? start + h.end - h.start : Math.max(h.start + 10, Math.min(1680, h.end + by)); setGhost((g) => (g && g.start === start && g.end === end ? g : { key: h.key, start, end, live: true })); };
  const drop = (l: Line) => (e: PointerEvent) => { const h = hold.current; hold.current = null; clearTimeout(wait.current); if (!h) return; if (!h.moved || !ghost) { setGhost(null); if (e.type === 'pointerup' && h.how === 'move') onOpen(l, false); return; } const to = { start: ghost.start, end: ghost.end }; setGhost({ ...ghost, live: false }); buzz(); void act({ do: 'edit', key: l.key, ...to }, `${hhmm(to.start)} to ${hhmm(to.end)}`).then((ok) => { if (!ok) setGhost(null); }); };
  // While a line is held, the page must not scroll under the finger.
  useEffect(() => { const el = box.current; if (!el) return; const stop = (e: TouchEvent) => { if (hold.current) e.preventDefault(); }; el.addEventListener('touchmove', stop, { passive: false }); return () => el.removeEventListener('touchmove', stop); }, []);
  const block = (l: Line, planned: boolean, at: [number, number, number] | undefined, [above, below]: [number, number]) => {
    const g = ghost?.key === l.key ? ghost : null, start = g?.start ?? l.start, end = g?.end ?? l.end, [lane, of, push] = at ?? [0, 1, 0], lower = g ? 0 : push, h = Math.max(LEAST, (end - start) * PX - 2 - lower), full = planned && l.done >= 0.95, style = { top: `${y(start) + lower}px`, height: `${h}px`, left: `${(100 * lane) / of}%`, width: `calc(${100 / of}% - ${lane < of - 1 ? 2 : 0}px)` };
    const inside = <><span class="hide">{planned ? 'Planned' : 'Done'}: </span><b>{full && <Icon name="check" size={13} bold />}{l.title}</b>{h > 36 && <span class={fits(h) > 1 ? 'about' : 'about one'} style={{ '--n': fits(h) }}>{g?.live ? `${hhmm(start)} to ${hhmm(end)}` : spelled(l) || (of > 2 ? '' : hhmm(start))}</span>}<span class="hide">, {l.guessed && 'about '}{hhmm(start)} to {hhmm(end)}</span></>, c = cx('tb', `t-${l.tone}`, planned && 'planned', full && 'full', l.guessed && 'guess', g?.live && 'held', h < 30 && 'tiny', of > 2 && 'slim');
    if (planned) return <button type="button" key={l.key} class={c} style={style} onClick={() => onOpen(l, true)}>{inside}{above + below > 0 && <i class="reach" aria-hidden="true" style={{ top: `${-above}px`, bottom: `${-below}px` }} />}</button>;
    return <div key={l.key} class={c} style={style} role="button" tabIndex={0} onPointerDown={down(l, 'move')} onPointerMove={move} onPointerUp={drop(l)} onPointerCancel={drop(l)} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(l, false); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const by = e.key === 'ArrowUp' ? -SNAP : SNAP; void act({ do: 'edit', key: l.key, start: l.start + by, end: l.end + by }); } }}>{inside}<i class="grip" aria-hidden="true"><Icon name="grip" size={16} /></i><i class="edge" aria-hidden="true" onPointerDown={down(l, 'end')} onPointerMove={move} onPointerUp={drop(l)} onPointerCancel={drop(l)} /></div>;
  };
  const col = (list: readonly Line[], planned: boolean) => { const at = lanes(list), more = reach(list, at); return list.map((l) => block(l, planned, at.get(l.key), more.get(l.key) ?? [0, 0])); };
  return (
    <div class={cx('tt', only && 'single')} ref={box} style={{ height: `${y(to) + 14}px` }}>
      {Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60).map((m) => <div key={m} class={d.minute !== null && Math.abs(m - d.minute) < 20 ? 'hour under' : 'hour'} style={{ top: `${y(m)}px` }}><time class="num">{hhmm(m)}</time></div>)}
      {d.minute !== null && d.minute > from && d.minute < to && <div class="nowline" style={{ top: `${y(d.minute)}px` }}><time class="num">{hhmm(d.minute)}</time></div>}
      <div class="lanes"><div class="behind">{d.busy.map((b, i) => <div key={i} class={`busy ${b.kind} ${nameOf(b, only === 'plan' ? d.planned : d.real)}`} style={{ top: `${y(b.start)}px`, height: `${Math.max(20, (b.end - b.start) * PX - 2)}px` }}><span>{b.title}</span></div>)}</div>
        {only !== 'real' && <div class="col">{col(d.planned, true)}</div>}{only !== 'plan' && <div class="col real" onClick={(e) => { if (!onAdd || e.target !== e.currentTarget) return; const r = e.currentTarget.getBoundingClientRect(); onAdd(Math.round((from + (e.clientY - r.top) / PX) / 15) * 15); }}>{col(d.real, false)}</div>}</div>
      {d.bed !== null && only !== 'real' && <div class="bedline" style={{ top: `${y(d.bed)}px` }}><Icon name="moon" size={14} />Lights out</div>}
    </div>
  );
}
