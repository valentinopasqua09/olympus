// The sky of Olympus. At night: stars. By day: clouds. The mountain and its temple stand under Zeus.
const luck = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const next = luck(4242), STARS = Array.from({ length: 170 }, () => ({ x: next() * 1600, y: next() ** 1.25 * 1000, r: 0.5 + next() ** 4 * 2.2, o: 0.3 + next() * 0.7, slow: next() })), CLOUDS = [[180, 150, 1.1], [1250, 210, 1.4], [760, 330, 0.9], [330, 560, 1.5], [1400, 640, 1.2]] as const;
const Cloud = ({ x, y, k }: { x: number; y: number; k: number }) => <g transform={`translate(${x} ${y}) scale(${k})`}><path class="cloud" d="M-120 30a34 34 0 0 1 8-67 58 58 0 0 1 108-20 44 44 0 0 1 78 22 34 34 0 0 1 24 65Z" /></g>;
export const Sky = () => (
  <div class="sky" aria-hidden="true"><div class="glow" />
    <svg class="stars" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">{STARS.filter((s) => s.slow <= 0.86).map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o} />)}</svg>
    {/* A star that twinkles alone makes an iPhone draw the whole sky again, 60 times a second. So they breathe in two groups, each one a finished picture. */}
    {[0, 1].map((n) => <svg key={n} class="stars twinkle" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">{STARS.filter((s, i) => s.slow > 0.86 && i % 2 === n).map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o} />)}</svg>)}
    <svg class="clouds drift" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">{CLOUDS.map(([x, y, k], i) => <Cloud key={i} x={x} y={y} k={k} />)}</svg>
  </div>
);
/** Mount Olympus: three rows of mountains, a temple on the highest top, mist at their feet. */
export const Mountain = () => (
  <svg class="mountain" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="mt1" x1="0" y1="0" x2="0" y2="1"><stop class="m1a" offset="0" /><stop class="m1b" offset="1" /></linearGradient><linearGradient id="mt2" x1="0" y1="0" x2="0" y2="1"><stop class="m2a" offset="0" /><stop class="m2b" offset="1" /></linearGradient><linearGradient id="mt3" x1="0" y1="0" x2="0" y2="1"><stop class="m3a" offset="0" /><stop class="m3b" offset="1" /></linearGradient><radialGradient id="mtg"><stop class="glow-a" offset="0" /><stop class="glow-b" offset="1" /></radialGradient></defs>
    <path fill="url(#mt1)" d="M0 260 90 190l70 40 110-110 90 90 80-60 70 50 90-80 90 60 80-90 100 100 90-70 80 60 70-50 90 90v300H0Z" />
    <path fill="url(#mt2)" d="M0 330l110-90 80 50 120-110 90 40 60-50 60-50 46-26h68l50 30 70 60 70-30 110 100 90-60 100 80 76-40v236H0Z" />
    <path class="snow" d="m460 170 60-50 46-26h68l50 30 46 40-40-8-30 22-34-26-28 30-36-28-30 24-26-18Z" />
    <circle cx="600" cy="70" r="120" fill="url(#mtg)" />
    <g class="temple"><path d="M548 48 600 20l52 28v7H548Z" /><path d="M552 57h96v6h-96ZM546 98h108v7H546ZM552 91h96v6h-96Z" />{[556, 572, 588, 604, 620, 636].map((x) => <path key={x} d={`M${x} 64h8v26h-8Z`} />)}</g><path class="lit" d="M565 66h6v24h-6ZM581 66h6v24h-6ZM597 66h6v24h-6ZM613 66h6v24h-6ZM629 66h6v24h-6Z" />
    <path fill="url(#mt3)" d="M0 390l140-70 120 40 150-80 130 60 100-30 130 50 140-70 130 60 160-40v140H0Z" />
  </svg>
);
