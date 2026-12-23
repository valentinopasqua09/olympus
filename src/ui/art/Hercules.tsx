// Hercules: a marble statue. The shapes of his muscles are also the body map, so the drawing and the numbers are the same thing.
import type { ComponentChildren } from 'preact';
import type { Muscle } from '../../agents/hercules/sports.ts';
import { a11y, useNames, type ArtProps } from './common.ts';

/** Right half only. The left half is its mirror: a harmonious body. */
const OUTLINE = 'M120 76 L133 78 C134 88 139 93 149 97 C161 100 177 99 189 107 C202 115 208 130 207 146 C211 158 215 173 214 190 C215 202 222 212 226 228 C229 246 226 264 222 280 C226 290 226 304 221 314 C217 321 209 318 207 310 C205 300 206 290 208 281 C203 262 197 244 197 228 C197 216 195 208 192 200 C187 186 183 172 181 158 C179 170 174 182 169 196 C164 210 163 220 165 232 C172 246 177 262 176 284 C176 310 171 336 165 356 C163 366 163 372 164 380 C171 394 173 412 169 430 C166 448 162 462 161 476 C162 484 170 490 173 496 C173 501 166 502 158 502 L141 502 C136 501 137 494 139 488 C141 480 141 474 140 466 C138 448 133 430 133 412 C133 398 137 388 137 378 C135 360 130 330 124 292 L120 284Z';
export const FRONT: readonly [Muscle | '', string][] = [
  ['shoulders', 'M169 101 C187 100 203 113 206 134 C207 148 203 158 199 163 C190 151 178 138 168 126 C162 116 162 105 169 101Z'],
  ['chest', 'M121.500 108 C132 101 150 101 164 107 C166 118 172 130 180 141 C178 153 164 163 148 163 C136 163 126 159 121.500 152Z'],
  ['biceps', 'M197 165 C204 160 211 174 211 188 C210 198 206 204 201 203 C194 196 188 182 185 167 C186 156 191 156 197 165Z'],
  ['triceps', 'M205 158 C212 162 217 180 214 199 C213 203 211 201 211.500 196 C213 182 211 168 205 158Z'],
  ['forearms', 'M201 207 C209 202 220 214 224 232 C227 248 224 264 220 278 L210 278 C205 260 199 244 199 228 C198.500 218 198.500 211 201 207Z'],
  ['abs', 'M121.500 165 C130 167 141 168 148 166 C150 171 149 178 147 182 C139 185 128 185 121.500 184Z'], ['abs', 'M121.500 187 C129 188 139 188 147 185 C148 192 147 198 145 203 C138 206 128 206 121.500 205Z'], ['abs', 'M121.500 208 C129 209 138 209 145 206 C146 215 144 224 142 230 C136 236 128 239 121.500 239Z'],
  ['abs', 'M151 166 C162 164 172 158 178 151 C177 166 171 184 166 198 C162 210 162 220 163 230 C157 238 150 236 146 229 C150 210 151 186 151 166Z'],
  ['thighs', 'M168 244 C176 260 176 290 172 316 C169 336 164 350 159 356 C152 346 150 326 152 304 C154 282 160 260 168 244Z'], ['thighs', 'M147 254 C157 252 160 264 156 284 C152 306 149 326 150 344 C144 348 138 340 135 326 C131 306 128 290 127 276 C134 272 141 264 147 254Z'], ['thighs', 'M137 338 C143 344 149 352 149 361 C146 367 140 366 138.500 358Z'],
  ['calves', 'M161 384 C169 394 172 412 168 430 C165 446 162 458 160 466 C156 446 155 410 158 390Z'], ['calves', 'M140 388 C135 398 135 414 138 432 C140 446 142 456 143.500 466 C147 444 147 410 144 391Z'],
];
export const BACK: readonly [Muscle | '', string][] = [
  ['back', 'M120.700 84 C125 84 131 81 133 80 C135 90 146 96 160 100 C150 112 139 128 135 148 C131 162 125 172 120.700 178Z'],
  ['shoulders', 'M170 101 C187 100 203 113 206 134 C207 146 204 154 200 158 C192 150 180 138 172 126 C164 116 163 105 170 101Z'],
  ['back', 'M163 105 C166 118 174 130 182 140 C168 145 152 141 141 131 C146 119 153 109 163 105Z'], ['back', 'M139 135 C150 145 166 149 180 146 C180 162 173 184 165 203 C152 205 136 199 124 185 C131 173 136 156 139 135Z'],
  ['triceps', 'M197 159 C206 158 214 172 213 190 C210 203 202 205 197 200 C190 188 185 172 184 160 C187 153 191 154 197 159Z'],
  ['forearms', 'M201 207 C209 202 220 214 224 232 C227 248 224 264 220 278 L210 278 C205 260 199 244 199 228 C198.500 218 198.500 211 201 207Z'],
  ['lower back', 'M121 188 C132 200 147 207 163 207 C162 217 163 225 164 231 C152 234 134 239 121 243Z'],
  ['glutes', 'M121 247 C135 239 157 234 166 236 C176 250 177 272 170 286 C158 296 136 296 124 286 C121 272 121 258 121 247Z'],
  ['hamstrings', 'M151 295 C161 294 170 291 175 286 C176 312 171 338 164 357 C156 351 150 336 149.500 318Z'], ['hamstrings', 'M126 292 C133 296 141 297 148 296 C147 318 147 340 146.500 359 C140 356 136 346 133 332 C129 318 126 304 126 292Z'],
  ['calves', 'M151 381 C162 380 171 396 170 414 C168 430 162 441 156 443 C151 430 150 404 151 381Z'], ['calves', 'M148 381 C139 380 133 396 134 414 C136 430 142 441 148 443Z'],
];
const Both = ({ children }: { children: ComponentChildren }) => <><g>{children}</g><g transform="matrix(-1 0 0 1 240 0)">{children}</g></>;
type Curl = readonly [x: number, y: number, r: number];
const CURLS: readonly Curl[] = [[120, 11, 6.500], [111, 12, 6.200], [129, 12, 6.200], [102.500, 16.500, 6], [137.500, 16.500, 6], [97, 24, 5.800], [143, 24, 5.800], [95, 33, 5.200], [145, 33, 5.200], [95.500, 41.500, 4.600], [144.500, 41.500, 4.600]];
const FRINGE: readonly Curl[] = [[115.500, 18.500, 5.200], [124.500, 18.500, 5.200], [107.500, 21.500, 5], [132.500, 21.500, 5], [102, 28, 4.300], [138, 28, 4.300], [120, 21.500, 4.400]];
const BEARD: readonly Curl[] = [[100, 50, 4.200], [140, 50, 4.200], [101.500, 57, 4.700], [138.500, 57, 4.700], [105, 64, 4.900], [135, 64, 4.900], [110.500, 70, 5], [129.500, 70, 5], [117, 74, 5], [123, 74, 5], [114, 79, 4.500], [126, 79, 4.500], [120, 82, 5], [112, 65, 3.800], [128, 65, 3.800]];
const LEAVES: readonly [number, number, number][] = [[99, 40, -72], [98, 31, -52], [101.500, 23, -34], [107.500, 17, -16]];

