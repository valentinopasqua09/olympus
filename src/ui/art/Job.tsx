// Job: a tower of books, and a small guy crying next to them. When things go well, he cries of joy.
import { a11y, useNames, type ArtProps } from './common.ts';
const BOOKS: readonly { y: number; x: number; w: number; h: number; c: [string, string]; tilt: number }[] = [
  { y: 158, x: 74, w: 116, h: 26, c: ['#2d6fd8', '#1b479c'], tilt: 0 }, { y: 134, x: 84, w: 100, h: 24, c: ['#27a5a0', '#14706f'], tilt: 0 }, { y: 109, x: 78, w: 106, h: 25, c: ['#7b5be6', '#4d349f'], tilt: 0 }, { y: 86, x: 92, w: 88, h: 23, c: ['#e2556e', '#a22d47'], tilt: 0 }, { y: 62, x: 86, w: 92, h: 22, c: ['#f0a830', '#b97410'], tilt: -5 },
];
export function Job({ state = 'calm', size = 120, label, ...rest }: ArtProps) {
  const n = useNames(), worried = state === 'worried', proud = state === 'proud', speaking = state === 'speaking', books = worried ? [...BOOKS, { y: 38, x: 96, w: 80, h: 21, c: ['#3f8fe8', '#2360ad'] as [string, string], tilt: 7 }] : BOOKS;
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} class={`job ${state} ${rest.class ?? ''}`} {...a11y(label)}>
      <defs>
        {books.map((b, i) => <linearGradient key={i} id={n(`b${i}`)} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={b.c[0]} /><stop offset="1" stop-color={b.c[1]} /></linearGradient>)}
        <linearGradient id={n('page')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf4" /><stop offset="1" stop-color="#dcd3bd" /></linearGradient>
        <radialGradient id={n('skin')} cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ffe3cc" /><stop offset="1" stop-color="#f0b48d" /></radialGradient>
        <linearGradient id={n('hood')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fb4f2" /><stop offset="1" stop-color="#2369bd" /></linearGradient>
        <linearGradient id={n('tear')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe8ff" /><stop offset="1" stop-color="#4fb6f5" /></linearGradient>
      </defs>
      <ellipse cx="102" cy="187" rx="92" ry="9" fill="#0a1740" opacity=".22" />
      <g class="tower">
        {books.map((b, i) => (
          <g key={i} transform={`rotate(${b.tilt} ${b.x + b.w / 2} ${b.y + b.h})`}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="5" fill={`url(#${n(`b${i}`)})`} />
            <path d={`M${b.x + b.w - 10} ${b.y + 4} H${b.x + b.w + 1} Q${b.x + b.w - 4} ${b.y + b.h / 2} ${b.x + b.w + 1} ${b.y + b.h - 4} H${b.x + b.w - 10} Z`} fill={`url(#${n('page')})`} />
            <path d={`M${b.x + b.w - 9} ${b.y + b.h * 0.4} H${b.x + b.w - 3} M${b.x + b.w - 9} ${b.y + b.h * 0.62} H${b.x + b.w - 3}`} stroke="#b9ad90" stroke-width="1" />
            <rect x={b.x + 10} y={b.y} width="5" height={b.h} fill="#ffe39a" opacity=".9" /><rect x={b.x + b.w - 25} y={b.y} width="5" height={b.h} fill="#ffe39a" opacity=".9" />
            <path d={`M${b.x + 4} ${b.y + 3.5} H${b.x + b.w - 16}`} stroke="#fff" stroke-opacity=".4" stroke-width="2" stroke-linecap="round" />
          </g>))}
        <path d="M142 76 L142 100 L147 95 L152 100 L152 74Z" fill="#fff" opacity=".85" />
      </g>
      {/* The small guy. */}
      <g class="guy">
        {proud ? <g stroke={`url(#${n('hood')})`} stroke-width="13" stroke-linecap="round" fill="none"><path d="M35 142 Q15 128 14 106" /><path d="M73 142 Q90 126 90 106" /></g> : null}
        {proud ? <g fill={`url(#${n('skin')})`}><circle cx="14" cy="100" r="7.500" /><circle cx="90" cy="100" r="7.500" /></g> : null}
        <path d="M28 184 C24 154 33 132 54 132 C75 132 84 154 80 184Z" fill={`url(#${n('hood')})`} />
        <path d="M34 186 C30 168 38 160 49 163 C55 165 55 178 53 187Z M74 186 C78 168 70 160 59 163 C53 165 53 178 55 187Z" fill="#26355f" /><path d="M28 180 h25 q3 0 3 4 v3 h-31 q0-7 3-7Z M80 180 h-25 q-3 0-3 4 v3 h31 q0-7-3-7Z" fill="#fff" /><path d="M25 187 H56 M52 187 H83" stroke="#c3cbe0" stroke-width="2.500" />
        {!proud && <g stroke={`url(#${n('hood')})`} stroke-width="12" stroke-linecap="round" fill="none"><path d="M33 146 Q27 162 43 167" /><path d={speaking ? 'M75 146 Q92 144 94 128' : 'M75 146 Q81 162 65 167'} /></g>}
        {!proud && <g fill={`url(#${n('skin')})`}><circle cx="46" cy="168" r="6.500" />{speaking ? <circle cx="95" cy="122" r="7" /> : <circle cx="62" cy="168" r="6.500" />}</g>}
        <path d="M22 110 C16 74 32 62 54 62 C76 62 92 74 86 110 C82 132 70 140 54 140 C38 140 26 132 22 110Z" fill={`url(#${n('hood')})`} />
        <path d="M28 106 C26 82 38 74 54 74 C70 74 82 82 80 106 C78 124 68 132 54 132 C40 132 30 124 28 106Z" fill={`url(#${n('skin')})`} />
        <path d="M31 92 C34 76 44 71 55 71 C68 71 76 78 78 92 C72 90 70 84 69 81 C62 88 48 89 41 84 C39 88 36 91 31 92Z" fill="#4a2f22" />
        <g fill="#ff9d8a" opacity=".55"><ellipse cx="36" cy="113" rx="5.500" ry="3.500" /><ellipse cx="72" cy="113" rx="5.500" ry="3.500" /></g>
        {proud ? <g fill="none" stroke="#33211a" stroke-width="3.200" stroke-linecap="round"><path d="M37 105 Q42.500 98 48 105" /><path d="M60 105 Q65.500 98 71 105" /></g>
          : <g><g fill="#fff"><ellipse cx="43" cy="104" rx="7" ry="7.500" /><ellipse cx="65" cy="104" rx="7" ry="7.500" /></g><g fill="#33211a"><circle cx={worried ? 43 : 44.5} cy={worried ? 105.5 : 104.5} r="4.600" /><circle cx={worried ? 65 : 66.500} cy={worried ? 105.5 : 104.5} r="4.600" /></g><g fill="#fff"><circle cx="45.500" cy="102" r="1.700" /><circle cx="67.500" cy="102" r="1.700" /></g><path d="M36 110 Q43 114 50 110 M58 110 Q65 114 72 110" stroke="#7fd0fb" stroke-width="3" fill="none" stroke-linecap="round" /></g>}
        {!proud && <path d="M35 96 Q41 90 49 92 M73 96 Q67 90 59 92" stroke="#4a2f22" stroke-width="3" fill="none" stroke-linecap="round" />}
        {proud ? <path d="M43 115 Q54 129 65 115Z" fill="#8c2f28" stroke="#33211a" stroke-width="2" stroke-linejoin="round" /> : speaking ? <ellipse class="mouth" cx="54" cy="121" rx="6" ry="6.500" fill="#8c2f28" /> : worried ? <path d="M44 126 Q46 115 54 115 Q62 115 64 126 Q59 122 54 122 Q49 122 44 126Z" fill="#8c2f28" /> : <path d="M47 123 Q54 116 61 123" stroke="#8c2f28" stroke-width="3" fill="none" stroke-linecap="round" />}
        <g class="tears" fill={`url(#${n('tear')})`}>
          {worried && <><path d="M36 110 Q31 124 31 138 L38 138 Q38 122 43 113Z" opacity=".95" /><path d="M72 110 Q77 124 77 138 L70 138 Q70 122 65 113Z" opacity=".95" /></>}
          <path class="t1" d="M35 114 Q40 122 37 126 Q34 129 31 126 Q29 122 35 114Z" /><path class="t2" d="M73 114 Q79 122 77 126 Q74 129 71 126 Q68 122 73 114Z" />
        </g>
        {worried && <ellipse cx="54" cy="189" rx="38" ry="4.500" fill="#7fd0fb" opacity=".8" />}
      </g>
    </svg>
  );
}
