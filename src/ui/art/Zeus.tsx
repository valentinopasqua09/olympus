// Zeus: a living spark. A heart of storm light, wrapped in flames of plasma that never stop moving, with a crown of bolts and calm eyes.
import { useEffect, useRef } from 'preact/hooks';
import { a11y, useNames, type ArtProps, type State } from './common.ts';

const TAU = Math.PI * 2, RADIUS = 53;
interface Layer { reach: number; speed: number; turn: number; color: string; alpha: number }
interface Mood { layers: Layer[]; bolts: string; core: string; arcs: number; out: number; rough: number; pace: number }
const layers = (outer: string, middle: string, inner: string, k = 1): Layer[] => [
  { reach: 62 * k, speed: 0.55, turn: 0, color: outer, alpha: 0.26 }, { reach: 52 * k, speed: -0.7, turn: 1.9, color: outer, alpha: 0.3 }, { reach: 42 * k, speed: 0.9, turn: 4.1, color: middle, alpha: 0.36 }, { reach: 29 * k, speed: -1.15, turn: 2.7, color: inner, alpha: 0.55 }, { reach: 16 * k, speed: 1.4, turn: 5.2, color: '#ffffff', alpha: 0.7 },
];
const MOODS: Record<State, Mood> = {
  calm: { layers: layers('#6a4dff', '#5b8cff', '#9fd4ff'), bolts: '#a99bff', core: '#eef4ff', arcs: 4, out: 17, rough: 6, pace: 1 },
  proud: { layers: layers('#ffb01f', '#ffcb45', '#fff0a8', 1.12), bolts: '#ffd76a', core: '#fffdf0', arcs: 7, out: 24, rough: 7, pace: 1.35 },
  worried: { layers: layers('#39407f', '#525c9f', '#8d99cf', 0.72), bolts: '#8a93cc', core: '#cdd5f5', arcs: 3, out: 12, rough: 11, pace: 1.8 },
  speaking: { layers: layers('#3f7bff', '#4fb0ff', '#b8ecff', 1.08), bolts: '#9adcff', core: '#ffffff', arcs: 6, out: 22, rough: 7, pace: 1.6 },
};
/** How far the plasma reaches at an angle: longer above, like a flame, and a little longer below, like a beard of light. */
function reach(a: number, t: number, l: Layer): number {
  const wave = Math.sin(3 * a + 1.3 * t + l.turn) + 0.65 * Math.sin(5 * a - 1.9 * t + 2 * l.turn) + 0.42 * Math.sin(8 * a + 2.6 * t + 3 * l.turn), up = Math.max(0, -Math.sin(a)), down = Math.max(0, Math.sin(a));
  return RADIUS - 3 + l.reach * (0.3 + 0.55 * up ** 1.3 + 0.16 * down ** 3) * (0.3 + 1.5 * ((wave + 2.07) / 4.14) ** 2);
}
const POINTS = 96;
/** The outline of one flame, as points on a round of 200 by 200. */
function flame(t: number, l: Layer): [number, number][] { return Array.from({ length: POINTS }, (_, i) => { const a = (i / POINTS) * TAU, r = reach(a, t * l.speed, l), lean = Math.sin(t * 0.7 + l.turn) * 0.05 * Math.max(0, -Math.sin(a)); return [100 + Math.cos(a + lean) * r, 100 + Math.sin(a + lean) * r]; }); }
const mid = (p: [number, number], q: [number, number]): [number, number] => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
const pathOf = (l: [number, number][]): string => { const s = mid(l.at(-1)!, l[0]!); return `M${s[0].toFixed(1)} ${s[1].toFixed(1)}${l.map((p, i) => { const m = mid(p, l[(i + 1) % l.length]!); return `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`; }).join('')}Z`; };

