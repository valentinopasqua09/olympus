// Life: a lake between mountains. Its light follows the hour: dawn, morning, day, golden evening, night.
import { a11y, useNames, type ArtProps } from './common.ts';
type Look = [top: string, mid: string, low: string, far: string, middle: string, near: string, waterTop: string, waterLow: string, shore: string, grass: string, leaf: string, sun: string];
const LOOKS: readonly [hour: number, look: Look][] = [
  [0, ['#070b2a', '#141b4d', '#33407f', '#2c3873', '#1e2858', '#131b41', '#2f3d7c', '#0c1236', '#0b1230', '#152450', '#1c3259', '#e8efff']],
  [4.8, ['#0f1540', '#30307a', '#7a5f9f', '#4a4687', '#33336c', '#1f2350', '#6a5a9c', '#1b2052', '#141a40', '#213261', '#2b4166', '#ffe9d6']],
  [6.5, ['#4a63b4', '#e59bb4', '#ffd3a3', '#9a86b8', '#6b6aa3', '#3f4f80', '#f2b9b0', '#5a6cab', '#27406a', '#3c6b60', '#4d8061', '#fff1cf']],
  [9, ['#3d8ee0', '#93cbf4', '#fbeccb', '#8fb0d3', '#5f8db8', '#37708c', '#a9d8f0', '#3f8fc4', '#24594f', '#4c9a55', '#5cae55', '#fffbe4']],
  [13, ['#2f86e6', '#7cc3f7', '#dff2fb', '#8db6da', '#5c93bd', '#33778a', '#98d3f2', '#2f88c9', '#225f4c', '#4ea351', '#62b850', '#ffffff']],
  [17, ['#3f86d2', '#a9cbe6', '#ffe0a8', '#a3a8c4', '#6f86a8', '#3f6a78', '#ddd0b4', '#4a86ae', '#29574a', '#6c9a48', '#84ac46', '#fff0b8']],
  [19.500, ['#3b4a9c', '#e5798a', '#ffbd6b', '#8a5f93', '#5e4a80', '#3a365f', '#f5a27c', '#4e4a8d', '#28284c', '#4c5548', '#6b6741', '#ffd98a']],
  [21, ['#161c55', '#4d4690', '#c8799a', '#4d4688', '#35356d', '#20254f', '#8d68a0', '#20255a', '#131a3d', '#233156', '#2f415c', '#ffe3d0']],
  [22.500, ['#080d30', '#182055', '#3f4a8a', '#303b78', '#212b5e', '#151d45', '#38458a', '#0e143b', '#0c1333', '#172654', '#1e345c', '#e8efff']],
  [24, ['#070b2a', '#141b4d', '#33407f', '#2c3873', '#1e2858', '#131b41', '#2f3d7c', '#0c1236', '#0b1230', '#152450', '#1c3259', '#e8efff']],
];
const mix = (a: string, b: string, t: number): string => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
export function lightAt(hour: number): Look { const h = ((hour % 24) + 24) % 24, i = Math.max(0, LOOKS.findLastIndex(([x]) => x <= h)), [a, from] = LOOKS[i]!, [b, to] = LOOKS[Math.min(LOOKS.length - 1, i + 1)]!, t = b > a ? (h - a) / (b - a) : 0; return from.map((c, k) => mix(c, to[k]!, t)) as Look; }
const STARS = Array.from({ length: 46 }, (_, i) => [((i * 137.5) % 400), ((i * 61.8) % 118) + 4, 0.5 + ((i * 7) % 5) * 0.22] as const);
const pine = (x: number, y: number, h: number): string => { const w = h * 0.36; return `M${x} ${y - h} L${x + w * 0.32} ${y - h * 0.68} L${x + w * 0.16} ${y - h * 0.68} L${x + w * 0.42} ${y - h * 0.4} L${x + w * 0.2} ${y - h * 0.4} L${x + w * 0.5} ${y - h * 0.1} L${x + w * 0.07} ${y - h * 0.1} L${x + w * 0.07} ${y} L${x - w * 0.07} ${y} L${x - w * 0.07} ${y - h * 0.1} L${x - w * 0.5} ${y - h * 0.1} L${x - w * 0.2} ${y - h * 0.4} L${x - w * 0.42} ${y - h * 0.4} L${x - w * 0.16} ${y - h * 0.68} L${x - w * 0.32} ${y - h * 0.68}Z`; };
const PINES = [[18, 214, 58], [36, 218, 74], [56, 216, 50], [74, 219, 38], [372, 216, 66], [390, 220, 84], [352, 218, 46], [336, 219, 32]].map(([x, y, h]) => pine(x!, y!, h!)).join(' ');
const FAR = 'M0 158 L34 128 L52 142 L88 96 L112 122 L128 110 L164 150 L196 116 L214 130 L246 84 L272 118 L290 104 L326 140 L352 112 L400 152 V186 H0Z', FAR_SNOW = 'M88 96 L101 110 L94 112 L88 106 L81 113 L76 111Z M246 84 L260 102 L252 104 L246 97 L238 106 L232 103Z M196 116 L204 122 L197 124 L190 122Z M352 112 L362 121 L353 122 L345 119Z';
const MIDDLE = 'M0 172 L46 138 L74 156 L118 126 L160 164 L200 150 L236 166 L290 130 L322 152 L360 134 L400 160 V188 H0Z', NEAR = 'M0 184 C40 162 78 168 112 176 C150 184 170 178 200 180 C244 183 268 166 316 166 C352 166 380 172 400 170 V192 H0Z';
const FLOWERS: readonly [number, number, string][] = [[26, 278, '#ff8fb1'], [48, 288, '#ffd25e'], [70, 280, '#ffffff'], [98, 290, '#ff8fb1'], [128, 284, '#c59bff'], [156, 292, '#ffd25e'], [330, 286, '#ff8fb1'], [352, 278, '#ffffff'], [374, 288, '#ffd25e'], [392, 279, '#c59bff'], [302, 292, '#ffffff'], [12, 291, '#c59bff']];

