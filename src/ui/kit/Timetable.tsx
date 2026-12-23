// The day, hour by hour: the plan on the left, what I really did on the right. One drag repairs a line.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { DayView, Line } from '../../app/views/day.ts';
import { act, buzz } from '../hooks.ts';
import { cx, hhmm, Icon } from './index.tsx';

const PX = 0.92, SNAP = 5;
/** Lines that cross share the width. */
function lanes(list: readonly Line[]): Map<string, [lane: number, of: number]> {
  const out = new Map<string, [number, number]>(), sorted = [...list].sort((a, b) => a.start - b.start || b.end - a.end); let group: Line[] = [], until = -1;
  const flush = () => { const ends: number[] = [], at = group.map((l) => { let k = ends.findIndex((e) => e <= l.start); if (k < 0) k = ends.length; ends[k] = Math.max(l.end, l.start + 20); return k; }); group.forEach((l, i) => out.set(l.key, [at[i]!, ends.length])); group = []; };
  for (const l of sorted) { if (group.length && l.start >= until) flush(); group.push(l); until = Math.max(group.length === 1 ? 0 : until, l.end, l.start + 20); } flush(); return out;
}
interface Hold { key: string; how: 'move' | 'end'; from: number; start: number; end: number; moved: boolean }
export function Timetable({ d, onOpen, onAdd, only }: { d: DayView; onOpen: (l: Line, planned: boolean) => void; onAdd?: (start: number) => void; only?: 'plan' | 'real' }) {
  const all = [...(only === 'real' ? [] : d.planned), ...(only === 'plan' ? [] : d.real)], edges = [d.me.wake, d.bed ?? d.me.bed, d.wake ?? d.me.wake, ...all.flatMap((l) => [l.start, l.end]), ...d.busy.flatMap((b) => [b.start, b.end])], from = Math.floor((Math.min(...edges) - 10) / 60) * 60, to = Math.ceil((Math.max(...edges) + 10) / 60) * 60;
  const hold = useRef<Hold | null>(null), wait = useRef(0), box = useRef<HTMLDivElement>(null), [ghost, setGhost] = useState<{ key: string; start: number; end: number; live: boolean } | null>(null);
  useEffect(() => { setGhost((g) => (g && !g.live ? null : g)); }, [d.real]); useEffect(() => () => clearTimeout(wait.current), []);
  const y = (m: number) => (m - from) * PX, drag = (l: Line, how: Hold['how'], e: PointerEvent, el: Element) => { hold.current = { key: l.key, how, from: e.clientY, start: l.start, end: l.end, moved: false }; try { el.setPointerCapture(e.pointerId); } catch { /* the finger already left */ } setGhost({ key: l.key, start: l.start, end: l.end, live: true }); buzz(14); };
  const down = (l: Line, how: Hold['how']) => (e: PointerEvent) => { if (e.button) return; const el = e.currentTarget as Element; e.stopPropagation(); if (e.pointerType === 'mouse' || how === 'end' || (e.target as Element).closest('.grip')) { drag(l, how, e, el); return; } clearTimeout(wait.current); const x = e.clientX, y0 = e.clientY, stop = (m: PointerEvent) => { if (Math.hypot(m.clientX - x, m.clientY - y0) > 8) off(); }, off = () => { clearTimeout(wait.current); removeEventListener('pointermove', stop); removeEventListener('pointerup', off); }; addEventListener('pointermove', stop); addEventListener('pointerup', off); wait.current = window.setTimeout(() => { off(); drag(l, how, e, el); }, 260); };
  const move = (e: PointerEvent) => { const h = hold.current; if (!h) return; const by = Math.round((e.clientY - h.from) / PX / SNAP) * SNAP; if (by) h.moved = true; const start = h.how === 'move' ? Math.max(240, Math.min(1650, h.start + by)) : h.start, end = h.how === 'move' ? start + h.end - h.start : Math.max(h.start + 10, Math.min(1680, h.end + by)); setGhost((g) => (g && g.start === start && g.end === end ? g : { key: h.key, start, end, live: true })); };
  const drop = (l: Line) => (e: PointerEvent) => { const h = hold.current; hold.current = null; clearTimeout(wait.current); if (!h) return; if (!h.moved || !ghost) { setGhost(null); if (e.type === 'pointerup' && h.how === 'move') onOpen(l, false); return; } const to = { start: ghost.start, end: ghost.end }; setGhost({ ...ghost, live: false }); buzz(); void act({ do: 'edit', key: l.key, ...to }, `${hhmm(to.start)} to ${hhmm(to.end)}`).then((ok) => { if (!ok) setGhost(null); }); };
  // While a line is held, the page must not scroll under the finger.
  useEffect(() => { const el = box.current; if (!el) return; const stop = (e: TouchEvent) => { if (hold.current) e.preventDefault(); }; el.addEventListener('touchmove', stop, { passive: false }); return () => el.removeEventListener('touchmove', stop); }, []);
  const block = (l: Line, planned: boolean, at: [number, number] | undefined) => {
    const g = ghost?.key === l.key ? ghost : null, start = g?.start ?? l.start, end = g?.end ?? l.end, h = Math.max(21, (end - start) * PX - 2), [lane, of] = at ?? [0, 1], full = planned && l.done >= 0.95, style = { top: `${y(start)}px`, height: `${h}px`, left: `${(100 * lane) / of}%`, width: `calc(${100 / of}% - ${lane < of - 1 ? 2 : 0}px)` };
    const inside = <><b>{full && <Icon name="check" size={13} bold />}{l.title}</b>{h > 36 && <span>{g?.live ? `${hhmm(start)} to ${hhmm(end)}` : l.sub || hhmm(start)}</span>}</>, said = `${planned ? 'Planned' : 'Done'}: ${l.title}, ${hhmm(start)} to ${hhmm(end)}${l.guessed ? ', about' : ''}`, c = cx('tb', `t-${l.tone}`, planned && 'planned', full && 'full', l.guessed && 'guess', g?.live && 'held', h < 30 && 'tiny');
    if (planned) return <button type="button" key={l.key} class={c} style={style} aria-label={said} onClick={() => onOpen(l, true)}>{inside}</button>;
    return <div key={l.key} class={c} style={style} role="button" tabIndex={0} aria-label={said} onPointerDown={down(l, 'move')} onPointerMove={move} onPointerUp={drop(l)} onPointerCancel={drop(l)} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(l, false); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const by = e.key === 'ArrowUp' ? -SNAP : SNAP; void act({ do: 'edit', key: l.key, start: l.start + by, end: l.end + by }); } }}>{inside}<i class="grip" aria-hidden="true"><Icon name="grip" size={16} /></i><i class="edge" aria-hidden="true" onPointerDown={down(l, 'end')} onPointerMove={move} onPointerUp={drop(l)} onPointerCancel={drop(l)} /></div>;
  };
  const col = (list: readonly Line[], planned: boolean) => { const at = lanes(list); return list.map((l) => block(l, planned, at.get(l.key))); };
  return (
    <div class={cx('tt', only && 'single')} ref={box} style={{ height: `${y(to) + 14}px` }}>
      {Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60).map((m) => <div key={m} class="hour" style={{ top: `${y(m)}px` }}><time class="num">{hhmm(m)}</time></div>)}
      {d.minute !== null && d.minute > from && d.minute < to && <div class="nowline" style={{ top: `${y(d.minute)}px` }}><time class="num">{hhmm(d.minute)}</time></div>}
      <div class="lanes"><div class="behind">{d.busy.map((b, i) => <div key={i} class={`busy ${b.kind}`} style={{ top: `${y(b.start)}px`, height: `${Math.max(20, (b.end - b.start) * PX - 2)}px` }}><span>{b.title}</span></div>)}</div>
        {only !== 'real' && <div class="col">{col(d.planned, true)}</div>}{only !== 'plan' && <div class="col real" onClick={(e) => { if (!onAdd || e.target !== e.currentTarget) return; const r = e.currentTarget.getBoundingClientRect(); onAdd(Math.round((from + (e.clientY - r.top) / PX) / 15) * 15); }}>{col(d.real, false)}</div>}</div>
      {d.bed !== null && only !== 'real' && <div class="bedline" style={{ top: `${y(d.bed)}px` }}><Icon name="moon" size={14} />Lights out</div>}
    </div>
  );
}