/** One stone curl: a round with a small spiral carved in it. */
const Curls = ({ n, list }: { n: (s: string) => string; list: readonly Curl[] }) => <>{list.map(([x, y, r], i) => { const k = x < 120 ? -1 : 1; return <g key={i}><circle cx={x} cy={y} r={r} fill={`url(#${n('curl')})`} /><path d={`M${x + k * r * 0.15} ${y + r * 0.1} a${r * 0.28} ${r * 0.28} 0 1 ${k > 0 ? 1 : 0} ${-k * r * 0.1} ${-r * 0.42} a${r * 0.62} ${r * 0.62} 0 1 ${k > 0 ? 1 : 0} ${k * r * 0.62} ${r * 0.8}`} fill="none" stroke="#a89680" stroke-width=".9" stroke-linecap="round" /></g>; })}</>;

function Marble({ n }: { n: (s: string) => string }) {
  return (
    <defs>
      <linearGradient id={n('stone')} x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#fffdf8" /><stop offset=".5" stop-color="#e6ddd0" /><stop offset="1" stop-color="#b5a797" /></linearGradient>
      <radialGradient id={n('muscle')} cx=".38" cy=".25" r=".85"><stop offset="0" stop-color="#ffffff" /><stop offset=".55" stop-color="#efe7da" /><stop offset="1" stop-color="#bfb1a0" /></radialGradient>
      <radialGradient id={n('curl')} cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fffdf8" /><stop offset=".6" stop-color="#e2d8ca" /><stop offset="1" stop-color="#ad9d8a" /></radialGradient>
      <linearGradient id={n('gold')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe597" /><stop offset="1" stop-color="#cf9216" /></linearGradient>
      <linearGradient id={n('cloth')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ee4c6b" /><stop offset="1" stop-color="#96173a" /></linearGradient>
      <radialGradient id={n('halo')}><stop offset=".45" stop-color="#ff9fb0" stop-opacity=".55" /><stop offset="1" stop-color="#ff9fb0" stop-opacity="0" /></radialGradient>
    </defs>
  );
}
function Head({ n, state, back }: { n: (s: string) => string; state: ArtProps['state']; back?: boolean }) {
  const line = '#8d7c69';
  if (back) return <g><path d="M106 62 L106 84 L134 84 L134 62Z" fill={`url(#${n('stone')})`} /><ellipse cx="120" cy="40" rx="25" ry="29" fill={`url(#${n('stone')})`} /><Curls n={n} list={[...CURLS, [104, 24, 6], [112, 21, 6], [120, 20, 6], [128, 21, 6], [136, 24, 6], [102, 33, 6], [110, 30, 6], [120, 29, 6.500], [130, 30, 6], [138, 33, 6], [99, 42, 5.500], [107, 40, 6], [116, 39, 6], [125, 39, 6], [134, 40, 6], [141, 42, 5.500], [102, 50, 5.500], [111, 49, 6], [120, 49, 6], [129, 49, 6], [138, 50, 5.500], [107, 58, 5.500], [115, 59, 6], [125, 59, 6], [133, 58, 5.500]]} /></g>;
  return (
    <g class="head">
      <path d="M107 62 L105 86 Q120 98 135 86 L133 62Z" fill="#cbbead" /><path d="M108 78 Q120 92 132 78" stroke="#a99987" stroke-width="2" fill="none" opacity=".6" />
      <ellipse cx="120" cy="30" rx="24" ry="20" fill="#cfc2b1" /><Curls n={n} list={CURLS} />
      <path d="M99 38 C99 21 141 21 141 38 C142 56 135 73 120 77 C105 73 98 56 99 38Z" fill={`url(#${n('muscle')})`} />
      <Curls n={n} list={FRINGE} />
      <Curls n={n} list={BEARD} />
      {/* Straight Greek nose, calm stone eyes. */}
      <path d="M117.500 37 L115.500 52 Q120 56.500 124.500 52 L122.500 37Z" fill="#fff" opacity=".9" /><path d="M116.800 41 L115 51.500 Q116.500 55.500 120 55 Q123.500 55.500 125 51.500 L123.200 41" stroke={line} stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".6" />
      {state === 'proud' ? <g stroke={line} stroke-width="1.800" fill="none" stroke-linecap="round"><path d="M104.500 45 Q109 40.500 114 45" /><path d="M126 45 Q131 40.500 135.500 45" /></g>
        : <g><g fill="#fff" stroke={line} stroke-width="1.200"><path d="M104 44 Q109 39.500 114.500 45 Q109 48.500 104 44Z" /><path d="M136 44 Q131 39.500 125.500 45 Q131 48.500 136 44Z" /></g><g fill="#a5947f"><circle cx="109.500" cy="44" r="1.900" /><circle cx="130.500" cy="44" r="1.900" /></g></g>}
      <g stroke={line} stroke-width="2.200" fill="none" stroke-linecap="round">{state === 'worried' ? <><path d="M102.500 38.500 Q108 34 115 34" /><path d="M137.500 38.500 Q132 34 125 34" /></> : <><path d="M102.500 36 Q109 33.500 115.500 37.500" /><path d="M137.500 36 Q131 33.500 124.500 37.500" /></>}</g>
      {state === 'speaking' ? <ellipse class="mouth" cx="120" cy="63.500" rx="5" ry="3.600" fill="#8a6f60" /> : state === 'proud' ? <path d="M112 61 Q120 68 128 61" stroke="#8a6f60" stroke-width="2.200" fill="none" stroke-linecap="round" /> : state === 'worried' ? <path d="M114 65 Q120 61.500 126 65" stroke="#8a6f60" stroke-width="2.200" fill="none" stroke-linecap="round" /> : <path d="M114 63 Q120 65 126 63" stroke="#8a6f60" stroke-width="2.200" fill="none" stroke-linecap="round" />}
      {/* Laurel wreath. */}
      <Both>{LEAVES.map(([x, y, a], i) => <g key={i} transform={`translate(${240 - x} ${y}) rotate(${-a})`} fill={`url(#${n('gold')})`} stroke="#b07a10" stroke-width=".5"><path d="M0 0 C-5 -4 -5 -10 0 -14 C5 -10 5 -4 0 0Z" /><path d="M2 2 C8 0 12 -4 12 -9 C6 -9 2 -5 2 2Z" /></g>)}</Both>
    </g>
  );
}
/** The statue, from the head to the belt. */
export function Hercules({ state = 'calm', size = 120, label, ...rest }: ArtProps) {
  const n = useNames();
  return (
    <svg viewBox="28 -14 184 184" width={size} height={size} class={`hercules ${state} ${rest.class ?? ''}`} {...a11y(label)}>
      <Marble n={n} />
      {state === 'proud' && <circle class="halo" cx="120" cy="60" r="96" fill={`url(#${n('halo')})`} />}
      <g class="bust"><Body n={n} side="front" />
        {/* A crimson cloak on one shoulder. */}
        <path d="M44 122 C44 104 62 97 82 98 C96 99 104 94 108 86 C116 100 112 120 98 134 C84 150 66 168 58 204 L20 204 C28 176 36 150 44 122Z" fill={`url(#${n('cloth')})`} /><path d="M104 100 C98 122 72 142 52 198 M92 100 C80 122 54 142 38 198 M74 100 C62 118 46 140 32 190" stroke="#7d1230" stroke-width="2.500" fill="none" opacity=".55" stroke-linecap="round" /><path d="M98 99 C90 120 64 142 45 196" stroke="#ff9fb0" stroke-width="1.500" fill="none" opacity=".5" stroke-linecap="round" />
        <circle cx="103" cy="101" r="7.500" fill={`url(#${n('gold')})`} stroke="#a8720c" /><circle cx="103" cy="101" r="3.200" fill="#fff2c4" />
        <g transform="translate(120 88) scale(1.18) translate(-120 -88)"><Head n={n} state={state} /></g>
      </g>
    </svg>
  );
}
export interface Paint { fill?: string; /** Said when the muscle is touched. */ title?: string; on?: boolean }
function Body({ n, side, paint, onPick }: { n: (s: string) => string; side: 'front' | 'back'; paint?: ((m: Muscle) => Paint) | undefined; onPick?: ((m: Muscle) => void) | undefined }) {
  const list = side === 'front' ? FRONT : BACK;
  return (
    <Both>
      <path d={OUTLINE} fill={`url(#${n('stone')})`} />
      {side === 'front' && <g stroke="#a99987" fill="none" stroke-linecap="round" opacity=".7"><path d="M122 101 Q140 97 158 101" stroke-width="1.500" /><path d="M128 80 Q126 92 122 99" stroke-width="1.600" /><path d="M146 366 Q152 372 158 366 M145 376 Q152 382 160 375" stroke-width="1.500" /><path d="M150 392 Q152 420 150 450" stroke-width="1.200" /><path d="M210 288 Q214 292 219 288 M212 296 V310 M216.500 296 V311" stroke-width="1.100" /></g>}
      {side === 'back' && <g stroke="#a99987" fill="none" stroke-linecap="round" opacity=".7"><path d="M143 368 Q152 374 161 368" stroke-width="1.500" /><path d="M150 446 Q149 462 149 480" stroke-width="1.500" /></g>}
      {list.map(([m, d], i) => { const p = m && paint ? paint(m) : undefined; return <path key={i} d={d} fill={`url(#${n('muscle')})`} stroke="#a59581" stroke-width="1" stroke-linejoin="round" {...(m && onPick ? { onClick: () => onPick(m), class: 'muscle' } : {})}>{p?.title ? <title>{p.title}</title> : null}</path>; })}
      {paint && list.map(([m, d], i) => { const p = m ? paint(m) : undefined; return p?.fill ? <path key={`p${i}`} d={d} fill={p.fill} class={`tint ${p.on ? 'on' : ''}`} pointer-events="none" /> : null; })}
    </Both>
  );
}
/** The whole statue, from the front or from the back, coloured by muscle. */
export function BodyMap({ side, paint, onPick, height = 320, label }: { side: 'front' | 'back'; paint: (m: Muscle) => Paint; onPick?: (m: Muscle) => void; height?: number; label: string }) {
  const n = useNames();
  return (
    <svg viewBox="8 0 224 510" height={height} width={(height * 224) / 510} class="bodymap" role="img" aria-label={label}>
      <Marble n={n} /><Body n={n} side={side} paint={paint} onPick={onPick} />
      {side === 'front'
        ? <g><path d="M72 236 Q120 252 168 236 L168 247 Q150 256 139 259 C141 284 140 312 137 336 L128 332 L120 338 L112 332 L103 336 C100 312 99 284 101 259 Q90 256 72 247Z" fill={`url(#${n('cloth')})`} /><path d="M108 262 C107 288 108 312 110 330 M120 262 V334 M132 262 C133 288 132 312 130 330" stroke="#7d1230" stroke-width="1.600" fill="none" opacity=".6" stroke-linecap="round" /><path d="M72 236 Q120 252 168 236 L168 241 Q120 257 72 241Z" fill={`url(#${n('gold')})`} /><circle cx="120" cy="248" r="6.500" fill={`url(#${n('gold')})`} stroke="#a8720c" /></g>
        : <path d="M75 233 Q120 247 165 233 L166 240 Q120 254 74 240Z" fill={`url(#${n('gold')})`} />}
      <Head n={n} state="calm" back={side === 'back'} />
    </svg>
  );
}
