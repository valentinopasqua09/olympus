// Money: a businessman in a suit and sunglasses, round like an emoji, sure of his numbers.
import { a11y, useNames, type ArtProps } from './common.ts';
export function Money({ state = 'calm', size = 120, label, ...rest }: ArtProps) {
  const n = useNames(), worried = state === 'worried', proud = state === 'proud', slide = worried ? 9 : 0;
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} class={`money ${state} ${rest.class ?? ''}`} {...a11y(label)}>
      <defs>
        <radialGradient id={n('face')} cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#ffe9a6" /><stop offset=".55" stop-color="#ffcb52" /><stop offset="1" stop-color="#ee9f24" /></radialGradient>
        <linearGradient id={n('suit')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34487c" /><stop offset="1" stop-color="#141d3c" /></linearGradient>
        <linearGradient id={n('hair')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5d3c2a" /><stop offset="1" stop-color="#26140f" /></linearGradient>
        <linearGradient id={n('glass')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10131f" /><stop offset="1" stop-color="#39456e" /></linearGradient>
        <linearGradient id={n('tie')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd76a" /><stop offset="1" stop-color="#c98306" /></linearGradient>
      </defs>
      <g class="bust">
        {/* Suit, shirt, tie, pocket square. */}
        <path d="M14 200 C16 164 44 150 76 144 L124 144 C156 150 184 164 186 200Z" fill={`url(#${n('suit')})`} />
        <path d="M78 142 L100 172 L122 142 L118 200 L82 200Z" fill="#fff" /><path d="M78 142 L100 172 L122 142 L122 158 L100 182 L78 158Z" fill="#dfe5f3" />
        <path d="M93 168 L107 168 L104 178 L110 200 L90 200 L96 178Z" fill={`url(#${n('tie')})`} /><path d="M92 164 L108 164 L104.500 177 L95.500 177Z" fill="#ffe08a" />
        <path d="M76 144 L70 150 L60 172 L74 176 L66 184 L88 200 L82 200 L86 178Z" fill="#253463" /><path d="M124 144 L130 150 L140 172 L126 176 L134 184 L112 200 L118 200 L114 178Z" fill="#1a264d" />
        <path d="M143 180 L148 172 L153 177 L159 170 L163 181Z" fill="#ffd76a" /><path d="M141 180 L165 180.500 L164.500 183.500 L141 183Z" fill="#0f1734" />
        <path d="M30 200 C31 188 34 180 40 173" stroke="#4d63a0" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7" />
      </g>
      <g class="head">
        <path d="M84 132 L116 132 L116 150 Q100 162 84 150Z" fill="#e69a22" />
        <ellipse cx="38.500" cy="96" rx="9" ry="13" fill="#f5b13a" /><ellipse cx="161.500" cy="96" rx="9" ry="13" fill="#eda32c" /><path d="M37 90 Q42 96 37 102 M163 90 Q158 96 163 102" stroke="#c97c13" stroke-width="2" fill="none" stroke-linecap="round" />
        <circle cx="100" cy="88" r="60" fill={`url(#${n('face')})`} />
        {/* Hair: combed to the side. */}
        <path d="M41 84 C35 46 62 17 102 17 C146 17 167 48 159 85 C156 68 149 58 140 54 C124 60 97 60 74 45 C76 53 74 57 69 61 C54 64 45 71 41 84Z" fill={`url(#${n('hair')})`} />
        <path d="M74 45 C92 56 118 60 140 54 M70 37 C92 47 122 48 144 42 M84 26 C104 33 124 34 138 31" stroke="#8b6146" stroke-width="2" fill="none" stroke-linecap="round" opacity=".75" />
        {/* Eyebrows, seen above the glasses. */}
        <g stroke="#3b2118" stroke-width="5" stroke-linecap="round" fill="none">{worried ? <><path d="M58 76 Q68 67 82 68" /><path d="M142 76 Q132 67 118 68" /></> : proud ? <><path d="M58 70 Q70 61 84 67" /><path d="M116 67 Q130 61 142 70" /></> : <><path d="M58 72 Q70 67 84 71" /><path d="M116 71 Q130 67 142 72" /></>}</g>
        {worried && <g><ellipse cx="72" cy="85" rx="10" ry="9.500" fill="#fff" /><ellipse cx="128" cy="85" rx="10" ry="9.500" fill="#fff" /><circle cx="73" cy="84" r="4.800" fill="#26140f" /><circle cx="127" cy="84" r="4.800" fill="#26140f" /></g>}
        <g transform={`translate(0 ${slide})`}>
          <path d="M43 80 L56 83 M157 80 L144 83" stroke="#10131f" stroke-width="5" stroke-linecap="round" />
          <path d="M53 80 C62 77 84 77 95 81 C97 100 88 109 74 109 C60 109 52 98 53 80Z M147 80 C138 77 116 77 105 81 C103 100 112 109 126 109 C140 109 148 98 147 80Z" fill={`url(#${n('glass')})`} stroke="#0a0c15" stroke-width="2.500" />
          <path d="M94 84 Q100 80 106 84" stroke="#10131f" stroke-width="5" fill="none" />
          <g class="glint" stroke="#fff" stroke-linecap="round" opacity=".85"><path d="M62 87 L70 98" stroke-width="4.500" /><path d="M71 86 L76 93" stroke-width="2.500" /><path d="M116 87 L124 98" stroke-width="4.500" /><path d="M125 86 L130 93" stroke-width="2.500" /></g>
        </g>
        <path d="M96 106 Q100 111 106 107" stroke="#c97c13" stroke-width="3" fill="none" stroke-linecap="round" />
        {state === 'speaking' ? <g class="mouth"><path d="M82 119 Q100 114 118 119 Q116 137 100 138 Q84 137 82 119Z" fill="#7a2417" /><path d="M86 120 Q100 116 114 120 L112 125 Q100 122 88 125Z" fill="#fff" /><path d="M90 133 Q100 126 110 133 Q105 138 100 138 Q95 138 90 133Z" fill="#ff7a6b" /></g>
          : proud ? <g><path d="M74 114 Q100 122 126 114 Q122 139 100 139 Q78 139 74 114Z" fill="#fff" stroke="#a8640d" stroke-width="2" /><path d="M77 124 Q100 131 123 124" stroke="#d9dfeb" stroke-width="1.600" fill="none" /><path d="M71 113 Q74 110 78 112 M129 113 Q126 110 122 112" stroke="#c97c13" stroke-width="3" fill="none" stroke-linecap="round" /></g>
            : worried ? <path d="M84 128 Q92 120 100 126 Q108 132 116 124" stroke="#8a4a08" stroke-width="4.500" fill="none" stroke-linecap="round" />
              : <path d="M80 121 Q98 134 121 118" stroke="#8a4a08" stroke-width="4.500" fill="none" stroke-linecap="round" />}
        {worried && <path class="drop" d="M151 52 Q161 66 155 73 Q148 78 144 70 Q143 63 151 52Z" fill="#8fd3ff" stroke="#fff" stroke-width="1.500" />}
      </g>
      {proud && <g class="sparkle" fill="#ffd76a"><path d="M24 46 Q27 56 37 59 Q27 62 24 72 Q21 62 11 59 Q21 56 24 46Z" /><path d="M176 26 Q178 34 186 36 Q178 38 176 46 Q174 38 166 36 Q174 34 176 26Z" /><path d="M182 112 Q184 118 190 120 Q184 122 182 128 Q180 122 174 120 Q180 118 182 112Z" /></g>}
    </svg>
  );
}