/** The moving part. It sleeps when nobody looks, and stays still for people who asked for less motion. */
/** The storm around Zeus, in milliseconds: how long it plays, the time between two pictures, and what "late" means. */
const AWAKE = 12_000, STEP = 50, SLOW = 120;
export function Lightning({ state = 'calm', size }: { state?: State; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext('2d'); if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), still = matchMedia('(prefers-reduced-motion: reduce)').matches, mood = MOODS[state], u = (size * dpr) / 200; canvas.width = canvas.height = Math.round(size * dpr);
    let frame = 0, last = 0, seen = true, seed = 7; const luck = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const draw = (time: number) => {
      const t = (time / 1000) * mood.pace; ctx.setTransform(u, 0, 0, u, 0, 0); ctx.clearRect(0, 0, 200, 200); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const l of mood.layers) {
        const p = flame(t, l), s = mid(p.at(-1)!, p[0]!); ctx.beginPath(); ctx.moveTo(...s); p.forEach((q, i) => ctx.quadraticCurveTo(...q, ...mid(q, p[(i + 1) % p.length]!)));
        const g = ctx.createRadialGradient(100, 100, RADIUS - 8, 100, 100, Math.min(99, RADIUS + l.reach)); g.addColorStop(0, l.color); g.addColorStop(0.4, `${l.color}a8`); g.addColorStop(1, `${l.color}00`); ctx.fillStyle = g; ctx.globalAlpha = Math.min(1, l.alpha * 1.5); ctx.fill();
      }
      for (let i = 0; i < mood.arcs; i++) {
        // Each bolt lives about a second, then another one is born somewhere else.
        const life = (t * 0.8 + i / mood.arcs) % 1, turn = Math.floor(t * 0.8 + i / mood.arcs), a = ((turn * 2.399 + i * 1.7) % TAU) + t * 0.1, wide = 0.6 + ((turn * 0.618 + i * 0.37) % 1) * 0.9, power = Math.sin(Math.PI * life), n = 13;
        seed = 1 + ((turn * 7919 + i * 104729 + Math.floor(t * 13)) % 2147483000); ctx.beginPath();
        for (let k = 0; k <= n; k++) { const p = k / n, at = a + wide * p, far = RADIUS + Math.sin(Math.PI * p) * mood.out * (0.6 + power * 0.7) + (k && k < n ? (luck() - 0.5) * mood.rough : 0); ctx.lineTo(100 + Math.cos(at) * far, 100 + Math.sin(at) * far); }
        for (const [w, o, c] of [[7, 0.14, mood.bolts], [2.6, 0.4, mood.bolts], [0.95, 0.95, mood.core]] as const) { ctx.lineWidth = w; ctx.globalAlpha = o * power; ctx.strokeStyle = c; ctx.stroke(); }
      }
      for (let i = 0; i < 18; i++) { const p = (t * 0.12 * (1 + (i % 3) * 0.3) + i * 0.618) % 1, a = i * 2.399, far = 62 + 36 * p; ctx.globalAlpha = Math.sin(Math.PI * p) * 0.85; ctx.fillStyle = i % 3 ? mood.core : mood.bolts; ctx.beginPath(); ctx.arc(100 + Math.cos(a + p * 0.6) * far, 100 + Math.sin(a + p * 0.6) * far - 16 * p, 0.6 + (i % 3) * 0.4, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
    };
    // The storm rests after a while and wakes at the next touch. A phone too slow for it (three late pictures in a row) keeps the last picture: my finger comes first.
    let begun = 0, before = 0, late = 0;
    const loop = (time: number) => {
      begun ||= time; late = before && time - before > SLOW ? late + 1 : 0; before = time; if (time - begun > AWAKE || late >= 3) { frame = 0; return; }
      frame = requestAnimationFrame(loop); if (time - last < STEP) return; last = time; draw(time);
    };
    const start = () => { cancelAnimationFrame(frame); frame = 0; if (late >= 3) return; begun = before = 0; if (!still && seen && !document.hidden) frame = requestAnimationFrame(loop); };
    draw(1430); const watch = new IntersectionObserver(([e]) => { /* Only a real change counts: the first answer may come late, and it must not wake a storm at rest. */ if (seen !== e!.isIntersecting) { seen = e!.isIntersecting; start(); } }); watch.observe(canvas); document.addEventListener('visibilitychange', start); const wake = () => { if (frame) begun = performance.now(); else start(); }; addEventListener('pointerdown', wake, { passive: true }); start();
    return () => { cancelAnimationFrame(frame); watch.disconnect(); document.removeEventListener('visibilitychange', start); removeEventListener('pointerdown', wake); };
  }, [state, size]);
  return <canvas ref={ref} class="lightning" aria-hidden="true" />;
}