/** `wide`: a picture to hang at the top of a page. Otherwise the square around the lake. */
export function Life({ state = 'calm', size = 120, hour = 12, label, wide = false, ...rest }: ArtProps & { hour?: number; wide?: boolean }) {
  const n = useNames(), l = lightAt(hour), [top, mid, low, far, middle, near, waterTop, waterLow, shore, grass, leaf, sun] = state === 'worried' ? l.map((c) => mix(c, '#76839a', 0.42)) as Look : l;
  const h = ((hour % 24) + 24) % 24, day = h >= 6 && h <= 20.500, t = day ? (h - 6) / 14.500 : (((h - 20.500 + 24) % 24) / 9.500), sx = (wide ? 40 : 152) + t * (wide ? 320 : 150), sy = 168 - Math.sin(Math.PI * t) * 128, dark = h < 5.500 || h > 20.800 ? 1 : h < 6.800 ? (6.800 - h) / 1.300 : h > 19.800 ? h - 19.800 : 0;
  return (
    <svg viewBox={wide ? '0 0 400 300' : '128 62 206 206'} preserveAspectRatio="xMidYMid slice" {...(wide ? {} : { width: size, height: size })} class={`life ${state} ${rest.class ?? ''}`} {...a11y(label)}>
      <defs>
        <linearGradient id={n('sky')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={top} /><stop offset=".55" stop-color={mid} /><stop offset="1" stop-color={low} /></linearGradient>
        <linearGradient id={n('water')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={waterTop} /><stop offset="1" stop-color={waterLow} /></linearGradient>
        <linearGradient id={n('far')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={far} /><stop offset="1" stop-color={mix(far, low, 0.6)} /></linearGradient>
        <linearGradient id={n('mid')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={middle} /><stop offset="1" stop-color={mix(middle, low, 0.35)} /></linearGradient>
        <linearGradient id={n('grass')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={grass} /><stop offset="1" stop-color={shore} /></linearGradient>
        <radialGradient id={n('sun')}><stop offset="0" stop-color={sun} stop-opacity=".95" /><stop offset=".25" stop-color={sun} stop-opacity=".42" /><stop offset="1" stop-color={sun} stop-opacity="0" /></radialGradient>
        <linearGradient id={n('fade')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55" /><stop offset="1" stop-color="#fff" stop-opacity="0" /></linearGradient><mask id={n('mirror')}><rect x="0" y="188" width="400" height="112" fill={`url(#${n('fade')})`} /></mask>
        <clipPath id={n('lake')}><rect x="0" y="188" width="400" height="112" /></clipPath>
      </defs>
      <rect width="400" height="300" fill={`url(#${n('sky')})`} />
      {dark > 0 && <g fill="#fff" opacity={dark} class="stars">{STARS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} class={i % 4 ? '' : 'twinkle'} />)}</g>}
      <circle cx={sx} cy={sy} r={day ? 92 : 62} fill={`url(#${n('sun')})`} />{day ? <circle cx={sx} cy={sy} r="13" fill={sun} /> : <g><circle cx={sx} cy={sy} r="12.500" fill="#f4f6ff" /><g fill="#cfd6ee"><circle cx={sx - 4} cy={sy - 3} r="2.600" /><circle cx={sx + 4} cy={sy + 3} r="3.200" /><circle cx={sx + 3} cy={sy - 6} r="1.400" /></g></g>}
      <g fill="#fff" opacity={dark ? 0.14 : 0.72} class="clouds"><path d="M52 62 q3-12 16-10 q8-14 24-8 q12-4 16 8 q14 0 14 10 z" /><path d="M262 44 q3-9 12-8 q7-11 20-6 q10-3 13 6 q11 0 11 8 z" /><path d="M176 82 q3-7 10-6 q6-8 15-4 q8-2 10 5 q8 0 8 5 z" opacity=".7" /></g>
      <path d={FAR} fill={`url(#${n('far')})`} /><path d={FAR_SNOW} fill="#fff" opacity={dark ? 0.35 : 0.85} />
      <path d={MIDDLE} fill={`url(#${n('mid')})`} /><path d={NEAR} fill={near} />
      <rect y="188" width="400" height="112" fill={`url(#${n('water')})`} />
      {/* What the lake gives back. */}
      <g mask={`url(#${n('mirror')})`}><g transform="matrix(1 0 0 -1 0 376)" opacity=".75"><path d={FAR} fill={far} /><path d={MIDDLE} fill={middle} /><path d={NEAR} fill={near} /></g></g>
      <g clip-path={`url(#${n('lake')})`} class="glitter"><ellipse cx={sx} cy="206" rx="34" ry="3.500" fill={sun} opacity=".55" /><ellipse cx={sx + 4} cy="218" rx="24" ry="2.600" fill={sun} opacity=".5" /><ellipse cx={sx - 5} cy="230" rx="32" ry="2.600" fill={sun} opacity=".4" /><ellipse cx={sx + 3} cy="243" rx="18" ry="2" fill={sun} opacity=".4" /><path d="M120 200 h26 M236 208 h34 M160 222 h20 M262 232 h26 M130 240 h30 M214 250 h28" stroke="#fff" stroke-opacity=".28" stroke-width="1.300" stroke-linecap="round" /></g>
      <path d={PINES} fill={mix(near, shore, 0.6)} />
      {/* The meadow in front, and one tree in bloom. */}
      <path d="M0 246 C48 232 96 250 140 262 C184 274 220 268 262 256 C306 244 352 236 400 246 V300 H0Z" fill={`url(#${n('grass')})`} /><path d="M0 262 C52 250 100 266 146 276 C196 286 236 280 282 268 C324 258 366 256 400 264 V300 H0Z" fill={leaf} opacity=".55" />
      <g class="tree"><path d="M286 262 C290 240 288 226 282 212 M288 236 C296 226 302 220 310 214 M287 228 C280 220 274 216 268 212" stroke={mix('#5b3a2c', shore, dark ? 0.6 : 0.15)} stroke-width="6" fill="none" stroke-linecap="round" />
        <g fill={mix('#ff9fbd', shore, dark ? 0.55 : 0)}><circle cx="268" cy="206" r="15" /><circle cx="284" cy="194" r="19" /><circle cx="304" cy="200" r="17" /><circle cx="316" cy="212" r="12" /><circle cx="294" cy="212" r="14" /></g><g fill={mix('#ffd0df', shore, dark ? 0.5 : 0)}><circle cx="278" cy="188" r="9" /><circle cx="298" cy="192" r="8" /><circle cx="264" cy="202" r="7" /><circle cx="311" cy="206" r="6" /></g></g>
      <g>{FLOWERS.map(([x, y, c], i) => <g key={i}><path d={`M${x} ${y} v9`} stroke={leaf} stroke-width="1.500" /><circle cx={x} cy={y} r="3.300" fill={mix(c, shore, dark ? 0.4 : 0)} /><circle cx={x} cy={y} r="1.200" fill={mix('#ffb400', shore, dark ? 0.4 : 0)} /></g>)}</g>
      {!dark && state !== 'worried' && <g class="birds" fill="none" stroke={mix(near, '#000000', 0.2)} stroke-width="1.700" stroke-linecap="round"><path d="M148 74 q5-6 9 0 q5-6 9 0" /><path d="M170 62 q4-5 7 0 q4-5 7 0" /><path d="M186 78 q3-4 6 0 q3-4 6 0" /></g>}
      {state === 'proud' && <g fill="none" stroke-width="5" opacity=".55" class="rainbow">{['#ff6b6b', '#ffb84a', '#ffe66b', '#6bdc8a', '#5cb8ff', '#a98bff'].map((c, i) => <path key={c} d={`M${86 + i * 5} 188 A${114 - i * 5} ${112 - i * 5} 0 0 1 ${314 - i * 5} 188`} stroke={c} />)}</g>}
      {state === 'worried' && <g class="rain" stroke="#e4ecf8" stroke-width="1.300" stroke-linecap="round" opacity=".6">{Array.from({ length: 40 }, (_, i) => <path key={i} d={`M${(i * 53) % 400} ${(i * 37) % 260} l-4 13`} />)}</g>}
      {state === 'speaking' && <g class="petals" fill={mix('#ffb3ca', shore, dark ? 0.3 : 0)}>{[[250, 176], [232, 206], [214, 188], [196, 222], [176, 204], [262, 226]].map(([x, y], i) => <path key={i} d={`M${x} ${y} q5-5 8 0 q-3 5 -8 0`} />)}</g>}
    </svg>
  );
}