const CROWN = ['M100 46 L92.500 20 L101 25 L98 1 L112.500 29 L104 25.500 L107 46Z', 'M79 49 L65 29 L73.500 31.500 L64 12 L84 31 L76.500 31 L87 45Z', 'M121 49 L135 29 L126.500 31.500 L136 12 L116 31 L123.500 31 L113 45Z', 'M62 60 L44 45.500 L52.500 46 L38 30 L62 44.500 L55.500 45.500 L69 54.500Z', 'M138 60 L156 45.500 L147.500 46 L162 30 L138 44.500 L144.500 45.500 L131 54.500Z'];
/** `alive`: the flames are drawn by <Lightning>, not here. `heart`: something is shown inside him (the grade), so his eyes are higher. */
export function Zeus({ state = 'calm', size = 120, label, heart = false, alive = false, ...rest }: ArtProps & { heart?: boolean; alive?: boolean }) {
  const n = useNames(), worried = state === 'worried', proud = state === 'proud', mood = MOODS[state], y = heart ? 78 : 92, wide = heart ? 0.84 : 1, gold = proud ? '#ffca45' : worried ? '#8f99d6' : '#7cc4ff';
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} class={`zeus ${state} ${rest.class ?? ''}`} {...a11y(label)}>
      <defs>
        <radialGradient id={n('aura')}><stop offset=".3" stop-color={mood.layers[1]!.color} stop-opacity=".7" /><stop offset=".62" stop-color={mood.layers[0]!.color} stop-opacity=".3" /><stop offset="1" stop-color={mood.layers[0]!.color} stop-opacity="0" /></radialGradient>
        <radialGradient id={n('body')} cx=".5" cy=".58" r=".6"><stop offset="0" stop-color={worried ? '#14173a' : '#15124c'} /><stop offset=".42" stop-color={worried ? '#262a5c' : '#2b2189'} /><stop offset=".72" stop-color={worried ? '#4b5391' : '#5f4be0'} /><stop offset=".88" stop-color={worried ? '#8791cf' : '#86a8ff'} /><stop offset="1" stop-color={proud ? '#fff3c9' : '#f2f8ff'} /></radialGradient>
        <radialGradient id={n('shine')} cx=".5" cy=".06" r=".62"><stop offset="0" stop-color="#fff" stop-opacity=".9" /><stop offset=".42" stop-color="#cfe2ff" stop-opacity=".26" /><stop offset="1" stop-color="#cfe2ff" stop-opacity="0" /></radialGradient>
        <linearGradient id={n('crown')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={gold} /><stop offset=".75" stop-color="#fff" /></linearGradient>
        {!alive && mood.layers.map((l, i) => <radialGradient key={i} id={n(`f${i}`)} gradientUnits="userSpaceOnUse" cx="100" cy="100" r={Math.min(99, RADIUS + l.reach)}><stop offset={(RADIUS - 6) / Math.min(99, RADIUS + l.reach)} stop-color={l.color} /><stop offset=".76" stop-color={l.color} stop-opacity=".55" /><stop offset="1" stop-color={l.color} stop-opacity="0" /></radialGradient>)}
        <filter id={n('soft')} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.400" /></filter><filter id={n('mist')} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
        <clipPath id={n('round')}><circle cx="100" cy="100" r={RADIUS} /></clipPath>
      </defs>
      <circle class="aura" cx="100" cy="100" r="100" fill={`url(#${n('aura')})`} />
      {!alive && <g class="flames">{mood.layers.map((l, i) => <path key={i} d={pathOf(flame(1.43, l))} fill={`url(#${n(`f${i}`)})`} opacity={Math.min(1, l.alpha * 1.5)} />)}</g>}
      <g class="crown"><g filter={`url(#${n('soft')})`} opacity=".95" fill={gold}>{CROWN.map((d) => <path key={d} d={d} />)}</g><g fill={`url(#${n('crown')})`}>{CROWN.map((d) => <path key={d} d={d} />)}</g></g>
      <circle cx="100" cy="100" r={RADIUS} fill={`url(#${n('body')})`} />
      {/* The storm inside: slow clouds of light. */}
      <g clip-path={`url(#${n('round')})`}><g filter={`url(#${n('mist')})`} class="storm"><path d="M40 128 Q70 104 96 134 T164 120" stroke={proud ? '#ffcf6a' : '#7f6bff'} stroke-width="13" fill="none" opacity=".55" /><path d="M50 92 Q74 74 100 96 T158 84" stroke="#7fd0ff" stroke-width="8" fill="none" opacity=".32" /></g></g>
      <circle cx="100" cy="100" r={RADIUS} fill={`url(#${n('shine')})`} />
      <g class="face" transform={`translate(100 ${y}) scale(${wide})`}>
        <g filter={`url(#${n('soft')})`} fill={proud ? '#ffe08a' : '#8fd0ff'}><ellipse cx="-20" cy="2" rx="13" ry="6.500" /><ellipse cx="20" cy="2" rx="13" ry="6.500" /></g>
        {proud
          ? <g fill="none" stroke="#fff" stroke-width="4.600" stroke-linecap="round"><path d="M-30 5 Q-20 -5 -10 5" /><path d="M10 5 Q20 -5 30 5" /></g>
          : <g fill="#fff" class="eyes">{worried ? <><path d="M-31 5 Q-24 -4 -9 -2 Q-11 7 -21 7.500 Q-28 7.500 -31 5Z" /><path d="M31 5 Q24 -4 9 -2 Q11 7 21 7.500 Q28 7.500 31 5Z" /></> : <><path d="M-33 1 Q-21 -5.500 -8.500 3 Q-14 8 -21 7.800 Q-29 7.400 -33 1Z" /><path d="M33 1 Q21 -5.500 8.500 3 Q14 8 21 7.800 Q29 7.400 33 1Z" /></>}</g>}
        <g fill="#fff">{worried ? <><path d="M-35 -5 Q-24 -13 -8 -14 Q-22 -9 -34 -2Z" /><path d="M35 -5 Q24 -13 8 -14 Q22 -9 34 -2Z" /></> : <><path d="M-37 -9.500 Q-22 -16 -7 -7 Q-21 -10.500 -35.500 -6Z" /><path d="M37 -9.500 Q22 -16 7 -7 Q21 -10.500 35.500 -6Z" /></>}</g>
        {!heart && (state === 'speaking' ? <ellipse class="mouth" cx="0" cy="26" rx="8" ry="5.400" fill="#fff" /> : <path d={worried ? 'M-7 27 Q0 23.500 7 27' : proud ? 'M-11 22.500 Q0 32 11 22.500' : 'M-7.500 25 Q0 28.400 7.500 25'} fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" />)}
      </g>
      {state === 'speaking' && <g class="waves" fill="none" stroke="#a9d2ff"><circle cx="100" cy="100" r="70" /><circle cx="100" cy="100" r="82" /></g>}
    </svg>
  );
}
